import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { geometryOf, LIMITS, type ActionName, type ActionPayloads, type GameState, type KitArea, type KitFile } from "@rpg/shared";
import { act, join, stateWhere, useServer, type Client } from "./helpers";

// B-89 (docs/design/biblioteca-de-cenas.md): conjuntos prontos.
const { ctx, client } = useServer();
const store = () => ctx.server.store;
const game = () => store().game;
const battle = () => game().battle;

async function ok<Name extends ActionName>(socket: Client, name: Name, payload: ActionPayloads[Name]): Promise<string> {
  const answer = await act(socket, name, payload);
  assert.ok(answer.ok, answer.ok ? "" : `${name}: ${answer.error}`);
  return answer.ids?.[0] ?? "";
}

async function errorOf<Name extends ActionName>(socket: Client, name: Name, payload: ActionPayloads[Name]): Promise<string> {
  const answer = await act(socket, name, payload);
  assert.ok(!answer.ok, "deveria recusar");
  return answer.error;
}

async function mobAt(gm: Client, name: string, col: number, row: number): Promise<string> {
  const id = await ok(gm, "mob:add", { name, hpMax: 7, dexMod: 2 });
  await ok(gm, "token:move", { id, pos: { col, row } });
  return id;
}

/** Casas 0 a 9 nos dois sentidos; a casa do meio é a (5, 5). */
const AREA: KitArea = { from: { col: 0, row: 0 }, to: { col: 10, row: 10 } };
const pieces = (id: string) => (game().kits.find((kit) => kit.id === id) ?? assert.fail("sem o conjunto")).pieces;

/** Cena sem o que muda sozinho, para comparar antes e depois. */
const scene = (): GameState["battle"] => structuredClone(battle());

/** Um acampamento: goblin, fogueira, baú, casa de parede com arandela, ponte, escada, navio, casa e efeito. */
async function camp() {
  const gm = await client();
  await join(gm, "Mestre");
  const goblin = await mobAt(gm, "Goblin", 3, 4);
  const wall = await ok(gm, "wall:add", { from: { col: 1, row: 1 }, to: { col: 6, row: 1 } });
  const sconce = await ok(gm, "maptorch:add", { col: 3, row: 1.12, style: "sconce", facing: 90 });
  const prop = await ok(gm, "prop:add", { kind: "barrel", col: 5.5, row: 5.5 });
  const chest = await ok(gm, "chest:add", { col: 7, row: 7, style: "wood" });
  const effect = await ok(gm, "effect:add", {
    name: "Fogueira",
    preset: "fire",
    color: "#ff8800",
    area: { kind: "cube", origin: { col: 4, row: 6 }, feet: 10, angle: 0 },
    casterId: goblin,
    rounds: null,
    concentration: false,
  });
  await ok(gm, "bridge:add", { from: { x: 2, y: 8 }, to: { x: 6, y: 8 }, width: 2, kind: "plank" });
  return { gm, goblin, wall, sconce, prop, chest, effect };
}

