import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

// lido como texto: o módulo importa o glKit, que usa tipos do navegador
const source = readFileSync(new URL("../../client/src/map/ground/stairShader.ts", import.meta.url), "utf8");

/** Os corpos dos laços `for (…) {…}` de um GLSL (o de fora já traz os de dentro). */
function loopBodies(glsl: string): string[] {
  const bodies: string[] = [];
  for (let from = glsl.indexOf("for ("); from >= 0; from = glsl.indexOf("for (", from)) {
    const start = glsl.indexOf("{", glsl.indexOf("++)", from));
    let depth = 0;
    let end = start;
    do {
      if (glsl[end] === "{") depth++;
      if (glsl[end] === "}") depth--;
      end++;
    } while (depth > 0 && end < glsl.length);
    bodies.push(glsl.slice(start, end));
    from = end;
  }
  return bodies;
}

// Os materiais dentro do laço das escadas levavam ~30 s para compilar no Direct3D (B-80): o laço escolhe a escada de
// cima e a cor sai depois dele.
test("a escada com caminho calcula os materiais fora do laço das escadas", () => {
  const path = /const PATH = `([\s\S]*?)`;/.exec(source)?.[1];
  assert.ok(path, "bloco PATH");
  const bodies = loopBodies(path);
  assert.equal(bodies.length, 2, "os dois laços das escadas (sombra e o que aparece)");
  for (const body of bodies) assert.doesNotMatch(body, /\b(drawPathStair|wood|stoneCol|rockAt|fbm|noise)\(/);
});
