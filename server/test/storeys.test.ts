import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { FRAME_STYLES, LIMITS, SCENE_MARKER_ICONS, type ActionName, type ActionPayloads, type ActionResult, type ClientState } from "@rpg/shared";
import { exportSession, importSession } from "../src/session-file";
import { currentSight } from "../src/sight";
import { Store, type ServerPlayer } from "../src/store";
import { entryStorey } from "../src/storey";
import { viewFor } from "../src/view";
import { act, join, stateWhere, useServer } from "./helpers";

// B-88, fase 2, tarefa 1: o mestre monta os andares da cena, e cada pessoa recebe o andar que vê.
const { ctx, client } = useServer();
type Socket = Awaited<ReturnType<typeof client>>;

const ICON = SCENE_MARKER_ICONS[0];
const NOT_FOUND = "Andar não encontrado.";
const store = () => ctx.server.store;
const battle = () => store().game.battle;
const names = () => battle().storeys.map(({ name }) => name);

async function done<Name extends ActionName>(socket: Socket, name: Name, payload: ActionPayloads[Name]): Promise<string[]> {
  const result: ActionResult = await act(socket, name, payload);
  assert.ok(result.ok, `${name}: ${result.ok ? "" : result.error}`);
  return result.ids ?? [];
}

async function refused<Name extends ActionName>(socket: Socket, name: Name, payload: ActionPayloads[Name], error: string) {
  const before = structuredClone(battle());
  const result = await act(socket, name, payload);
  assert.equal(result.ok ? "aceitou" : result.error, error);
  assert.deepEqual(battle(), before, "a recusa não muda nada");
}

const seat = (name: string): ServerPlayer => [...store().players.values()].find((player) => player.name === name) ?? assert.fail(name);
const viewOf = (name: string): ClientState => viewFor(store(), seat(name), { port: 0, addresses: [], gmKey: "" });

/** Mestre, Ana e Bia; térreo (entrada) e porão. Thorin, da Ana, no térreo; Lia, da Bia, no porão. */
async function tavern() {
  const gm = await client();
  await join(gm, "Mestre");
  const ana = await client("10.88.0.1");
  await join(ana, "Ana");
  const bia = await client("10.88.0.2");
  await join(bia, "Bia");
  const hall = battle().storeys[0].id;
  const [cellar] = await done(gm, "storey:add", { name: "  Porão   úmido " });
  const [thorin] = await done(ana, "ally:create", { name: "Thorin", hpMax: 20, dexMod: 1 });
  const [lia] = await done(bia, "ally:create", { name: "Lia", hpMax: 15, dexMod: 2 });
  await done(gm, "token:move", { id: thorin, pos: { col: 5, row: 5 } });
  await done(gm, "storey:view", { id: cellar });
  await done(gm, "token:move", { id: lia, pos: { col: 5, row: 5 } });
  return { gm, ana, bia, hall, cellar, thorin, lia };
}

