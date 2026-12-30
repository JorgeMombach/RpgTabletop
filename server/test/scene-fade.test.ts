import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { SceneFade } from "../../client/src/map/ground/sceneFade";
import { SCENE_BLEND_SECONDS, SCENE_LIGHT } from "../../client/src/map/ground/sceneLight";

describe("troca suave da luz da cena", () => {
  /** Uma troca da noite para o dia, com o relógio na mão. */
  function dawn() {
    let now = 1000;
    const fade = new SceneFade(() => now);
    fade.jump(SCENE_LIGHT.night);
    fade.turn(SCENE_LIGHT.day, true);
    return { fade, wait: (seconds: number) => (now += seconds * 1000) };
  }

  it("anda com o tempo e só descansa com a luz nova já desenhada", () => {
    const { fade, wait } = dawn();
    wait(SCENE_BLEND_SECONDS / 2);
    const middle = fade.step().ambient[0];
    assert.ok(middle > SCENE_LIGHT.night.ambient[0] && middle < SCENE_LIGHT.day.ambient[0]);
    assert.equal(fade.settling, true);
    wait(SCENE_BLEND_SECONDS);
    for (let frame = 0; frame < 5; frame++) fade.step();
    assert.deepEqual([fade.current.ambient, fade.settling], [SCENE_LIGHT.day.ambient, false]);
  });

  it("aba escondida: sem nenhum quadro no meio, ainda pede os do fim ao voltar", () => {
    const { fade, wait } = dawn();
    fade.step();
    wait(60);
    assert.equal(fade.settling, true, "o tempo passou, mas a tela ficou na luz antiga");
    fade.step();
    assert.deepEqual(fade.current.ambient, SCENE_LIGHT.day.ambient);
  });

  it("sem animação, troca no primeiro desenho e não pede outros", () => {
    const { fade } = dawn();
    fade.turn(SCENE_LIGHT.night, false);
    assert.equal(fade.settling, false);
    assert.deepEqual(fade.step().ambient, SCENE_LIGHT.night.ambient);
  });
});
