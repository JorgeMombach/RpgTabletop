import { test } from "node:test";
import assert from "node:assert/strict";
import { keyPanStep, panNeedsSync } from "../../client/src/map/stagePan";

// B-07: o W A S D anda pelo mesmo caminho do arraste; a visão só vai para o React ao sair da folga do chão.
const screen = { width: 1000, height: 600 };

test("dentro da folga o palco anda sozinho, sem gravar a visão", () => {
  assert.equal(panNeedsSync({ x: 140, y: 0 }, { x: 0, y: 0 }, screen, 0.15), false);
  assert.equal(panNeedsSync({ x: -150, y: 90 }, { x: 0, y: 0 }, screen, 0.15), false);
});

test("saindo da folga em qualquer eixo, a visão vai para o React", () => {
  assert.equal(panNeedsSync({ x: 151, y: 0 }, { x: 0, y: 0 }, screen, 0.15), true);
  assert.equal(panNeedsSync({ x: 0, y: -91 }, { x: 0, y: 0 }, screen, 0.15), true);
});

test("um quadro de W A S D anda na velocidade pedida, também na diagonal", () => {
  assert.deepEqual(keyPanStep(new Set(["d"]), 0.1, 700), { x: -70, y: 0 });
  assert.deepEqual(keyPanStep(new Set(["w"]), 0.1, 700), { x: 0, y: 70 });
  const diagonal = keyPanStep(new Set(["a", "s"]), 0.1, 700);
  assert.ok(Math.abs(Math.hypot(diagonal.x, diagonal.y) - 70) < 1e-9);
  assert.ok(diagonal.x > 0 && diagonal.y < 0);
});

test("teclas opostas se anulam e nada segurado não anda", () => {
  assert.deepEqual(keyPanStep(new Set(["a", "d"]), 0.1, 700), { x: 0, y: 0 });
  assert.deepEqual(keyPanStep(new Set(), 0.1, 700), { x: 0, y: 0 });
});

test("um passo de W A S D (700 px/s, quadro de 16 ms) cabe muitas vezes na folga antes de gravar a visão", () => {
  let stage = { x: 0, y: 0 };
  let steps = 0;
  while (!panNeedsSync(stage, { x: 0, y: 0 }, screen, 0.15)) {
    const moved = keyPanStep(new Set(["d"]), 0.016, 700);
    stage = { x: stage.x + moved.x, y: stage.y + moved.y };
    steps++;
  }
  // antes do B-07, cada um desses quadros gravava a visão (um desenho completo do mapa por quadro)
  assert.ok(steps >= 10, `gravou a visão a cada ${steps} quadros`);
});
