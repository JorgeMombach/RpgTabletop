import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { emptyFog, type ActionName, type ActionPayloads, type ActionResult, type SceneContent } from "@rpg/shared";
import { emptyScene } from "../src/actions/scenes";
import { Store } from "../src/store";
import { everyStorey, entryStorey } from "../src/storey";
import { viewFor } from "../src/view";
import { act, join, useServer } from "./helpers";

// B-88, fase 1: mapa, peças e névoa são do andar. Quem escolhe o andar é `storey.ts`, e é ele que diz em qual cada um está.
const SOURCE = path.join(import.meta.dirname, "../src");

/** `storey.ts` é o caminho; `session-file.ts` lê o arquivo antes de haver mesa. */
const ALLOWED = new Set(["storey.ts", "session-file.ts"]);

/** Trechos que escolhem o andar pela posição na lista, ou mudam alguém de casa sem dizer o andar. */
const shortcuts = (source: string): string[] => [/storeys(\[|\.at\()/, /\.pos = /].flatMap((pattern) => source.match(pattern)?.[0] ?? []);

const { ctx, client } = useServer();
const idsOf = (result: ActionResult): string[] => (result.ok ? (result.ids ?? []) : []);

describe("caminho único até o andar", () => {
  it("só `storey.ts` escolhe o andar e põe alguém numa casa", () => {
    const files = readdirSync(SOURCE, { recursive: true, encoding: "utf8" }).map((file) => file.replaceAll("\\", "/"));
    const sources = files.filter((file) => file.endsWith(".ts") && !file.startsWith("catalog/") && !ALLOWED.has(file));
    assert.ok(sources.length > 60, "a busca tem que achar os arquivos");
    const found = sources.flatMap((file) => shortcuts(readFileSync(path.join(SOURCE, file), "utf8")).map((text) => `${file}: ${text}`));
    assert.deepEqual(found, [], "use entryStorey(store.game.battle) e putAt(store, …)");
  });

  it("a busca pega os jeitos de escrever o atalho", () => {
    for (const text of ["store.game.battle.storeys[0].walls", "battle.storeys.at(0)", "member.pos = to;"]) assert.equal(shortcuts(text).length, 1, text);
    for (const text of ["storeyOf(store).walls", "content.storeys.map(mapOf)", "if (member.pos === null)"]) assert.deepEqual(shortcuts(text), [], text);
  });

  it("o andar é o da cena aberta, e mudar nele muda a cena; todos os andares incluem os das cenas guardadas", () => {
    const store = new Store(6);
    const stored = emptyScene(store);
    store.game.scenes.push({ id: "guardada", name: "Porão", stored });
    entryStorey(store.game.battle).fog = { ...emptyFog(), enabled: true };
    assert.equal(store.game.battle.storeys[0].fog.enabled, true);
    assert.deepEqual(everyStorey(store), [entryStorey(store.game.battle), ...stored.storeys]);
    assert.equal(stored.storeys[0].fog.enabled, false);
  });
});

describe("em que andar cada um está", () => {
  /** Quem está no mapa tem o andar da própria cena; quem está fora não tem. */
  function requireHomes() {
    const { battle, allies, scenes } = ctx.server.store.game;
    const check = ({ storeys, mobs, npcs }: SceneContent, others = allies) => {
      const ids = new Set(storeys.map(({ id }) => id));
      for (const one of [...mobs, ...npcs, ...others]) assert.equal(one.storeyId !== undefined && ids.has(one.storeyId), one.pos !== null, one.name);
    };
    check(battle);
    for (const { stored } of scenes) {
      if (!stored) continue;
      check(stored, []);
      for (const { storeyId } of Object.values(stored.allyPos)) assert.ok(stored.storeys.some(({ id }) => id === storeyId));
    }
  }

  it("mover, tirar do mapa, chamar o grupo, trocar de cena, duplicar e limpar mantêm o andar certo", async () => {
    const gm = await client();
    await join(gm, "Mestre");
    const game = () => ctx.server.store.game;
    const done = async <Name extends ActionName>(name: Name, payload: ActionPayloads[Name]) => {
      const result = await act(gm, name, payload);
      assert.ok(result.ok, `${name}: ${result.ok ? "" : result.error}`);
      requireHomes();
      return result;
    };
    const [goblin] = idsOf(await done("mob:add", { name: "Goblin", hpMax: 7, dexMod: 2 }));
    const [thorin] = idsOf(await done("ally:create", { name: "Thorin", hpMax: 20, dexMod: 1 }));
    await done("token:move", { id: goblin, pos: { col: 3, row: 3 } });
    await done("token:move", { id: thorin, pos: { col: 5, row: 5 } });
    await done("group:move", { ids: [goblin, thorin], leaderId: goblin, pos: { col: 8, row: 8 } });
    await done("summon:add", { summonerId: thorin, name: "Lobo", hpMax: 11, dexMod: 2, qty: 2 });
    await done("mob:remove", { id: goblin });
    await done("mob:restore", { id: goblin });
    const [cave] = idsOf(await done("scene:add", { name: "Caverna" }));
    const hall = game().sceneId;
    await done("scene:switch", { id: cave });
    await done("allies:gather", { at: { col: 2, row: 2 } });
    await done("scene:switch", { id: hall });
    assert.equal(game().allies.find(({ id }) => id === thorin)?.storeyId, game().battle.storeys[0].id, "voltou ao andar do salão");
    const [copy] = idsOf(await done("scene:duplicate", { id: hall }));
    assert.notEqual(game().scenes.find(({ id }) => id === copy)?.stored?.storeys[0].id, game().battle.storeys[0].id, "a cópia tem o andar dela");
    await done("scene:switch", { id: copy });
    await done("token:move", { id: thorin, pos: { col: 1, row: 1 } });
    await done("token:move", { id: thorin, pos: null });
    await done("token:move", { id: thorin, pos: { col: 1, row: 1 } });
    await done("group:move", { ids: [thorin], leaderId: thorin, pos: null });
    await done("token:move", { id: thorin, pos: { col: 1, row: 1 } });
    await done("battle:clear", { keepTemplates: true });
  });

  it("um conjunto não é de nenhum andar: quem sai dele entra no andar aberto", async () => {
    const gm = await client();
    await join(gm, "Mestre");
    const [goblin] = idsOf(await act(gm, "mob:add", { name: "Goblin", hpMax: 7, dexMod: 2 }));
    await act(gm, "token:move", { id: goblin, pos: { col: 3, row: 3 } });
    const [kit] = idsOf(await act(gm, "kit:save", { name: "Vigia", area: { from: { col: 0, row: 0 }, to: { col: 6, row: 6 } } }));
    assert.equal(ctx.server.store.game.kits[0].pieces.mobs[0].storeyId, undefined);
    const [cave] = idsOf(await act(gm, "scene:add", { name: "Caverna" }));
    await act(gm, "scene:switch", { id: cave });
    assert.ok((await act(gm, "kit:place", { id: kit, at: { col: 10, row: 10 } })).ok);
    requireHomes();
    assert.equal(ctx.server.store.game.battle.mobs.length, 1);
  });

  it("com um andar só, a tela recebe o id dele e mais nada de andares", async () => {
    const gm = await client();
    await join(gm, "Mestre");
    const [goblin] = idsOf(await act(gm, "mob:add", { name: "Goblin", hpMax: 7, dexMod: 2 }));
    await act(gm, "token:move", { id: goblin, pos: { col: 3, row: 3 } });
    const player = ctx.server.store.createPlayer("Ana", "player");
    for (const person of [ctx.server.store.findGm() ?? assert.fail(), player]) {
      const { battle, ...table } = viewFor(ctx.server.store, person, { port: 0, addresses: [], gmKey: "" });
      const { storeyId, ...rest } = battle;
      assert.equal(storeyId, entryStorey(ctx.server.store.game.battle).id);
      assert.doesNotMatch(JSON.stringify({ table, rest }), /storey/i);
    }
  });
});
