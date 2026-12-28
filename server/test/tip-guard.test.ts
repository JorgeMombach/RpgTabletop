import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { letThrough } from "../../client/src/letThrough";

// B-98: a dica aberta embaixo do mouse segurava o Esc, e o mapa não soltava o grupo nem a ferramenta.
describe("Esc com uma dica aberta", () => {
  /** O que a dica faz com o Esc: fecha e para a tecla ali. */
  const passes = (guarded: boolean) => {
    const event = new Event("keydown", { cancelable: true });
    if (guarded) letThrough(event);
    event.stopPropagation();
    return !event.cancelBubble;
  };

  it("sem o guarda, a tecla para na dica; com ele, segue até o mapa", () => {
    assert.equal(passes(false), false);
    assert.equal(passes(true), true);
  });

  it("quem precisa mesmo da tecla ainda consegue segurar", () => {
    const target = new EventTarget();
    let reached = false;
    target.addEventListener("keydown", (event) => event.stopImmediatePropagation());
    target.addEventListener("keydown", () => (reached = true));
    const event = new Event("keydown");
    letThrough(event);
    target.dispatchEvent(event);
    assert.equal(reached, false);
  });
});
