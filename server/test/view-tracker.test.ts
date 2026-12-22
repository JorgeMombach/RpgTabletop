import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ViewTracker, zoomAround, type MapView } from "../../client/src/map/viewTracker";

// Zoom no gesto (B-56): cada passo da rodinha parte da visão mais nova, mesmo a que o React ainda não desenhou.
const CENTER = { x: 800, y: 450 };
const IN = 1.12;
const OUT = 1 / 1.12;
const step = (view: MapView, factor: number) => zoomAround(view, CENTER, factor, 0.1, 6);

/** O mapa como o React o desenha: só recebe a visão quando "redesenha" (`commit`). */
function mapWithLaggingReact(initial: MapView) {
  const tracker = new ViewTracker(initial);
  let rendered = initial;
  let sent: MapView | null = null;
  return {
    tracker,
    /** Passo da rodinha no palco (como o `zoomAt`): parte da visão mais nova. */
    wheel(factor: number) {
      tracker.hold(step(tracker.latest(), factor));
    },
    /** Fim do gesto: a visão vai para o React, que ainda não redesenhou. */
    settle() {
      sent = tracker.settle() ?? sent;
    },
    commit() {
      if (sent) rendered = sent;
      sent = null;
    },
    get rendered() {
      return rendered;
    },
  };
}

describe("visão mais nova no zoom (B-56)", () => {
  it("o zoom mantém parado o ponto embaixo do mouse", () => {
    const view = { x: 40, y: 40, scale: 1 };
    const next = zoomAround(view, CENTER, 2, 0.1, 6);
    assert.equal(next.scale, 2);
    assert.deepEqual({ x: (CENTER.x - next.x) / next.scale, y: (CENTER.y - next.y) / next.scale }, { x: CENTER.x - 40, y: CENTER.y - 40 });
    assert.equal(zoomAround(view, CENTER, 100, 0.1, 6).scale, 6);
  });

  it("aproximando: o passo que chega entre o fim do gesto e o redesenho segue em frente", () => {
    const map = mapWithLaggingReact({ x: 0, y: 0, scale: 1 });
    map.wheel(IN);
    map.wheel(IN);
    map.wheel(IN);
    map.settle();
    // a rodinha não parou de verdade: mais um passo antes de o React redesenhar
    map.wheel(IN);
    map.commit();
    map.settle();
    map.commit();
    assert.ok(Math.abs(map.rendered.scale - IN ** 4) < 1e-9, `escala ${map.rendered.scale}, esperada ${IN ** 4}`);
  });

  it("afastando: o passo depois de mandar a visão ao React parte dela, não da desenhada", () => {
    const tracker = new ViewTracker({ x: 0, y: 0, scale: 1 });
    // o afastamento passou da folga do chão: a visão vai direto ao React (sem pendente)
    const sent = tracker.request(step(tracker.latest(), OUT));
    // o React ainda está desenhando a escala 1: o próximo passo tem que partir da mandada
    tracker.hold(step(tracker.latest(), OUT));
    const settled = tracker.settle();
    assert.ok(settled && settled.scale < sent.scale, `escala ${settled?.scale} devia ficar abaixo de ${sent.scale}`);
    assert.ok(Math.abs((settled?.scale ?? 0) - OUT ** 2) < 1e-9);
  });

  it("mudança de visão no meio do gesto parte do passo pendente", () => {
    const tracker = new ViewTracker({ x: 0, y: 0, scale: 1 });
    tracker.hold({ x: -100, y: -50, scale: 1.5 });
    const next = tracker.request((current) => ({ ...current, x: current.x + 10 }));
    assert.deepEqual(next, { x: -90, y: -50, scale: 1.5 });
    assert.equal(tracker.settle(), null, "o pendente já entrou");
    assert.deepEqual(tracker.latest(), next);
  });
});