describe("montar os andares", () => {
  it("criar põe um andar vazio por cima, com o grid e a moldura do que o mestre vê", async () => {
    const gm = await client();
    await join(gm, "Mestre");
    await done(gm, "battle:grid", { cellPx: 90, grid: "hexRows", frame: { cols: 20, rows: 15, style: FRAME_STYLES[0] } });
    await done(gm, "wall:add", { from: { col: 1, row: 1 }, to: { col: 4, row: 1 } });
    await done(gm, "storey:add", { name: "Sótão" });
    const [hall, attic] = battle().storeys;
    assert.deepEqual(names(), ["Térreo", "Sótão"]);
    assert.deepEqual([attic.map.cellPx, attic.map.grid, attic.map.frame], [90, "hexRows", hall.map.frame]);
    assert.deepEqual([hall.walls.length, attic.walls.length, attic.map.image], [1, 0, null]);
    assert.equal(entryStorey(battle()), hall);
  });

  it("criar embaixo: nasce fechado, e a entrada continua sendo o térreo", async () => {
    const gm = await client();
    await join(gm, "Mestre");
    const ana = await client("10.88.0.1");
    await join(ana, "Ana");
    const hall = battle().storeys[0].id;
    const [cellar] = await done(gm, "storey:add", { name: "Porão", below: true });
    assert.deepEqual(names(), ["Porão", "Térreo"]);
    assert.equal(entryStorey(battle()).id, hall);
    assert.equal(viewOf("Ana").battle.storeyId, hall, "quem está sem personagem no mapa continua no térreo");
    assert.deepEqual(
      battle().storeys.map(({ indoor }) => !!indoor),
      [true, false],
    );
    // Entre o porão e a entrada, também é subsolo; dali para cima, não.
    await done(gm, "storey:view", { id: cellar });
    await done(gm, "storey:add", { name: "Adega" });
    await done(gm, "storey:view", { id: hall });
    const [attic] = await done(gm, "storey:add", { name: "Sótão" });
    await done(gm, "storey:view", { id: attic });
    await done(gm, "storey:add", { name: "Quarto", below: true });
    assert.deepEqual(names(), ["Porão", "Adega", "Térreo", "Quarto", "Sótão"]);
    assert.deepEqual(
      battle().storeys.map(({ indoor }) => !!indoor),
      [true, true, false, false, false],
    );
    assert.equal(entryStorey(battle()).id, hall);
    await refused(gm, "storey:add", { name: "Mais um", below: true }, `Limite de ${LIMITS.storeys} andares por cena.`);
  });

  it("nome vazio, limite de andares e andar inexistente são recusados", async () => {
    const gm = await client();
    await join(gm, "Mestre");
    await refused(gm, "storey:add", { name: "   " }, "Dê um nome ao andar.");
    for (let level = 2; level <= LIMITS.storeys; level++) await done(gm, "storey:add", { name: `Andar ${level}`.padEnd(60, "x") });
    assert.equal(names()[1].length, LIMITS.storeyName);
    const full = `Limite de ${LIMITS.storeys} andares por cena.`;
    await refused(gm, "storey:add", { name: "Mais um" }, full);
    await refused(gm, "storey:duplicate", { id: battle().storeys[0].id }, full);
    await refused(gm, "storey:rename", { id: battle().storeys[0].id, name: "" }, "Dê um nome ao andar.");
    for (const name of ["storey:remove", "storey:entry", "storey:view"] as const) await refused(gm, name, { id: "nada" }, NOT_FOUND);
    await refused(gm, "storey:rename", { id: "nada", name: "X" }, NOT_FOUND);
    await refused(gm, "storey:move", { id: "nada", to: 0 }, NOT_FOUND);
  });

  it("renomear não repete o nome de outro andar, nem mudando as maiúsculas", async () => {
    const { gm, hall } = await tavern();
    const [attic] = await done(gm, "storey:add", { name: "Sótão" });
    const error = "Já existe um andar com esse nome.";
    for (const name of ["Sótão", "  sÓTÃO "]) await refused(gm, "storey:rename", { id: hall, name }, error);
    // o próprio nome, escrito de outro jeito, vale
    await done(gm, "storey:rename", { id: attic, name: "SÓTÃO" });
    // sessão antiga com dois iguais: dá para separar um do outro
    for (const storey of battle().storeys) storey.name = "Porão";
    await done(gm, "storey:rename", { id: attic, name: "Adega" });
  });

  it("só o mestre monta: o jogador é recusado em todas", async () => {
    const { ana, hall } = await tavern();
    const error = "Sem permissão para essa ação.";
    await refused(ana, "storey:add", { name: "Meu" }, error);
    for (const name of ["storey:duplicate", "storey:entry", "storey:remove"] as const) await refused(ana, name, { id: hall }, error);
    await refused(ana, "storey:rename", { id: hall, name: "Meu" }, error);
    await refused(ana, "storey:move", { id: hall, to: 1 }, error);
  });

  it("duplicar copia as peças logo acima, sem quem está nele, com ids novos", async () => {
    const { gm, cellar } = await tavern();
    await done(gm, "mob:add", { name: "Rato", hpMax: 2, dexMod: 2 });
    await done(gm, "marker:put", { col: 2, row: 2, icon: ICON, name: "Barril", text: "" });
    await done(gm, "storey:entry", { id: cellar });
    await done(gm, "storey:add", { name: "Torre" });
    const [copy] = await done(gm, "storey:duplicate", { id: cellar });
    assert.equal(battle().storeys[2].id, copy);
    assert.equal(new Set(names()).size, 4);
    const [source, made] = [battle().storeys[1], battle().storeys[2]];
    assert.equal(made.markers[0].name, "Barril");
    assert.notEqual(made.markers[0].id, source.markers[0].id);
    assert.equal(made.entry, undefined, "a entrada continua sendo só uma");
    assert.ok(![...battle().mobs, ...store().game.allies].some(({ storeyId }) => storeyId === copy));
  });

  it("mudar a ordem não troca o andar de entrada; escolher outro troca", async () => {
    const { gm, hall, cellar } = await tavern();
    await done(gm, "storey:move", { id: cellar, to: 0 });
    assert.deepEqual(names(), ["Porão úmido", "Térreo"]);
    assert.equal(entryStorey(battle()).id, hall);
    assert.equal((await act(gm, "storey:move", { id: cellar, to: 2 })).ok, false, "fora da lista");
    await done(gm, "storey:entry", { id: cellar });
    assert.equal(entryStorey(battle()).id, cellar);
    assert.equal(battle().storeys.filter(({ entry }) => entry).length, 1);
  });

  it("não apaga andar com alguém dentro, nem oculto, nem o último", async () => {
    const { gm, cellar, hall, lia, thorin } = await tavern();
    const occupied = "Ainda há alguém em Porão úmido: tire do mapa ou leve para outro andar antes de apagar.";
    await refused(gm, "storey:remove", { id: cellar }, occupied);
    await done(gm, "token:move", { id: lia, pos: null });
    const [spy] = await done(gm, "mob:add", { name: "Espião", hpMax: 7, dexMod: 2 });
    await done(gm, "token:move", { id: spy, pos: { col: 1, row: 1 } });
    battle().mobs[0].hidden = true;
    await refused(gm, "storey:remove", { id: cellar }, occupied);
    // removido e trazido de volta depois que o andar dele sumiu: volta fora do mapa
    await done(gm, "mob:remove", { id: spy });
    await done(gm, "storey:remove", { id: cellar });
    await done(gm, "mob:restore", { id: spy });
    assert.deepEqual([battle().mobs[0].pos, battle().mobs[0].storeyId], [null, undefined]);
    assert.equal(viewOf("Mestre").storeys, undefined);
    await done(gm, "token:move", { id: thorin, pos: null });
    await refused(gm, "storey:remove", { id: hall }, "A cena precisa de pelo menos um andar.");
  });

  it("apagar a entrada passa a entrada para outro", async () => {
    const { gm, hall, thorin, cellar } = await tavern();
    await done(gm, "token:move", { id: thorin, pos: null });
    await done(gm, "storey:remove", { id: hall });
    assert.equal(entryStorey(battle()).id, cellar);
  });
});

