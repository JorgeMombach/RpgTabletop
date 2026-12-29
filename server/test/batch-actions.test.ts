import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { geometryOf, LIMITS, shapesOverlap, type ActionPayloads, type ActionResult, type Area, type GridKind, type Size } from "@rpg/shared";
import { act, join, useServer, type Client } from "./helpers";

/** Ações em lote (B-86, docs/design/selecao-multipla.md): conferem todos e só então aplicam. */

const { ctx, client } = useServer();

function idsOf(res: ActionResult): string[] {
  assert.ok(res.ok, res.ok ? "" : res.error);
  return res.ids ?? [];
}
function ok(res: ActionResult) {
  assert.ok(res.ok, res.ok ? "" : res.error);
}
function errorOf(res: ActionResult): string {
  assert.equal(res.ok, false, "era para recusar");
  return res.ok ? "" : res.error;
}

const game = () => ctx.server.store.game;
const battle = () => game().battle;
const all = () => [...game().allies, ...battle().mobs, ...battle().npcs];
const find = (id: string) => all().find((combatant) => combatant.id === id)!;
const exists = (id: string) => all().some((combatant) => combatant.id === id);
const posOf = (id: string) => find(id).pos;
const state = () => JSON.stringify(game());

let ipSeq = 1;
async function table() {
  const gm = await client();
  await join(gm, "Mestre");
  const ana = await client(`10.86.0.${ipSeq++}`);
  await join(ana, "Ana");
  const bia = await client(`10.86.0.${ipSeq++}`);
  await join(bia, "Bia");
  return { gm, ana, bia };
}

async function ally(socket: Client, name: string, size?: Size) {
  const [id] = idsOf(await act(socket, "ally:create", { name, hpMax: 30, dexMod: 0, size }));
  return id;
}
async function mob(gm: Client, name: string, size?: Size) {
  const [id] = idsOf(await act(gm, "mob:add", { name, hpMax: 30, dexMod: 0, size }));
  return id;
}
async function place(socket: Client, id: string, col: number, row: number) {
  ok(await act(socket, "token:move", { id, pos: { col, row } }));
}
async function mobsAt(gm: Client, cells: [number, number][]) {
  const ids: string[] = [];
  for (const [col, row] of cells) {
    const id = await mob(gm, `Goblin ${ids.length + 1}`);
    await place(gm, id, col, row);
    ids.push(id);
  }
  return ids;
}
async function summons(socket: Client, summonerId: string, qty: number, concentration = false) {
  return idsOf(await act(socket, "summon:add", { summonerId, name: "Lobo", hpMax: 11, dexMod: 2, qty, concentration }));
}

/** Ninguém (fora os miúdos) em cima de ninguém. */
function assertNoOverlap() {
  const bodies = all().filter((combatant) => combatant.pos && combatant.size !== "tiny");
  for (const [index, first] of bodies.entries())
    for (const second of bodies.slice(index + 1))
      assert.ok(!shapesOverlap(first.pos!, first.size, second.pos!, second.size, battle().storeys[0].map.grid), `${first.name} em cima de ${second.name}`);
}

/** Diferença entre os centros de cada um e o do líder: a forma do grupo, em qualquer grade. */
function formation(leaderId: string, ids: string[]) {
  const geometry = geometryOf(battle().storeys[0].map.grid);
  const leader = geometry.center(posOf(leaderId)!);
  return ids.map((id) => {
    const point = geometry.center(posOf(id)!);
    return [Math.round((point.x - leader.x) * 100) / 100, Math.round((point.y - leader.y) * 100) / 100];
  });
}

describe("ações em lote: a lista", () => {
  it("recusa lista vazia, repetida, grande demais ou com quem não existe", async () => {
    const { gm } = await table();
    const [goblin] = await mobsAt(gm, [[1, 1]]);
    const tooMany = Array.from({ length: LIMITS.batchTargets + 1 }, (_, index) => `id-${index}`);
    for (const ids of [[], [goblin, goblin], tooMany, [goblin, "nada"], [goblin, 7 as unknown as string]]) {
      const before = state();
      errorOf(await act(gm, "group:hp", { ids, delta: -5 }));
      assert.equal(state(), before);
    }
    errorOf(await act(gm, "group:hp", { ids: "x" as unknown as string[], delta: -5 }));
  });
});

