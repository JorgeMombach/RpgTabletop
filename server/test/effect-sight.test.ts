import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { ActionResult, Area } from "@rpg/shared";
import { viewFor } from "../src/view";
import { act, join, useServer } from "./helpers";

// Quem recebe cada efeito com a névoa, e o que o log diz de um personagem excluído (B-84).
const { ctx, client } = useServer();

function idsOf(res: ActionResult): string[] {
  assert.ok(res.ok, res.ok ? "" : res.error);
  return res.ids ?? [];
}

const sphere = (col: number, row: number, feet: number): Area => ({ kind: "sphere", origin: { col, row }, angle: 0, feet });

/** Só as casas 0 a 4 reveladas; Ana e Bia na mesa, Lia (da Ana) no canto. */
async function setup() {
  const master = await client();
  await join(master, "Mestre");
  const ana = await client("10.52.0.1");
  await join(ana, "Ana");
  const bia = await client("10.52.0.2");
  await join(bia, "Bia");
  const [lia] = idsOf(await act(ana, "ally:create", { name: "Lia", hpMax: 20, dexMod: 0 }));
  await act(master, "fog:set", { enabled: true });
  await act(master, "fog:paint", { rects: [{ col: 0, row: 0, w: 5, h: 5 }], reveal: true });
  /** Nomes dos efeitos que o jogador recebe agora. */
  const names = (playerName: string) => {
    const { store } = ctx.server;
    const player = [...store.players.values()].find((candidate) => candidate.name === playerName)!;
    return viewFor(store, player, { port: 0, addresses: [], gmKey: "" }).battle.effects.map((effect) => effect.name);
  };
  return { master, ana, lia, names };
}

describe("efeito na névoa", () => {
  it("chega pela borda à vista, mesmo com o centro coberto; todo coberto, não chega", async () => {
    const { master, names } = await setup();
    await act(master, "effect:add", { name: "Fogo grande", preset: "fire", area: sphere(8, 2, 25), casterId: null });
    await act(master, "effect:add", { name: "Fogo longe", preset: "fire", area: sphere(12, 2, 25), casterId: null });
    assert.deepEqual(names("Bia"), ["Fogo grande"]);
  });

  it("anda com alguém que não se vê: a borda não entrega o lugar", async () => {
    const { master, names } = await setup();
    const [naga] = idsOf(await act(master, "mob:add", { name: "Naga", hpMax: 30, dexMod: 0 }));
    await act(master, "token:move", { id: naga, pos: { col: 7, row: 2 } });
    await act(master, "effect:add", { name: "Aura", preset: "custom", area: sphere(7.5, 2.5, 25), casterId: naga, follow: true });
    assert.deepEqual(names("Bia"), []);
  });

  it("quem criou recebe sempre o seu, também desligado, e consegue religar; os outros não", async () => {
    const { ana, lia, names } = await setup();
    const [web] = idsOf(await act(ana, "effect:add", { name: "Teia", preset: "web", area: sphere(20, 20, 10), casterId: lia }));
    assert.deepEqual([names("Ana"), names("Bia")], [["Teia"], []]);
    assert.ok((await act(ana, "effect:move", { id: web, origin: { col: 2, row: 2 } })).ok);
    assert.ok((await act(ana, "effect:toggle", { id: web, active: false })).ok);
    assert.deepEqual([names("Ana"), names("Bia")], [["Teia"], []]);
    assert.ok((await act(ana, "effect:toggle", { id: web, active: true })).ok);
    assert.deepEqual([names("Ana"), names("Bia")], [["Teia"], ["Teia"]]);
  });
});

describe("excluir personagem", () => {
  it("vai para o log de todos, com quem estava invocado", async () => {
    const { master, ana, lia } = await setup();
    idsOf(await act(ana, "summon:add", { summonerId: lia, name: "Lobo", hpMax: 5, dexMod: 0, qty: 1 }));
    assert.ok((await act(master, "ally:remove", { id: lia })).ok);
    assert.match(ctx.server.store.game.log.at(-1)!.text, /^Mestre excluiu Lia da sessão, com quem estava invocado: Lobo/);
  });
});
