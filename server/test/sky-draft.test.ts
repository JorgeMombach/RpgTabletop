import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { DRAG_END_EVENTS, HourDraft, startsDrag, type DraftScheduler } from "../../client/src/map/hourDraft";

// Hora local do relógio do céu enquanto o mestre gira (B-38) e o giro que nunca soltava (B-52: "ficou de noite para
// sempre" na tela do mestre, com o servidor andando).

const SEND_MS = 500;

/** Relógio de mentira: guarda os pedidos e roda o próximo quando o teste manda. */
function fakeDraft() {
  const sent: number[] = [];
  const shown: (number | null)[] = [];
  const timers: { run: () => void; cancelled: boolean }[] = [];
  const schedule: DraftScheduler = (run) => {
    const timer = { run, cancelled: false };
    timers.push(timer);
    return () => {
      timer.cancelled = true;
    };
  };
  const draft = new HourDraft(
    (minutes) => sent.push(minutes),
    (minutes) => shown.push(minutes),
    schedule,
    SEND_MS,
  );
  /** Roda os intervalos pendentes (como se o tempo passasse até a corrente parar). */
  const runTimers = () => {
    for (let guard = 0; guard < 20; guard++) {
      const next = timers.shift();
      if (!next) return;
      if (!next.cancelled) next.run();
    }
  };
  /** Hora que a tela do mestre mostra agora (`null` = a do servidor). */
  const local = () => (shown.length === 0 ? null : shown.at(-1));
  return { draft, sent, local, runTimers };
}

describe("hora local do relógio do céu", () => {
  it("girar e soltar: a última hora vai ao servidor e a hora local sai", () => {
    const { draft, sent, local, runTimers } = fakeDraft();
    draft.grab();
    draft.queue(20 * 60);
    draft.queue(21 * 60);
    draft.queue(22 * 60);
    assert.deepEqual(sent, [20 * 60], "um envio por intervalo");
    assert.equal(local(), 22 * 60);
    draft.release();
    assert.deepEqual(sent, [20 * 60, 22 * 60], "a última vai ao soltar");
    assert.equal(local(), 22 * 60, "fica até a resposta chegar");
    runTimers();
    assert.equal(local(), null, "vale a hora do servidor");
  });

  it("rodinha (sem segurar): a hora local sai sozinha depois do último envio", () => {
    const { draft, sent, local, runTimers } = fakeDraft();
    draft.queue(23 * 60);
    draft.queue(23 * 60 + 15);
    runTimers();
    assert.deepEqual(sent, [23 * 60, 23 * 60 + 15]);
    assert.equal(local(), null);
  });

  it("giro que nunca solta (Esc no meio, o relógio fechou): a hora local não fica presa", () => {
    const { draft, sent, local, runTimers } = fakeDraft();
    draft.grab();
    draft.queue(22 * 60);
    draft.queue(23 * 60);
    runTimers();
    assert.equal(local(), 23 * 60, "sem soltar, a noite local ficava para sempre");
    draft.abandon();
    assert.equal(local(), null, "fechar o relógio solta a hora local");
    assert.equal(sent.at(-1), 23 * 60, "e o que faltava foi ao servidor");
    // Depois de soltar, um giro novo funciona como antes.
    draft.queue(8 * 60);
    runTimers();
    assert.equal(local(), null);
  });

  it("só o botão principal gira; o navegador tirar o ponteiro também termina o arraste", () => {
    assert.equal(startsDrag(0), true, "esquerdo, dedo ou caneta");
    assert.equal(startsDrag(2), false, "direito: o menu do navegador engolia o soltar");
    assert.equal(startsDrag(1), false, "meio");
    assert.ok(DRAG_END_EVENTS.includes("lostpointercapture"));
  });
});
