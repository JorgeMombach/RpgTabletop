import type { MessageKey } from "../i18n/pt-BR";
import type { MapTool } from "../map/mapTool";

/**
 * Registro único de comandos (B-32, docs/design/fluxos.md, direção D). Cada ação do app que se faz por botão, menu ou
 * tecla tem uma ficha aqui: nome, grupo, tecla e quem pode. A busca Ctrl+K lista as fichas, a ajuda de atalhos (?)
 * mostra as que têm tecla e os ouvintes de teclado pegam a tecla daqui. O que cada comando faz fica em
 * `runCommand.ts`, com o tipo exigindo uma execução para cada ficha.
 *
 * Este arquivo é só dado (sem React nem DOM): o teste de cobertura do servidor importa ele.
 */

export type CommandGroup = "token" | "tools" | "view" | "combat" | "general" | "time" | "prefs" | "panels";

/** Parte de uma tecla na ajuda: "Ctrl", "&" (vira o "+" entre teclas) ou um texto solto ("arrastar"). */
export type KeyPart = string | { text: MessageKey };

/** Aba do mestre de um painel (igual a `GmTab`, em GmTabs.tsx). */
export type PanelTab = "combat" | "map" | "ambience" | "table";

export interface CommandDef {
  id: string;
  label: MessageKey;
  group: CommandGroup;
  /** Teclas como aparecem na ajuda. Com uma tecla só (ou Shift + tecla), é também o atalho que o código confere. */
  keys?: readonly KeyPart[];
  /** Só o mestre usa. */
  gm?: boolean;
  /** Só aparece na ajuda de atalhos: é um gesto (arrastar, setas), não um comando da busca. */
  hintOnly?: boolean;
  /** Ferramenta do mapa que o comando escolhe. */
  tool?: MapTool;
  /** Painel que o comando abre: a âncora do `Panel` e, para o mestre, a aba onde ele mora. */
  panel?: { anchor: string; tab?: PanelTab };
}

const k = (...parts: KeyPart[]) => parts;

