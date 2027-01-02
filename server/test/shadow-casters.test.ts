import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  CANOPY_BOTTOM,
  castsGroundShadow,
  HELD_TORCH_ABOVE,
  tokenCaster,
  tokenGroundShadow,
  TOKEN_HEIGHT,
  TORCH_HEIGHT,
} from "../../client/src/map/ground/shadowCasters";

/** Sombra por objeto (docs/design/sombras.md): alturas de tokens e tochas no mapa de alturas. */

describe("alturas da sombra por objeto", () => {
  it("token pelo tamanho e tocha pelo desenho", () => {
    assert.deepEqual(TOKEN_HEIGHT, { tiny: 0.5, small: 0.9, medium: 1.2, large: 2, huge: 3, gargantuan: 4 });
    assert.deepEqual(TORCH_HEIGHT, {
      stick: 1.2,
      iron: 1.6,
      brazier: 0.6,
      sconce: 1.6,
      campfire: 0.4,
      lantern: 1,
      candles: 0.8,
      candelabra: 1.5,
      oilLamp: 0.7,
      orb: 1,
    });
    assert.equal(HELD_TORCH_ABOVE, 0.3);
  });

  it("o disco do token tem o raio da metade do span e a altura do tamanho", () => {
    assert.deepEqual(tokenCaster("a", { x: 2, y: 3 }, 2, "large"), { id: "a", x: 2, y: 3, radius: 1, height: 2 });
  });

  it("quem está voando não faz a sombra de quem está no chão; escavando, continua como no chão", () => {
    assert.equal(castsGroundShadow({ elevation: 30 }), false);
    assert.equal(castsGroundShadow({}), true);
    assert.equal(castsGroundShadow({ elevation: 0 }), true);
    assert.equal(castsGroundShadow({ elevation: -10 }), true);
  });

  it("a copa começa acima da tocha de um token médio e das tochas fixas (não apaga a tocha embaixo dela)", () => {
    assert.ok(CANOPY_BOTTOM > TOKEN_HEIGHT.medium + HELD_TORCH_ABOVE);
    assert.ok(CANOPY_BOTTOM > Math.max(...Object.values(TORCH_HEIGHT)));
  });

  it("a sombrinha fixa do token só sai com o chão na placa e a luz da cena", () => {
    assert.equal(tokenGroundShadow(true, true), false);
    assert.equal(tokenGroundShadow(true, false), true);
    assert.equal(tokenGroundShadow(false, true), true);
    assert.equal(tokenGroundShadow(false, false), true);
  });
});
