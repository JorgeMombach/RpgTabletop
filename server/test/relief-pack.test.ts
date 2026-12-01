import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { RELIEF_LEVELS } from "@rpg/shared";
import { packReliefWindow, RELIEF_HEIGHT_RANGE } from "../../client/src/map/ground/reliefPack";

// Pedaço do relevo empacotado no Worker (docs/design/desempenho.md): a altura em 16 bits, a suavidade em 8 e se está
// plano, numa passada só; o processo principal só guarda (antes ~2 ms por pedaço de 257 × 257, segurando a tela).
describe("relevo: pedaço empacotado no Worker", () => {
  const decode = (code: number) => (code / 65535) * RELIEF_HEIGHT_RANGE + RELIEF_LEVELS.min;

  it("altura e suavidade voltam iguais (dentro da precisão), fora da faixa encostam no limite", () => {
    const heights = Float32Array.from([0, 1.5, RELIEF_LEVELS.max, RELIEF_LEVELS.min, RELIEF_LEVELS.max + 4, RELIEF_LEVELS.min - 4, -0.75, 2.25, 0]);
    const soft = Float32Array.from([0, 0.5, 1, 2, -1, 0.25, 0, 0, 0]);
    const packed = packReliefWindow("0,0", heights, soft);
    assert.equal(packed.side, 3);
    assert.equal(packed.flat, false);
    const expected = [0, 1.5, RELIEF_LEVELS.max, RELIEF_LEVELS.min, RELIEF_LEVELS.max, RELIEF_LEVELS.min, -0.75, 2.25, 0];
    expected.forEach((value, index) => assert.ok(Math.abs(decode(packed.height[index]) - value) < 1e-3, `altura ${index}`));
    assert.deepEqual([...packed.soft], [0, 128, 255, 255, 0, 64, 0, 0, 0]);
    // as alturas em ponto flutuante continuam para objetos e escadas
    assert.equal(packed.heights, heights);
  });

  it("tudo no nível 0 e sem suavidade: plano", () => {
    assert.equal(packReliefWindow("1,0", new Float32Array(16), new Float32Array(16)).flat, true);
  });

  it("só a suavidade diferente de zero já não é plano", () => {
    const soft = new Float32Array(16);
    soft[15] = 0.1;
    assert.equal(packReliefWindow("1,0", new Float32Array(16), soft).flat, false);
  });
});