export const COMMANDS = [
  // Token selecionado.
  { id: "token.damage", label: "keys.damage", group: "token", keys: k("X") },
  { id: "token.heal", label: "keys.heal", group: "token", keys: k("C") },
  { id: "token.conditions", label: "keys.conditions", group: "token", keys: k("K") },
  { id: "token.menu", label: "keys.menu", group: "token", keys: k("Enter") },
  { id: "token.step", label: "keys.step", group: "token", keys: k("←", "↑", "→", "↓"), hintOnly: true },
  { id: "token.torch", label: "keys.torch", group: "token", keys: k("T") },
  { id: "token.height", label: "keys.height", group: "token", keys: k("PgUp", "PgDn"), hintOnly: true },
  { id: "token.facing", label: "keys.facing", group: "token", keys: k(",", "."), hintOnly: true },
  { id: "token.hide", label: "keys.hide", group: "token", keys: k("H"), gm: true },
  { id: "token.remove", label: "keys.remove", group: "token", keys: k("Del") },
  { id: "token.sheet", label: "cmd.openSheet", group: "token" },
  { id: "token.deselect", label: "keys.deselect", group: "token", keys: k("Esc") },

  // Ferramentas do mapa (repetir a tecla volta para Mover).
  { id: "tool.move", label: "map.move", group: "tools", keys: k("V"), tool: "move" },
  { id: "tool.ruler", label: "map.ruler", group: "tools", keys: k("R"), tool: "ruler" },
  { id: "tool.area", label: "map.area", group: "tools", keys: k("Q"), tool: "area" },
  { id: "tool.ping", label: "map.ping", group: "tools", keys: k("P"), tool: "ping" },
  { id: "tool.draw", label: "draw.tool", group: "tools", keys: k("B"), tool: "draw" },
  { id: "tool.walls", label: "walls.tool", group: "tools", keys: k("G"), gm: true, tool: "walls" },
  { id: "tool.torches", label: "torches.tool", group: "tools", keys: k("L"), gm: true, tool: "torches" },
  { id: "tool.chests", label: "chests.tool", group: "tools", keys: k("J"), gm: true, tool: "chests" },
  { id: "tool.props", label: "props.tool", group: "tools", keys: k("O"), gm: true, tool: "props" },
  { id: "tool.paint", label: "paint.tool", group: "tools", keys: k("E"), gm: true, tool: "paint" },
  { id: "tool.terrain", label: "terrain.tool", group: "tools", keys: k("M"), gm: true, tool: "terrain" },
  { id: "tool.relief", label: "relief.tool", group: "tools", keys: k("N"), gm: true, tool: "relief" },
  { id: "tool.floor", label: "floor.tool", group: "tools", keys: k("K"), gm: true, tool: "floor" },
  { id: "tool.bridge", label: "bridge.tool", group: "tools", keys: k("U"), gm: true, tool: "bridge" },
  { id: "tool.stair", label: "stair.tool", group: "tools", keys: k("Y"), gm: true, tool: "stair" },
  { id: "tool.fog", label: "fog.tool", group: "tools", keys: k("F"), gm: true, tool: "fog" },
  { id: "tool.frame", label: "cmd.frame", group: "tools", gm: true },
  { id: "tool.areaTurn", label: "keys.areaTurn", group: "tools", keys: k("Q", "E"), hintOnly: true },
  { id: "tool.quickRuler", label: "keys.quickRuler", group: "tools", keys: k("Shift", { text: "keys.drag" }), hintOnly: true },
  { id: "tool.quickPing", label: "keys.quickPing", group: "tools", keys: k("Alt", { text: "keys.click" }), hintOnly: true },

  // Visão do mapa.
  { id: "view.zoomIn", label: "map.zoomIn", group: "view", keys: k("+") },
  { id: "view.zoomOut", label: "map.zoomOut", group: "view", keys: k("−") },
  { id: "view.pan", label: "keys.pan", group: "view", keys: k("W", "A", "S", "D"), hintOnly: true },
  { id: "view.fit", label: "keys.fit", group: "view", keys: k("0") },

  // Combate.
  { id: "combat.start", label: "init.start", group: "combat", gm: true },
  { id: "combat.next", label: "keys.next", group: "combat", keys: k("N"), gm: true },
  { id: "combat.prev", label: "keys.prev", group: "combat", keys: k("Shift", "&", "N"), gm: true },
  { id: "combat.end", label: "init.end", group: "combat", gm: true },
  { id: "combat.reroll", label: "init.reroll", group: "combat", gm: true },
  { id: "combat.rollMobs", label: "init.rollMobs", group: "combat", gm: true },
  { id: "combat.pass", label: "turn.pass", group: "combat" },

  // Geral.
  { id: "general.palette", label: "palette.title", group: "general", keys: k("Ctrl", "&", "K"), hintOnly: true },
  { id: "general.help", label: "keys.help", group: "general", keys: k("?") },
  { id: "general.undo", label: "keys.undoWall", group: "general", keys: k("Ctrl", "&", "Z"), hintOnly: true },
  { id: "general.escape", label: "keys.escape", group: "general", keys: k("Esc"), hintOnly: true },
  { id: "general.settings", label: "settings.title", group: "general" },
  { id: "general.journal", label: "journal.title", group: "general" },
  { id: "general.pause", label: "cmd.pause", group: "general", gm: true },
  { id: "general.save", label: "cmd.saveSession", group: "general", gm: true },

  // Hora do jogo.
  { id: "time.plus1h", label: "clock.plusHour", group: "time", gm: true },
  { id: "time.plus8h", label: "clock.plus8Hours", group: "time", gm: true },

  // Preferências deste aparelho (Configurações → Este dispositivo).
  { id: "prefs.diceAnim", label: "dice.anim", group: "prefs" },
  { id: "prefs.reduceFx", label: "map.reduceFx", group: "prefs" },
  { id: "prefs.followTurn", label: "map.followTurn", group: "prefs" },
  { id: "prefs.showFps", label: "settings.showFps", group: "prefs" },
  { id: "prefs.mute", label: "volume.mute", group: "prefs" },

  // Painéis: abre a aba, abre o painel recolhido e leva até ele.
  { id: "panel.initiative", label: "init.title", group: "panels", panel: { anchor: "initiative", tab: "combat" } },
  { id: "panel.mobs", label: "mobs.title", group: "panels", gm: true, panel: { anchor: "mobs", tab: "combat" } },
  { id: "panel.npcs", label: "npcs.title", group: "panels", gm: true, panel: { anchor: "npcs", tab: "combat" } },
  { id: "panel.allies", label: "allies.title", group: "panels", panel: { anchor: "allies", tab: "combat" } },
  { id: "panel.effects", label: "effects.title", group: "panels", panel: { anchor: "effects", tab: "combat" } },
  { id: "panel.scenes", label: "scenes.title", group: "panels", gm: true, panel: { anchor: "scenes", tab: "map" } },
  { id: "panel.build", label: "build.title", group: "panels", gm: true, panel: { anchor: "build", tab: "map" } },
  { id: "panel.map", label: "mapPanel.title", group: "panels", gm: true, panel: { anchor: "map", tab: "map" } },
  { id: "panel.clock", label: "clock.title", group: "panels", gm: true, panel: { anchor: "clock", tab: "ambience" } },
  { id: "panel.weather", label: "weather.title", group: "panels", gm: true, panel: { anchor: "weather", tab: "ambience" } },
  { id: "panel.sound", label: "sound.title", group: "panels", gm: true, panel: { anchor: "sound", tab: "ambience" } },
  { id: "panel.handout", label: "handout.title", group: "panels", gm: true, panel: { anchor: "handout", tab: "table" } },
  { id: "panel.bestiary", label: "bestiary.title", group: "panels", gm: true, panel: { anchor: "bestiary", tab: "table" } },
  { id: "panel.tables", label: "tables.title", group: "panels", gm: true, panel: { anchor: "tables", tab: "table" } },
  { id: "panel.journal", label: "cmd.journalPanel", group: "panels", gm: true, panel: { anchor: "journal", tab: "table" } },
  { id: "panel.players", label: "players.title", group: "panels", panel: { anchor: "players", tab: "table" } },
  { id: "panel.session", label: "session.title", group: "panels", gm: true, panel: { anchor: "session", tab: "table" } },
  { id: "panel.invite", label: "invite.title", group: "panels", gm: true, panel: { anchor: "invite", tab: "table" } },
  { id: "panel.selected", label: "selected.title", group: "panels", panel: { anchor: "selected" } },
  { id: "panel.dice", label: "dice.title", group: "panels", panel: { anchor: "dice" } },
] as const satisfies readonly CommandDef[];

