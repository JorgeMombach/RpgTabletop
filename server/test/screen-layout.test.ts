import assert from "node:assert/strict";
import { test } from "node:test";
import { freeArea, NO_INSETS } from "../../client/src/map/fitView";
import { DEFAULT_SCREEN_LAYOUT, parseScreenLayout } from "../../client/src/screenLayout";

test("disposição da tela: sem escolha, ou com valor estranho guardado, ficam as colunas (ADR-32)", () => {
  assert.equal(DEFAULT_SCREEN_LAYOUT, "columns");
  for (const saved of [undefined, null, "", "outra", 3]) assert.equal(parseScreenLayout(saved), "columns");
  assert.equal(parseScreenLayout("open"), "open");
});

test("mapa aberto: o enquadramento usa só o que as placas deixam livre", () => {
  const size = { width: 1440, height: 848 };
  assert.deepEqual(freeArea(size, NO_INSETS), { x: 0, y: 0, ...size });
  assert.deepEqual(freeArea(size, { left: 432, right: 0, top: 156, bottom: 112 }), { x: 432, y: 156, width: 1008, height: 580 });
});