describe("cada um recebe o seu andar", () => {
  it("o jogador vê o andar do personagem; o colega de outro andar chega sem posição, com o nome do andar", async () => {
    const { ana, thorin, lia, hall, cellar, gm } = await tavern();
    const state = await stateWhere(ana, ({ storeys }) => storeys?.list.length === 2);
    assert.equal(state.storeys?.seen, hall);
    const ally = (view: ClientState, id: string) => view.allies.find((one) => one.id === id);
    assert.deepEqual([ally(state, thorin)?.pos, ally(state, thorin)?.storeyId], [{ col: 5, row: 5 }, undefined]);
    assert.deepEqual([ally(state, lia)?.pos, ally(state, lia)?.storeyId], [null, cellar]);
    assert.deepEqual(state.storeys?.list, [
      { id: hall, name: "Térreo", characters: 1 },
      { id: cellar, name: "Porão úmido", characters: 1 },
    ]);
    assert.equal(viewOf("Bia").storeys?.seen, cellar);
    await done(gm, "storey:add", { name: "Cofre secreto" });
    assert.doesNotMatch(JSON.stringify(viewOf("Ana")), /Cofre secreto/, "nome de andar vazio não chega ao jogador");
    assert.deepEqual(
      viewOf("Mestre").storeys?.list.map(({ name, characters, entry }) => [name, characters, entry]),
      [
        ["Térreo", 1, true],
        ["Porão úmido", 1, undefined],
        ["Cofre secreto", 0, undefined],
      ],
    );
  });

  it("quem não tem personagem no mapa vê a entrada, e segue a troca dela", async () => {
    const { gm, bia, lia, hall, cellar } = await tavern();
    await done(gm, "token:move", { id: lia, pos: null });
    assert.equal(viewOf("Bia").storeys?.seen, hall);
    await refused(bia, "storey:view", { id: cellar }, NOT_FOUND);
    await done(gm, "storey:entry", { id: cellar });
    assert.equal(viewOf("Bia").storeys?.seen, cellar);
  });

  it("nada do outro andar chega ao jogador: inimigo, NPC, peça nem névoa", async () => {
    const { gm } = await tavern();
    for (const [action, name] of [
      ["mob:add", "Aranha Gigante"],
      ["npc:add", "Prisioneiro"],
    ] as const) {
      const [id] = await done(gm, action, { name, hpMax: 9, dexMod: 1 });
      await done(gm, "token:move", { id, pos: { col: action === "mob:add" ? 7 : 8, row: 7 } });
    }
    await done(gm, "marker:put", { col: 2, row: 2, icon: ICON, name: "Altar profano", text: "", shared: true });
    assert.doesNotMatch(JSON.stringify({ ...viewOf("Ana"), log: [] }), /Aranha Gigante|Prisioneiro|Altar profano/);
    for (const name of ["Aranha Gigante", "Prisioneiro", "Altar profano"]) assert.ok(JSON.stringify(viewOf("Bia")).includes(name), name);
    // o mestre no térreo ainda tem a lista inteira, com quem está longe sem posição
    await done(gm, "storey:view", { id: battle().storeys[0].id });
    const [spider] = viewOf("Mestre").battle.mobs;
    assert.deepEqual([spider.pos, spider.storeyId], [null, battle().storeys[1].id]);
  });

  it("com aliados em dois andares, o jogador alterna só entre eles", async () => {
    const { gm, ana, hall, cellar, thorin } = await tavern();
    await refused(ana, "storey:view", { id: cellar }, NOT_FOUND);
    const [hawk] = await done(ana, "summon:add", { summonerId: thorin, name: "Falcão", hpMax: 4, dexMod: 3, qty: 1 });
    await done(gm, "token:move", { id: hawk, pos: null });
    await done(gm, "token:move", { id: hawk, pos: { col: 9, row: 9 } });
    assert.equal(viewOf("Ana").storeys?.seen, hall);
    await done(ana, "storey:view", { id: cellar });
    assert.equal(viewOf("Ana").storeys?.seen, cellar);
    const [attic] = await done(gm, "storey:add", { name: "Sótão" });
    await refused(ana, "storey:view", { id: attic }, NOT_FOUND);
    // o que ele olhava ficou sem aliado: volta ao do personagem
    await done(gm, "token:move", { id: hawk, pos: null });
    assert.equal(viewOf("Ana").storeys?.seen, hall);
  });

  it("ver outro andar não marca a sessão como não salva", async () => {
    const { gm, hall } = await tavern();
    const { revision } = store();
    await done(gm, "storey:view", { id: hall });
    assert.equal(store().revision, revision);
  });
});

