import assert from "node:assert/strict";
import { test } from "node:test";
import { propBakeFragment, SHAPED_KINDS } from "../../client/src/map/props/propShader";

// Duas saídas num programa só: o Direct3D monta o programa de novo no primeiro desenho, com a tela parada (B-45, B-68).
test("o preparo de cada objeto escreve numa saída só", () => {
  for (const kind of SHAPED_KINDS) {
    const outputs = propBakeFragment(kind).match(/^(layout\([^)]*\)\s*)?out\s+vec4\s+\w+;/gm) ?? [];
    assert.equal(outputs.length, 1, `${kind}: ${outputs.join(" ")}`);
  }
});
