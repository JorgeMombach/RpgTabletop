import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { LIMITS, SHIP_HULLS, SHIP_KINDS, shipEnds, shipSizes, type ActionResult, type Ship } from "@rpg/shared";
import { exportSession, importSession } from "../src/session-file";
import { act, join, stateWhere, useServer, type Client } from "./helpers";

// Navios (docs/design/navio.md, ADR-26): peças do mapa da cena, com o convés no chão; só o mestre põe, muda e apaga.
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

const schooner: Omit<Ship, "id"> = { kind: "schooner", size: "large", col: 10, row: 5.5, rotation: 0, seed: 11, rigging: true };
const galleon: Omit<Ship, "id"> = { ...schooner, kind: "galleon", col: 15 };

let ipSeq = 1;
async function setup() {
  const gm: Client = await client();
  await join(gm, "Mestre");
  const ana: Client = await client(`10.79.0.${ipSeq++}`);
  await join(ana, "Ana");
  game().battle.storeys[0].ships = [];
  return { gm, ana };
}

describe("navio: contas", () => {
  it("proa e popa seguem o tamanho e o giro (proa em +x com giro 0)", () => {
    assert.equal(SHIP_HULLS.schooner.large.length, 14);
    assert.equal(SHIP_HULLS.schooner.small?.length, 8);
    assert.equal(SHIP_HULLS.galleon.large.length, 24);
    assert.deepEqual(shipEnds(schooner), [
      { x: 17, y: 5.5 },
      { x: 3, y: 5.5 },
    ]);
    const [bow, stern] = shipEnds({ ...schooner, size: "small", rotation: 90 });
    assert.ok(Math.abs(bow.x - 10) < 1e-9 && Math.abs(bow.y - 9.5) < 1e-9, "giro de 90°: proa para baixo na tela");
    assert.ok(Math.abs(stern.x - 10) < 1e-9 && Math.abs(stern.y - 1.5) < 1e-9);
    assert.deepEqual(shipEnds(galleon), [
      { x: 27, y: 5.5 },
      { x: 3, y: 5.5 },
    ]);
  });

  it("a escuna tem dois tamanhos; o galeão, um só", () => {
    assert.deepEqual(SHIP_KINDS, ["schooner", "galleon"]);
    assert.deepEqual(shipSizes("schooner"), ["large", "small"]);
    assert.deepEqual(shipSizes("galleon"), ["large"]);
  });
});

