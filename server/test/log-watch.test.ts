import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { checkWatch, OPENING_MS, watchAnswered, watchFrom, type LogWatch } from "../../client/src/logWatch";

/** Confere a cada 3 s, sem resposta nenhuma, e diz quando a mesa desiste. */
function givesUpAt(start: LogWatch, from: number): number {
  let watch: LogWatch | null = start;
  for (let now = from; now < from + 120_000; now += 3000) {
    watch = checkWatch(watch, now);
    if (!watch) return now - from;
  }
  return Infinity;
}

describe("janela do log: quando a mesa desiste dela", () => {
  it("recém-aberta, tem a folga inteira para carregar, a qualquer hora da conferência", () => {
    assert.ok(givesUpAt(watchFrom(1000), 1000) >= OPENING_MS);
    assert.ok(givesUpAt(watchFrom(1000), 3999) + 2999 >= OPENING_MS);
  });

  it("depois de responder, uma conferência sem resposta basta", () => {
    assert.equal(givesUpAt(watchAnswered(), 50_000), 3000);
    // respondeu ainda na folga: a folga acabou
    const first = checkWatch(watchFrom(0), 3000);
    assert.ok(first);
    assert.equal(givesUpAt(watchAnswered(), 6000), 3000);
  });
});
