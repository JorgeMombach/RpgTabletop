import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { emptyFog, type StoreyContent } from "@rpg/shared";
import { Store } from "../src/store";
import { everyStorey, storeyOf } from "../src/storey";
import { emptyScene } from "../src/actions/scenes";

// B-88, fase 1: mapa, peças e névoa são do andar, e o servidor só chega a eles por `storeyOf`.
const SOURCE = path.join(import.meta.dirname, "../src");

/** `Record` completo: parte nova do andar que faltar aqui não compila. */
const PARTS: Record<keyof StoreyContent, true> = {
  map: true,
  effects: true,
  drawings: true,
  walls: true,
  torches: true,
  markers: true,
  zones: true,
  chests: true,
  props: true,
  bridges: true,
  ships: true,
  houses: true,
  stairs: true,
  currents: true,
  fog: true,
  terrain: true,
  relief: true,
  floors: true,
};

/** Quem guarda ou copia a cena inteira, e não um pedaço dela. */
const WHOLE_SCENE: Record<string, string> = {
  "store.ts": "cria a cena vazia",
  "storey.ts": "é o caminho",
  "session-file.ts": "grava e lê o arquivo de sessão",
};
/** A IA do mestre lê `draft.battle`: a cópia de uma cena, só para leitura, fora da mesa. */
const isDraft = (file: string) => file.startsWith("mcp/");

const names = Object.keys(PARTS).join("|");
const direct = new RegExp(`(?<!view\\.)\\bbattle\\??\\.(${names})\\b`);
const unpacked = new RegExp(`\\{[^{}]*\\b(${names})\\b[^{}]*\\}\\s*=\\s*[\\w.]*\\bbattle;`);

/** Trechos de `source` que pegam uma parte do andar direto de `battle`. */
function shortcuts(source: string): string[] {
  return [direct, unpacked].flatMap((pattern) => source.match(pattern)?.[0] ?? []);
}

describe("caminho único até o andar", () => {
  it("nenhum arquivo do servidor pega o mapa, as peças ou a névoa direto da cena", () => {
    const files = readdirSync(SOURCE, { recursive: true, encoding: "utf8" }).map((file) => file.replaceAll("\\", "/"));
    const sources = files.filter((file) => file.endsWith(".ts") && !file.startsWith("catalog/") && !isDraft(file) && !(file in WHOLE_SCENE));
    assert.ok(sources.length > 60, "a busca tem que achar os arquivos");
    const found = sources.flatMap((file) => shortcuts(readFileSync(path.join(SOURCE, file), "utf8")).map((text) => `${file}: ${text}`));
    assert.deepEqual(found, [], "use storeyOf(store)");
  });

  it("a busca pega os jeitos de escrever o atalho", () => {
    for (const text of ["store.game.battle.walls = []", "battle.fog.enabled", "const { map, combat } = store.game.battle;", "const {\n  fog,\n} = battle;"])
      assert.equal(shortcuts(text).length, 1, text);
    for (const text of ["storeyOf(store).walls", "battle.combat.turn", "const { mobs, npcs } = store.game.battle;", "battle.mobs.map(find)"])
      assert.deepEqual(shortcuts(text), [], text);
  });

  it("o andar é o da cena aberta, e mudar nele muda a cena; todos os andares incluem os das cenas guardadas", () => {
    const store = new Store(6);
    const stored = emptyScene(store);
    store.game.scenes.push({ id: "guardada", name: "Porão", stored });
    storeyOf(store).fog = { ...emptyFog(), enabled: true };
    assert.equal(store.game.battle.fog.enabled, true);
    assert.deepEqual(everyStorey(store), [storeyOf(store), stored]);
    assert.equal(stored.fog.enabled, false);
  });
});