describe("group:hp e group:hpUndo", () => {
  it("o mesmo valor em todos, numa alteração só; o jogador só nos próprios", async () => {
    const { gm, ana, bia } = await table();
    const thorin = await ally(ana, "Thorin");
    const lia = await ally(bia, "Lia");
    const wolves = await summons(ana, thorin, 2);
    const revision = ctx.server.store.revision;
    ok(await act(ana, "group:hp", { ids: [thorin, ...wolves], delta: -4 }));
    assert.equal(ctx.server.store.revision, revision + 1);
    assert.deepEqual(
      [thorin, ...wolves].map((id) => find(id).hp),
      [26, 7, 7],
    );

    const before = state();
    errorOf(await act(ana, "group:hp", { ids: [thorin, lia], delta: -4 }));
    assert.equal(state(), before);
    const orc = await mob(gm, "Orc");
    errorOf(await act(ana, "group:hp", { ids: [thorin, orc], delta: -4 }));
    assert.equal(find(thorin).hp, 26);
    ok(await act(gm, "group:hp", { ids: [thorin, lia, orc], delta: -1 }));
  });

  it("desfaz todos de uma vez, sem voltar mudança antiga de quem o lote não mexeu", async () => {
    const { gm } = await table();
    const [first, second] = await mobsAt(gm, [
      [1, 1],
      [2, 1],
    ]);
    ok(await act(gm, "hp:change", { id: first, delta: -10 }));
    // Cura em lote: o segundo já está cheio.
    ok(await act(gm, "group:hp", { ids: [first, second], delta: 4 }));
    ok(await act(gm, "group:hp", { ids: [second], delta: -6 }));
    ok(await act(gm, "group:hpUndo", { ids: [second] }));
    assert.equal(find(second).hp, 30);
    ok(await act(gm, "group:hp", { ids: [first, second], delta: -3 }));
    ok(await act(gm, "group:hpUndo", { ids: [first, second] }));
    assert.deepEqual([find(first).hp, find(second).hp], [24, 30]);
    errorOf(await act(gm, "group:hpUndo", { ids: [first, second] }));
  });

  it("quem não mudou no lote fica como está no desfazer", async () => {
    const { gm } = await table();
    const [first, second] = await mobsAt(gm, [
      [1, 1],
      [2, 1],
    ]);
    ok(await act(gm, "hp:change", { id: second, delta: -5 }));
    ok(await act(gm, "hp:change", { id: second, delta: 5 }));
    ok(await act(gm, "hp:change", { id: first, delta: -10 }));
    ok(await act(gm, "group:hp", { ids: [first, second], delta: 4 }));
    ok(await act(gm, "group:hpUndo", { ids: [first, second] }));
    assert.deepEqual([find(first).hp, find(second).hp], [20, 30]);
  });

  it("recusa inteiro se a vida de algum mudou depois, ou se não são do mesmo lote", async () => {
    const { gm } = await table();
    const [first, second] = await mobsAt(gm, [
      [1, 1],
      [2, 1],
    ]);
    ok(await act(gm, "group:hp", { ids: [first, second], delta: -5 }));
    ok(await act(gm, "hp:change", { id: second, delta: -1 }));
    errorOf(await act(gm, "group:hpUndo", { ids: [first, second] }));
    assert.deepEqual([find(first).hp, find(second).hp], [25, 24]);
    ok(await act(gm, "group:hp", { ids: [first], delta: -1 }));
    errorOf(await act(gm, "group:hpUndo", { ids: [first, second] }));
    assert.equal(find(first).hp, 24);
  });
});

