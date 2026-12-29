import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { turnRing } from "../../client/src/map/turnRing";

const block = (...ids: string[]) => ({ members: ids.map((id) => ({ id })) });
const shown = (...args: Parameters<typeof turnRing>) => {
  const { ring, current } = turnRing(...args);
  return { current, ring: ring.map(({ members, done }) => `${members.map(({ id }) => id).join("+")}${done ? " ✓" : ""}`) };
};

describe("trilha de iniciativa: de quem é a vez", () => {
  const blocks = [block("bron"), block("goblin-1", "goblin-2"), block("lia")];
  const order = ["bron", "abutre", "goblin-1", "goblin-2", "lia", "aranha"];

  it("a vez primeiro, e quem já agiu no fim", () => {
    assert.deepEqual(shown(blocks, order, 0), { current: true, ring: ["bron", "goblin-1+goblin-2", "lia"] });
    assert.deepEqual(shown(blocks, order, 3), { current: true, ring: ["goblin-1+goblin-2", "lia", "bron ✓"] });
  });

  it("na vez de quem a pessoa não vê, ninguém fica destacado", () => {
    assert.deepEqual(shown(blocks, order, 1), { current: false, ring: ["goblin-1+goblin-2", "lia", "bron ✓"] });
    assert.deepEqual(shown(blocks, order, 5), { current: false, ring: ["bron ✓", "goblin-1+goblin-2 ✓", "lia ✓"] });
  });
});
