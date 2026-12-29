import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { isRevealed, type ActionResult } from "@rpg/shared";
import { act, join, stateWhere, useServer } from "./helpers";

// Paredes e portas no mapa (só visual).
const { ctx, client } = useServer();
const game = () => ctx.server.store.game;

function idsOf(res: ActionResult): string[] {
  assert.ok(res.ok, res.ok ? "" : res.error);
  return res.ids ?? [];
}

function errorOf(res: ActionResult): string {
  assert.equal(res.ok, false, "deveria recusar");
  return res.ok ? "" : res.error;
}

async function setup() {
  const g = await client();
  await join(g, "Mestre");
  const ana = await client("10.40.0.1");
  await join(ana, "Ana");
  return { g, ana };
}

describe("paredes e portas", () => {
  it("só o mestre traça e apaga; ponta inválida ou parede curta demais são recusadas", async () => {
    const { g, ana } = await setup();
    const [parede] = idsOf(await act(g, "wall:add", { from: { col: 0, row: 0 }, to: { col: 5, row: 0 } }));
    const [porta] = idsOf(await act(g, "wall:add", { from: { col: 5, row: 0 }, to: { col: 5, row: 1 }, door: true }));
    assert.deepEqual(game().battle.storeys[0].walls.find((w) => w.id === porta)?.door, { open: false });
    assert.equal((await act(ana, "wall:add", { from: { col: 0, row: 0 }, to: { col: 1, row: 0 } })).ok, false);
    assert.match(errorOf(await act(g, "wall:add", { from: { col: 2, row: 2 }, to: { col: 2, row: 2 } })), /curta demais/);
    assert.match(errorOf(await act(g, "wall:add", { from: { col: 2, row: 2 }, to: { col: 2.05, row: 2 } })), /curta demais/);
    assert.match(errorOf(await act(g, "wall:add", { from: { col: "1" as unknown as number, row: 0 }, to: { col: 1, row: 3 } })), /Ponta da parede inválida/);
    assert.match(errorOf(await act(g, "wall:add", { from: { col: Number.NaN, row: 0 }, to: { col: 1, row: 3 } })), /Ponta da parede inválida/);
    assert.equal((await act(ana, "wall:remove", { id: parede })).ok, false);
    assert.ok((await act(g, "wall:remove", { id: parede })).ok);
    assert.equal(game().battle.storeys[0].walls.length, 1);
    assert.ok((await act(g, "wall:clear", {})).ok);
    assert.equal(game().battle.storeys[0].walls.length, 0);
  });

  it("traço livre: pontas fracionadas valem, em centésimos de casa, e bloqueiam a passagem e a visão", async () => {
    const { g } = await setup();
    const [livre] = idsOf(await act(g, "wall:add", { from: { col: 0.333333, row: 2.25 }, to: { col: 3.7, row: 0.1 } }));
    assert.deepEqual(
      game().battle.storeys[0].walls.find((w) => w.id === livre),
      { id: livre, from: { col: 0.33, row: 2.25 }, to: { col: 3.7, row: 0.1 } },
    );
    // Sala fechada por paredes livres, com a parede da direita no meio da casa 5 (x = 5,5): o cômodo
    // revela as casas 0 a 4 (o centro da casa 5 fica do lado de fora).
    for (const [from, to] of [
      [
        { col: 0, row: 10 },
        { col: 5.5, row: 10 },
      ],
      [
        { col: 5.5, row: 10 },
        { col: 5.5, row: 13 },
      ],
      [
        { col: 5.5, row: 13 },
        { col: 0, row: 13 },
      ],
      [
        { col: 0, row: 13 },
        { col: 0, row: 10 },
      ],
    ])
      assert.ok((await act(g, "wall:add", { from, to })).ok);
    await act(g, "fog:set", { enabled: true });
    assert.ok((await act(g, "fog:room", { cell: { col: 1, row: 11 }, reveal: true })).ok);
    const fog = game().battle.storeys[0].fog;
    assert.ok(isRevealed(fog, 4, 11) && isRevealed(fog, 0, 12));
    assert.ok(!isRevealed(fog, 5, 11), "a casa cortada pela parede fica de fora");
    // Exporta e importa: a ponta fracionada volta igual.
    const exported = await g.timeout(2000).emitWithAck("session:export");
    assert.ok(exported.ok);
    await act(g, "battle:clear", { keepTemplates: true });
    assert.ok((await g.timeout(2000).emitWithAck("session:import", exported.file)).ok);
    assert.deepEqual(game().battle.storeys[0].walls.find((w) => w.id === livre)?.from, { col: 0.33, row: 2.25 });
  });

  it("espessura da parede: de 0,1 a 1 casa, em centésimos; a padrão fica sem campo", async () => {
    const { g } = await setup();
    const [grossa] = idsOf(await act(g, "wall:add", { from: { col: 0, row: 0 }, to: { col: 4, row: 0 }, thickness: 0.6666 }));
    assert.equal(game().battle.storeys[0].walls.find((w) => w.id === grossa)?.thickness, 0.67);
    const [padrao] = idsOf(await act(g, "wall:add", { from: { col: 0, row: 1 }, to: { col: 4, row: 1 }, thickness: 0.18 }));
    assert.equal(game().battle.storeys[0].walls.find((w) => w.id === padrao)?.thickness, undefined);
    assert.match(errorOf(await act(g, "wall:add", { from: { col: 0, row: 2 }, to: { col: 4, row: 2 }, thickness: 1.5 })), /Espessura da parede/);
    assert.match(errorOf(await act(g, "wall:add", { from: { col: 0, row: 2 }, to: { col: 4, row: 2 }, thickness: 0.05 })), /Espessura da parede/);
  });

  it("estilo das paredes, mesa e cor do grid por cena: só o mestre escolhe, valor inválido é recusado, vai no arquivo", async () => {
    const { g, ana } = await setup();
    assert.equal((await act(ana, "battle:grid", { wallStyle: "wood" })).ok, false);
    assert.match(errorOf(await act(g, "battle:grid", { wallStyle: "lava" as never })), /Estilo de parede inválido/);
    assert.equal(game().battle.storeys[0].map.tableStyle, "leather", "jogo novo começa no couro");
    assert.ok((await act(g, "battle:grid", { tableStyle: "wood" })).ok);
    assert.equal(game().battle.storeys[0].map.tableStyle, undefined, "madeira fica sem campo");
    assert.ok((await act(g, "battle:grid", { wallStyle: "rock", tableStyle: "leather" })).ok);
    assert.match(errorOf(await act(g, "battle:grid", { tableStyle: "marble" as never })), /Estilo de mesa inválido/);
    assert.equal(game().battle.storeys[0].map.tableStyle, "leather");
    assert.equal(game().battle.storeys[0].map.wallStyle, "rock");
    // Cor do grid: só #rrggbb; preto é o padrão (sem campo).
    assert.equal((await act(ana, "battle:grid", { gridColor: "#ffffff" })).ok, false);
    assert.match(errorOf(await act(g, "battle:grid", { gridColor: "branco" })), /Cor do grid inválida/);
    assert.ok((await act(g, "battle:grid", { gridColor: "#FFFFFF" })).ok);
    assert.equal(game().battle.storeys[0].map.gridColor, "#ffffff");
    const exported = await g.timeout(2000).emitWithAck("session:export");
    assert.ok((await act(g, "battle:grid", { wallStyle: "stone" })).ok);
    assert.equal(game().battle.storeys[0].map.wallStyle, undefined, "pedra lavrada é o padrão (sem campo)");
    assert.ok((await g.timeout(2000).emitWithAck("session:import", exported.file)).ok);
    assert.equal(game().battle.storeys[0].map.wallStyle, "rock");
    assert.equal(game().battle.storeys[0].map.tableStyle, "leather");
    assert.equal(game().battle.storeys[0].map.gridColor, "#ffffff");
    assert.ok((await act(g, "battle:grid", { gridColor: "#000000" })).ok);
    assert.equal(game().battle.storeys[0].map.gridColor, undefined, "preto é o padrão (sem campo)");
  });

  it("jogador abre e fecha a porta, menos a trancada; só o mestre tranca", async () => {
    const { g, ana } = await setup();
    const [porta] = idsOf(await act(g, "wall:add", { from: { col: 0, row: 0 }, to: { col: 1, row: 0 }, door: true }));
    const [parede] = idsOf(await act(g, "wall:add", { from: { col: 1, row: 0 }, to: { col: 3, row: 0 } }));
    const door = () => game().battle.storeys[0].walls.find((w) => w.id === porta)!.door!;
    assert.ok((await act(ana, "door:set", { id: porta, open: true })).ok);
    assert.equal(door().open, true);
    assert.match(errorOf(await act(ana, "door:set", { id: porta, locked: true })), /Só o mestre/);
    assert.match(errorOf(await act(ana, "door:set", { id: parede, open: true })), /não uma porta/);
    await act(g, "door:set", { id: porta, open: false, locked: true });
    assert.match(errorOf(await act(ana, "door:set", { id: porta, open: true })), /trancada/);
    assert.ok((await act(g, "door:set", { id: porta, open: true })).ok, "o mestre abre a trancada");
    await act(g, "door:set", { id: porta, locked: false });
    assert.equal(door().locked, undefined);
  });

  it("porta secreta chega aos jogadores como parede e não pode ser aberta por eles", async () => {
    const { g, ana } = await setup();
    const [secreta] = idsOf(await act(g, "wall:add", { from: { col: 2, row: 0 }, to: { col: 3, row: 0 }, door: true }));
    await act(g, "door:set", { id: secreta, secret: true });
    // Marcador: uma parede nova encostada; as duas chegam como uma só (detalhes em secret-door.test.ts).
    const seen = stateWhere(ana, (s) => s.battle.walls.some((w) => w.from.col === 0));
    const [marca] = idsOf(await act(g, "wall:add", { from: { col: 0, row: 0 }, to: { col: 2, row: 0 } }));
    assert.deepEqual((await seen).battle.walls, [{ id: marca, from: { col: 0, row: 0 }, to: { col: 3, row: 0 } }], "a secreta não aparece como porta");
    assert.match(errorOf(await act(ana, "door:set", { id: secreta, open: true })), /não uma porta/);
    const revealed = stateWhere(ana, (s) => s.battle.walls.length === 2);
    await act(g, "door:set", { id: secreta, secret: false });
    await revealed;
  });

  it("limpar o campo apaga paredes e portas", async () => {
    const { g } = await setup();
    await act(g, "wall:add", { from: { col: 0, row: 0 }, to: { col: 1, row: 0 } });
    await act(g, "battle:clear", { keepTemplates: true });
    assert.equal(game().battle.storeys[0].walls.length, 0);
  });

  it("borracha nas paredes: corta por onde passa (mantém a espessura), porta tocada some inteira; só o mestre", async () => {
    const { g, ana } = await setup();
    await act(g, "wall:clear", {});
    idsOf(await act(g, "wall:add", { from: { col: 0, row: 0 }, to: { col: 10, row: 0 }, thickness: 0.5 }));
    idsOf(await act(g, "wall:add", { from: { col: 0, row: 4 }, to: { col: 1, row: 4 }, door: true }));
    assert.equal((await act(ana, "wall:erase", { points: [5, -1, 5, 1], radius: 0.5 })).ok, false);

    // Passa no meio da parede: sobram 0–4,5 e 5,5–10.
    const ids = idsOf(await act(g, "wall:erase", { points: [5, -1, 5, 1], radius: 0.5 }));
    const walls = game().battle.storeys[0].walls.filter((w) => !w.door);
    assert.equal(ids.length, 2);
    assert.equal(walls.length, 2);
    const spans = walls.map((w) => [w.from.col, w.to.col]).sort((a, b) => a[0] - b[0]);
    assert.ok(Math.abs(spans[0][1] - 4.5) < 0.1 && spans[0][0] === 0, JSON.stringify(spans));
    assert.ok(Math.abs(spans[1][0] - 5.5) < 0.1 && spans[1][1] === 10, JSON.stringify(spans));
    assert.ok(walls.every((w) => w.thickness === 0.5));

    // Longe de tudo: nada muda (nem os ids).
    const before = game().battle.storeys[0].walls.map((w) => w.id);
    idsOf(await act(g, "wall:erase", { points: [50, 50], radius: 0.5 }));
    assert.deepEqual(
      game().battle.storeys[0].walls.map((w) => w.id),
      before,
    );

    // Encostou na porta: some inteira.
    idsOf(await act(g, "wall:erase", { points: [0.5, 4.2], radius: 0.3 }));
    assert.ok(!game().battle.storeys[0].walls.some((w) => w.door));
  });
});

