import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { HeldSteps } from "../../client/src/map/heldSteps";

// Andar com a seta segurada (B-82): um passo por vez, no ritmo do deslize, sem acumular as repetições do teclado.

const REST_MS = 220;
type Arrow = "direita" | "baixo";

/** Relógio de mentira, com um servidor que responde `latency` ms depois (e recusa as teclas de `refused`). */
function walkBench(latency: number) {
  let clock = 0;
  let pending: { at: number; run: () => void }[] = [];
  const later = (run: () => void, delay: number) => {
    const entry = { at: clock + delay, run };
    pending.push(entry);
    return () => {
      pending = pending.filter((other) => other !== entry);
    };
  };
  const steps: { key: Arrow; at: number }[] = [];
  const refused = new Set<Arrow>();
  let waiting = 0;
  let mostWaiting = 0;
  const walk = new HeldSteps<Arrow>(
    (key) => {
      steps.push({ key, at: clock });
      mostWaiting = Math.max(mostWaiting, ++waiting);
      return new Promise((resolve) => {
        later(() => {
          waiting--;
          resolve(!refused.has(key));
        }, latency);
      });
    },
    REST_MS,
    later,
  );
  /** Passa o tempo de 1 em 1 ms, deixando as respostas chegarem. */
  const pass = async (ms: number) => {
    for (const end = clock + ms; clock < end;) {
      clock++;
      const due = pending.filter((entry) => entry.at <= clock);
      pending = pending.filter((entry) => entry.at > clock);
      for (const entry of due) entry.run();
      await new Promise((resolve) => setImmediate(resolve));
    }
  };
  /** Segura a tecla como o Windows: aperta, espera 500 ms e repete a cada 33 ms (sem soltar). */
  const hold = async (key: Arrow, ms: number) => {
    walk.press(key, false);
    await pass(Math.min(ms, 500));
    for (let held = 500; held < ms; held += 33) {
      walk.press(key, true);
      await pass(Math.min(33, ms - held));
    }
  };
  return { walk, steps, refused, pass, hold, mostWaiting: () => mostWaiting };
}

describe("seta segurada (B-82)", () => {
  it("um toque anda uma casa, mesmo demorado", async () => {
    const { walk, steps, hold, pass } = walkBench(10);
    await hold("direita", 450);
    walk.release("direita");
    await pass(2000);
    assert.equal(steps.length, 1);
  });

  it("toques rápidos seguidos não se perdem, um de cada vez", async () => {
    const { walk, steps, pass, mostWaiting } = walkBench(150);
    for (let tap = 0; tap < 6; tap++) {
      walk.press("direita", false);
      await pass(30);
      walk.release("direita");
      await pass(30);
    }
    await pass(2000);
    assert.equal(steps.length, 6);
    assert.equal(mostWaiting(), 1);
  });

  it("segurando, anda em ritmo constante e não acumula as repetições; ao soltar, para", async () => {
    const { walk, steps, hold, pass } = walkBench(10);
    await hold("direita", 2500);
    walk.release("direita");
    const walked = steps.length;
    const gaps = steps.slice(2).map((step, index) => step.at - steps[index + 1].at);
    assert.ok(walked >= 9 && walked <= 10, `${walked} passos em 2,5 s`);
    assert.deepEqual([...new Set(gaps)], [REST_MS + 10]);
    await pass(3000);
    assert.equal(steps.length, walked, "nada depois de soltar");
  });

  it("servidor lento: um passo em voo por vez, e só ele termina depois de soltar", async () => {
    const { walk, steps, hold, pass, mostWaiting } = walkBench(800);
    await hold("direita", 2500);
    walk.release("direita");
    const walked = steps.length;
    assert.equal(walked, 3);
    await pass(5000);
    assert.equal(steps.length, walked);
    assert.equal(mostWaiting(), 1);
  });

  it("vale a última seta apertada; soltou, volta para a que continua segurada", async () => {
    const { walk, steps, hold, pass } = walkBench(10);
    await hold("direita", 1000);
    walk.press("baixo", false);
    await pass(600);
    assert.deepEqual(new Set(steps.filter((step) => step.at > 1000).map((step) => step.key)), new Set(["baixo"]));
    walk.release("baixo");
    const changed = steps.length;
    await pass(600);
    assert.deepEqual(new Set(steps.slice(changed).map((step) => step.key)), new Set(["direita"]));
  });

  it("contra um obstáculo, tenta uma vez só; apertar de novo tenta de novo", async () => {
    const { walk, steps, refused, hold } = walkBench(10);
    refused.add("direita");
    await hold("direita", 2500);
    assert.equal(steps.length, 1);
    walk.release("direita");
    await hold("direita", 1000);
    assert.equal(steps.length, 2);
  });

  it("parou (janela sem foco, outro token): as repetições da tecla ainda segurada não andam", async () => {
    const { walk, steps, hold, pass } = walkBench(10);
    await hold("direita", 1000);
    walk.stop();
    const walked = steps.length;
    for (let repeat = 0; repeat < 20; repeat++) {
      walk.press("direita", true);
      await pass(33);
    }
    assert.equal(steps.length, walked);
  });

  it("a recusa de um passo de antes de parar não solta a tecla apertada depois", async () => {
    const { walk, steps, refused, pass } = walkBench(300);
    refused.add("direita");
    walk.press("direita", false);
    await pass(100);
    walk.stop();
    walk.press("direita", false);
    await pass(100);
    refused.clear();
    await pass(1000);
    assert.equal(steps.length, 2, "o toque novo saiu depois da resposta do antigo");
    walk.press("direita", true);
    assert.equal(steps.length, 3, "e segurar continua valendo");
  });
});
