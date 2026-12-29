import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { SCENE_SEED_MAX } from "@rpg/shared";
import { closeSceneGen, openSceneGen, openSceneGenAt, rerollSceneSeed, useSceneGenOpen } from "../../client/src/components/sceneGenStore";

// Janela *Gerar cena* (B-35): a prévia é gerada uma vez só ao abrir, então a semente nova chega junto com a abertura.
describe("janela gerar cena: semente", () => {
  it("abrir sorteia a semente na mesma mudança de estado (a prévia não é gerada duas vezes)", () => {
    closeSceneGen();
    const changes: object[] = [];
    const stop = useSceneGenOpen.subscribe((state) => changes.push(state));
    const realRandom = Math.random;
    Math.random = () => 0.5;
    try {
      openSceneGen();
    } finally {
      Math.random = realRandom;
      stop();
    }
    assert.equal(changes.length, 1);
    assert.deepEqual(changes[0], { open: true, seed: Math.floor(0.5 * (SCENE_SEED_MAX + 1)), from: null, wanted: null });
  });

  it("a busca abre no tipo procurado, e a abertura de sempre não herda ele (B-101)", () => {
    openSceneGenAt("cave");
    assert.equal(useSceneGenOpen.getState().wanted, "cave");
    closeSceneGen();
    openSceneGen();
    assert.equal(useSceneGenOpen.getState().wanted, null);
    closeSceneGen();
  });

  it("cada abertura e cada *Variar* trazem outra semente dentro do intervalo", () => {
    const seeds = new Set<number>();
    for (let attempt = 0; attempt < 20; attempt++) {
      openSceneGen();
      seeds.add(useSceneGenOpen.getState().seed);
      rerollSceneSeed();
      seeds.add(useSceneGenOpen.getState().seed);
      closeSceneGen();
    }
    assert.ok(seeds.size > 30);
    for (const seed of seeds) assert.ok(Number.isInteger(seed) && seed >= 0 && seed <= SCENE_SEED_MAX);
  });
});