describe("group:condition", () => {
  it("põe e tira pelo nome, sem diferenciar maiúsculas; quem não tem é ignorado", async () => {
    const { gm } = await table();
    const [first, second] = await mobsAt(gm, [
      [1, 1],
      [2, 1],
    ]);
    ok(await act(gm, "condition:add", { id: first, name: "caído" }));
    ok(await act(gm, "group:condition", { ids: [first, second], name: "Caído", on: true, rounds: 3 }));
    for (const id of [first, second]) {
      assert.equal(find(id).conditions.length, 1);
      assert.equal(find(id).conditions[0].rounds, 3);
    }
    ok(await act(gm, "condition:remove", { id: second, conditionId: find(second).conditions[0].id }));
    ok(await act(gm, "group:condition", { ids: [first, second], name: "CAÍDO", on: false }));
    assert.deepEqual([find(first).conditions, find(second).conditions], [[], []]);
  });

  it("um que não cabe mais condição (ou sem permissão) recusa todos", async () => {
    const { gm, ana, bia } = await table();
    const thorin = await ally(ana, "Thorin");
    const lia = await ally(bia, "Lia");
    for (let index = 0; index < LIMITS.conditions; index++) ok(await act(ana, "condition:add", { id: thorin, name: `C${index}` }));
    const before = state();
    errorOf(await act(gm, "group:condition", { ids: [lia, thorin], name: "Cego", on: true }));
    errorOf(await act(ana, "group:condition", { ids: [thorin, lia], name: "C0", on: false }));
    errorOf(await act(gm, "group:condition", { ids: [lia], name: "  ", on: true }));
    errorOf(await act(gm, "group:condition", { ids: [lia], name: "Cego", on: true, rounds: 0 }));
    assert.equal(state(), before);
  });

  it("tirar Concentração com os invocados na lista não falha no meio", async () => {
    for (const summonsFirst of [true, false]) {
      const { gm, ana } = await table();
      const thorin = await ally(ana, `Thorin ${summonsFirst}`);
      const wolves = await summons(ana, thorin, 2, true);
      for (const id of wolves) ok(await act(ana, "condition:add", { id, name: "Concentração" }));
      const ids = summonsFirst ? [...wolves, thorin] : [thorin, ...wolves];
      ok(await act(gm, "group:condition", { ids, name: "concentração", on: false }));
      assert.deepEqual(find(thorin).conditions, []);
      assert.ok(!wolves.some(exists), "os invocados de concentração somem");
    }
  });
});

describe("group:hidden", () => {
  it("só o mestre e só mobs e NPCs; aliado na lista recusa todos", async () => {
    const { gm, ana } = await table();
    const thorin = await ally(ana, "Thorin");
    const [goblin] = await mobsAt(gm, [[1, 1]]);
    const before = state();
    errorOf(await act(gm, "group:hidden", { ids: [goblin, thorin], hidden: true }));
    errorOf(await act(ana, "group:hidden", { ids: [goblin], hidden: true }));
    errorOf(await act(gm, "group:hidden", { ids: [goblin], hidden: 1 as unknown as boolean }));
    assert.equal(state(), before);
    ok(await act(gm, "group:hidden", { ids: [goblin], hidden: true }));
    assert.equal(find(goblin).hidden, true);
    ok(await act(gm, "group:hidden", { ids: [goblin], hidden: false }));
    assert.equal(find(goblin).hidden, undefined);
  });

  it("ocultar quem está na vez junto com os próximos não começa o turno de quem vai sumir", async () => {
    const { gm } = await table();
    const [first, second, third] = await mobsAt(gm, [
      [1, 1],
      [2, 1],
      [3, 1],
    ]);
    for (const [index, id] of [first, second, third].entries()) ok(await act(gm, "init:set", { id, value: 20 - index }));
    ok(await act(gm, "condition:add", { id: second, name: "Cego", rounds: 3 }));
    ok(await act(gm, "combat:start", {}));
    ok(await act(gm, "group:hidden", { ids: [first, second], hidden: true }));
    assert.equal(find(second).conditions[0].rounds, 3);
    assert.deepEqual(battle().combat.order, [third]);
  });
});