describe("navios: servidor", () => {
  it("o mestre põe, muda e apaga; o jogador é recusado", async () => {
    const { gm, ana } = await setup();
    const [id] = idsOf(await act(gm, "ship:add", { ...schooner, col: 10.004, rotation: -90 }));
    assert.deepEqual(game().battle.storeys[0].ships, [{ id, ...schooner, rotation: 270 }]);
    assert.ok((await act(gm, "ship:update", { id, col: 12.345, rotation: 45.4, size: "small", rigging: false, seed: 77 })).ok);
    assert.deepEqual(game().battle.storeys[0].ships[0], { id, ...schooner, col: 12.35, rotation: 45, size: "small", rigging: false, seed: 77 });
    assert.match(errorOf(await act(ana, "ship:add", schooner)), /permissão/);
    assert.match(errorOf(await act(ana, "ship:update", { id, col: 1 })), /permissão/);
    assert.match(errorOf(await act(ana, "ship:remove", { ids: [id] })), /permissão/);
    assert.ok((await act(gm, "ship:remove", { ids: [id] })).ok);
    assert.deepEqual(game().battle.storeys[0].ships, []);
  });

  it("sem tamanho, giro, variação e mastros: escuna grande, reta, sorteada e com as velas", async () => {
    const { gm } = await setup();
    idsOf(await act(gm, "ship:add", { kind: "schooner", col: 10, row: 5.5 }));
    const [{ id: _id, seed, ...ship }] = game().battle.storeys[0].ships;
    assert.deepEqual(ship, { kind: "schooner", size: "large", col: 10, row: 5.5, rotation: 0, rigging: true });
    assert.ok(Number.isInteger(seed) && seed >= 0);
  });

  it("recusas não mudam nada", async () => {
    const { gm } = await setup();
    const [id] = idsOf(await act(gm, "ship:add", schooner));
    const before = structuredClone(game().battle.storeys[0].ships);
    assert.match(errorOf(await act(gm, "ship:add", { ...schooner, kind: "submarino" as Ship["kind"] })), /Navio inválido/);
    assert.match(errorOf(await act(gm, "ship:add", { ...schooner, size: "enorme" as Ship["size"] })), /Navio inválido/);
    assert.match(errorOf(await act(gm, "ship:add", { ...schooner, col: Number.NaN })), /Lugar do navio inválido/);
    assert.match(errorOf(await act(gm, "ship:add", { ...schooner, rotation: "torto" as unknown as number })), /Giro do navio/);
    assert.match(errorOf(await act(gm, "ship:update", { id: "nenhum", col: 1 })), /Navio não encontrado/);
    assert.match(errorOf(await act(gm, "ship:update", { id, col: 1, rigging: "sim" as unknown as boolean })), /Navio inválido/);
    assert.match(errorOf(await act(gm, "ship:remove", { ids: "todos" as unknown as string[] })), /Navio inválido/);
    assert.deepEqual(game().battle.storeys[0].ships, before);
  });

  it("galeão: um tamanho só; o pequeno é recusado ao pôr, ao mudar e no arquivo", async () => {
    const { gm } = await setup();
    const [id] = idsOf(await act(gm, "ship:add", { kind: "galleon", col: 15, row: 5.5, seed: 11 }));
    assert.deepEqual(game().battle.storeys[0].ships, [{ id, ...galleon }]);
    assert.match(errorOf(await act(gm, "ship:add", { ...galleon, size: "small" })), /Navio inválido/);
    assert.match(errorOf(await act(gm, "ship:update", { id, size: "small" })), /Navio inválido/);
    const [small] = idsOf(await act(gm, "ship:add", { ...schooner, size: "small", row: 20 }));
    assert.match(errorOf(await act(gm, "ship:update", { id: small, kind: "galleon" })), /Navio inválido/);
    assert.ok((await act(gm, "ship:update", { id: small, kind: "galleon", size: "large" })).ok);
    assert.equal(game().battle.storeys[0].ships[1].kind, "galleon");

    const store = ctx.server.store;
    const file = JSON.parse(JSON.stringify(exportSession(store)));
    file.game.battle.storeys[0].ships[0].size = "small";
    const before = structuredClone(game().battle.storeys[0].ships);
    assert.throws(() => importSession(store, store.createPlayer("Mestre do arquivo", "gm"), file), /Navio inválido/);
    assert.deepEqual(game().battle.storeys[0].ships, before, "arquivo recusado não muda a mesa");
  });

  it("trocar a escuna pelo galeão confere a moldura: ele é mais comprido", async () => {
    const { gm } = await setup();
    game().battle.storeys[0].map.frame = { cols: 20, rows: 12, style: "wood" };
    const [id] = idsOf(await act(gm, "ship:add", schooner));
    assert.match(errorOf(await act(gm, "ship:update", { id, kind: "galleon" })), /Fora da moldura/);
    assert.equal(game().battle.storeys[0].ships[0].kind, "schooner");
    game().battle.storeys[0].map.frame = { cols: 30, rows: 12, style: "wood" };
    assert.ok((await act(gm, "ship:update", { id, kind: "galleon", col: 15 })).ok);
    delete game().battle.storeys[0].map.frame;
  });

  it("limite de navios da cena", async () => {
    const { gm } = await setup();
    for (let index = 0; index < LIMITS.ships; index++) idsOf(await act(gm, "ship:add", { ...schooner, row: index * 5 }));
    assert.match(errorOf(await act(gm, "ship:add", schooner)), /Limite de 4 navios/);
    assert.equal(game().battle.storeys[0].ships.length, LIMITS.ships);
  });

  it("com moldura, proa e popa ficam dentro; o que não mexe no lugar vale mesmo com o navio já fora", async () => {
    const { gm } = await setup();
    const [id] = idsOf(await act(gm, "ship:add", schooner));
    game().battle.storeys[0].map.frame = { cols: 20, rows: 12, style: "wood" };
    assert.match(errorOf(await act(gm, "ship:update", { id, col: 14 })), /Fora da moldura/);
    assert.match(errorOf(await act(gm, "ship:update", { id, rotation: 90 })), /Fora da moldura/);
    assert.match(errorOf(await act(gm, "ship:add", { ...schooner, col: 5 })), /Fora da moldura/);
    assert.ok((await act(gm, "ship:update", { id, col: 12 })).ok);
    game().battle.storeys[0].map.frame = { cols: 10, rows: 12, style: "wood" };
    assert.ok((await act(gm, "ship:update", { id, rigging: false })).ok);
    assert.equal(game().battle.storeys[0].ships[0].rigging, false);
    delete game().battle.storeys[0].map.frame;
  });

  it("todos recebem o navio, como o piso e as pontes", async () => {
    const { gm, ana } = await setup();
    const seen = stateWhere(ana, (state) => state.battle.ships.length === 1);
    const [id] = idsOf(await act(gm, "ship:add", schooner));
    assert.deepEqual((await seen).battle.ships, [{ id, ...schooner }]);
  });

  it("são da cena: trocar de cena guarda e devolve; trocar o grid mantém; limpar o campo apaga", async () => {
    const { gm } = await setup();
    const porto = game().sceneId;
    idsOf(await act(gm, "ship:add", schooner));
    const saved = structuredClone(game().battle.storeys[0].ships);
    const [cripta] = idsOf(await act(gm, "scene:add", { name: "Cripta" }));
    await act(gm, "scene:switch", { id: cripta });
    assert.deepEqual(game().battle.storeys[0].ships, []);
    await act(gm, "scene:switch", { id: porto });
    assert.deepEqual(game().battle.storeys[0].ships, saved);
    assert.ok((await act(gm, "battle:grid", { grid: "hexRows" })).ok);
    assert.deepEqual(game().battle.storeys[0].ships, saved);
    assert.ok((await act(gm, "battle:grid", { grid: "square" })).ok);
    await act(gm, "battle:clear", { keepTemplates: true });
    assert.deepEqual(game().battle.storeys[0].ships, []);
  });

  it("vai e volta no arquivo de sessão; arquivo antigo, sem navios, abre sem nenhum", async () => {
    const { gm } = await setup();
    await act(gm, "ship:add", { ...schooner, rigging: false });
    const saved = structuredClone(game().battle.storeys[0].ships);
    const store = ctx.server.store;
    const file = JSON.parse(JSON.stringify(exportSession(store)));
    game().battle.storeys[0].ships = [];
    importSession(store, store.createPlayer("Mestre do arquivo", "gm"), file);
    assert.deepEqual(game().battle.storeys[0].ships, saved);
    // o arquivo de antes do galeão só tinha escunas, com estes mesmos campos
    file.game.battle.storeys[0].ships = [
      { id: "antiga", ...schooner },
      { id: "antiga2", ...schooner, size: "small" },
    ];
    importSession(store, store.createPlayer("Mestre da escuna", "gm"), file);
    assert.deepEqual(game().battle.storeys[0].ships, file.game.battle.storeys[0].ships);
    delete file.game.battle.storeys[0].ships;
    importSession(store, store.createPlayer("Mestre antigo", "gm"), file);
    assert.deepEqual(game().battle.storeys[0].ships, []);
  });
});
