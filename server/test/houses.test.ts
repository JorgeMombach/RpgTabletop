import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { HOUSE_MODELS, HOUSE_SIZE, houseAt, houseCorners, LIMITS, refitHouse, snapHouse, type ActionResult, type House } from "@rpg/shared";
import { exportSession, importSession } from "../src/session-file";
import { act, join, stateWhere, useServer, type Client } from "./helpers";

// Casas só de telhado (docs/design/gerador.md, B-68): peças do mapa da cena; só o mestre põe, muda e apaga.
const { ctx, client } = useServer();
const game = () => ctx.server.store.game;

function idsOf(result: ActionResult): string[] {
  assert.ok(result.ok, result.ok ? "" : result.error);
  return result.ids ?? [];
}

function errorOf(result: ActionResult): string {
  assert.equal(result.ok, false, "deveria recusar");
  return result.ok ? "" : result.error;
}

const cottage: Omit<House, "id"> = { model: "house", cover: "clay", col: 10, row: 6, rotation: 0, seed: 11, blocks: true };

let ipSeq = 1;
async function setup() {
  const gm: Client = await client();
  await join(gm, "Mestre");
  const ana: Client = await client(`10.81.0.${ipSeq++}`);
  await join(ana, "Ana");
  game().battle.storeys[0].houses = [];
  return { gm, ana };
}

describe("casa de telhado: contas", () => {
  it("o lote segue o formato e o giro", () => {
    const box = (house: Omit<House, "id">) => {
      const corners = houseCorners(house);
      return [
        Math.min(...corners.map(({ x }) => x)),
        Math.min(...corners.map(({ y }) => y)),
        Math.max(...corners.map(({ x }) => x)),
        Math.max(...corners.map(({ y }) => y)),
      ];
    };
    assert.deepEqual(box(cottage), [7, 4, 13, 8]);
    assert.deepEqual(box({ ...cottage, rotation: 90 }), [8, 3, 12, 9]);
  });

  it("acha a casa do ponto, a de cima primeiro", () => {
    const below: House = { id: "a", ...cottage, rotation: 90 };
    const above: House = { id: "b", ...cottage, col: 12 };
    assert.equal(houseAt([below, above], { x: 10, y: 3.2 })?.id, "a");
    assert.equal(houseAt([below, above], { x: 11, y: 6 })?.id, "b");
    assert.equal(houseAt([below, above], { x: 7.5, y: 6 }), null);
  });

  it("encaixada, o lote cai nas casas em qualquer giro reto; girar e voltar não faz a casa andar", () => {
    for (const model of HOUSE_MODELS) {
      for (const rotation of [0, 90, 180, 270]) {
        const placed = { ...cottage, model, rotation, ...snapHouse({ ...cottage, model, rotation, col: 10.3, row: 6.8 }, false) };
        for (const { x, y } of houseCorners(placed)) assert.ok(Number.isInteger(x) && Number.isInteger(y), `${model} a ${rotation}`);
        const turned = { ...placed, ...refitHouse(placed, { rotation: (rotation + 90) % 360 }) };
        const back = { ...turned, ...refitHouse(turned, { rotation }) };
        assert.deepEqual([back.col, back.row], [placed.col, placed.row], `${model} a ${rotation}`);
      }
    }
    assert.deepEqual(snapHouse({ ...cottage, col: 10.3041, row: 6.8 }, true), { col: 10.3, row: 6.8 });
    assert.deepEqual(refitHouse({ ...cottage, col: 10.37 }, { rotation: 90 }), { rotation: 90 }, "a livre fica onde está");
  });
});

