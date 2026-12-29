import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { ActionPayloads, ActionResult, ClientState } from "@rpg/shared";
import { exportSession, importSession } from "../src/session-file";
import { act, join, stateWhere, useServer, type Client } from "./helpers";

// Marcadores na cena (B-91, docs/design/marcadores-cena.md): o jogador só recebe os liberados, sem a nota do mestre e
// só no que o grupo já descobriu.
const { ctx, client } = useServer();
const game = () => ctx.server.store.game;

type MarkerDraft = ActionPayloads["marker:put"];
const ALTAR: MarkerDraft = { col: 3.5, row: 3.5, icon: "temple", name: "Altar rachado", text: "Runas em dracônico.", note: "CD 15: abre a cripta." };

function idsOf(result: ActionResult): string[] {
  assert.ok(result.ok, result.ok ? "" : result.error);
  return result.ids ?? [];
}
function errorOf(result: ActionResult): string {
  assert.equal(result.ok, false, "deveria recusar");
  return result.ok ? "" : result.error;
}

let ipSeq = 1;
async function setup() {
  const gm = await client();
  await join(gm, "Mestre");
  await act(gm, "battle:clear", { keepTemplates: false });
  const ana = await client(`10.91.0.${ipSeq++}`);
  await join(ana, "Ana");
  return { gm, ana };
}

/** Faz a ação do mestre e devolve o que a pessoa recebeu depois dela (uma rolagem marca que tudo já chegou). */
let mark = 0;
async function after(gm: Client, viewer: Client, action?: Promise<ActionResult>): Promise<ClientState> {
  if (action) idsOf(await action);
  const label = `Marca ${++mark}`;
  const arrived = stateWhere(viewer, (state) => state.log.some((entry) => entry.label === label));
  idsOf(await act(gm, "dice:roll", { expr: "1d4", name: label }));
  return arrived;
}

