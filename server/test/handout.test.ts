import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { ClientState, Handout } from "@rpg/shared";
import { act, join, nextState, stateWhere, useServer, type Client } from "./helpers";

// Mostrar para a mesa: o mestre abre um cartão (texto e/ou imagem) na tela de todos.
const { ctx, client: connect } = useServer();

const PNG = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";

function nextHandout(s: Client): Promise<Handout | null> {
  return new Promise((resolve) => s.once("handout", resolve));
}

describe("mostrar para a mesa", () => {
  it("o mestre mostra para todos; quem entra depois também vê; parar fecha para todos", async () => {
    const g = await connect();
    await join(g, "Mestre");
    const ana = await connect("10.46.0.1");
    await join(ana, "Ana");

    assert.equal((await act(ana, "handout:show", { text: "oi" })).ok, false, "jogador não mostra");
    assert.equal((await act(g, "handout:show", { title: "  " })).ok, false, "sem nada para mostrar");

    const arrived = nextHandout(ana);
    assert.ok((await act(g, "handout:show", { title: "Carta do barão", text: "Venham ao castelo\nà meia-noite.", image: PNG })).ok);
    const h = (await arrived)!;
    assert.equal(h.title, "Carta do barão");
    assert.equal(h.text, "Venham ao castelo\nà meia-noite.");
    assert.equal(h.image, PNG);
    assert.ok(ctx.server.store.game.log.some((e) => e.system && e.text === "O mestre mostrou: Carta do barão."));

    // Quem entra no meio recebe o que está sendo mostrado.
    const bia = await connect("10.46.0.2");
    const forBia = nextHandout(bia);
    await join(bia, "Bia");
    assert.equal((await forBia)?.title, "Carta do barão");

    const closed = nextHandout(ana);
    assert.ok((await act(g, "handout:close", {})).ok);
    assert.equal(await closed, null);
  });
});

describe("mostrar só para alguns (B-92)", () => {
  /** Mestre, Ana, Bia e Caio, cada um com a lista de tudo o que chegou no evento do cartão. */
  async function table() {
    const enter = async (name: string, ip?: string) => {
      const socket = await connect(ip);
      const cards: (Handout | null)[] = [];
      socket.on("handout", (card) => cards.push(card));
      const joined = await join(socket, name);
      assert.ok(joined.ok);
      return { socket, cards, id: joined.self.id, token: joined.sessionToken };
    };
    return {
      gm: await enter("Mestre"),
      ana: await enter("Ana", "10.46.1.1"),
      bia: await enter("Bia", "10.46.1.2"),
      caio: await enter("Caio", "10.46.1.3"),
    };
  }
  /** Faz a ação e rola um dado marcado: com a rolagem no estado de cada um, tudo o que veio antes já chegou. */
  let mark = 0;
  const settled = async (gm: Client, action: Promise<{ ok: boolean }>, ...sockets: Client[]) => {
    assert.ok((await action).ok);
    const name = `Marca ${++mark}`;
    const arrived = sockets.map((socket) => stateWhere(socket, (state) => state.log.some((entry) => entry.label === name)));
    assert.ok((await act(gm, "dice:roll", { expr: "1d4", name })).ok);
    return Promise.all(arrived);
  };
  const shown = (state: ClientState) => state.log.filter((entry) => entry.system).at(-1);

  it("só o escolhido e o mestre recebem o cartão e a linha do log", async () => {
    const { gm, ana, bia, caio } = await table();
    const show = act(gm.socket, "handout:show", { title: "Carta selada", playerIds: [ana.id, bia.id] });
    const [caioState, anaState, gmState] = await settled(gm.socket, show, caio.socket, ana.socket, gm.socket);
    assert.deepEqual(caio.cards, [], "nem um aviso de cartão vazio");
    assert.ok(!JSON.stringify(caioState).includes("Carta selada"));
    assert.ok(!caioState.log.some((entry) => /mostrou/.test(entry.text)));

    assert.equal(ana.cards.at(-1)?.title, "Carta selada");
    assert.equal(bia.cards.at(-1)?.title, "Carta selada");
    assert.equal(ana.cards.at(-1)?.playerIds, undefined, "não sabe quem mais recebeu");
    const line = shown(anaState);
    assert.equal(line?.text, "O mestre mostrou só para você: Carta selada.");
    assert.ok(!JSON.stringify(line).includes("Bia") && !JSON.stringify(line).includes(bia.id));

    assert.deepEqual(gm.cards.at(-1)?.playerIds, [ana.id, bia.id]);
    assert.equal(shown(gmState)?.text, "O mestre mostrou só para Ana, Bia: Carta selada.");
  });

  it("quem não foi escolhido não recebe nem ao reconectar; o escolhido recebe", async () => {
    const { gm, ana, caio } = await table();
    assert.ok((await act(gm.socket, "handout:show", { text: "Só você leu.", playerIds: [ana.id] })).ok);
    for (const [who, ip, sees] of [
      [ana, "10.46.1.1", true],
      [caio, "10.46.1.3", false],
    ] as const) {
      who.socket.disconnect();
      const back = await connect(ip);
      const cards: (Handout | null)[] = [];
      back.on("handout", (card) => cards.push(card));
      const state = nextState(back);
      await join(back, "volta", who.token);
      await state;
      assert.equal(cards.length, sees ? 1 : 0);
    }
  });

  it("um cartão particular no lugar do da mesa fecha o antigo para os outros; parar fecha só para quem via", async () => {
    const { gm, ana, caio } = await table();
    await settled(gm.socket, act(gm.socket, "handout:show", { title: "Mapa" }), caio.socket);
    await settled(gm.socket, act(gm.socket, "handout:show", { title: "Bilhete", playerIds: [ana.id] }), caio.socket);
    assert.deepEqual(
      caio.cards.map((card) => card?.title ?? null),
      ["Mapa", null],
    );
    await settled(gm.socket, act(gm.socket, "handout:close", {}), ana.socket);
    assert.equal(ana.cards.at(-1), null);
    assert.equal(caio.cards.length, 2);
  });

  it("recusa quem não é jogador da mesa; lista vazia é a mesa toda", async () => {
    const { gm, ana, caio } = await table();
    assert.equal((await act(gm.socket, "handout:show", { title: "X", playerIds: ["ninguem"] })).ok, false);
    assert.equal((await act(gm.socket, "handout:show", { title: "X", playerIds: [ana.id, gm.id] })).ok, false);
    assert.equal(ctx.server.store.handout, null);
    await settled(gm.socket, act(gm.socket, "handout:show", { title: "Para todos", playerIds: [] }), caio.socket);
    assert.equal(caio.cards.at(-1)?.title, "Para todos");
  });
});
