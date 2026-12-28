import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import * as shared from "@rpg/shared";
import { EFFECT_PRESETS } from "@rpg/shared";
import ts from "typescript";
import { en } from "../../client/src/i18n/en";
import { es } from "../../client/src/i18n/es";
import { ptBR, type MessageKey } from "../../client/src/i18n/pt-BR";
import { COMMANDS, type CommandDef } from "../../client/src/palette/commandList";
import { gameNames, type GameName } from "../../client/src/palette/gameNames";
import { rankResults, RESULT_LIMIT } from "../../client/src/palette/search";
import {
  OPTION_FAMILIES,
  OPTIONS_NOT_IN_PALETTE,
  PICKERS_ALREADY_FOUND,
  SHARED_LISTS_NOT_IN_PALETTE,
  type PaletteOption,
} from "../../client/src/palette/toolOptions";
import { CATALOG, ITEM_CATALOG, SPELL_CATALOG } from "../src/catalog/srd51";
import { viewFor } from "../src/view";
import { act, join as joinTable, useServer } from "./helpers";

const CLIENT_SRC = fileURLToPath(new URL("../../client/src", import.meta.url));

/** Telas do client, fora das ferramentas de medição e de desenvolvimento e da própria busca. */
function screens(dir = CLIENT_SRC): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return ["bench", "dev", "palette"].includes(entry.name) ? [] : screens(path);
    return entry.name.endsWith(".tsx") ? [path] : [];
  });
}

/** Componentes que mostram uma lista de opções. */
const LISTS = new Set(["Select", "MultiSelect", "Autocomplete", "SegmentedControl", "Radio.Group", "Chip.Group"]);
/** Nas Configurações, cada controle é uma opção. */
const SETTINGS_FILE = "components/Settings.tsx";
const SETTINGS_CONTROLS = new Set(["Switch", "Checkbox", "NumberInput", "Slider"]);

/**
 * As listas de opções de um arquivo, lidas da árvore do código (não do texto): `arquivo:nome`, onde o nome é a chave de
 * tradução do `aria-label` ou do `label`. Lista sem nome sai com `?`: além de não dar para listar aqui, o leitor de tela
 * também não diz o que ela é.
 */
