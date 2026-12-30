import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  LIMITS,
  stairEndCell,
  type ActionName,
  type ActionPayloads,
  type ActionResult,
  type Area,
  type ClientState,
  type Combatant,
  type Stair,
  type StoreyTaken,
} from "@rpg/shared";
import { exportSession, parseSession } from "../src/session-file";
import type { ServerPlayer } from "../src/store";
import { viewFor } from "../src/view";
import { act, join, useServer, type Client } from "./helpers";

// B-88, fase 2, tarefa 3: ir de um andar a outro, levado pelo mestre ou pela escada.
const { ctx, client } = useServer();
const store = () => ctx.server.store;
const battle = () => store().game.battle;

const STAIRS: Omit<Stair, "id"> = {
  shape: "path",
  points: [
    { x: 5.5, y: 5.5 },
    { x: 8.5, y: 5.5 },
  ],
  width: 1,
  material: "stone",
  exit: "down",
};
const NO_WAY = "Essa escada não leva a outro andar.";
const NO_PERMISSION = "Sem permissão para essa ação.";
const sphere = (col: number, row: number, feet = 10): Area => ({ kind: "sphere", origin: { col, row }, angle: 0, feet });

async function done<Name extends ActionName>(socket: Client, name: Name, payload: ActionPayloads[Name]): Promise<string[]> {
  const result: ActionResult = await act(socket, name, payload);
  assert.ok(result.ok, `${name}: ${result.ok ? "" : result.error}`);
  return result.ids ?? [];
}

async function refused<Name extends ActionName>(socket: Client, name: Name, payload: ActionPayloads[Name], error: string) {
  const before = structuredClone(store().game);
  const result = await act(socket, name, payload);
  assert.equal(result.ok ? "aceitou" : result.error, error);
  assert.deepEqual(store().game, before, "a recusa não muda nada");
}

const seat = (name: string): ServerPlayer => [...store().players.values()].find((player) => player.name === name) ?? assert.fail(name);
const viewOf = (name: string): ClientState => viewFor(store(), seat(name), { port: 0, addresses: [], gmKey: "" });
const piece = (id: string): Combatant => [...store().game.allies, ...battle().mobs, ...battle().npcs].find((one) => one.id === id) ?? assert.fail(id);
const place = (id: string) => ({ storeyId: piece(id).storeyId, ...piece(id).pos });
const storeyAt = (id: string) => battle().storeys.find((storey) => storey.id === id) ?? assert.fail(id);

/** Mestre no térreo; Thorin, da Ana, e Lia, da Bia, no térreo; porão vazio, embaixo; escada em Thorin, sem destino. */
async function tavern() {
  const gm = await client();
  await join(gm, "Mestre");
  const ana = await client("10.88.3.1");
  await join(ana, "Ana");
  const bia = await client("10.88.3.2");
  await join(bia, "Bia");
  const hall = battle().storeys[0].id;
  const [cellar] = await done(gm, "storey:add", { name: "Porão" });
  await done(gm, "storey:move", { id: cellar, to: 0 });
  const [thorin] = await done(ana, "ally:create", { name: "Thorin", hpMax: 20, dexMod: 1 });
  const [lia] = await done(bia, "ally:create", { name: "Lia", hpMax: 15, dexMod: 2 });
  await done(gm, "token:move", { id: thorin, pos: { col: 5, row: 5 } });
  await done(gm, "token:move", { id: lia, pos: { col: 6, row: 5 } });
  const [stairs] = await done(gm, "stair:add", STAIRS);
  return { gm, ana, bia, hall, cellar, thorin, lia, stairs };
}

/** A mesma taverna com a escada ligada ao porão, na casa 8, 5, e liberada. */
async function openStairs() {
  const table = await tavern();
  await done(table.gm, "stair:link", { id: table.stairs, to: { storeyId: table.cellar, pos: { col: 8, row: 5 } }, open: true });
  return table;
}