describe("porta e janela por cima de parede (docs/design/paredes.md)", () => {
  const at = (id: string) => game().battle.storeys[0].walls.find((w) => w.id === id);
  const spans = () =>
    game()
      .battle.storeys[0].walls.filter((w) => !w.door && !w.window)
      .map((w) => [w.from.col, w.to.col].sort((a, b) => a - b).join("-"))
      .sort();

  it("porta traçada no meio de uma parede corta a parede, com o mesmo desenho e espessura", async () => {
    const { g } = await setup();
    await act(g, "wall:clear", {});
    idsOf(await act(g, "wall:add", { from: { col: 0, row: 0 }, to: { col: 6, row: 0 }, thickness: 0.4, style: "wood" }));
    const [porta, ...pedacos] = idsOf(await act(g, "wall:add", { from: { col: 2, row: 0 }, to: { col: 3, row: 0 }, door: true }));
    assert.deepEqual(at(porta)?.door, { open: false });
    assert.equal(pedacos.length, 2);
    assert.deepEqual(spans(), ["0-2", "3-6"]);
    for (const id of pedacos) {
      assert.equal(at(id)?.thickness, 0.4);
      assert.equal(at(id)?.style, "wood");
    }
  });

  it("janela por cima de duas paredes alinhadas corta as duas; pedaço menor que 0,1 casa some", async () => {
    const { g } = await setup();
    await act(g, "wall:clear", {});
    idsOf(await act(g, "wall:add", { from: { col: 0, row: 2 }, to: { col: 3, row: 2 } }));
    idsOf(await act(g, "wall:add", { from: { col: 3, row: 2 }, to: { col: 6, row: 2 } }));
    const [janela] = idsOf(await act(g, "wall:add", { from: { col: 2, row: 2.03 }, to: { col: 5.95, row: 2 }, window: true }));
    assert.deepEqual(at(janela)?.window, {});
    assert.deepEqual(spans(), ["0-2"]);
  });

  it("porta fora de parede fica solta; porta existente nunca é cortada", async () => {
    const { g } = await setup();
    await act(g, "wall:clear", {});
    const [porta] = idsOf(await act(g, "wall:add", { from: { col: 0, row: 4 }, to: { col: 2, row: 4 }, door: true }));
    const [, ...nada] = idsOf(await act(g, "wall:add", { from: { col: 1, row: 4 }, to: { col: 3, row: 4 }, window: true }));
    assert.equal(nada.length, 0);
    assert.ok(at(porta));
    assert.equal(game().battle.storeys[0].walls.length, 2);
  });

  it("persiana: só o mestre abre e fecha; porta e janela juntas são recusadas", async () => {
    const { g, ana } = await setup();
    await act(g, "wall:clear", {});
    const [janela] = idsOf(await act(g, "wall:add", { from: { col: 0, row: 6 }, to: { col: 1, row: 6 }, window: true }));
    idsOf(await act(g, "window:set", { id: janela, closed: true }));
    assert.deepEqual(at(janela)?.window, { closed: true });
    idsOf(await act(g, "window:set", { id: janela, closed: false }));
    assert.deepEqual(at(janela)?.window, {});
    assert.equal((await act(ana, "window:set", { id: janela, closed: true })).ok, false);
    const [parede] = idsOf(await act(g, "wall:add", { from: { col: 0, row: 8 }, to: { col: 1, row: 8 } }));
    assert.match(errorOf(await act(g, "window:set", { id: parede, closed: true })), /não uma janela/);
    assert.match(errorOf(await act(g, "wall:add", { from: { col: 0, row: 9 }, to: { col: 1, row: 9 }, door: true, window: true })), /porta ou janela/);
  });
});
