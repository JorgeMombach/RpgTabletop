import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it, mock } from "node:test";
import { FollowDraw } from "../../client/src/map/ground/followDraw";

// Arrastar um token não pode pedir um desenho do chão por passo do mouse (docs/design/desempenho.md).
describe("desenho de quem segue a peça arrastada", () => {
  let clock = 0;
  let draws = 0;
  let follow: FollowDraw;
  const pass = (ms: number) => {
    clock += ms;
    mock.timers.tick(ms);
  };

  beforeEach(() => {
    mock.timers.enable({ apis: ["setTimeout"] });
    clock = 0;
    draws = 0;
    follow = new FollowDraw(
      () => {
        draws++;
        follow.drawn();
      },
      33,
      () => clock,
    );
  });
  afterEach(() => mock.timers.reset());

  it("com a animação rodando, só marca: o quadro dela leva o pedido", () => {
    for (let step = 0; step < 60; step++) {
      follow.ask(true);
      pass(16);
    }
    assert.equal(draws, 0);
    assert.equal(follow.pending, true);
    follow.drawn();
    assert.equal(follow.pending, false);
  });

  it("sem animação, desenha o primeiro passo logo e os outros no máximo a cada 33 ms", () => {
    follow.ask(false);
    pass(0);
    assert.equal(draws, 1);
    for (let step = 0; step < 60; step++) {
      follow.ask(false);
      pass(16);
    }
    assert.ok(draws >= 18 && draws <= 31, `${draws} desenhos em 960 ms`);
  });

  it("sem animação, o último passo não se perde", () => {
    follow.ask(false);
    pass(0);
    follow.ask(false);
    pass(33);
    assert.equal(draws, 2);
    assert.equal(follow.pending, false);
  });

  it("um desenho feito por outro motivo dispensa o que estava marcado", () => {
    follow.ask(false);
    pass(0);
    follow.ask(false);
    follow.drawn();
    pass(100);
    assert.equal(draws, 1);
  });

  it("fechado o mapa, nada mais desenha", () => {
    follow.ask(false);
    follow.dispose();
    pass(100);
    assert.equal(draws, 0);
  });
});