function optionLists(path: string, code = readFileSync(path, "utf8")): string[] {
  const file = relative(CLIENT_SRC, path).replaceAll("\\", "/");
  const source = ts.createSourceFile(path, code, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const found: string[] = [];
  const visit = (node: ts.Node): void => {
    if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
      const attributes = new Map<string, string>();
      for (const attribute of node.attributes.properties) {
        if (ts.isJsxAttribute(attribute)) attributes.set(attribute.name.getText(source), attribute.initializer?.getText(source) ?? "");
      }
      const component = node.tagName.getText(source);
      const listed = LISTS.has(component) || attributes.get("role") === '"radiogroup"' || (file === SETTINGS_FILE && SETTINGS_CONTROLS.has(component));
      if (listed) {
        const name = attributes.get("aria-label") ?? attributes.get("label") ?? "?";
        const keys = [...name.matchAll(/"([a-z][A-Za-z]*(?:\.[A-Za-z0-9]+)+)"/g)].map((match) => match[1]);
        found.push(`${file}:${keys.join("+") || name}`);
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return found;
}

// "Se umas coisas aparecem e outras não, a busca não é confiável" (dono, B-101): toda lista de opções do app está na
// busca ou nas exceções com o motivo.
describe("busca de ações: cobertura das opções", () => {
  const onScreen = new Set(screens().flatMap((path) => optionLists(path)));
  const searched = new Set<string>([...OPTION_FAMILIES.flatMap((family) => family.pickers), ...Object.keys(PICKERS_ALREADY_FOUND)]);

  it("acha as listas de opções das telas (a leitura do código funciona)", () => {
    assert.ok(onScreen.size > 70, `só ${onScreen.size} listas achadas`);
    assert.ok(onScreen.has("map/ship/ShipOptions.tsx:ship.model") && onScreen.has("map/PaintOptions.tsx:effects.effect"));
    const invented = optionLists(join(CLIENT_SRC, "map", "Nova.tsx"), 'const Nova = () => <Select data={[]} aria-label={t("nova.lista")} />;');
    assert.deepEqual(invented, ["map/Nova.tsx:nova.lista"]);
  });

  it("toda lista de opções tem nome", () => {
    assert.deepEqual(
      [...onScreen].filter((list) => list.endsWith(":?")),
      [],
      "lista sem nome: ponha `aria-label`",
    );
  });

  it("toda lista de opções entra na busca ou tem motivo para ficar fora", () => {
    assert.deepEqual(
      [...onScreen].filter((list) => !searched.has(list) && !(list in OPTIONS_NOT_IN_PALETTE)),
      [],
      "lista fora da busca: ponha em OPTION_FAMILIES ou em OPTIONS_NOT_IN_PALETTE (client/src/palette/toolOptions.ts)",
    );
  });

  it("nada sobra: lista que não existe mais, ou coberta e fora ao mesmo tempo", () => {
    assert.deepEqual(
      [...searched, ...Object.keys(OPTIONS_NOT_IN_PALETTE)].filter((list) => !onScreen.has(list)),
      [],
      "lista que nenhuma tela mostra",
    );
    assert.deepEqual(
      [...searched].filter((list) => list in OPTIONS_NOT_IN_PALETTE),
      [],
    );
  });
});

/** As listas de valores que o contrato exporta: é delas que as telas tiram as opções. */
const sharedLists = Object.entries(shared).flatMap(([name, value]): [string, string[]][] =>
  Array.isArray(value) && value.length > 0 && value.every((item): item is string => typeof item === "string") ? [[name, value]] : [],
);

describe("busca de ações: cobertura das listas do contrato", () => {
  const families = OPTION_FAMILIES.map((family) => new Set(family.options.map((option) => option.id)));
  const inSomeFamily = (values: readonly string[]) => families.some((ids) => values.every((value) => ids.has(value)));

  it("toda lista está inteira na busca ou tem motivo para ficar fora", () => {
    assert.ok(sharedLists.length > 35, `só ${sharedLists.length} listas`);
    assert.deepEqual(
      sharedLists.filter(([name, values]) => !(name in SHARED_LISTS_NOT_IN_PALETTE) && !inSomeFamily(values)).map(([name]) => name),
      [],
      "lista fora da busca: ponha uma família em OPTION_FAMILIES ou o motivo em SHARED_LISTS_NOT_IN_PALETTE (client/src/palette/toolOptions.ts)",
    );
    assert.ok(inSomeFamily(Object.keys(EFFECT_PRESETS)));
  });

  it("exceção não sobra: a lista existe", () => {
    const names = new Set(sharedLists.map(([name]) => name));
    assert.deepEqual(
      Object.keys(SHARED_LISTS_NOT_IN_PALETTE).filter((name) => !names.has(name)),
      [],
    );
  });

  it("todo nome da busca existe nos três idiomas", () => {
    const keys = OPTION_FAMILIES.flatMap((family) => [
      family.group,
      ...(family.detail ? [family.detail] : []),
      ...family.options.flatMap((option) => [option.label, ...(option.words ?? [])]),
    ]);
    for (const [lang, texts] of Object.entries({ ptBR, en, es })) {
      assert.deepEqual(
        [...new Set(keys)].filter((key) => !texts[key]),
        [],
        lang,
      );
    }
  });
});

// O estado é o que o servidor manda para cada papel, com os catálogos de verdade.
describe("busca de ações: achar as opções e os catálogos", () => {
  const { client, ctx } = useServer();
  const LANGS = { "pt-BR": ptBR, en, es } as const;
  type Lang = keyof typeof LANGS;
  interface Row {
    label: string;
    detail?: string;
    words?: string;
    group: MessageKey;
    target?: GameName["target"];
  }

  /** O que aparece ao digitar, na ordem, como a janela da busca monta. */
  function search(playerName: string, query: string, lang: Lang = "pt-BR"): Row[] {
    const { store } = ctx.server;
    const player = [...store.players.values()].find((candidate) => candidate.name === playerName) ?? assert.fail(`sem ${playerName}`);
    const t = (key: MessageKey) => LANGS[lang][key] ?? ptBR[key];
    const gm = player.role === "gm";
    const commands = (COMMANDS as readonly CommandDef[])
      .filter((command) => !command.hintOnly && (gm || !command.gm))
      .map((command): Row => ({ label: t(command.label), words: command.words && t(command.words), group: "keys.groupTools" }));
    const names = gameNames(
      viewFor(store, player, { port: 0, addresses: [], gmKey: "" }),
      [],
      { t, effect: (effect) => effect.name },
      {
        lang,
        monsters: CATALOG.flatMap((collection) => collection.entries),
        items: ITEM_CATALOG,
        spells: SPELL_CATALOG,
      },
    );
    return rankResults<Row>(query, commands, names, (row) => t(row.group));
  }
  const optionOf = (rows: Row[], group: MessageKey): PaletteOption["target"] | undefined => {
    const target = rows.find((row) => row.group === group && row.target?.kind === "option")?.target;
    return target?.kind === "option" ? target.option : undefined;
  };

  async function table() {
    const gm = await client();
    await joinTable(gm, "Mestre");
    const ana = await client("10.0.0.2");
    await joinTable(ana, "Ana");
    const lia = await act(ana, "ally:create", { name: "Lia", hpMax: 10, dexMod: 0, color: "#335577" });
    assert.ok(lia.ok && lia.ids?.[0]);
    return { ana, id: lia.ids[0] };
  }

  it("um exemplo de cada família aparece nos três idiomas e leva ao lugar certo", async () => {
    await table();
    const examples: [Record<Lang, string>, MessageKey, PaletteOption["target"]][] = [
      [{ "pt-BR": "fogo", en: "fire", es: "fuego" }, "paint.tool", { kind: "tool", tool: "paint", choice: { paintPreset: "fire", paintErase: false } }],
      [{ "pt-BR": "fogo", en: "fire", es: "fuego" }, "map.area", { kind: "tool", tool: "area", choice: { areaPreset: "fire" } }],
      [{ "pt-BR": "cone", en: "cone", es: "cono" }, "map.area", { kind: "tool", tool: "area", choice: { areaKind: "cone" } }],
      [
        { "pt-BR": "galeão", en: "galleon", es: "galeón" },
        "ship.tool",
        { kind: "tool", tool: "ship", choice: { shipBrush: { kind: "galleon", size: "large" } } },
      ],
      [{ "pt-BR": "porta", en: "door", es: "puerta" }, "walls.tool", { kind: "tool", tool: "walls", choice: { wallMode: "door" } }],
      [{ "pt-BR": "caverna", en: "cave", es: "caverna" }, "sceneGen.title", { kind: "sceneKind", id: "cave" }],
      [{ "pt-BR": "hexágono", en: "hexagon", es: "hexágono" }, "mapPanel.title", { kind: "command", id: "panel.map" }],
      [{ "pt-BR": "idioma", en: "language", es: "idioma" }, "settings.title", { kind: "settings", tab: "device" }],
    ];
    for (const [queries, group, target] of examples) {
      for (const lang of ["pt-BR", "en", "es"] as const)
        assert.deepEqual(optionOf(search("Mestre", queries[lang], lang), group), target, `${lang}: ${queries[lang]}`);
    }
  });

  it("toda opção é achada pelo próprio nome, junto do lugar onde mora", async () => {
    await table();
    for (const family of OPTION_FAMILIES) {
      const who = family.who === "player" ? "Ana" : "Mestre";
      for (const option of family.options) {
        const rows = search(who, `${ptBR[option.label]} ${ptBR[family.group]}`);
        const found = rows.some((row) => row.target?.kind === "option" && row.group === family.group && row.label === ptBR[option.label]);
        assert.ok(found, `${family.id}: ${option.id}`);
      }
    }
  });

  it("área livre leva à ferramenta Área, e armadilha à zona com gatilho (B-98)", async () => {
    await table();
    const free = { "pt-BR": "área livre", en: "free area", es: "área libre" } as const;
    const trap = { "pt-BR": "armadilha", en: "trap", es: "trampa" } as const;
    for (const lang of ["pt-BR", "en", "es"] as const) {
      assert.equal(search("Mestre", free[lang], lang)[0]?.label, LANGS[lang]["map.area"], lang);
      assert.equal(search("Ana", free[lang], lang)[0]?.label, LANGS[lang]["map.area"], lang);
      assert.ok(
        search("Mestre", trap[lang], lang).some((row) => row.label === LANGS[lang]["cmd.zone"]),
        lang,
      );
    }
  });

  it("os catálogos entram pelo nome, no idioma e em inglês; monstro é só do mestre", async () => {
    await table();
    const kinds = (rows: Row[]) => new Set(rows.map((row) => row.target?.kind));
    assert.deepEqual(search("Mestre", "bola de fogo")[0]?.target, { kind: "catalogSpell", id: "srd:fireball" });
    assert.deepEqual(search("Ana", "fireball")[0]?.target, { kind: "catalogSpell", id: "srd:fireball" });
    assert.ok(kinds(search("Mestre", "goblin")).has("catalogMonster"));
    assert.ok(!kinds(search("Ana", "goblin")).has("catalogMonster"));
  });

  it("os itens do catálogo entram pelo nome, para o mestre e o jogador, sem tomar o lugar das ferramentas (B-100)", async () => {
    await table();
    const greatsword = { kind: "catalogItem", id: "srd:greatsword" };
    for (const who of ["Mestre", "Ana"]) {
      assert.deepEqual(search(who, "espada grande")[0]?.target, greatsword, who);
      assert.deepEqual(search(who, "greatsword")[0]?.target, greatsword, who);
      assert.deepEqual(search(who, "greatsword", "en")[0]?.target, greatsword, who);
      const shield = search(who, "escudo").filter((row) => row.target?.kind === "catalogItem" || row.target?.kind === "catalogSpell");
      assert.deepEqual(shield[0]?.target, { kind: "catalogItem", id: "srd:shield" }, who);
    }
    for (const who of ["Mestre", "Ana"]) {
      const magic = search(who, "lingua de fogo").filter((row) => row.target?.kind === "catalogItem");
      assert.deepEqual(
        magic.map((row) => row.target),
        [{ kind: "catalogItem", id: "srd:flame-tongue" }],
        `${who}: o item mágico entra uma vez, sem as versões`,
      );
      const missing = ITEM_CATALOG.filter(({ kind }) => kind === "magic").filter(
        ({ id, name }) =>
          ![name["pt-BR"], name.en].every((query) => search(who, query).some(({ target }) => target?.kind === "catalogItem" && target.id === id)),
      );
      assert.deepEqual(
        missing.map(({ id }) => id),
        [],
        `${who}: todo item mágico se acha em português e em inglês`,
      );
      assert.deepEqual(search(who, "flame tongue")[0]?.target, { kind: "catalogItem", id: "srd:flame-tongue" }, who);
    }
    assert.notEqual(search("Mestre", "poço")[0]?.target?.kind, "catalogItem", "o poço do mapa antes do Poço dos Muitos Mundos");
    for (const query of ["tocha", "baú"]) {
      const kinds = search("Mestre", query).map((row) => row.target?.kind);
      assert.ok(kinds[0] === undefined || kinds[0] === "option", `${query}: ${kinds[0]}`);
      assert.ok(kinds.includes("catalogItem"), query);
    }
  });

  it("o item da ficha vem antes do mesmo item no catálogo (B-100)", async () => {
    const { ana, id } = await table();
    assert.ok((await act(ana, "item:upsert", { id, name: "Adaga", qty: 1 })).ok);
    const kinds = search("Ana", "adaga").map((row) => row.target?.kind);
    assert.deepEqual(kinds.slice(0, 2), ["sheet", "catalogItem"]);
  });

  it("catálogo de itens abre a janela, nos três idiomas (B-100)", async () => {
    await table();
    const queries = { "pt-BR": "catálogo de itens", en: "item catalog", es: "catálogo de objetos" } as const;
    for (const lang of ["pt-BR", "en", "es"] as const)
      for (const who of ["Mestre", "Ana"])
        assert.deepEqual(search(who, queries[lang], lang)[0]?.target, { kind: "option", option: { kind: "itemCatalog" } }, `${lang} ${who}`);
  });

  it("o jogador só acha as opções que ele usa", async () => {
    await table();
    const { store } = ctx.server;
    const ana = [...store.players.values()].find((candidate) => candidate.name === "Ana") ?? assert.fail("sem Ana");
    const names = gameNames(viewFor(store, ana, { port: 0, addresses: [], gmKey: "" }), [], { t: (key) => ptBR[key], effect: (effect) => effect.name });
    const tools = new Set(names.flatMap(({ target }) => (target.kind === "option" && target.option.kind === "tool" ? [target.option.tool] : [])));
    assert.deepEqual([...tools].sort(), ["area", "draw"]);
    const drawn = names.filter((name) => name.group === "cmd.draw").map((name) => name.label);
    assert.deepEqual(drawn, ["Seta", "Borracha"]);
    // Comando de mestre escondido atrás de uma opção também não.
    const gmCommands = new Set<string>((COMMANDS as readonly CommandDef[]).filter((command) => command.gm).map((command) => command.id));
    for (const { key, target } of names) {
      if (target.kind !== "option") continue;
      assert.ok(target.option.kind !== "command" || !gmCommands.has(target.option.id), `${key} é do mestre`);
      assert.ok(target.option.kind !== "settings" || target.option.tab === "device", `${key} é do mestre`);
    }
  });

  it("o nome exato vem na frente, e os catálogos não enterram as opções", async () => {
    await table();
    const fire = search("Mestre", "fogo");
    assert.deepEqual(
      fire.slice(0, 2).map((row) => row.label),
      ["Fogo", "Fogo"],
    );
    assert.equal(search("Mestre", "teia")[0]?.target?.kind, "option", "a teia da ferramenta antes da magia");
    const many = search("Mestre", "a");
    assert.equal(many.length, RESULT_LIMIT);
    assert.ok(
      many.some((row) => !row.target),
      "comandos continuam na lista",
    );
  });

  it("chaves não se repetem, com tudo na lista", async () => {
    await table();
    const { store } = ctx.server;
    const gm = [...store.players.values()].find((candidate) => candidate.name === "Mestre") ?? assert.fail("sem Mestre");
    const names = gameNames(
      viewFor(store, gm, { port: 0, addresses: [], gmKey: "" }),
      [],
      { t: (key) => ptBR[key], effect: (effect) => effect.name },
      {
        lang: "pt-BR",
        monsters: CATALOG.flatMap((collection) => collection.entries),
        items: ITEM_CATALOG,
        spells: SPELL_CATALOG,
      },
    );
    assert.equal(new Set(names.map((name) => name.key)).size, names.length);
  });
});
