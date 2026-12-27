import {
  INDOOR_MATERIALS,
  STREET_MATERIALS,
  PROP_KINDS,
  TERRAINS,
  type ClientState,
  type FloorMaterial,
  type JournalEntry,
  type MapEffect,
  PROP_CATEGORY,
  type PropKind,
  type StreetMaterial,
  type TerrainId,
} from "@rpg/shared";
import type { MessageKey } from "../i18n/pt-BR";
import { FLOOR_LABEL } from "../map/floor/floorArt";
import { PROP_CATEGORY_LABEL } from "../map/props/propCategories";
import { PROP_LABEL } from "../map/props/propLabels";
import { TERRAIN_LABEL } from "../map/terrain/terrainLabels";

/**
 * Nomes do jogo que a busca Ctrl+K acha além dos comandos (B-72): objetos, terrenos e pisos do catálogo, efeitos da
 * cena, bestiário, diário, itens e magias das fichas. Só dado (sem React nem DOM), testado no servidor; o que cada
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
  | { kind: "sheet"; id: string; tab: "items" | "magic" };

export interface GameName {
  key: string;
  label: string;
  group: MessageKey;
  /** De quem é (o dono do item, quem conjurou o efeito) ou a categoria do objeto: separa nomes iguais e também entra na busca. */
  detail?: string;
  target: NameTarget;
}

/** Textos no idioma de quem vê, passados de fora: o i18n do client depende do navegador. */
export interface NameTexts {
  t: (key: MessageKey) => string;
  effect: (effect: MapEffect) => string;
}

export function gameNames(state: ClientState, journal: readonly JournalEntry[], texts: NameTexts): GameName[] {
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
