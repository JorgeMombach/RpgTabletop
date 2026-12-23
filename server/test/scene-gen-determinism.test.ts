import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

const SCENE_GEN_DIR = fileURLToPath(new URL("../../shared/src/sceneGen/", import.meta.url));
/** O gerador de mundo (B-36) segue a mesma regra. */
const WORLD_GEN_DIR = fileURLToPath(new URL("../../shared/src/worldGen/", import.meta.url));
/** O gerador fora da pasta dele: a arandela presa na parede (masmorra e taverna) e a distância às paredes. */
const SCONCE_FILE = fileURLToPath(new URL("../../shared/src/sconce.ts", import.meta.url));
const SHARED_HELPERS = [SCONCE_FILE, fileURLToPath(new URL("../../shared/src/wallClearance.ts", import.meta.url))];

/**
 * Funções que podem diferir no último bit entre motores (o ECMAScript só pede aproximação): no gerador, a prévia do
 * navegador do mestre tem de sair igual à cena criada no servidor (ADR-25). `Math.sqrt` e as quatro contas são exatas.
 * O `Math.atan2` de `sconce.ts` fica de fora: o giro é arredondado a grau inteiro e só vira número diferente numa
 * parede diagonal com o ângulo exatamente entre dois graus (ressalva no ADR-25).
 */
const INEXACT = /Math\.(random|hypot|sin|cos|tan|asin|acos|atan|atan2|exp|expm1|log|log2|log10|log1p|pow|cbrt|sinh|cosh|tanh)\b/g;
const ALLOWED_IN_SCONCE = new Set(["Math.atan2"]);

/** O texto do código sem os comentários (que falam dessas funções para dizer que não são usadas). */
function codeOnly(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
}

/** `**` só entre dois inteiros escritos (`2 ** 31`), que é exato. */
function inexactPowers(code: string): string[] {
  return [...code.matchAll(/[\w.)\]]+\s*\*\*\s*[\w.(]+/g)].map((match) => match[0]).filter((power) => !/^\d+\s*\*\*\s*\d+$/.test(power));
}

describe("geradores de cena e de mundo: mesmas contas em qualquer motor", () => {
  it("nada de Math.random, hypot, seno, cosseno, atan2 nem potência fracionária", () => {
    const files = [
      ...[SCENE_GEN_DIR, WORLD_GEN_DIR].flatMap((dir) =>
        readdirSync(dir)
          .filter((file) => file.endsWith(".ts"))
          .map((file) => join(dir, file)),
      ),
      ...SHARED_HELPERS,
    ];
    const found: string[] = [];
    for (const file of files) {
      const code = codeOnly(readFileSync(file, "utf8"));
      const allowed = file === SCONCE_FILE ? ALLOWED_IN_SCONCE : new Set<string>();
      for (const call of code.match(INEXACT) ?? []) if (!allowed.has(call)) found.push(`${file}: ${call}`);
      for (const power of inexactPowers(code)) found.push(`${file}: ${power}`);
    }
    assert.deepEqual(found, []);
  });
});