describe("agir no andar certo", () => {
  it("a mesma casa serve a um de cada andar, e mover não troca ninguém de andar", async () => {
    const { gm, hall, thorin, lia } = await tavern();
    const [cat] = await done(gm, "mob:add", { name: "Gato", hpMax: 2, dexMod: 2 });
    await refused(gm, "token:move", { id: cat, pos: { col: 5, row: 5 } }, "Essa casa já está ocupada por Lia.");
    await refused(gm, "token:move", { id: thorin, pos: { col: 6, row: 6 } }, "Thorin está em outro andar.");
    await refused(gm, "group:move", { ids: [thorin, lia], leaderId: lia, pos: { col: 8, row: 8 } }, "Thorin está em outro andar.");
    await done(gm, "allies:gather", { at: { col: 12, row: 12 } });
    assert.deepEqual(store().game.allies.find(({ id }) => id === thorin)?.pos, { col: 5, row: 5 }, "chamar não puxa quem está em outro andar");
    await done(gm, "token:move", { id: thorin, pos: null });
    assert.equal(hall, battle().storeys[0].id);
  });

  it("o invocado aparece ao lado de quem invoca, no andar dele", async () => {
    const { gm, hall, thorin } = await tavern();
    await done(gm, "summon:add", { summonerId: thorin, name: "Lobo", hpMax: 11, dexMod: 2, qty: 1 });
    assert.equal(store().game.allies.find(({ name }) => name === "Lobo")?.storeyId, hall);
  });

  it("a peça nova entra no andar à vista; a que já existe é achada em qualquer um", async () => {
    const { gm, hall } = await tavern();
    const marker = { col: 3, row: 3, icon: ICON, name: "Poço", text: "" };
    const [well] = await done(gm, "marker:put", marker);
    assert.deepEqual(
      battle().storeys.map(({ markers }) => markers.length),
      [0, 1],
    );
    await done(gm, "storey:view", { id: hall });
    await done(gm, "marker:put", { ...marker, id: well, name: "Poço seco" });
    assert.deepEqual(
      battle().storeys.map(({ markers }) => markers.map(({ name }) => name)),
      [[], ["Poço seco"]],
    );
    await done(gm, "marker:remove", { id: well });
    assert.equal(battle().storeys[1].markers.length, 0);
  });

  it("o baú de outro andar não existe para o jogador, e o dano em área fica no andar dela", async () => {
    const { gm, ana, bia, lia } = await tavern();
    const [chest] = await done(gm, "chest:add", { col: 2, row: 2, style: "wood" });
    await refused(ana, "chest:open", { id: chest }, "Baú não encontrado.");
    await done(bia, "chest:open", { id: chest });
    const area = { kind: "sphere", origin: { col: 5.5, row: 5.5 }, angle: 0, feet: 20 } as const;
    const [fire] = await done(gm, "effect:add", { name: "Bola de fogo", preset: "fire", area });
    await done(gm, "storey:view", { id: battle().storeys[0].id });
    // Thorin está na mesma casa, no andar de cima
    const [logId] = await done(gm, "dice:roll", { expr: "8d6", kind: "damage", targetEffectId: fire });
    assert.deepEqual(store().game.log.find(({ id }) => id === logId)?.targetIds, [lia]);
  });

  it("a zona avisa só quem anda no andar dela, e o Desfazer a devolve lá", async () => {
    const { gm, hall, cellar, thorin, lia } = await tavern();
    const [trap] = await done(gm, "zone:put", { name: "Alçapão", cells: [6, 5], always: true });
    await done(gm, "storey:view", { id: hall });
    await done(gm, "token:move", { id: thorin, pos: { col: 6, row: 5 } });
    assert.equal(store().zoneAlerts.length, 0);
    await done(gm, "zone:remove", { id: trap });
    await done(gm, "zone:put", { id: trap, name: "Alçapão", cells: [6, 5], always: true });
    assert.deepEqual(
      battle().storeys.map(({ zones }) => zones.length),
      [0, 1],
      "voltou para o porão, com o mestre no térreo",
    );
    await done(gm, "storey:view", { id: cellar });
    await done(gm, "token:move", { id: lia, pos: { col: 6, row: 5 } });
    assert.equal(store().zoneAlerts.length, 1);
    await done(gm, "token:move", { id: lia, pos: null });
    await done(gm, "storey:remove", { id: cellar });
    assert.equal(store().zoneAlerts.length, 0, "o cartão some com o andar");
  });

  it("o grid é o mesmo em todos os andares", async () => {
    const { gm } = await tavern();
    await done(gm, "battle:grid", { cellPx: 80, offsetX: 12, grid: "hexCols" });
    for (const { map } of battle().storeys) assert.deepEqual([map.cellPx, map.offsetX, map.grid], [80, 12, "hexCols"]);
  });

  it("a visão de cada andar conta só os aliados dele", async () => {
    await tavern();
    for (const storey of battle().storeys) storey.fog = { ...storey.fog, enabled: true, vision: true, range: 10 };
    const [hall, cellar] = battle().storeys;
    const lia = store().game.allies.find(({ name }) => name === "Lia") ?? assert.fail();
    lia.pos = { col: 20, row: 20 };
    const rows = (storey: typeof hall) => Object.keys(currentSight(store(), storey)).map(Number);
    assert.ok(rows(hall).length > 0 && rows(cellar).length > 0);
    assert.ok(Math.max(...rows(hall)) < Math.min(...rows(cellar)), "ninguém enxerga pelo chão");
  });

  it("limpar o campo deixa só o andar de entrada", async () => {
    const { gm, hall } = await tavern();
    await done(gm, "battle:clear", { keepTemplates: true });
    assert.deepEqual(
      battle().storeys.map(({ id }) => id),
      [hall],
    );
    assert.equal(viewOf("Mestre").storeys, undefined);
  });
});