describe("marcadores na cena (B-91)", () => {
  it("o mestre põe, move, edita e apaga; o jogador não mexe", async () => {
    const { gm, ana } = await setup();
    const [id] = idsOf(await act(gm, "marker:put", { ...ALTAR, col: 3.456 }));
    assert.deepEqual(game().battle.storeys[0].markers, [{ ...ALTAR, id, col: 3.46 }], "em centésimos de casa e só do mestre");

    assert.deepEqual(idsOf(await act(gm, "marker:put", { ...ALTAR, id, col: 8, name: "  Altar \n novo ", note: "", shared: true })), [id]);
    assert.deepEqual(game().battle.storeys[0].markers, [
      { id, col: 8, row: 3.5, icon: "temple", name: "Altar novo", text: "Runas em dracônico.", shared: true },
    ]);

    const before = structuredClone(game().battle.storeys[0].markers);
    assert.match(errorOf(await act(ana, "marker:put", ALTAR)), /Sem permissão/);
    assert.match(errorOf(await act(ana, "marker:put", { ...ALTAR, id })), /Sem permissão/);
    assert.match(errorOf(await act(ana, "marker:remove", { id })), /Sem permissão/);
    assert.deepEqual(game().battle.storeys[0].markers, before);

    idsOf(await act(gm, "marker:remove", { id }));
    assert.deepEqual(game().battle.storeys[0].markers, []);
    assert.match(errorOf(await act(gm, "marker:remove", { id })), /não existe/);
    // Desfazer: volta com o mesmo id.
    assert.deepEqual(idsOf(await act(gm, "marker:put", { ...ALTAR, id })), [id]);
  });

  it("recusa ícone, posição e textos inválidos sem mudar nada, e respeita o limite", async () => {
    const { gm } = await setup();
    const refused: unknown[] = [
      { ...ALTAR, icon: "party" },
      { ...ALTAR, icon: "batata" },
      { ...ALTAR, col: Number.NaN },
      { ...ALTAR, row: 1e9 },
      { ...ALTAR, id: "" },
      { ...ALTAR, id: "x".repeat(65) },
      { ...ALTAR, name: "a".repeat(61) },
      { ...ALTAR, text: "a".repeat(501) },
      { ...ALTAR, note: "a".repeat(501) },
      null,
    ];
    for (const payload of refused) assert.equal((await act(gm, "marker:put", payload as MarkerDraft)).ok, false, JSON.stringify(payload));
    assert.deepEqual(game().battle.storeys[0].markers, []);

    for (let count = 0; count < 60; count++) idsOf(await act(gm, "marker:put", ALTAR));
    assert.match(errorOf(await act(gm, "marker:put", ALTAR)), /60 marcadores/);
    const [first] = game().battle.storeys[0].markers;
    idsOf(await act(gm, "marker:put", { ...ALTAR, id: first.id, name: "Cheio, mas editar pode" }));
    assert.equal(game().battle.storeys[0].markers.length, 60);
  });

  it("com moldura, não entra nem vai para fora; o que já estava fora ainda se edita", async () => {
    const { gm } = await setup();
    const [id] = idsOf(await act(gm, "marker:put", { ...ALTAR, col: 90 }));
    idsOf(await act(gm, "battle:grid", { frame: { cols: 40, rows: 25, style: "stone" } }));
    assert.match(errorOf(await act(gm, "marker:put", { ...ALTAR, col: 90 })), /moldura/);
    assert.match(errorOf(await act(gm, "marker:put", { ...ALTAR, id, col: 95 })), /moldura/);
    idsOf(await act(gm, "marker:put", { ...ALTAR, id, col: 90, name: "Outro nome" }));
    assert.equal(game().battle.storeys[0].markers[0].name, "Outro nome");
  });

  it("secreto: o jogador não recebe o marcador; liberado, recebe sem a nota do mestre", async () => {
    const { gm, ana } = await setup();
    const [id] = idsOf(await act(gm, "marker:put", ALTAR));
    const closed = await after(gm, ana);
    assert.deepEqual(closed.battle.markers, []);
    assert.ok(!JSON.stringify(closed).includes("Altar rachado"), "nem o nome vaza por outro caminho");

    const open = await after(gm, ana, act(gm, "marker:put", { ...ALTAR, id, shared: true }));
    assert.deepEqual(open.battle.markers, [{ id, col: 3.5, row: 3.5, icon: "temple", name: "Altar rachado", text: "Runas em dracônico.", shared: true }]);
    assert.ok(!JSON.stringify(open).includes("CD 15"), "a nota não sai do servidor");

    const forGm = await after(gm, gm);
    assert.equal(forGm.battle.markers[0].note, ALTAR.note);

    const closedAgain = await after(gm, ana, act(gm, "marker:put", { ...ALTAR, id }));
    assert.deepEqual(closedAgain.battle.markers, []);
  });

  it("a ligação com o diário só chega com a entrada liberada; entrada apagada solta a ligação", async () => {
    const { gm, ana } = await setup();
    const entry = { title: "O culto da cripta", tag: "place", text: "Texto", note: "" } as const;
    const [journalId] = idsOf(await act(gm, "journal:upsert", entry));
    const [id] = idsOf(await act(gm, "marker:put", { ...ALTAR, shared: true, journalId }));
    const locked = await after(gm, ana);
    assert.equal(locked.battle.markers.length, 1);
    assert.ok(!("journalId" in locked.battle.markers[0]));

    const released = await after(gm, ana, act(gm, "journal:share", { id: journalId, shared: true }));
    assert.equal(released.battle.markers[0].journalId, journalId);

    const removed = await after(gm, ana, act(gm, "journal:remove", { id: journalId }));
    assert.ok(!("journalId" in removed.battle.markers[0]));
    idsOf(await act(gm, "marker:put", { ...ALTAR, id, shared: true, journalId }));
    assert.ok(!("journalId" in game().battle.storeys[0].markers[0]), "gravar de novo não guarda a ligação morta");
  });

  it("debaixo da névoa não chega; descoberto o lugar, chega", async () => {
    const { gm, ana } = await setup();
    idsOf(await act(gm, "marker:put", { ...ALTAR, shared: true }));
    const covered = await after(gm, ana, act(gm, "fog:set", { enabled: true }));
    assert.deepEqual(covered.battle.markers, []);
    assert.ok(!JSON.stringify(covered).includes("Altar rachado"));
    assert.equal((await after(gm, gm)).battle.markers.length, 1, "o mestre continua vendo");

    const elsewhere = await after(gm, ana, act(gm, "fog:paint", { reveal: true, rects: [{ col: 10, row: 10, w: 2, h: 2 }] }));
    assert.deepEqual(elsewhere.battle.markers, []);
    const found = await after(gm, ana, act(gm, "fog:paint", { reveal: true, rects: [{ col: 3, row: 3, w: 1, h: 1 }] }));
    assert.equal(found.battle.markers.length, 1);
  });

  it("com a visão ligada, o lugar explorado continua mostrando o marcador", async () => {
    const { gm, ana } = await setup();
    const [lia] = idsOf(await act(ana, "ally:create", { name: "Lia", hpMax: 20, dexMod: 0, ac: 14 }));
    idsOf(await act(ana, "token:move", { id: lia, pos: { col: 3, row: 3 } }));
    idsOf(await act(gm, "marker:put", { ...ALTAR, shared: true }));
    idsOf(await act(gm, "fog:set", { enabled: true }));
    assert.equal((await after(gm, ana, act(gm, "fog:vision", { enabled: true }))).battle.markers.length, 1);
    const away = await after(gm, ana, act(gm, "token:move", { id: lia, pos: { col: 300, row: 300 } }));
    assert.equal(away.battle.markers.length, 1, "já foi descoberto");
  });

  it("é de cada cena, some ao limpar o campo e vai no arquivo de sessão", async () => {
    const { gm } = await setup();
    const hall = game().sceneId;
    const [id] = idsOf(await act(gm, "marker:put", { ...ALTAR, shared: true }));
    const saved = structuredClone(game().battle.storeys[0].markers);
    const [crypt] = idsOf(await act(gm, "scene:add", { name: "Cripta" }));
    idsOf(await act(gm, "scene:switch", { id: crypt }));
    assert.deepEqual(game().battle.storeys[0].markers, []);
    const master = [...ctx.server.store.players.values()].find((player) => player.role === "gm")!;
    const file = JSON.parse(JSON.stringify(exportSession(ctx.server.store)));

    idsOf(await act(gm, "scene:switch", { id: hall }));
    assert.deepEqual(game().battle.storeys[0].markers, saved);
    idsOf(await act(gm, "battle:clear", { keepTemplates: false }));
    assert.deepEqual(game().battle.storeys[0].markers, []);

    importSession(ctx.server.store, master, file);
    assert.deepEqual(game().scenes.find((scene) => scene.id === hall)?.stored?.storeys[0].markers, saved);

    // Arquivo de antes dos marcadores abre sem nenhum; com um marcador quebrado, é recusado.
    delete file.game.battle.storeys[0].markers;
    importSession(ctx.server.store, master, file);
    assert.deepEqual(game().battle.storeys[0].markers, []);
    file.game.battle.storeys[0].markers = [{ ...ALTAR, id, icon: "party" }];
    assert.throws(() => importSession(ctx.server.store, master, file));
  });
});