export type CommandId = (typeof COMMANDS)[number]["id"];

/** Ficha de um comando pelo id. */
export function commandById(id: CommandId): CommandDef {
  const found = COMMANDS.find((command) => command.id === id);
  if (!found) throw new Error(`Comando sem ficha: ${id}`);
  return found;
}

/**
 * Atalho de uma tecla que o código confere: a tecla (em minúscula, como `KeyboardEvent.key` de letra) e se pede Shift.
 * Sem atalho conferível (várias teclas, Ctrl, gesto): null.
 */
export function hotkeyOf(id: CommandId): { key: string; shift: boolean } | null {
  const keys = commandById(id).keys;
  if (!keys) return null;
  const named = keys.filter((part): part is string => typeof part === "string" && part !== "&");
  if (named.length === 1) return { key: normalizeKey(named[0]), shift: false };
  if (named.length === 2 && named[0] === "Shift") return { key: normalizeKey(named[1]), shift: true };
  return null;
}

/** Como a tecla aparece na ajuda → como o navegador manda em `KeyboardEvent.key`. */
function normalizeKey(shown: string): string {
  const named: Record<string, string> = { Del: "Delete", Esc: "Escape", "−": "-" };
  return named[shown] ?? (shown.length === 1 ? shown.toLowerCase() : shown);
}

/** Tecla de cada ferramenta do mapa, para as dicas dos botões ("Paredes · G"). */
export const TOOL_KEYS: Partial<Record<MapTool, string>> = Object.fromEntries(
  COMMANDS.flatMap((command): [MapTool, string][] => ("tool" in command && command.keys ? [[command.tool, String(command.keys[0])]] : [])),
);

/** Atalho conferível de um comando que tem que ter um (falha logo ao carregar se a ficha perder a tecla). */
export function requireHotkey(id: CommandId): { key: string; shift: boolean } {
  const hotkey = hotkeyOf(id);
  if (!hotkey) throw new Error(`Comando sem tecla: ${id}`);
  return hotkey;
}
