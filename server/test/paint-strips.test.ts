import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { GESTURE_STRIPS, SETTLED_STRIPS, stripRows } from "../../client/src/map/ground/paintStrips";

describe("faixas do preparo do chão", () => {
  it("cobrem todas as linhas, em ordem, sem buraco nem repetição", () => {
    for (const height of [1, 5, 607, 1012, 1440])
      for (const count of [GESTURE_STRIPS, SETTLED_STRIPS]) {
        const strips = Array.from({ length: count }, (_, index) => stripRows(height, count, index));
        assert.equal(strips[0].from, 0);
        assert.equal(strips[count - 1].to, height);
        for (let index = 1; index < count; index++) assert.equal(strips[index].from, strips[index - 1].to);
        const rows = strips.map(({ from, to }) => to - from);
        assert.ok(Math.max(...rows) - Math.min(...rows) <= 1, `faixas parecidas em ${height}/${count}`);
      }
  });
});