describe("group:remove e group:restore", () => {
  /** Ordem: Orc (summoner) → Goblin → lobos → Ogro; a vez é do Goblin. */
  async function fight() {
    const { gm, ana } = await table();
    const [orc, goblin, ogre] = await mobsAt(gm, [
      [1, 1],
      [3, 1],
      [5, 1],
    ]);
    const wolves = await summons(gm, orc, 2, true);
    const thorin = await ally(ana, "Thorin");
    const values: [string, number][] = [
      [orc, 20],
      [goblin, 18],
      [wolves[0], 16],
      [wolves[1], 14],
      [ogre, 12],
      [thorin, 10],
    ];
    for (const [id, value] of values) ok(await act(gm, "init:set", { id, value }));
    ok(await act(gm, "combat:start", {}));
    return { gm, ana, orc, goblin, ogre, wolves, thorin };
  }
  const snapshot = () => ({
    mobs: battle().mobs.map((combatant) => combatant.id),
    order: [...battle().combat.order],
    turn: battle().combat.order[battle().combat.turnIndex],
    round: battle().combat.round,
  });

  it("remove e desfaz tudo no mesmo lugar, com invocador e invocados na lista", async () => {
    for (const turns of [0, 1, 2, 4]) {
      const { gm, orc, goblin, wolves } = await fight();
      for (let turn = 0; turn < turns; turn++) ok(await act(gm, "combat:next", {}));
      const before = snapshot();
      const ids = [orc, wolves[1], goblin];
      ok(await act(gm, "group:remove", { ids }));
      for (const id of [...ids, ...wolves]) assert.ok(!exists(id), "saiu da batalha");
      assert.equal(ctx.server.store.removedMobs.size, 4, "cada um uma vez só");
      idsOf(await act(gm, "group:restore", { ids }));
      assert.deepEqual(snapshot(), before, `depois de ${turns} turnos`);
      for (const id of wolves) assert.equal(find(id).summonConcentration, true);
      await act(gm, "battle:clear", { keepTemplates: false });
      game().allies = [];
      ctx.server.store.players.clear();
    }
  });

  it("o último da ordem na vez: a rodada vira e o desfazer volta", async () => {
    const { gm, ogre, goblin, thorin } = await fight();
    ok(await act(gm, "ally:remove", { id: thorin }));
    for (let turn = 0; turn < 4; turn++) ok(await act(gm, "combat:next", {}));
    const before = snapshot();
    assert.equal(before.turn, ogre);
    ok(await act(gm, "group:remove", { ids: [goblin, ogre] }));
    assert.equal(snapshot().round, before.round + 1);
    idsOf(await act(gm, "group:restore", { ids: [goblin, ogre] }));
    assert.deepEqual(snapshot(), before);
  });

  it("recusa inteiro: aliado na lista, jogador, ou um que não dá mais para desfazer", async () => {
    const { gm, ana, orc, goblin, thorin } = await fight();
    const before = state();
    errorOf(await act(gm, "group:remove", { ids: [orc, thorin] }));
    errorOf(await act(ana, "group:remove", { ids: [orc] }));
    assert.equal(state(), before);
    assert.equal(ctx.server.store.removedMobs.size, 0);
    ok(await act(gm, "group:remove", { ids: [goblin] }));
    errorOf(await act(ana, "group:restore", { ids: [goblin] }));
    errorOf(await act(gm, "group:restore", { ids: [goblin, orc] }));
    assert.ok(!exists(goblin));
  });
});