describe("levar ao andar", () => {
  it("o grupo cai nas mesmas casas; a ocupada empurra para a livre mais perto, e quem é dono passa a ver o andar", async () => {
    const { gm, hall, cellar, thorin, lia } = await tavern();
    await done(gm, "storey:view", { id: cellar });
    const [rat] = await done(gm, "mob:add", { name: "Rato", hpMax: 2, dexMod: 2 });
    await done(gm, "token:move", { id: rat, pos: { col: 6, row: 5 } });
    await done(gm, "group:storey", { ids: [thorin, lia], storeyId: cellar });
    assert.deepEqual(place(thorin), { storeyId: cellar, col: 5, row: 5 });
    assert.equal(place(lia).storeyId, cellar);
    assert.notDeepEqual(piece(lia).pos, { col: 6, row: 5 });
    assert.notDeepEqual(piece(lia).pos, { col: 5, row: 5 });
    assert.equal(viewOf("Ana").storeys?.seen, cellar);
    // quem já está lá fica onde está
    await done(gm, "token:move", { id: thorin, pos: { col: 2, row: 2 } });
    await done(gm, "group:storey", { ids: [rat], storeyId: hall });
    await done(gm, "group:storey", { ids: [thorin, rat], storeyId: cellar });
    assert.deepEqual(place(thorin), { storeyId: cellar, col: 2, row: 2 });
    assert.deepEqual(place(rat), { storeyId: cellar, col: 6, row: 5 });
  });

  it("com a casa escolhida, o primeiro fica nela e os outros mantêm a formação em volta (B-104)", async () => {
    const { gm, hall, cellar, thorin, lia } = await tavern();
    await done(gm, "group:storey", { ids: [lia, thorin], storeyId: cellar, at: { col: 12, row: 9 } });
    assert.deepEqual(place(lia), { storeyId: cellar, col: 12, row: 9 });
    assert.deepEqual(place(thorin), { storeyId: cellar, col: 11, row: 9 });
    // de andares diferentes não há formação: o outro fica na livre mais perto
    await done(gm, "group:storey", { ids: [thorin], storeyId: hall, at: { col: 40, row: 40 } });
    const [attic] = await done(gm, "storey:add", { name: "Sótão" });
    await done(gm, "group:storey", { ids: [lia, thorin], storeyId: attic, at: { col: 3, row: 3 } });
    assert.deepEqual(place(lia), { storeyId: attic, col: 3, row: 3 });
    const { col = 99, row = 99 } = piece(thorin).pos ?? {};
    assert.ok(Math.max(Math.abs(col - 3), Math.abs(row - 3)) === 1, "encostado no primeiro");
    // casa inválida recusa sem levar ninguém
    const refusal = await act(gm, "group:storey", { ids: [lia], storeyId: hall, at: { col: 1.5, row: 0 } });
    assert.equal(refusal.ok, false);
    assert.equal(place(lia).storeyId, attic);
  });

  it("vai o grupo inteiro ou ninguém, e só o mestre leva", async () => {
    const { gm, ana, hall, cellar, thorin, lia } = await tavern();
    await refused(ana, "group:storey", { ids: [thorin], storeyId: cellar }, NO_PERMISSION);
    await refused(gm, "group:storey", { ids: [thorin], storeyId: "nada" }, "Andar não encontrado.");
    await refused(gm, "group:storey", { ids: [thorin, lia], storeyId: hall }, "O grupo já está nesse andar.");
    await done(gm, "token:move", { id: lia, pos: null });
    await refused(gm, "group:storey", { ids: [thorin, lia], storeyId: cellar }, "Lia está fora do mapa.");
    await done(gm, "token:move", { id: lia, pos: { col: 6, row: 5 } });
    storeyAt(cellar).map.frame = { cols: 1, rows: 1, style: "wood" };
    await refused(gm, "group:storey", { ids: [thorin, lia], storeyId: cellar }, "Não há lugar livre para o grupo.");
  });

  it("não dispara zona nem aviso de efeito", async () => {
    const { gm, cellar, thorin, lia } = await tavern();
    await done(gm, "storey:view", { id: cellar });
    await done(gm, "zone:put", { name: "Fosso", cells: [5, 5] });
    await done(gm, "effect:add", { name: "Brasas", preset: "fire", area: sphere(5.5, 5.5), damage: { dice: "1d6", type: "" } });
    await done(gm, "init:set", { id: lia, value: 15 });
    await done(gm, "combat:start", {});
    await done(gm, "group:storey", { ids: [thorin], storeyId: cellar });
    assert.deepEqual([store().zoneAlerts, battle().combat.hazards ?? []], [[], []]);
  });

  it("NPC encontrado volta a ser desconhecido, e o mob sai do visto por último", async () => {
    const { gm, ana, hall, cellar, thorin } = await tavern();
    await done(gm, "fog:set", { enabled: true });
    await done(gm, "fog:vision", { enabled: true });
    const [guard] = await done(gm, "npc:add", { name: "Guarda", hpMax: 9, dexMod: 0 });
    const [orc] = await done(gm, "mob:add", { name: "Orc", hpMax: 9, dexMod: 0 });
    await done(gm, "token:move", { id: guard, pos: { col: 5, row: 7 } });
    await done(gm, "token:move", { id: orc, pos: { col: 6, row: 7 } });
    const sync = () => ana.timeout(2000).emitWithAck("session:probe", {});
    await sync();
    assert.deepEqual(storeyAt(hall).fog.foundNpcs, [guard]);
    storeyAt(hall).fog.lastSeen = [{ id: orc, name: "Orc", pos: { col: 90, row: 90 }, span: 1 }];
    await done(gm, "group:storey", { ids: [guard, orc], storeyId: cellar });
    await sync();
    for (const { fog } of battle().storeys) assert.deepEqual([fog.foundNpcs, fog.lastSeen], [[], []]);
    assert.equal(piece(thorin).storeyId, hall);
    assert.doesNotMatch(JSON.stringify(viewOf("Ana").battle), /Guarda|Orc/);
  });
});

