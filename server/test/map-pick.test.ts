import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { MapChest, MapProp, MapTorch, SceneMarker, Wall } from "@rpg/shared";
import { liveMapThing, pickMapThing, type PickScene } from "../../client/src/map/mapPick";

// Menu do botão direito no mapa (B-32): o que está embaixo do ponteiro, em casas, sem o Konva.
describe("menu do mapa: o que está embaixo do ponteiro", () => {
  const door: Wall = { id: "door", from: { col: 2, row: 2 }, to: { col: 3, row: 2 }, door: { open: false } };
  const pane: Wall = { id: "window", from: { col: 5, row: 2 }, to: { col: 6, row: 2 }, window: { closed: false } };
  const plainWall: Wall = { id: "wall", from: { col: 0, row: 6 }, to: { col: 4, row: 6 } };
  const chest: MapChest = { id: "chest", col: 1, row: 4, name: "Baú", style: "wood", loot: [] };
  const hiddenChest: MapChest = { id: "hidden", col: 7, row: 4, name: "Baú", style: "iron", hidden: true, loot: [] };
  const torch: MapTorch = { id: "torch", col: 4.5, row: 8.5, style: "brazier" };
  const tree: MapProp = { id: "tree", kind: "tree", col: 10, row: 10, size: 2, rotation: 0, seed: 1, above: true, blocks: true };
  const barrel: MapProp = { id: "barrel", kind: "barrel", col: 10.9, row: 10, size: 1, rotation: 0, seed: 2, above: false, blocks: false };
  const scene: PickScene = { walls: [door, pane, plainWall], chests: [chest, hiddenChest], torches: [torch], props: [tree, barrel], markers: [] };

  it("porta e janela pela linha, com folga; parede comum não tem menu", () => {
    assert.deepEqual(pickMapThing(scene, { x: 2.5, y: 2.25 }, "square", true), { kind: "door", wall: door });
    assert.deepEqual(pickMapThing(scene, { x: 5.5, y: 1.8 }, "square", true), { kind: "window", wall: pane });
    assert.deepEqual(pickMapThing(scene, { x: 2, y: 6 }, "square", true), { kind: "floor", cell: { col: 2, row: 6 } });
  });

  it("baú, tocha e objeto; no meio de dois objetos, o que está mais por dentro", () => {
    assert.deepEqual(pickMapThing(scene, { x: 1.2, y: 4.9 }, "square", true), { kind: "chest", chest });
    assert.deepEqual(pickMapThing(scene, { x: 4.6, y: 8.4 }, "square", true), { kind: "torch", torch });
    assert.deepEqual(pickMapThing(scene, { x: 10.1, y: 10 }, "square", true), { kind: "prop", prop: tree });
    assert.deepEqual(pickMapThing(scene, { x: 10.85, y: 10 }, "square", true), { kind: "prop", prop: barrel });
  });

  it("sem nada, o chão: a casa do ponto", () => {
    assert.deepEqual(pickMapThing(scene, { x: 14.3, y: 3.7 }, "square", true), { kind: "floor", cell: { col: 14, row: 3 } });
  });

  it("jogador: só porta e baú visível; janela, tocha, objeto e baú oculto viram chão", () => {
    assert.deepEqual(pickMapThing(scene, { x: 2.5, y: 2 }, "square", false), { kind: "door", wall: door });
    assert.deepEqual(pickMapThing(scene, { x: 1.5, y: 4.5 }, "square", false), { kind: "chest", chest });
    assert.equal(pickMapThing(scene, { x: 5.5, y: 2 }, "square", false).kind, "floor");
    assert.equal(pickMapThing(scene, { x: 7.5, y: 4.5 }, "square", false).kind, "floor");
    assert.equal(pickMapThing(scene, { x: 4.5, y: 8.5 }, "square", false).kind, "floor");
    assert.equal(pickMapThing(scene, { x: 10, y: 10 }, "square", false).kind, "floor");
  });

  it("marcador: o menu aberto acompanha o que mudou e fecha se ele foi apagado", () => {
    const marker: SceneMarker = { id: "marker", col: 1, row: 1, icon: "flag", name: "", text: "" };
    const released: SceneMarker = { ...marker, shared: true };
    assert.deepEqual(liveMapThing({ kind: "marker", marker }, { ...scene, markers: [released] }), { kind: "marker", marker: released });
    assert.equal(liveMapThing({ kind: "marker", marker }, scene), null);
  });
});
