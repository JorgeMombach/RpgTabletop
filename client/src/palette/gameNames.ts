import {
  INDOOR_MATERIALS,
  STREET_MATERIALS,
  PROP_KINDS,
  TERRAINS,
  type CatalogEntry,
  type CatalogLang,
  type ClientState,
  type FloorMaterial,
  type ItemEntry,
  type JournalEntry,
  type MapEffect,
  PROP_CATEGORY,
  type PropKind,
  type SpellEntry,
  type StreetMaterial,
  type TerrainId,
} from "@rpg/shared";
import type { MessageKey } from "../i18n/pt-BR";
import { FLOOR_LABEL } from "../map/floor/floorArt";
import { PROP_CATEGORY_LABEL } from "../map/props/propCategories";
import { PROP_LABEL } from "../map/props/propLabels";
import { TERRAIN_LABEL } from "../map/terrain/terrainLabels";
import { OPTION_FAMILIES, type OptionTarget } from "./toolOptions";

/**
 * Nomes do jogo que a busca Ctrl+K acha além dos comandos (B-72): objetos, terrenos e pisos do catálogo, efeitos da
 * cena, bestiário, diário, itens e magias das fichas; as opções das ferramentas e os catálogos de monstros, itens e magias (B-101, B-100). Só dado (sem React nem DOM), testado no servidor; o que cada
 * resultado faz fica em `runCommand.ts`. Lê apenas o estado que o servidor já filtrou por papel.
 */

/** Para onde o resultado leva. */
export type NameTarget =
  | { kind: "prop"; id: PropKind }
  | { kind: "terrain"; id: TerrainId | StreetMaterial }
  | { kind: "floor"; id: FloorMaterial }
  | { kind: "effect"; id: string }
  | { kind: "template"; id: string }
  | { kind: "journal"; id: string }
  /** Ficha de quem tem o item ou a magia, já na aba certa. */
  | { kind: "sheet"; id: string; tab: "items" | "magic" }
  /** Opção de uma ferramenta, janela ou configuração. */
  | { kind: "option"; option: OptionTarget }
  | { kind: "catalogMonster"; id: string }
  | { kind: "catalogItem"; id: string }
  | { kind: "catalogSpell"; id: string };

export interface GameName {
  key: string;
  label: string;
  group: MessageKey;
  /** De quem é (o dono do item, quem conjurou o efeito) ou a categoria do objeto: separa nomes iguais e também entra na busca. */
  detail?: string;
  /** Outras palavras que também acham (não aparecem): o nome em inglês do catálogo. */
  words?: string;
  /** Não passa na frente de ferramenta ou comando que começa com o mesmo nome (`search.ts`). */
  yields?: boolean;
  target: NameTarget;
}

/** Textos no idioma de quem vê, passados de fora: o i18n do client depende do navegador. */
export interface NameTexts {
  t: (key: MessageKey) => string;
  effect: (effect: MapEffect) => string;
}

/** Os catálogos do servidor; `null` = ainda não chegou. */
export interface NameCatalogs {
  lang: CatalogLang;
  monsters: readonly CatalogEntry[] | null;
  items: readonly ItemEntry[] | null;
  spells: readonly SpellEntry[] | null;
}

/** As opções que esta pessoa pode usar (`toolOptions.ts`). */
function optionNames(gm: boolean, { t }: NameTexts): GameName[] {
  return OPTION_FAMILIES.filter((family) => !family.who || (family.who === "gm") === gm).flatMap((family) =>
    family.options.map((option) => ({
      key: `option:${family.id}:${option.id}`,
      label: t(option.label),
      group: family.group,
      detail: family.detail && t(family.detail),
      words: option.words?.map(t).join(" "),
      target: { kind: "option", option: option.target },
    })),
  );
}

/** Tudo o que há para achar, com os catálogos por último: na mesma nota, o que já está na mesa vem antes. */
export function gameNames(state: ClientState, journal: readonly JournalEntry[], texts: NameTexts, catalogs?: NameCatalogs): GameName[] {
  const gm = state.self.role === "gm";
  const names = [...tableNames(state, journal, texts), ...optionNames(gm, texts)];
  if (!catalogs) return names;
  const { lang, monsters, items, spells } = catalogs;
  for (const { id, name } of items ?? []) {
    names.push({ key: `catalog-item:${id}`, label: name[lang], words: name.en, group: "items.title", yields: true, target: { kind: "catalogItem", id } });
  }
  for (const { id, name } of spells ?? []) {
    names.push({ key: `catalog-spell:${id}`, label: name[lang], words: name.en, group: "spells.title", target: { kind: "catalogSpell", id } });
  }
  if (!gm) return names;
  for (const { id, name } of monsters ?? []) {
    names.push({
      key: `catalog-monster:${id}`,
      label: name[lang],
      words: name.en,
      group: "palette.groupMonsterCatalog",
      target: { kind: "catalogMonster", id },
    });
  }
  return names;
}

function tableNames(state: ClientState, journal: readonly JournalEntry[], texts: NameTexts): GameName[] {
  const { allies, battle } = state;
  const everyone = [...allies, ...battle.mobs, ...battle.npcs];
  const names: GameName[] = battle.effects.map((effect) => ({
    key: `effect:${effect.id}`,
    label: texts.effect(effect),
    group: "palette.groupEffects",
    detail: everyone.find((combatant) => combatant.id === effect.casterId)?.name,
    target: { kind: "effect", id: effect.id },
  }));
  // Itens e magias só existem na ficha de aliado; a dos outros jogadores nem chega (server/src/view.ts).
  for (const ally of allies) {
    for (const item of ally.inventory ?? []) {
      names.push({
        key: `item:${ally.id}:${item.id}`,
        label: item.name,
        group: "palette.groupItems",
        detail: ally.name,
        target: { kind: "sheet", id: ally.id, tab: "items" },
      });
    }
    for (const spell of ally.spells ?? []) {
      names.push({
        key: `spell:${ally.id}:${spell.id}`,
        label: spell.name,
        group: "palette.groupSpells",
        detail: ally.name,
        target: { kind: "sheet", id: ally.id, tab: "magic" },
      });
    }
  }
  for (const entry of journal) {
    names.push({ key: `journal:${entry.id}`, label: entry.title, group: "palette.groupJournal", target: { kind: "journal", id: entry.id } });
  }
  if (state.self.role !== "gm") return names;
  for (const template of state.templates) {
    names.push({ key: `template:${template.id}`, label: template.name, group: "palette.groupBestiary", target: { kind: "template", id: template.id } });
  }
  for (const id of PROP_KINDS) {
    const detail = texts.t(PROP_CATEGORY_LABEL[PROP_CATEGORY[id]]);
    names.push({ key: `prop:${id}`, label: texts.t(PROP_LABEL[id]), group: "palette.groupProps", detail, target: { kind: "prop", id } });
  }
  for (const id of TERRAINS) {
    names.push({ key: `terrain:${id}`, label: texts.t(TERRAIN_LABEL[id]), group: "palette.groupTerrain", target: { kind: "terrain", id } });
  }
  for (const id of STREET_MATERIALS) {
    names.push({ key: `terrain:${id}`, label: texts.t(FLOOR_LABEL[id]), group: "palette.groupTerrain", target: { kind: "terrain", id } });
  }
  for (const id of INDOOR_MATERIALS) {
    names.push({ key: `floor:${id}`, label: texts.t(FLOOR_LABEL[id]), group: "palette.groupFloor", target: { kind: "floor", id } });
  }
  return names;
}
