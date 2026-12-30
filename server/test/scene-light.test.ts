import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { DAY_MINUTES, LIGHT_PRESETS, type LightId } from "@rpg/shared";
import { BUILD_FLOOR, CLOSED_FLOOR, GM_FLOOR, SCENE_LIGHT, gmFloor, litClock, sceneLightAt } from "../../client/src/map/ground/sceneLight";

// B-31: a luz do mapa é contínua pela hora do dia; nas horas das luzes de antes ela é exatamente a luz de antes.
describe("luz da cena pela hora do dia", () => {
  it("nas horas de LIGHT_PRESETS a luz é a de antes (arquivo antigo abre igual)", () => {
    for (const light of Object.keys(LIGHT_PRESETS) as LightId[]) {
      const { minutes, moon } = LIGHT_PRESETS[light];
      assert.deepEqual(sceneLightAt(minutes, moon), SCENE_LIGHT[light], light);
    }
  });

  it("de madrugada é a noite (luar com lua); ao meio-dia a sombra é curta; de manhã o sol vem do outro lado", () => {
    assert.deepEqual(sceneLightAt(2 * 60, false), SCENE_LIGHT.night);
    assert.deepEqual(sceneLightAt(2 * 60, true), SCENE_LIGHT.moon);
    assert.ok(sceneLightAt(12 * 60 + 30, false).shadowCells < SCENE_LIGHT.day.shadowCells);
    assert.ok(sceneLightAt(7 * 60, false).sunDirection[0] < 0, "de manhã a sombra cai para o outro lado");
    assert.ok(SCENE_LIGHT.dusk.sunDirection[0] > 0);
  });

  it("muda aos poucos: um minuto a mais nunca dá salto na luz", () => {
    let previous = sceneLightAt(0, true);
    for (let minutes = 1; minutes < DAY_MINUTES; minutes++) {
      const light = sceneLightAt(minutes, true);
      const jump = Math.max(
        ...light.ambient.map((value, index) => Math.abs(value - previous.ambient[index])),
        Math.abs(light.shadowCells - previous.shadowCells),
      );
      assert.ok(jump < 0.02, `salto às ${minutes} min: ${jump}`);
      previous = light;
    }
  });

  it("cena fechada (B-32): acende como a noite sem lua a qualquer hora; aberta, pela hora e pela lua", () => {
    const closed = litClock({ minutes: 12 * 60, moon: true, indoor: true });
    assert.deepEqual(sceneLightAt(closed.minutes, closed.moon), SCENE_LIGHT.night);
    assert.deepEqual(litClock({ minutes: 12 * 60, moon: true }), { minutes: 12 * 60, moon: true });
  });
});

// B-103: construindo no escuro, o mapa clareia na tela do mestre.
describe("brilho mínimo do mestre", () => {
  const floorAt = (light: LightId, building: boolean) => gmFloor(LIGHT_PRESETS[light].minutes, LIGHT_PRESETS[light].moon, building);

  it("com ferramenta do Construir: clareia de noite, no luar e em lugar fechado; de dia e ao entardecer, não muda", () => {
    assert.deepEqual([floorAt("night", true), floorAt("moon", true)], [BUILD_FLOOR, BUILD_FLOOR]);
    assert.deepEqual([floorAt("day", true), floorAt("dusk", true)], [GM_FLOOR, GM_FLOOR]);
    const cellar = litClock({ minutes: 12 * 60, moon: false, indoor: true });
    assert.deepEqual(gmFloor(cellar.minutes, cellar.moon, true), BUILD_FLOOR);
  });

  it("sem ferramenta na mão, é o de sempre", () => {
    for (const light of Object.keys(LIGHT_PRESETS) as LightId[]) assert.deepEqual(floorAt(light, false), GM_FLOOR);
  });

  it("lugar fechado sem ferramenta: um pouco mais claro que o de sempre, e menos que construindo (B-104)", () => {
    const cellar = litClock({ minutes: 12 * 60, moon: false, indoor: true });
    assert.deepEqual(gmFloor(cellar.minutes, cellar.moon, false, true), CLOSED_FLOOR);
    assert.deepEqual(gmFloor(cellar.minutes, cellar.moon, true, true), BUILD_FLOOR);
    CLOSED_FLOOR.color.forEach((value, index) => assert.ok(value > GM_FLOOR.color[index] && value < BUILD_FLOOR.color[index]));
  });

  it("é mais claro que o de sempre, e a tocha ainda aparece por cima", () => {
    BUILD_FLOOR.color.forEach((value, index) => assert.ok(value > GM_FLOOR.color[index] && value < 0.75));
  });
});
