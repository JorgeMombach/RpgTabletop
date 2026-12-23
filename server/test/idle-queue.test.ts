import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { runIdleQueue, type IdleScheduler } from "../../client/src/map/idleQueue";

// Fila que prepara as imagens do painel Construir em segundo plano (B-23): um trabalho por vez, sem desistir.

/** Agendador de mentira: guarda os pedidos (com a espera) e roda um de cada vez quando o teste manda. */
function fakeScheduler() {
  const asked: { run: () => void; delay: number; cancelled: boolean }[] = [];
  const schedule: IdleScheduler = (run, delay) => {
    const request = { run, delay, cancelled: false };
    asked.push(request);
    return () => {
      request.cancelled = true;
    };
  };
  /** Roda o próximo pedido e devolve a espera que ele tinha (`null` = nada mais pedido). */
  const runNext = (): number | null => {
    const next = asked.shift();
    if (!next) return null;
    if (!next.cancelled) next.run();
    return next.delay;
  };
  return { schedule, asked, runNext };
}

describe("fila de preparo das imagens", () => {
  it("roda um trabalho por vez, na ordem, e para quando acaba", () => {
    const { schedule, runNext } = fakeScheduler();
    const done: string[] = [];
    runIdleQueue(
      ["a", "b", "c"].map((name) => () => (done.push(name), true)),
      schedule,
      500,
    );
    assert.deepEqual(done, []);
    runNext();
    assert.deepEqual(done, ["a"]);
    runNext();
    runNext();
    assert.deepEqual(done, ["a", "b", "c"]);
    assert.equal(runNext(), null);
  });

  it("o que ainda não dá volta para o fim e é tentado de novo, sem desistir", () => {
    const { schedule, runNext } = fakeScheduler();
    const order: string[] = [];
    // o programa da escada leva muito para compilar: 30 tentativas sem ficar pronto
    let stairTries = 0;
    const stair = () => (order.push("escada"), ++stairTries > 30);
    const floor = () => (order.push("piso"), true);
    runIdleQueue([stair, floor], schedule, 500);
    for (let step = 0; step < 100 && runNext() !== null; step++);
    assert.equal(order[0], "escada");
    assert.equal(order[1], "piso");
    assert.equal(stairTries, 31);
    assert.equal(order.at(-1), "escada");
  });

  it("depois de uma volta inteira sem nada pronto, espera antes de perguntar de novo", () => {
    const { schedule, runNext } = fakeScheduler();
    let ready = false;
    runIdleQueue([() => ready, () => ready], schedule, 500);
    assert.equal(runNext(), 0);
    // a volta: o segundo também não ficou pronto -> o próximo pedido espera
    assert.equal(runNext(), 0);
    ready = true;
    // o pedido com espera roda o primeiro (agora pronto); o segundo vem logo em seguida
    assert.equal(runNext(), 500);
    assert.equal(runNext(), 0);
    assert.equal(runNext(), null);
  });

  it("parar cancela o pedido que estava na fila", () => {
    const { schedule, asked, runNext } = fakeScheduler();
    let ran = 0;
    const stop = runIdleQueue([() => (ran++, true), () => (ran++, true)], schedule, 500);
    runNext();
    stop();
    assert.equal(asked.at(-1)?.cancelled, true);
    runNext();
    assert.equal(ran, 1);
  });
});