describe("o mestre levou você", () => {
  /** O que cada um lê, na ordem em que chega. */
  function listen(sockets: Record<string, Client>) {
    const heard: [string, StoreyTaken][] = [];
    for (const [who, socket] of Object.entries(sockets)) socket.on("storey:taken", (taken) => heard.push([who, taken]));
    const sync = () => Promise.all(Object.values(sockets).map((socket) => socket.timeout(2000).emitWithAck("session:probe", {})));
    return async () => {
      await sync();
      return heard.splice(0);
    };
  }

  it("só o dono lê, com todos os dele num aviso só, também quando o mestre usa a escada por ele", async () => {
    const { gm, ana, bia, hall, cellar, thorin, lia, stairs } = await openStairs();
    const [wolf] = await done(ana, "summon:add", { summonerId: thorin, name: "Lobo", qty: 1, hpMax: 5, dexMod: 0 });
    await done(gm, "token:move", { id: wolf, pos: { col: 3, row: 3 } });
    const news = listen({ gm, ana, bia });
    await done(gm, "group:storey", { ids: [thorin, wolf], storeyId: cellar });
    assert.deepEqual(await news(), [["ana", { names: ["Thorin", "Lobo"], storey: "Porão" }]]);
    await done(gm, "group:storey", { ids: [thorin, lia], storeyId: cellar });
    assert.deepEqual(await news(), [["bia", { names: ["Lia"], storey: "Porão" }]], "quem já estava lá não foi levado");
    await done(gm, "group:storey", { ids: [thorin], storeyId: hall });
    await done(gm, "token:move", { id: thorin, pos: { col: 5, row: 5 } });
    await news();
    await done(gm, "stair:use", { id: stairs, combatantId: thorin });
    assert.deepEqual(await news(), [["ana", { names: ["Thorin"], storey: "Porão" }]]);
  });

  it("não aparece na escada usada pelo jogador nem ao trocar de cena", async () => {
    const { gm, ana, bia, thorin, stairs } = await openStairs();
    const news = listen({ gm, ana, bia });
    await done(ana, "stair:use", { id: stairs, combatantId: thorin });
    assert.deepEqual(await news(), []);
    const home = store().game.sceneId;
    const [scene] = await done(gm, "scene:add", { name: "Outra" });
    await done(gm, "scene:switch", { id: scene });
    await done(gm, "scene:switch", { id: home });
    assert.deepEqual(await news(), []);
  });

  it("levado com o dono fora da mesa: ao voltar, ele vê o andar, sem aviso antigo", async () => {
    const { gm, bia, cellar, lia } = await tavern();
    const again = await join(bia, "Bia");
    const token = again.ok ? again.sessionToken : assert.fail();
    bia.disconnect();
    while (seat("Bia").sockets.size > 0) await new Promise((resolve) => setTimeout(resolve, 10));
    await done(gm, "group:storey", { ids: [lia], storeyId: cellar });
    const back = await client("10.88.3.2");
    const news = listen({ gm, back });
    await join(back, "Bia", token);
    await done(gm, "combatant:update", { id: lia, name: "Lia" });
    assert.deepEqual([await news(), piece(lia).ownerId, viewOf("Bia").storeys?.seen], [[], seat("Bia").id, cellar]);
  });
});

