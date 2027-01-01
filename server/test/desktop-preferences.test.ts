// Configurações do mestre guardadas em arquivo pelo app (B-03, fase 2).
import assert from "node:assert/strict";
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { collectPreferences, parsePreferences, PREFERENCE_KEYS, restorePreferences, TABLE_KEYS } from "../../desktop/src/preferences";
import { readPreferences, writePreferences } from "../../desktop/src/preferencesFile";

/** O localStorage de um endereço (cada porta tem o seu). */
function pageStorage(initial: Record<string, string> = {}) {
  const values = new Map(Object.entries(initial));
  return {
    values,
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => void values.set(key, value),
    removeItem: (key: string) => void values.delete(key),
  };
}

const folder = mkdtempSync(path.join(tmpdir(), "configuracoes-"));
const file = path.join(folder, "app", "configuracoes.json");
after(() => rmSync(folder, { recursive: true, force: true }));

describe("configurações do mestre em arquivo", () => {
  it("o que foi escolhido numa porta aparece na outra", () => {
    const port3000 = pageStorage({ "rpg.dicePrefs": '{"theme":"biombo"}', "rpg.name": "Mestre" });
    writePreferences(file, collectPreferences(readPreferences(file), port3000));

    const port3001 = pageStorage({ "rpg.dicePrefs": '{"theme":"forja"}' });
    restorePreferences(readPreferences(file), port3001);
    assert.deepEqual(Object.fromEntries(port3001.values), { "rpg.dicePrefs": '{"theme":"biombo"}', "rpg.name": "Mestre" });
  });

  it("chave de mestre e token nunca vão para o arquivo", () => {
    const storage = pageStorage({ "rpg.gmKey": "segredo", "rpg.sessionToken": "token", "rpg.lang": "pt" });
    writePreferences(file, collectPreferences({}, storage));
    assert.equal(readFileSync(file, "utf8").includes("segredo"), false);
    assert.deepEqual(readPreferences(file), { "rpg.lang": "pt" });
  });

  it("o nome apagado ao sair da mesa não volta de outra porta", () => {
    const saved = collectPreferences({ "rpg.name": "Mestre" }, pageStorage());
    assert.deepEqual(saved, { "rpg.name": null });
    const otherPort = pageStorage({ "rpg.name": "Antigo" });
    restorePreferences(saved, otherPort);
    assert.equal(otherPort.getItem("rpg.name"), null);
  });

  it("o que o arquivo não conhece fica como está na página", () => {
    const storage = pageStorage({ "rpg.volume": "{}" });
    restorePreferences({ "rpg.lang": "en" }, storage);
    assert.equal(storage.getItem("rpg.volume"), "{}");
    assert.deepEqual(collectPreferences({}, pageStorage({ "rpg.lang": "en" })), { "rpg.lang": "en" });
  });

  it("arquivo ausente ou estragado não trava: volta vazio e a próxima gravação o refaz", () => {
    assert.deepEqual(readPreferences(path.join(folder, "nao-existe.json")), {});
    for (const broken of ["", "{", "null", "[]", '"texto"']) {
      writeFileSync(file, broken, "utf8");
      assert.deepEqual(readPreferences(file), {}, broken);
    }
    writePreferences(file, { "rpg.lang": "es" });
    assert.deepEqual(readPreferences(file), { "rpg.lang": "es" });
  });

  it("só aceita chave conhecida com texto de tamanho normal", () => {
    assert.deepEqual(parsePreferences({ "rpg.lang": 3, "rpg.gmKey": "x", outra: "y", "rpg.name": "a".repeat(100_001), "rpg.volume": "{}" }), {
      "rpg.volume": "{}",
    });
  });
});

describe("toda chave que a mesa guarda está classificada", () => {
  const clientSource = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../client/src");
  const used = new Set<string>();
  for (const name of readdirSync(clientSource, { recursive: true, encoding: "utf8" })) {
    if (!/\.tsx?$/.test(name)) continue;
    const source = readFileSync(path.join(clientSource, name), "utf8");
    for (const [, key] of source.matchAll(/["'`](rpg\.[A-Za-z.]+|journal\.seenAt|world\.\w+SeenBy)["'`$]/g)) used.add(key);
  }
  const classified = new Set<string>([...PREFERENCE_KEYS, ...TABLE_KEYS]);

  it("chave nova entra em PREFERENCE_KEYS ou TABLE_KEYS (desktop/src/preferences.ts)", () => {
    assert.deepEqual(
      [...used].filter((key) => !classified.has(key)),
      [],
    );
  });

  it("nenhuma configuração da lista deixou de existir na mesa", () => {
    assert.deepEqual(
      PREFERENCE_KEYS.filter((key) => !used.has(key)),
      [],
    );
  });
});