describe("guardar um conjunto", () => {
  it("leva o que está inteiro na área, com a criatura nova em folha, e não muda a cena", async () => {
    const { gm, goblin } = await camp();
    await mobAt(gm, "Longe", 20, 20);
    await ok(gm, "wall:add", { from: { col: 8, row: 3 }, to: { col: 14, row: 3 } });
    await ok(gm, "hp:change", { id: goblin, delta: -5 });
    const before = scene();
    const kit = pieces(await ok(gm, "kit:save", { name: "Acampamento", area: AREA }));
    assert.deepEqual(
      kit.mobs.map(({ name, hp, pos }) => [name, hp, pos]),
      [["Goblin", 7, { col: 3, row: 4 }]],
    );
    // a parede que sai da área fica de fora
    assert.deepEqual(
      [kit.walls, kit.torches, kit.props, kit.chests, kit.effects, kit.bridges].map((list) => list.length),
      [1, 1, 1, 1, 1, 1],
    );
    assert.equal(kit.effects[0].casterId, kit.mobs[0].id);
    assert.deepEqual(scene(), before);
  });

  it("o baú leva o loot inteiro: CA, peso, preço e origem (B-100)", async () => {
    const { gm, chest } = await camp();
    const shield = { kind: "item", name: "Escudo", qty: 1, source: "srd:shield", ac: "+2", weight: 6, price: { amount: 10, coin: "gp" } } as const;
    await ok(gm, "chest:update", { id: chest, name: "Arsenal", style: "wood", locked: false, hidden: false, loot: [shield] });
    const id = await ok(gm, "kit:save", { name: "Com baú", area: AREA });
    await ok(gm, "kit:place", { id, at: { col: 25, row: 15 } });
    const [{ id: _id, ...placed }] = battle().storeys[0].chests[1].loot;
    assert.deepEqual(placed, shield);
  });

  it("o que foi desmarcado fica de fora, e o que depende dele também", async () => {
    const { gm, goblin, wall } = await camp();
    const kit = pieces(await ok(gm, "kit:save", { name: "Sem parede", area: AREA, without: [goblin, wall] }));
    assert.deepEqual(
      [kit.mobs, kit.effects, kit.walls, kit.torches].map((list) => list.length),
      [0, 0, 0, 0],
    );
    assert.equal(kit.props.length, 1);
  });

  it("invocação e efeito de jogador não entram", async () => {
    const { gm, goblin } = await camp();
    const ana = await client("10.89.0.1");
    await join(ana, "Ana");
    const hero = await ok(ana, "ally:create", { name: "Lia", hpMax: 10, dexMod: 1 });
    await ok(gm, "token:move", { id: hero, pos: { col: 6, row: 6 } });
    const area = { kind: "cube", origin: { col: 5, row: 5 }, feet: 10, angle: 0 } as const;
    await ok(ana, "effect:add", { name: "Teia", preset: "web", color: "#ffffff", area, casterId: hero, rounds: null, concentration: false });
    // sem conjurador, só o dono diz que é do jogador
    battle().storeys[0].effects[1].casterId = null;
    await ok(gm, "summon:add", { summonerId: goblin, name: "Lobo", hpMax: 5, dexMod: 1, qty: 1 });
    const kit = pieces(await ok(gm, "kit:save", { name: "Acampamento", area: AREA }));
    assert.deepEqual([kit.mobs.map(({ name }) => name), kit.effects.map(({ name }) => name)], [["Goblin"], ["Fogueira"]]);
  });

  it("recusa área vazia ou inválida, nome vazio ou repetido e o limite; renomeia e apaga", async () => {
    const { gm } = await camp();
    const id = await ok(gm, "kit:save", { name: "Acampamento", area: AREA });
    const far = { from: { col: 50, row: 50 }, to: { col: 60, row: 60 } };
    assert.match(await errorOf(gm, "kit:save", { name: "Nada", area: far }), /nada para guardar/);
    assert.match(await errorOf(gm, "kit:save", { name: "X", area: { from: { col: NaN, row: 0 }, to: far.to } }), /Área inválida/);
    assert.match(await errorOf(gm, "kit:save", { name: "  ", area: AREA }), /nome ao conjunto/);
    assert.match(await errorOf(gm, "kit:save", { name: "acampamento", area: AREA }), /Já existe/);
    await ok(gm, "kit:rename", { id, name: "Covil" });
    assert.equal(game().kits[0].name, "Covil");
    const [kit] = game().kits;
    game().kits = Array.from({ length: LIMITS.kits }, (_, index) => ({ ...kit, id: `kit-${index}`, name: `Conjunto ${index}` }));
    assert.match(await errorOf(gm, "kit:save", { name: "Mais um", area: AREA }), /Limite de 40 conjuntos/);
    await ok(gm, "kit:remove", { id: "kit-3" });
    assert.equal(game().kits.length, LIMITS.kits - 1);
  });
});