describe("o que vai junto", () => {
  it("o efeito que anda com o token muda de andar com ele, na mesma distância; o fixo fica", async () => {
    const { gm, hall, cellar, thorin, stairs } = await openStairs();
    const effect = (name: string, follow: boolean) => ({ name, preset: "fire", area: sphere(6.5, 5.5), casterId: thorin, follow }) as never;
    const [aura] = await done(gm, "effect:add", effect("Aura", true));
    const [fixed] = await done(gm, "effect:add", effect("Luz", false));
    await done(gm, "stair:use", { id: stairs, combatantId: thorin });
    assert.deepEqual(place(thorin), { storeyId: cellar, col: 8, row: 5 });
    assert.deepEqual(
      storeyAt(cellar).effects.map(({ id, area }) => ({ id, ...area.origin })),
      [{ id: aura, col: 9.5, row: 5.5 }],
    );
    assert.deepEqual(
      storeyAt(hall).effects.map(({ id }) => id),
      [fixed],
    );
  });

  it("andar cheio de efeitos recusa quem levaria mais um", async () => {
    const { gm, cellar, thorin } = await tavern();
    await done(gm, "effect:add", { name: "Aura", preset: "fire", area: sphere(5.5, 5.5), casterId: thorin, follow: true } as never);
    const [aura] = battle().storeys[1].effects;
    storeyAt(cellar).effects = Array.from({ length: LIMITS.effects }, (_, index) => ({ ...aura, id: `e${index}`, followId: undefined, casterId: null }));
    await refused(gm, "group:storey", { ids: [thorin], storeyId: cellar }, `Limite de ${LIMITS.effects} efeitos no mapa.`);
  });

  it("o invocado nasce no andar de quem conjurou e não muda de andar com ele", async () => {
    const { ana, hall, cellar, thorin, stairs } = await openStairs();
    const summon = (name: string) => ({ summonerId: thorin, name, qty: 1, hpMax: 5, dexMod: 0 });
    const [wolf] = await done(ana, "summon:add", summon("Lobo"));
    // mesmo tendo escolhido ver o andar em que o lobo fica
    await done(ana, "storey:view", { id: hall });
    await done(ana, "stair:use", { id: stairs, combatantId: thorin });
    const [bat] = await done(ana, "summon:add", summon("Morcego"));
    assert.equal(piece(bat).storeyId, cellar);
    assert.notEqual(piece(wolf).storeyId, cellar);
    assert.equal(viewOf("Ana").storeys?.seen, cellar, "a tela segue o personagem");
  });
});

describe("apagar o andar de uma escada", () => {
  it("o mestre sabe quantas escadas de outros andares levam a cada um; o jogador não", async () => {
    const { gm, hall, cellar, thorin } = await openStairs();
    const leading = (name: string) => viewOf(name).storeys?.list.map(({ id, stairs }) => [id, stairs]);
    await done(gm, "stair:linkBack", { id: battle().storeys[1].stairs[0].id });
    await done(gm, "stair:add", { ...STAIRS, points: STAIRS.points.map(({ x, y }) => ({ x, y: y + 6 })) });
    const second = battle().storeys[1].stairs[1].id;
    await done(gm, "stair:link", { id: second, to: { storeyId: cellar, pos: { col: 2, row: 2 } } });
    assert.deepEqual(leading("Mestre"), [
      [cellar, 2],
      [hall, 1],
    ]);
    await done(gm, "group:storey", { ids: [thorin], storeyId: cellar });
    assert.deepEqual(leading("Ana"), [
      [cellar, undefined],
      [hall, undefined],
    ]);
    await done(gm, "stair:link", { id: second, to: null });
    assert.deepEqual(leading("Mestre")?.[0], [cellar, 1]);
  });
});