describe("casas de telhado: servidor", () => {
  it("o mestre põe, muda e apaga; o jogador é recusado", async () => {
    const { gm, ana } = await setup();
    const [id] = idsOf(await act(gm, "house:add", { ...cottage, col: 10.004, rotation: -90 }));
    assert.deepEqual(game().battle.storeys[0].houses, [{ id, ...cottage, rotation: 270 }]);
    assert.ok((await act(gm, "house:update", { id, model: "inn", cover: "thatch", col: 12.345, rotation: 45.4, seed: 77 })).ok);
    assert.deepEqual(game().battle.storeys[0].houses[0], { id, model: "inn", cover: "thatch", col: 12.35, row: 6, rotation: 45, seed: 77, blocks: true });
    assert.match(errorOf(await act(ana, "house:add", cottage)), /permissão/);
    assert.match(errorOf(await act(ana, "house:update", { id, col: 1 })), /permissão/);
    assert.match(errorOf(await act(ana, "house:remove", { ids: [id] })), /permissão/);
    assert.ok((await act(gm, "house:remove", { ids: [id] })).ok);
    assert.deepEqual(game().battle.storeys[0].houses, []);
  });

  it("só com o formato e o lugar: telha de barro, reta e sorteada", async () => {
    const { gm } = await setup();
    idsOf(await act(gm, "house:add", { model: "hut", col: 10, row: 5.5 }));
    const [{ id: _id, seed, ...house }] = game().battle.storeys[0].houses;
    assert.deepEqual(house, { model: "hut", cover: "clay", col: 10, row: 5.5, rotation: 0, blocks: true });
    assert.ok(Number.isInteger(seed) && seed >= 0);
  });

  it("recusas não mudam nada", async () => {
    const { gm } = await setup();
    const [id] = idsOf(await act(gm, "house:add", cottage));
    const before = structuredClone(game().battle.storeys[0].houses);
    assert.match(errorOf(await act(gm, "house:add", { ...cottage, model: "castelo" as House["model"] })), /Casa inválida/);
    assert.match(errorOf(await act(gm, "house:add", { ...cottage, cover: "ouro" as House["cover"] })), /Casa inválida/);
    assert.match(errorOf(await act(gm, "house:add", { ...cottage, col: Number.NaN })), /Lugar da casa inválido/);
    assert.match(errorOf(await act(gm, "house:add", { ...cottage, rotation: "torto" as unknown as number })), /Giro da casa/);
    assert.match(errorOf(await act(gm, "house:update", { id: "nenhuma", col: 1 })), /Casa não encontrada/);
    assert.match(errorOf(await act(gm, "house:update", { id, col: 1, cover: 3 as unknown as House["cover"] })), /Casa inválida/);
    assert.match(errorOf(await act(gm, "house:remove", { ids: "todas" as unknown as string[] })), /Casa inválida/);
    assert.deepEqual(game().battle.storeys[0].houses, before);
  });

  it("limite de casas da cena", async () => {
    const { gm } = await setup();
    game().battle.storeys[0].houses = Array.from({ length: LIMITS.houses }, (_, index) => ({ id: `h${index}`, ...cottage }));
    assert.match(errorOf(await act(gm, "house:add", cottage)), new RegExp(`Limite de ${LIMITS.houses} casas`));
    assert.equal(game().battle.storeys[0].houses.length, LIMITS.houses);
  });

  it("com moldura, o lote inteiro fica dentro; o que não mexe no lugar vale mesmo com a casa já fora", async () => {
    const { gm } = await setup();
    const [id] = idsOf(await act(gm, "house:add", cottage));
    game().battle.storeys[0].map.frame = { cols: 13, rows: 9, style: "wood" };
    assert.ok((await act(gm, "house:update", { id, rotation: 180 })).ok, "encostada na moldura está dentro");
    assert.match(errorOf(await act(gm, "house:update", { id, col: 11 })), /Fora da moldura/);
    assert.match(errorOf(await act(gm, "house:update", { id, model: "inn" })), /Fora da moldura/);
    assert.match(errorOf(await act(gm, "house:add", { ...cottage, col: 2 })), /Fora da moldura/);
    game().battle.storeys[0].map.frame = { cols: 8, rows: 9, style: "wood" };
    assert.ok((await act(gm, "house:update", { id, cover: "slate" })).ok);
    assert.equal(game().battle.storeys[0].houses[0].cover, "slate");
    delete game().battle.storeys[0].map.frame;
  });

  it("todos recebem as casas; são da cena: trocar de cena guarda e devolve, limpar o campo apaga", async () => {
    const { gm, ana } = await setup();
    const street = game().sceneId;
    const seen = stateWhere(ana, (state) => state.battle.houses.length === 1);
    const [id] = idsOf(await act(gm, "house:add", cottage));
    assert.deepEqual((await seen).battle.houses, [{ id, ...cottage }]);
    const [crypt] = idsOf(await act(gm, "scene:add", { name: "Cripta" }));
    await act(gm, "scene:switch", { id: crypt });
    assert.deepEqual(game().battle.storeys[0].houses, []);
    await act(gm, "scene:switch", { id: street });
    assert.deepEqual(game().battle.storeys[0].houses, [{ id, ...cottage }]);
    await act(gm, "battle:clear", { keepTemplates: true });
    assert.deepEqual(game().battle.storeys[0].houses, []);
  });

  it("vai e volta no arquivo de sessão; arquivo antigo, sem casas, abre sem nenhuma", async () => {
    const { gm } = await setup();
    await act(gm, "house:add", { ...cottage, cover: "shingle" });
    const saved = structuredClone(game().battle.storeys[0].houses);
    const store = ctx.server.store;
    const file = JSON.parse(JSON.stringify(exportSession(store)));
    game().battle.storeys[0].houses = [];
    importSession(store, store.createPlayer("Mestre do arquivo", "gm"), file);
    assert.deepEqual(game().battle.storeys[0].houses, saved);
    delete file.game.battle.storeys[0].houses;
    importSession(store, store.createPlayer("Mestre antigo", "gm"), file);
    assert.deepEqual(game().battle.storeys[0].houses, []);
  });
});

describe("casa de telhado: formatos", () => {
  it("todo formato tem lote de casas inteiras", () => {
    for (const model of HOUSE_MODELS) assert.ok(Number.isInteger(HOUSE_SIZE[model].cols) && Number.isInteger(HOUSE_SIZE[model].rows));
  });
});
