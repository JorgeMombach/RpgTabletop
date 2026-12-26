import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createHeldChanges } from "../../client/src/heldChanges";

// Troca de cena (B-84): o chão novo espera o estado (que traz a névoa) e os dois entram juntos.
interface Ground {
  terrain: Record<string, string>;
  epoch: number;
}

describe("chão da cena nova espera o estado", () => {
  it("junta as mudanças na ordem, cada uma sobre a anterior, sem mexer no que está na tela", () => {
    const held = createHeldChanges<Ground>();
    const shown: Ground = { terrain: { "0,0": "grama" }, epoch: 1 };
    held.hold((app) => ({ terrain: { "0,0": "pedra" }, epoch: app.epoch + 1 }));
    held.hold((app) => ({ terrain: { ...app.terrain, "1,0": "água" } }));
    assert.equal(held.waiting(), true);
    assert.deepEqual(shown, { terrain: { "0,0": "grama" }, epoch: 1 });
    assert.deepEqual(held.release(shown), { terrain: { "0,0": "pedra", "1,0": "água" }, epoch: 2 });
  });

  it("soltar esvazia: o estado seguinte não repete a mudança", () => {
    const held = createHeldChanges<Ground>();
    held.hold(() => ({ epoch: 5 }));
    held.release({ terrain: {}, epoch: 1 });
    assert.equal(held.waiting(), false);
    assert.deepEqual(held.release({ terrain: {}, epoch: 5 }), {});
  });
});