describe("ligar a escada", () => {
  it("só o mestre liga, a um andar que existe e não é o dela", async () => {
    const { gm, ana, hall, cellar, stairs } = await tavern();
    const pos = { col: 8, row: 5 };
    await refused(ana, "stair:link", { id: stairs, to: { storeyId: cellar, pos } }, NO_PERMISSION);
    await refused(ana, "stair:linkBack", { id: stairs }, NO_PERMISSION);
    await refused(gm, "stair:link", { id: "nada", to: null }, "Escada não encontrada.");
    await refused(gm, "stair:link", { id: stairs, to: { storeyId: "nada", pos } }, "Andar não encontrado.");
    await refused(gm, "stair:link", { id: stairs, to: { storeyId: hall, pos } }, "A escada precisa levar a outro andar.");
    await refused(gm, "stair:link", { id: stairs, to: { storeyId: cellar, pos: { col: 0.5, row: 1 } } }, "Posição inválida.");
    await refused(gm, "stair:link", { id: stairs, open: true }, NO_WAY);
    await refused(gm, "stair:linkBack", { id: stairs }, NO_WAY);
    await done(gm, "stair:link", { id: stairs, to: { storeyId: cellar, pos } });
    assert.deepEqual(storeyAt(hall).stairs[0].link, { storeyId: cellar, pos });
    await done(gm, "stair:link", { id: stairs, open: true });
    await done(gm, "stair:update", { id: stairs, width: 2 });
    assert.deepEqual(storeyAt(hall).stairs[0].link, { storeyId: cellar, pos, open: true }, "mudar o desenho não desliga");
    // desfazer a remoção na tela põe a escada de novo, com a ligação
    const [{ id, ...drawn }] = structuredClone(storeyAt(hall).stairs);
    await done(gm, "stair:remove", { ids: [id] });
    const [again] = await done(gm, "stair:add", drawn);
    assert.deepEqual(storeyAt(hall).stairs, [{ id: again, ...drawn }]);
    await done(gm, "stair:link", { id: again, to: null });
    assert.equal(storeyAt(hall).stairs[0].link, undefined);
  });

  it("a de volta nasce no outro andar, sob a chegada, e leva à ponta da primeira", async () => {
    const { gm, ana, hall, cellar, thorin, stairs } = await openStairs();
    const [back] = await done(gm, "stair:linkBack", { id: stairs });
    const made = storeyAt(cellar).stairs[0];
    assert.equal(made.id, back);
    assert.deepEqual([made.exit, made.link], ["up", { storeyId: hall, pos: { col: 5, row: 5 }, open: true }]);
    await done(ana, "stair:use", { id: stairs, combatantId: thorin });
    assert.deepEqual(viewOf("Ana").battle.stairs[0].way, { name: "Térreo", up: true });
    await done(ana, "stair:use", { id: back, combatantId: thorin });
    assert.deepEqual(place(thorin), { storeyId: hall, col: 5, row: 5 });
    // a chegada muda para longe: a de volta vai junto, e não nasce outra
    await done(gm, "stair:link", { id: stairs, to: { storeyId: cellar, pos: { col: 20, row: 20 } } });
    await refused(gm, "stair:linkBack", { id: stairs }, "Essa escada já tem a de volta.");
    assert.deepEqual(
      storeyAt(cellar).stairs.map(({ id }) => id),
      [back],
    );
    await done(ana, "stair:use", { id: stairs, combatantId: thorin });
    await done(ana, "stair:use", { id: back, combatantId: thorin });
    // apagada e criada de novo com a chegada longe: nasce lá
    await done(gm, "stair:remove", { ids: [back] });
    const [again] = await done(gm, "stair:linkBack", { id: stairs });
    await done(ana, "stair:use", { id: stairs, combatantId: thorin });
    await done(ana, "stair:use", { id: again, combatantId: thorin });
    assert.equal(piece(thorin).storeyId, hall);
  });

  it("ponta em cima da linha do grid, ou caracol: uma volta só, no mesmo lugar da primeira", async () => {
    const { gm, hall, cellar } = await tavern();
    const drawings: Omit<Stair, "id">[] = [
      {
        ...STAIRS,
        shape: "ladder",
        material: "wood",
        points: [
          { x: 12.5, y: 5 },
          { x: 12.5, y: 7 },
        ],
      },
      {
        ...STAIRS,
        shape: "ladder",
        material: "wood",
        points: [
          { x: 14.5, y: 7 },
          { x: 14.5, y: 5 },
        ],
      },
      {
        ...STAIRS,
        shape: "ladder",
        material: "wood",
        points: [
          { x: 16.5, y: 5.1 },
          { x: 16.5, y: 7.1 },
        ],
      },
      {
        ...STAIRS,
        points: [
          { x: 18, y: 5.5 },
          { x: 21, y: 5.5 },
        ],
      },
      {
        ...STAIRS,
        shape: "spiral",
        points: [
          { x: 23.5, y: 5.5 },
          { x: 24, y: 5.5 },
        ],
      },
      {
        ...STAIRS,
        shape: "spiral",
        width: 2,
        points: [
          { x: 27, y: 6 },
          { x: 28, y: 6 },
        ],
      },
    ];
    for (const drawing of drawings) {
      const label = JSON.stringify(drawing.points);
      const [id] = await done(gm, "stair:add", drawing);
      const drawn = storeyAt(hall).stairs.find((stair) => stair.id === id) ?? assert.fail(label);
      await done(gm, "stair:link", { id, to: { storeyId: cellar, pos: stairEndCell(drawn, "top", undefined) } });
      const [back] = await done(gm, "stair:linkBack", { id });
      await refused(gm, "stair:linkBack", { id }, "Essa escada já tem a de volta.");
      const made = storeyAt(cellar).stairs.find((stair) => stair.id === back) ?? assert.fail(label);
      const order = (points: Stair["points"]) => [...points].sort((first, second) => first.x - second.x || first.y - second.y);
      assert.deepEqual(order(made.points), order(drawing.points), label);
      await refused(gm, "stair:linkBack", { id: back }, "Essa escada já tem a de volta.");
    }
    // ligada antes desta correção, com a chegada fora da escada: ainda assim, uma volta só
    const [old] = await done(gm, "stair:add", {
      ...drawings[0],
      points: [
        { x: 30.5, y: 5 },
        { x: 30.5, y: 7 },
      ],
    });
    await done(gm, "stair:link", { id: old, to: { storeyId: cellar, pos: { col: 30, row: 7 } } });
    await done(gm, "stair:linkBack", { id: old });
    await refused(gm, "stair:linkBack", { id: old }, "Essa escada já tem a de volta.");
  });

  it("o mestre sabe se há escada de volta, e liberar ou fechar vale para as duas", async () => {
    const { gm, hall, cellar, stairs } = await tavern();
    const wayOf = (name: string) => viewOf(name).battle.stairs.find(({ id }) => id === stairs)?.way;
    await done(gm, "stair:link", { id: stairs, to: { storeyId: cellar, pos: { col: 8, row: 5 } } });
    assert.deepEqual(wayOf("Mestre"), { name: "Porão", up: false });
    const [back] = await done(gm, "stair:linkBack", { id: stairs });
    assert.deepEqual(wayOf("Mestre"), { name: "Porão", up: false, back: true });
    // outra escada do porão que leva ao térreo, mas a outro canto, não é a de volta
    const elsewhere = { ...STAIRS, points: STAIRS.points.map(({ x, y }) => ({ x, y: y + 10 })) };
    await done(gm, "storey:view", { id: cellar });
    const [other] = await done(gm, "stair:add", elsewhere);
    await done(gm, "stair:link", { id: other, to: { storeyId: hall, pos: { col: 5, row: 15 } } });
    await done(gm, "storey:view", { id: hall });
    await done(gm, "stair:link", { id: stairs, open: true });
    const opened = () => storeyAt(cellar).stairs.map(({ id, link }) => [id, link?.open ?? false]);
    assert.deepEqual(opened(), [
      [back, true],
      [other, false],
    ]);
    assert.deepEqual(wayOf("Ana"), { name: "Porão", up: false }, "que há volta é do mestre");
    await done(gm, "stair:link", { id: stairs, open: false });
    assert.deepEqual(opened(), [
      [back, false],
      [other, false],
    ]);
    // chegada mudada para longe: a de volta vai junto (a outra fica); a de volta levada para longe deixa de ser
    const placed = () => storeyAt(cellar).stairs.map(({ points }) => points);
    const [, untouched] = placed();
    await done(gm, "stair:link", { id: stairs, to: { storeyId: cellar, pos: { col: 20, row: 20 } } });
    assert.deepEqual(wayOf("Mestre"), { name: "Porão", up: false, back: true });
    assert.deepEqual(placed()[1], untouched);
    await done(gm, "stair:update", { id: back, points: untouched });
    assert.deepEqual(wayOf("Mestre"), { name: "Porão", up: false });
  });

  it("apagar o andar desliga; duplicar a cena liga às cópias; o conjunto e o arquivo guardam o certo", async () => {
    const { gm, hall, cellar, stairs } = await openStairs();
    const file = parseSession(JSON.parse(JSON.stringify(exportSession(store()))));
    assert.deepEqual(file.game.battle.storeys, battle().storeys);
    const broken = JSON.parse(JSON.stringify(exportSession(store())));
    broken.game.battle.storeys[1].stairs[0].link.storeyId = "nada";
    assert.equal(parseSession(broken).game.battle.storeys[1].stairs[0].link, undefined, "destino que não existe: escada sem ligação");
    await done(gm, "scene:duplicate", { id: store().game.sceneId });
    const [low, high] = store().game.scenes.find(({ stored }) => stored)?.stored?.storeys ?? assert.fail();
    assert.equal(high.stairs[0].link?.storeyId, low.id);
    await done(gm, "kit:save", { name: "Escada", area: { from: { col: 0, row: 0 }, to: { col: 20, row: 20 } } });
    assert.equal(store().game.kits[0].pieces.stairs.length, 1);
    assert.equal(store().game.kits[0].pieces.stairs[0].link, undefined);
    await done(gm, "storey:remove", { id: cellar });
    assert.equal(storeyAt(hall).stairs[0].id, stairs);
    assert.equal(storeyAt(hall).stairs[0].link, undefined);
  });
});