describe("pôr um conjunto", () => {
  it("tudo anda junto, com ids novos, e o conjunto continua igual para pôr de novo", async () => {
    const { gm } = await camp();
    const id = await ok(gm, "kit:save", { name: "Acampamento", area: AREA });
    const kitBefore = structuredClone(pieces(id));
    // da casa (5, 5) para a (25, 15): 20 à direita e 10 para baixo
    await ok(gm, "kit:place", { id, at: { col: 25, row: 15 } });
    const { mobs } = battle();
    const { walls, torches, props, chests, effects, bridges } = battle().storeys[0];
    assert.deepEqual(mobs[1].pos, { col: 23, row: 14 });
    assert.deepEqual(
      [walls[1].from, walls[1].to],
      [
        { col: 21, row: 11 },
        { col: 26, row: 11 },
      ],
    );
    assert.deepEqual([torches[1].col, torches[1].row, props[1].col, props[1].row], [23, 11.12, 25.5, 15.5]);
    assert.deepEqual([chests[1].col, chests[1].row, effects[1].area.origin], [27, 17, { col: 24, row: 16 }]);
    assert.deepEqual(bridges[1].to, { x: 26, y: 18 });
    assert.equal(effects[1].casterId, mobs[1].id);
    const all = [mobs, walls, torches, props, chests, effects, bridges].flatMap((list) => list.map((piece) => piece.id));
    assert.equal(new Set(all).size, all.length);
    await ok(gm, "kit:place", { id, at: { col: 45, row: 15 } });
    assert.deepEqual(pieces(id), kitBefore);
  });

  it("criatura em casa ocupada vai para a livre mais perto, e nome repetido vira o próximo número", async () => {
    const { gm } = await camp();
    const templateId = await ok(gm, "template:upsert", { name: "Orc", hpMax: 15, dexMod: 1 });
    const orc = await ok(gm, "mob:addFromTemplate", { templateId, qty: 1 });
    await ok(gm, "token:move", { id: orc, pos: { col: 6, row: 4 } });
    const id = await ok(gm, "kit:save", { name: "Acampamento", area: AREA });
    const blocker = await mobAt(gm, "Pedra", 23, 14);
    await ok(gm, "kit:place", { id, at: { col: 25, row: 15 } });
    const placed = battle()
      .mobs.filter((mob) => mob.id !== blocker)
      .slice(2);
    assert.deepEqual(
      placed.map(({ name }) => name),
      ["Goblin 2", "Orc 2"],
    );
    const [goblin] = placed;
    assert.ok(goblin.pos);
    assert.notDeepEqual(goblin.pos, { col: 23, row: 14 });
    assert.ok(Math.max(Math.abs(goblin.pos.col - 23), Math.abs(goblin.pos.row - 14)) === 1);
    // o bestiário continua a numeração
    await ok(gm, "mob:addFromTemplate", { templateId, qty: 1 });
    assert.equal(battle().mobs.at(-1)?.name, "Orc 3");
  });

  it("recusado, nada entra: fora da moldura, em cima de parede ou de baú, e limite da cena", async () => {
    const { gm } = await camp();
    const id = await ok(gm, "kit:save", { name: "Acampamento", area: AREA });
    const refused = async (at: { col: number; row: number }, reason: RegExp) => {
      const before = scene();
      assert.match(await errorOf(gm, "kit:place", { id, at }), reason);
      assert.deepEqual(scene(), before);
    };
    await refused({ col: 5, row: 5 }, /baú nessa casa/);
    // a parede nova passa pelo barril, que cairia em (25,5; 15,5)
    const wall = await ok(gm, "wall:add", { from: { col: 25.5, row: 13 }, to: { col: 25.5, row: 18 } });
    await refused({ col: 25, row: 15 }, /tem uma parede/);
    await ok(gm, "wall:remove", { id: wall });
    battle().storeys[0].map.frame = { cols: 30, rows: 30, style: "wood" };
    await refused({ col: 29, row: 15 }, /Fora da moldura/);
    delete battle().storeys[0].map.frame;
    await refused({ col: LIMITS.gridCoord, row: 15 }, /Posição inválida/);
    const [chest] = battle().storeys[0].chests;
    battle().storeys[0].chests = Array.from({ length: LIMITS.chests }, (_, index) => ({ ...chest, id: `bau-${index}`, col: index, row: 60 }));
    await refused({ col: 25, row: 15 }, /Limite de 40 baús/);
    battle().storeys[0].map.grid = "hexRows";
    await refused({ col: 25, row: 15 }, /outro tipo de grid/);
  });

  it("no hex, as peças guardam a mesma distância entre si em linha par e ímpar", async () => {
    const gm = await client();
    await join(gm, "Mestre");
    battle().storeys[0].map.grid = "hexRows";
    await mobAt(gm, "A", 3, 4);
    await mobAt(gm, "B", 3, 5);
    await ok(gm, "chest:add", { col: 4, row: 4, style: "wood" });
    const id = await ok(gm, "kit:save", { name: "Hex", area: { from: { col: 0, row: 0 }, to: { col: 9, row: 8 } } });
    const { anchor } = game().kits[0];
    // uma linha para baixo: a paridade troca
    await ok(gm, "kit:place", { id, at: { col: anchor.col + 10, row: anchor.row + 1 } });
    const [a, b, a2, b2] = battle().mobs.map(({ pos }) => pos ?? assert.fail("fora do mapa"));
    const hex = geometryOf("hexRows");
    const step = (from: typeof a, to: typeof a) =>
      [hex.center(to).x - hex.center(from).x, hex.center(to).y - hex.center(from).y].map((value) => value.toFixed(3));
    assert.deepEqual(step(a2, b2), step(a, b));
    assert.deepEqual(step(a2, battle().storeys[0].chests[1]), step(a, battle().storeys[0].chests[0]));
  });
});