describe("montar pela tela (fase 3)", () => {
  it("o andar novo entra logo acima do que o mestre vê", async () => {
    const { gm, hall } = await tavern();
    await done(gm, "storey:view", { id: hall });
    await done(gm, "storey:add", { name: "Mezanino" });
    assert.deepEqual(names(), ["Térreo", "Mezanino", "Porão úmido"]);
  });

  it("fechar um andar não muda os outros nem a hora, e só o mestre fecha", async () => {
    const { gm, ana, hall, cellar } = await tavern();
    const { minutes } = battle().weather;
    await done(gm, "storey:view", { id: hall });
    await done(gm, "storey:indoor", { id: cellar, indoor: true });
    assert.deepEqual(
      [viewOf("Mestre").battle.weather.indoor, viewOf("Ana").battle.weather.indoor, viewOf("Bia").battle.weather.indoor],
      [undefined, undefined, true],
    );
    assert.deepEqual(
      viewOf("Mestre").storeys?.list.map(({ indoor }) => indoor),
      [undefined, true],
    );
    assert.ok(!JSON.stringify(viewOf("Bia").storeys).includes("indoor"), "a marca na lista é só do mestre");
    assert.equal(battle().weather.minutes, minutes);
    await refused(ana, "storey:indoor", { id: hall, indoor: true }, "Sem permissão para essa ação.");
    await refused(gm, "storey:indoor", { id: "nada", indoor: true }, NOT_FOUND);
    await done(gm, "storey:indoor", { id: cellar, indoor: false });
    assert.equal(viewOf("Bia").battle.weather.indoor, undefined);
  });

  it("o contorno do andar vizinho chega só ao mestre: paredes e escadas, sem o destino delas", async () => {
    const { gm, hall, cellar } = await tavern();
    await done(gm, "storey:view", { id: hall });
    await done(gm, "wall:add", { from: { col: 1, row: 1 }, to: { col: 4, row: 1 } });
    const [stairs] = await done(gm, "stair:add", {
      points: [
        { x: 5, y: 5 },
        { x: 7, y: 5 },
      ],
      shape: "path",
      material: "wood",
      width: 1,
      exit: "down",
    });
    await done(gm, "stair:link", { id: stairs, to: { storeyId: cellar, pos: { col: 3, row: 3 } } });
    assert.equal(viewOf("Mestre").battle.under?.storeyId, cellar, "sem andar embaixo do térreo, vale o de cima");
    await done(gm, "storey:view", { id: cellar });
    const { under } = viewOf("Mestre").battle;
    assert.deepEqual([under?.walls, under?.stairs.map(({ id }) => id)], [battle().storeys[0].walls, [stairs]]);
    assert.ok(!JSON.stringify(under).includes("link"));
    assert.equal(viewOf("Bia").battle.under, undefined);
    await done(gm, "storey:move", { id: cellar, to: 0 });
    assert.equal(viewOf("Mestre").battle.under?.storeyId, hall, "embaixo da entrada, vale o de cima");
  });

  it("o contorno é do vizinho do lado da entrada; na entrada, o de baixo", async () => {
    const gm = await client();
    await join(gm, "Mestre");
    assert.equal(viewOf("Mestre").battle.under, undefined, "com um andar só, não há contorno");
    for (let level = 2; level <= 5; level++) await done(gm, "storey:add", { name: `Andar ${level}` });
    const ids = battle().storeys.map(({ id }) => id);
    await done(gm, "storey:entry", { id: ids[2] });
    const neighbors: (string | undefined)[] = [];
    for (const id of ids) {
      await done(gm, "storey:view", { id });
      neighbors.push(viewOf("Mestre").battle.under?.storeyId);
    }
    assert.deepEqual(neighbors, [ids[1], ids[2], ids[1], ids[2], ids[3]]);
  });
});

describe("arquivo de sessão", () => {
  it("andares, ordem e entrada vão e voltam; entrada repetida num arquivo mexido fica uma só", async () => {
    const { gm, cellar } = await tavern();
    await done(gm, "storey:entry", { id: cellar });
    const file = JSON.parse(JSON.stringify(exportSession(store())));
    const open = (raw: unknown) => {
      const other = new Store(6);
      const host: ServerPlayer = { id: "m", name: "Mestre", role: "gm", token: "m", sockets: new Set() };
      other.players.set(host.id, host);
      importSession(other, host, raw);
      return other.game.battle;
    };
    assert.deepEqual(
      open(file).storeys.map(({ id, name, entry }) => [id, name, entry]),
      battle().storeys.map(({ id, name, entry }) => [id, name, entry]),
    );
    const text = JSON.stringify(file).replaceAll('"name":"Térreo"', '"name":"Térreo","entry":true');
    assert.equal(open(JSON.parse(text)).storeys.filter(({ entry }) => entry).length, 1);
  });
});