describe("usar a escada", () => {
  it("sem liberar, o jogador recebe só o desenho, e a recusa é a mesma da escada sem destino", async () => {
    const { gm, ana, cellar, thorin, stairs } = await tavern();
    const plain = viewOf("Ana").battle.stairs;
    await refused(ana, "stair:use", { id: stairs, combatantId: thorin }, NO_WAY);
    await done(gm, "stair:link", { id: stairs, to: { storeyId: cellar, pos: { col: 8, row: 5 } } });
    assert.deepEqual(viewOf("Ana").battle.stairs, plain);
    assert.doesNotMatch(JSON.stringify(viewOf("Ana")), /Porão/);
    await refused(ana, "stair:use", { id: stairs, combatantId: thorin }, NO_WAY);
    assert.deepEqual(viewOf("Mestre").battle.stairs[0].link, { storeyId: cellar, pos: { col: 8, row: 5 } });
    // o mestre usa a que ainda não liberou
    await done(gm, "stair:use", { id: stairs, combatantId: thorin });
    assert.equal(piece(thorin).storeyId, cellar);
  });

  it("liberada, o jogador recebe o nome e o sentido, sem a chegada, e desce sozinho", async () => {
    const { ana, cellar, thorin, stairs } = await openStairs();
    const [seen] = viewOf("Ana").battle.stairs;
    assert.deepEqual([seen.way, seen.link], [{ name: "Porão", up: false }, undefined]);
    assert.ok(!JSON.stringify(viewOf("Ana")).includes(cellar), "nem o id do andar");
    await done(ana, "stair:use", { id: stairs, combatantId: thorin });
    assert.deepEqual(place(thorin), { storeyId: cellar, col: 8, row: 5 });
    assert.equal(viewOf("Ana").storeys?.seen, cellar);
    assert.equal(viewOf("Bia").allies.find(({ id }) => id === thorin)?.pos, null);
  });

  it("recusa token alheio, fora da escada, fora do mapa, de outro andar, na pausa e fora da vez", async () => {
    const { gm, ana, bia, cellar, thorin, lia, stairs } = await openStairs();
    const use = { id: stairs, combatantId: thorin };
    await refused(bia, "stair:use", use, NO_PERMISSION);
    await refused(ana, "stair:use", { ...use, id: "nada" }, "Escada não encontrada.");
    await done(gm, "token:move", { id: thorin, pos: { col: 5, row: 8 } });
    await refused(ana, "stair:use", use, "Thorin não está na escada.");
    await done(gm, "token:move", { id: thorin, pos: null });
    await refused(ana, "stair:use", use, "Thorin está fora do mapa.");
    await done(gm, "token:move", { id: thorin, pos: { col: 5, row: 5 } });
    await done(gm, "group:storey", { ids: [thorin], storeyId: cellar });
    await refused(ana, "stair:use", use, "Escada não encontrada.");
    await done(gm, "stair:use", { id: stairs, combatantId: lia });
    await done(gm, "group:storey", { ids: [thorin, lia], storeyId: battle().storeys[1].id });
    await done(gm, "token:move", { id: thorin, pos: { col: 5, row: 5 } });
    await done(gm, "pause:set", { paused: true });
    assert.equal((await act(ana, "stair:use", use)).ok, false);
    await done(gm, "pause:set", { paused: false });
    await done(gm, "rules:set", { moveOnTurn: true });
    await done(gm, "init:set", { id: lia, value: 20 });
    await done(gm, "init:set", { id: thorin, value: 5 });
    await done(gm, "combat:start", {});
    await refused(ana, "stair:use", use, "Em combate, cada um move na sua vez.");
    await done(gm, "combat:next", {});
    await done(ana, "stair:use", use);
    assert.equal(piece(thorin).walked, undefined, "a escada não soma ao andado");
  });

  it("chegada ocupada: a casa livre mais perto; mob oculto não empurra ninguém", async () => {
    const { gm, ana, cellar, thorin, stairs } = await openStairs();
    await done(gm, "storey:view", { id: cellar });
    const [rat] = await done(gm, "mob:add", { name: "Rato", hpMax: 2, dexMod: 2 });
    await done(gm, "token:move", { id: rat, pos: { col: 8, row: 5 } });
    await done(gm, "combatant:setHidden", { id: rat, hidden: true });
    await done(ana, "stair:use", { id: stairs, combatantId: thorin });
    assert.deepEqual(piece(thorin).pos, { col: 8, row: 5 });
    await done(gm, "combatant:setHidden", { id: rat, hidden: false });
    await done(gm, "group:storey", { ids: [thorin], storeyId: battle().storeys[1].id });
    await done(ana, "stair:use", { id: stairs, combatantId: thorin });
    assert.notDeepEqual(piece(thorin).pos, { col: 8, row: 5 });
    assert.equal(piece(thorin).storeyId, cellar);
  });

  it("chegar em cima de zona e de efeito com dano conta como entrar", async () => {
    const { gm, ana, cellar, thorin, stairs } = await openStairs();
    await done(gm, "storey:view", { id: cellar });
    const [pit] = await done(gm, "zone:put", { name: "Fosso", cells: [8, 5] });
    await done(gm, "effect:add", { name: "Brasas", preset: "fire", area: sphere(8.5, 5.5), damage: { dice: "1d6", type: "" } });
    await done(gm, "init:set", { id: thorin, value: 15 });
    await done(gm, "combat:start", {});
    await done(ana, "stair:use", { id: stairs, combatantId: thorin });
    assert.deepEqual(
      store().zoneAlerts.map(({ zoneId, entries }) => ({ zoneId, entries })),
      [{ zoneId: pit, entries: [{ combatantId: thorin, entrance: { col: 8, row: 5 }, arrival: { col: 8, row: 5 }, stepsPast: 0 }] }],
    );
    assert.deepEqual(
      (battle().combat.hazards ?? []).map(({ combatantId, reason }) => [combatantId, reason]),
      [[thorin, "enter"]],
    );
  });
});