describe("desfazer um conjunto", () => {
  it("tira tudo o que entrou, mesmo em combate, e nada do que já estava", async () => {
    const { gm, goblin } = await camp();
    const id = await ok(gm, "kit:save", { name: "Acampamento", area: AREA });
    await ok(gm, "init:set", { id: goblin, value: 12 });
    await ok(gm, "combat:start", {});
    const before = scene();
    const placementId = await ok(gm, "kit:place", { id, at: { col: 25, row: 15 } });
    await ok(gm, "init:set", { id: battle().mobs[1].id, value: 20 });
    // o mestre já apagou uma peça: o resto sai do mesmo jeito
    await ok(gm, "prop:remove", { ids: [battle().storeys[0].props[1].id] });
    await ok(gm, "kit:undo", { placementId });
    assert.deepEqual({ ...scene(), combat: null }, { ...before, combat: null });
    assert.deepEqual(battle().combat.order, [goblin]);
    assert.match(await errorOf(gm, "kit:undo", { placementId }), /Não dá mais para desfazer/);
  });

  it("depois de trocar de cena não vale mais", async () => {
    const { gm } = await camp();
    const id = await ok(gm, "kit:save", { name: "Acampamento", area: AREA });
    const placementId = await ok(gm, "kit:place", { id, at: { col: 25, row: 15 } });
    await ok(gm, "scene:switch", { id: await ok(gm, "scene:add", { name: "Outra" }) });
    assert.match(await errorOf(gm, "kit:undo", { placementId }), /Não dá mais para desfazer/);
  });
});

describe("conjunto em arquivo e quem vê", () => {
  async function download(socket: Client, id: string): Promise<KitFile> {
    const answer = await socket.timeout(2000).emitWithAck("kit:export", id);
    assert.ok(answer.ok, answer.ok ? "" : answer.error);
    return structuredClone(answer.file);
  }

  it("baixar e abrir devolve as mesmas peças, com nome livre", async () => {
    const { gm } = await camp();
    const id = await ok(gm, "kit:save", { name: "Acampamento", area: AREA });
    const file = await download(gm, id);
    const copy = await ok(gm, "kit:import", { file });
    assert.deepEqual(
      game().kits.map(({ name }) => name),
      ["Acampamento", "Acampamento (2)"],
    );
    await ok(gm, "kit:place", { id: copy, at: { col: 25, row: 15 } });
    assert.deepEqual([battle().mobs[1].pos, battle().storeys[0].walls.length, battle().storeys[0].torches.length], [{ col: 23, row: 14 }, 2, 2]);
  });

  it("arquivo errado, de versão nova ou mexido é recusado inteiro", async () => {
    const { gm } = await camp();
    const file = await download(gm, await ok(gm, "kit:save", { name: "Acampamento", area: AREA }));
    const sceneFile = await gm.timeout(2000).emitWithAck("scene:export", game().sceneId);
    assert.ok(sceneFile.ok);
    const broken = { ...file, pieces: { ...file.pieces, props: [{ ...file.pieces.props[0], kind: "nave" }] } };
    for (const [wrong, reason] of [
      [sceneFile.file, /não é um conjunto/],
      [{ ...file, format: 2 }, /versão mais nova/],
      [{ ...file, anchor: { col: 0.5, row: 0 } }, /Arquivo inválido|inválida|inteiro/],
      [broken, /Objeto inválido/],
      [{ ...file, pieces: { mobs: [] } }, /nenhuma peça/],
    ] as const)
      assert.match(await errorOf(gm, "kit:import", { file: wrong }), reason);
    assert.equal(game().kits.length, 1);
    assert.match(await errorOf(gm, "scene:import", { file }), /não é uma cena/);
  });

  it("só o mestre mexe e vê; o estado dele leva só o resumo", async () => {
    const { gm } = await camp();
    const ana = await client("10.89.0.1");
    await join(ana, "Ana");
    const arrives = stateWhere(gm, (state) => state.kits.length === 1);
    const id = await ok(gm, "kit:save", { name: "Emboscada", area: AREA });
    const seen = await arrives;
    assert.deepEqual(seen.kits, [{ id, name: "Emboscada", grid: "square", creatures: 1, things: 6 }]);
    const denied = /permissão|mestre/;
    assert.match(await errorOf(ana, "kit:save", { name: "X", area: AREA }), denied);
    assert.match(await errorOf(ana, "kit:rename", { id, name: "X" }), denied);
    assert.match(await errorOf(ana, "kit:remove", { id }), denied);
    assert.match(await errorOf(ana, "kit:place", { id, at: { col: 25, row: 15 } }), denied);
    assert.match(await errorOf(ana, "kit:undo", { placementId: "x" }), denied);
    assert.match(await errorOf(ana, "kit:import", { file: {} }), denied);
    assert.equal((await ana.timeout(2000).emitWithAck("kit:export", id)).ok, false);
    const playerArrives = stateWhere(ana, (state) => state.log.length > 0);
    await ok(gm, "chat:send", { text: "oi" });
    const playerState = await playerArrives;
    assert.deepEqual(playerState.kits, []);
    assert.ok(!JSON.stringify(playerState).includes("Emboscada"));
  });
});