describe("group:move", () => {
  async function party() {
    const seats = await table();
    const thorin = await ally(seats.ana, "Thorin");
    const wolves = await summons(seats.ana, thorin, 2);
    const ids = [thorin, ...wolves];
    await place(seats.gm, thorin, 2, 2);
    await place(seats.gm, wolves[0], 3, 2);
    await place(seats.gm, wolves[1], 2, 3);
    return { ...seats, thorin, wolves, ids };
  }

  it("o líder vai para o destino e os outros mantêm a formação, sem o grupo bater nele mesmo", async () => {
    const { ana, thorin, wolves, ids } = await party();
    ok(await act(ana, "group:move", { leaderId: thorin, ids, pos: { col: 3, row: 2 } }));
    assert.deepEqual([thorin, ...wolves].map(posOf), [
      { col: 3, row: 2 },
      { col: 4, row: 2 },
      { col: 3, row: 3 },
    ]);
    ok(await act(ana, "group:move", { leaderId: thorin, ids, pos: null }));
    assert.deepEqual(ids.map(posOf), [null, null, null]);
  });

  for (const grid of ["hexRows", "hexCols"] satisfies GridKind[]) {
    it(`mantém a forma no ${grid}, saindo de linha par e chegando em ímpar`, async () => {
      const { gm, ana, thorin, ids } = await party();
      ok(await act(gm, "battle:grid", { grid }));
      const large = await ally(gm, "Urso", "large");
      await place(gm, large, 6, 3);
      const group = [...ids, large];
      const before = formation(thorin, group);
      for (const pos of [
        { col: 9, row: 7 },
        { col: 4, row: 4 },
        { col: 5, row: 9 },
      ]) {
        ok(await act(gm, "group:move", { leaderId: thorin, ids: group, pos }));
        assert.deepEqual(posOf(thorin), pos);
        assert.deepEqual(formation(thorin, group), before);
      }
      errorOf(await act(ana, "group:move", { leaderId: thorin, ids: group, pos: { col: 1, row: 1 } }));
    });
  }

  it("quem não cabe (ocupado), inclusive o líder, vai para a casa livre mais perto", async () => {
    const { gm, ana, thorin, wolves, ids } = await party();
    await mobsAt(gm, [
      [10, 10],
      [11, 10],
    ]);
    ok(await act(ana, "group:move", { leaderId: thorin, ids, pos: { col: 10, row: 10 } }));
    assert.deepEqual(posOf(wolves[1]), { col: 10, row: 11 }, "quem cabe fica na formação");
    for (const id of [thorin, wolves[0]]) assert.ok(Math.abs(posOf(id)!.col - 10) <= 2 && Math.abs(posOf(id)!.row - 10) <= 2);
    assertNoOverlap();
  });

  it("com moldura, ninguém sai dela, nem grande nem miúdo", async () => {
    const { gm, thorin, ids } = await party();
    const large = await ally(gm, "Urso", "large");
    const tiny = await ally(gm, "Fada", "tiny");
    await place(gm, large, 4, 4);
    await place(gm, tiny, 6, 2);
    ok(await act(gm, "battle:grid", { frame: { cols: 12, rows: 10, style: "wood" } }));
    const group = [...ids, large, tiny];
    for (const pos of [
      { col: 11, row: 9 },
      { col: 500, row: -500 },
    ]) {
      ok(await act(gm, "group:move", { leaderId: thorin, ids: group, pos }));
      for (const id of group) {
        const { pos: now, size } = find(id);
        for (const cell of geometryOf(undefined).footprint(now!, size))
          assert.ok(cell.col >= 0 && cell.row >= 0 && cell.col < 12 && cell.row < 10, `${find(id).name} fora da moldura`);
      }
      assertNoOverlap();
    }
  });

  it("sem lugar livre, recusa o movimento inteiro", async () => {
    const { gm } = await table();
    ok(await act(gm, "battle:grid", { frame: { cols: 4, rows: 4, style: "wood" } }));
    const giant = await mob(gm, "Titã", "gargantuan");
    await place(gm, giant, 0, 0);
    const [first, second] = [await mob(gm, "A"), await mob(gm, "B")];
    const before = state();
    errorOf(await act(gm, "group:move", { leaderId: first, ids: [first, second], pos: { col: 1, row: 1 } }));
    assert.equal(state(), before);
  });

  /** Onde o grupo do jogador vai parar com (ou sem) um mob no caminho. */
  async function landing(setup: "none" | "hidden" | "fog" | "seen") {
    const { gm, ana, thorin, ids } = await party();
    if (setup !== "none") {
      const [orc] = await mobsAt(gm, [[20, 20]]);
      if (setup === "hidden") ok(await act(gm, "combatant:setHidden", { id: orc, hidden: true }));
    }
    if (setup === "fog") ok(await act(gm, "fog:set", { enabled: true }));
    const res = await act(ana, "group:move", { leaderId: thorin, ids, pos: { col: 20, row: 20 } });
    ok(res);
    const result = { res, positions: ids.map(posOf) };
    await act(gm, "battle:clear", { keepTemplates: false });
    await act(gm, "fog:set", { enabled: false });
    game().allies = [];
    ctx.server.store.players.clear();
    return result;
  }

  it("para o jogador, oculto e coberto pela névoa não ocupam lugar (não se denunciam)", async () => {
    const clean = await landing("none");
    assert.deepEqual(await landing("hidden"), clean);
    assert.deepEqual(await landing("fog"), clean);
    assert.notDeepEqual((await landing("seen")).positions, clean.positions);
  });

  it("a recusa por falta de lugar também não conta quem o jogador não vê", async () => {
    const { gm, ana, thorin, ids } = await party();
    ok(await act(gm, "battle:grid", { frame: { cols: 8, rows: 8, style: "wood" } }));
    const giant = await mob(gm, "Titã", "gargantuan");
    await place(gm, giant, 4, 4);
    ok(await act(gm, "combatant:setHidden", { id: giant, hidden: true }));
    ok(await act(ana, "group:move", { leaderId: thorin, ids, pos: { col: 5, row: 5 } }));
    assert.deepEqual(posOf(thorin), { col: 5, row: 5 });
  });

  it("um token sem permissão, líder fora da lista ou posição inválida: ninguém anda", async () => {
    const { gm, ana, thorin, ids } = await party();
    const [orc] = await mobsAt(gm, [[9, 9]]);
    const before = state();
    errorOf(await act(ana, "group:move", { leaderId: thorin, ids: [...ids, orc], pos: { col: 5, row: 5 } }));
    errorOf(await act(gm, "group:move", { leaderId: orc, ids, pos: { col: 5, row: 5 } }));
    errorOf(await act(gm, "group:move", { leaderId: thorin, ids, pos: { col: 1.5, row: 5 } }));
    assert.equal(state(), before);
  });

  it("pausa e Movimento só na sua vez valem para o jogador", async () => {
    const { gm, ana, thorin, ids } = await party();
    const [orc] = await mobsAt(gm, [[9, 9]]);
    ok(await act(gm, "pause:set", { paused: true }));
    errorOf(await act(ana, "group:move", { leaderId: thorin, ids, pos: { col: 5, row: 5 } }));
    ok(await act(gm, "pause:set", { paused: false }));
    ok(await act(gm, "rules:set", { moveOnTurn: true }));
    ok(await act(gm, "init:set", { id: orc, value: 20 }));
    ok(await act(gm, "init:set", { id: thorin, value: 10 }));
    ok(await act(gm, "combat:start", {}));
    errorOf(await act(ana, "group:move", { leaderId: thorin, ids, pos: { col: 5, row: 5 } }));
    assert.deepEqual(posOf(thorin), { col: 2, row: 2 });
    ok(await act(gm, "combat:next", {}));
    ok(await act(ana, "group:move", { leaderId: thorin, ids, pos: { col: 5, row: 5 } }));
    // Só quem está na vez soma o andado, em linha reta.
    assert.equal(find(thorin).walked, 3);
    assert.deepEqual(
      ids.slice(1).map((id) => find(id).walked),
      [undefined, undefined],
    );
  });

  it("quem estava fora do mapa chega junto do líder, sem somar andado", async () => {
    const { gm, ana, thorin, ids } = await party();
    const [pixie] = await summons(ana, thorin, 1);
    ok(await act(ana, "token:move", { id: pixie, pos: null }));
    const group = [...ids, pixie];
    ok(await act(gm, "group:move", { leaderId: thorin, ids: group, pos: { col: 10, row: 10 } }));
    assert.ok(Math.abs(posOf(pixie)!.col - 10) <= 2 && Math.abs(posOf(pixie)!.row - 10) <= 2);
    assertNoOverlap();
    // Líder fora do mapa: todos vão para perto do destino.
    ok(await act(ana, "token:move", { id: thorin, pos: null }));
    ok(await act(gm, "group:move", { leaderId: thorin, ids: group, pos: { col: 20, row: 20 } }));
    assert.deepEqual(posOf(thorin), { col: 20, row: 20 });
    for (const id of group) assert.ok(Math.abs(posOf(id)!.col - 20) <= 2 && Math.abs(posOf(id)!.row - 20) <= 2);
    assertNoOverlap();
  });

  const fire = (col: number, row: number): Area => ({ kind: "cube", origin: { col, row }, angle: 0, feet: 10 });
  const hazards = () => (battle().combat.hazards ?? []).map((hazard) => find(hazard.combatantId).name).sort();

  it("cada um que entra num efeito com dano recebe aviso; a área que anda com o grupo não avisa quem já estava nela", async () => {
    const { gm, ana, thorin, wolves, ids } = await party();
    ok(await act(gm, "init:set", { id: thorin, value: 10 }));
    ok(await act(gm, "combat:start", {}));
    // Aura do Thorin cobrindo o grupo, e uma parede de fogo no caminho do primeiro lobo.
    const [aura] = idsOf(
      await act(ana, "effect:add", { name: "Aura", preset: "fire", area: fire(3, 3), casterId: thorin, follow: true, damage: { dice: "1d6", type: "" } }),
    );
    ok(
      await act(gm, "effect:add", {
        name: "Muralha",
        preset: "fire",
        area: { kind: "cube", origin: { col: 8, row: 2.5 }, angle: 0, feet: 5 },
        damage: { dice: "1d6", type: "" },
      }),
    );
    ok(await act(ana, "group:move", { leaderId: thorin, ids, pos: { col: 12, row: 2 } }));
    assert.deepEqual(posOf(wolves[1]), { col: 12, row: 3 });
    assert.equal(battle().storeys[0].effects.find((effect) => effect.id === aura)!.area.origin.col, 13);
    assert.deepEqual(hazards(), [find(thorin).name, find(wolves[0]).name].sort());
  });

  it("direct (Ctrl ao soltar): não soma o andado e o aviso vale só para a casa de chegada", async () => {
    const { gm, ana, thorin, wolves, ids } = await party();
    ok(await act(gm, "init:set", { id: thorin, value: 10 }));
    ok(await act(gm, "combat:start", {}));
    // Uma coluna de fogo no meio do caminho e outra onde o segundo lobo chega.
    for (const origin of [
      { col: 8, row: 2.5 },
      { col: 12, row: 3.5 },
    ])
      ok(
        await act(gm, "effect:add", {
          name: "Muralha",
          preset: "fire",
          area: { kind: "cube", origin, angle: 0, feet: 5 },
          damage: { dice: "1d6", type: "" },
        }),
      );
    ok(await act(ana, "group:move", { leaderId: thorin, ids, pos: { col: 12, row: 2 }, direct: true }));
    assert.deepEqual(posOf(wolves[1]), { col: 12, row: 3 });
    assert.equal(find(thorin).walked, undefined);
    assert.deepEqual(hazards(), [find(wolves[1]).name]);
  });

  it("direct que não é sim ou não: recusa e ninguém anda", async () => {
    const { gm, thorin, ids } = await party();
    const before = state();
    const payload = { leaderId: thorin, ids, pos: { col: 5, row: 5 }, direct: "sim" };
    errorOf(await act(gm, "group:move", payload as unknown as ActionPayloads["group:move"]));
    assert.equal(state(), before);
  });
});
