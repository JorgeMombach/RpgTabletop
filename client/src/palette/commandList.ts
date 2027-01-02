import type { ActionPayloads } from "@rpg/shared";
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

export interface CommandDef {
  id: string;
  label: MessageKey;
  group: CommandGroup;
  /** Outras palavras que a pessoa pode digitar para achar o comando. */
  words?: MessageKey;
  /** Teclas como aparecem na ajuda. Com uma tecla só (ou Shift + tecla), é também o atalho que o código confere. */
  keys?: readonly KeyPart[];
  /** Só o mestre usa. */
  gm?: boolean;
  /** Só aparece na ajuda de atalhos: é um gesto (arrastar, setas), não um comando da busca. */
  hintOnly?: boolean;
  /** Ferramenta do mapa que o comando escolhe. */
  tool?: MapTool;
  /** Painel que o comando abre: a âncora do `Panel` (o modo e a aba do mestre vêm de `gmLayout.ts`). */
  panel?: { anchor: string };
  /**
   * Ações do servidor que se alcançam por este comando: direto, ou levando ao painel ou à ferramenta onde ficam os
   * controles. O teste de cobertura confere que toda ação que o client chama tem um comando (ou está em `NOT_IN_PALETTE`).
   */
  covers?: readonly ActionName[];
}

export type ActionName = keyof ActionPayloads;

const k = (...parts: KeyPart[]) => parts;

export const COMMANDS = [
  // Token selecionado, ou o grupo.
  { id: "token.group", label: "keys.pickGroup", group: "token", keys: k("Ctrl", "&", { text: "keys.click" }), hintOnly: true },
  { id: "token.lasso", label: "keys.lasso", group: "token", keys: k("Ctrl", "&", { text: "keys.drag" }), hintOnly: true },
  { id: "token.damage", label: "keys.damage", group: "token", keys: k("X"), covers: ["hp:change", "group:hp"] },
  { id: "token.heal", label: "keys.heal", group: "token", keys: k("C"), covers: ["hp:change", "group:hp"] },
  { id: "token.conditions", label: "keys.conditions", group: "token", keys: k("K"), covers: ["condition:add", "condition:remove", "group:condition"] },
  {
    id: "token.menu",
    label: "keys.menu",
    group: "token",
    keys: k("Enter"),
    covers: ["token:pose", "hp:change", "condition:add", "condition:remove", "group:hp", "group:condition"],
  },
  { id: "token.step", label: "keys.step", group: "token", keys: k("←", "↑", "→", "↓"), hintOnly: true },
  { id: "token.dropDirect", label: "keys.dropDirect", group: "token", keys: k("Ctrl", { text: "keys.drop" }), hintOnly: true },
  { id: "token.torch", label: "keys.torch", group: "token", keys: k("T"), covers: ["torch:set"] },
  { id: "token.height", label: "keys.height", group: "token", keys: k("PgUp", "PgDn"), hintOnly: true },
  { id: "token.facing", label: "keys.facing", group: "token", keys: k(",", "."), hintOnly: true },
  { id: "token.hide", label: "keys.hide", group: "token", keys: k("H"), gm: true, covers: ["combatant:setHidden", "group:hidden"] },
  { id: "token.remove", label: "keys.remove", group: "token", keys: k("Del"), covers: ["mob:remove", "ally:remove", "group:remove"] },
  { id: "token.offMap", label: "selected.offMap", group: "token", covers: ["token:move", "group:move"] },
  { id: "token.stair", label: "cmd.useStair", group: "token", covers: ["stair:use"] },
  { id: "token.storey", label: "storeys.take", group: "token", gm: true, covers: ["group:storey"] },
  { id: "token.sheet", label: "cmd.openSheet", group: "token" },
  { id: "token.deselect", label: "keys.deselect", group: "token", keys: k("Esc") },

  // Ferramentas do mapa (repetir a tecla volta para Mover).
  { id: "tool.move", label: "map.move", group: "tools", keys: k("V"), tool: "move" },
  { id: "tool.ruler", label: "map.ruler", group: "tools", keys: k("R"), tool: "ruler" },
  { id: "tool.area", label: "map.area", words: "words.area", group: "tools", keys: k("Q"), tool: "area", covers: ["effect:add"] },
  { id: "tool.ping", label: "map.ping", group: "tools", keys: k("P"), tool: "ping" },
  { id: "tool.draw", label: "cmd.draw", group: "tools", keys: k("B"), tool: "draw", covers: ["draw:add", "draw:clear", "draw:erase", "draw:remove"] },
  {
    id: "tool.walls",
    label: "walls.tool",
    group: "tools",
    keys: k("G"),
    gm: true,
    tool: "walls",
    covers: ["wall:add", "wall:remove", "wall:style", "wall:clear", "door:set", "window:set"],
  },
  {
    id: "tool.torches",
    label: "torches.tool",
    group: "tools",
    keys: k("L"),
    gm: true,
    tool: "torches",
    covers: ["maptorch:add", "maptorch:move", "maptorch:remove", "maptorch:light", "maptorch:clear"],
  },
  {
    id: "tool.chests",
    label: "chests.tool",
    group: "tools",
    keys: k("J"),
    gm: true,
    tool: "chests",
    covers: ["chest:add", "chest:move", "chest:remove", "chest:update", "chest:set", "chest:open"],
  },
  {
    id: "tool.props",
    label: "props.tool",
    group: "tools",
    keys: k("O"),
    gm: true,
    tool: "props",
    covers: ["prop:add", "prop:addMany", "prop:update", "prop:remove"],
  },
  { id: "tool.paint", label: "paint.tool", group: "tools", keys: k("E"), gm: true, tool: "paint", covers: ["effect:paint"] },
  {
    id: "tool.terrain",
    label: "terrain.tool",
    group: "tools",
    keys: k("M"),
    gm: true,
    tool: "terrain",
    covers: [
      "terrain:paint",
      "terrain:restore",
      "terrain:clear",
      "floor:paint",
      "floor:restore",
      "floor:clear",
      "current:add",
      "current:remove",
      "current:update",
    ],
  },
  {
    id: "tool.relief",
    label: "relief.tool",
    group: "tools",
    keys: k("N"),
    gm: true,
    tool: "relief",
    covers: ["relief:paint", "relief:restore", "relief:clear"],
  },
  { id: "tool.floor", label: "floor.tool", group: "tools", keys: k("K"), gm: true, tool: "floor", covers: ["floor:paint", "floor:restore", "floor:clear"] },
  { id: "tool.bridge", label: "bridge.tool", group: "tools", keys: k("U"), gm: true, tool: "bridge", covers: ["bridge:add", "bridge:update", "bridge:remove"] },
  { id: "tool.ship", label: "ship.tool", group: "tools", keys: k("I"), gm: true, tool: "ship", covers: ["ship:add", "ship:update", "ship:remove"] },
  { id: "tool.house", label: "house.tool", group: "tools", keys: k("Z"), gm: true, tool: "house", covers: ["house:add", "house:update", "house:remove"] },
  {
    id: "tool.stair",
    label: "stair.tool",
    group: "tools",
    keys: k("Y"),
    gm: true,
    tool: "stair",
    covers: ["stair:add", "stair:update", "stair:remove", "stair:link", "stair:linkBack"],
  },
  {
    id: "tool.fog",
    label: "fog.tool",
    group: "tools",
    keys: k("F"),
    gm: true,
    tool: "fog",
    covers: ["fog:set", "fog:paint", "fog:room", "fog:reset", "fog:range", "fog:vision"],
  },
  { id: "tool.frame", label: "cmd.frame", group: "tools", gm: true, covers: ["battle:grid"] },
  { id: "tool.generateScene", words: "words.generateScene", label: "sceneGen.title", group: "tools", gm: true, covers: ["scene:generate"] },
  { id: "tool.generateWorld", label: "worldGen.title", group: "tools", gm: true, covers: ["world:generate"] },
  { id: "tool.importWorld", label: "worldGen.importTitle", group: "tools", gm: true, covers: ["world:import"] },
  // Construir não é painel (B-32): abre a barra de ferramentas na borda do mapa.
  { id: "tool.buildBar", label: "build.title", group: "tools", gm: true },
  { id: "tool.marker", label: "cmd.marker", words: "words.marker", group: "tools", gm: true, covers: ["marker:put", "marker:remove"] },
  { id: "tool.zone", label: "cmd.zone", words: "words.zone", group: "tools", gm: true, covers: ["zone:put", "zone:remove", "zone:arm"] },
  { id: "tool.areaTurn", label: "keys.areaTurn", group: "tools", keys: k("Q", "E"), hintOnly: true },
  { id: "tool.quickRuler", label: "keys.quickRuler", group: "tools", keys: k("Shift", { text: "keys.drag" }), hintOnly: true },
  { id: "tool.quickPing", label: "keys.quickPing", group: "tools", keys: k("Alt", { text: "keys.click" }), hintOnly: true },

  // Visão do mapa.
  { id: "view.zoomIn", label: "map.zoomIn", group: "view", keys: k("+") },
  { id: "view.zoomOut", label: "map.zoomOut", group: "view", keys: k("−") },
  { id: "view.pan", label: "keys.pan", group: "view", keys: k("W", "A", "S", "D"), hintOnly: true },
  { id: "view.fit", label: "keys.fit", group: "view", keys: k("0") },

  { id: "view.asPlayer", label: "viewAs.pick", group: "view", gm: true },
  { id: "view.storeyUp", label: "keys.storeyUp", group: "view", keys: k("Shift", "&", "PgUp"), covers: ["storey:view"] },
  { id: "view.storeyDown", label: "keys.storeyDown", group: "view", keys: k("Shift", "&", "PgDn"), covers: ["storey:view"] },
  { id: "view.storeyAddAbove", label: "storeys.addAboveCommand", words: "storeys.words", group: "view", gm: true, covers: ["storey:add"] },
  { id: "view.storeyAddBelow", label: "storeys.addBelowCommand", words: "storeys.words", group: "view", gm: true, covers: ["storey:add"] },
  { id: "view.storeyGuide", label: "storeys.guideCommand", words: "storeys.words", group: "view", gm: true },

  // Combate.
  { id: "combat.start", label: "init.start", group: "combat", gm: true, covers: ["combat:start"] },
  { id: "combat.next", label: "keys.next", group: "combat", keys: k("N"), gm: true, covers: ["combat:next"] },
  { id: "combat.prev", label: "keys.prev", group: "combat", keys: k("Shift", "&", "N"), gm: true, covers: ["combat:prev"] },
  { id: "combat.end", label: "init.end", group: "combat", gm: true, covers: ["combat:end"] },
  { id: "combat.reroll", label: "init.reroll", group: "combat", gm: true, covers: ["init:rerollAll"] },
  { id: "combat.rollMobs", label: "init.rollMobs", group: "combat", gm: true, covers: ["init:rollMobs"] },
  { id: "combat.clearFallen", label: "cmd.clearFallen", group: "combat", gm: true, covers: ["mob:remove"] },
  { id: "combat.clearField", label: "top.clearField", group: "combat", gm: true, covers: ["battle:clear"] },
  { id: "combat.askRoll", label: "dice.ask", words: "words.askRoll", group: "combat", gm: true, covers: ["roll:request", "roll:cancel"] },
  { id: "combat.pass", label: "turn.pass", group: "combat", covers: ["combat:pass"] },

  // Geral.
  { id: "general.palette", label: "palette.title", group: "general", keys: k("Ctrl", "&", "K"), hintOnly: true },
  { id: "general.help", label: "keys.help", group: "general", keys: k("?") },
  { id: "general.undo", label: "keys.undoWall", group: "general", keys: k("Ctrl", "&", "Z"), hintOnly: true },
  { id: "general.escape", label: "keys.escape", group: "general", keys: k("Esc"), hintOnly: true },
  { id: "general.menu", label: "menu.title", words: "words.gameMenu", group: "general" },
  { id: "general.invite", label: "invite.title", group: "general", gm: true },
  {
    id: "general.settings",
    label: "settings.title",
    words: "words.settings",
    group: "general",
    covers: ["rules:set", "roll:outside", "loot:seconds", "turn:seconds"],
  },
  { id: "general.connectAi", label: "ai.title", group: "general", gm: true },
  { id: "general.journal", label: "journal.title", group: "general", covers: ["journal:upsert", "journal:share", "journal:remove"] },
  { id: "general.recap", label: "recap.button", group: "general", gm: true },
  {
    id: "general.worldMap",
    label: "worldMap.title",
    group: "general",
    covers: ["world:share", "world:style", "world:put", "world:remove", "world:rename", "world:image", "world:delete"],
  },
  { id: "general.bigScreen", label: "bigScreen.open", words: "words.bigScreen", group: "general", gm: true },
  { id: "general.pause", label: "cmd.pause", group: "general", gm: true, covers: ["pause:set"] },
  { id: "general.stopShowing", label: "cmd.stopShowing", group: "general", gm: true, covers: ["handout:close"] },
  { id: "general.save", label: "cmd.saveSession", group: "general", gm: true },
  { id: "general.modePrepare", label: "cmd.modePrepare", group: "general", gm: true },
  { id: "general.modePlay", label: "cmd.modePlay", group: "general", gm: true },
  { id: "general.tutorials", label: "tour.title", group: "general" },

  // Hora do jogo.
  { id: "time.plus1h", label: "clock.plusHour", group: "time", gm: true, covers: ["clock:advance"] },
  { id: "time.plus8h", label: "clock.plus8Hours", group: "time", gm: true, covers: ["clock:advance"] },
  // O clima não é mais painel (B-41): abre o relógio do céu no canto do mapa, onde ficam hora, clima, vento e som.
  { id: "time.skyClock", label: "sky.label", group: "time", gm: true, covers: ["weather:set", "sound:play"] },

  // Preferências deste aparelho (Configurações → Este dispositivo).
  { id: "prefs.diceAnim", label: "dice.anim", group: "prefs" },
  { id: "prefs.reduceFx", label: "map.reduceFx", group: "prefs" },
  { id: "prefs.followTurn", label: "map.followTurn", group: "prefs" },
  { id: "prefs.showFps", label: "settings.showFps", group: "prefs" },
  { id: "prefs.mute", label: "volume.mute", group: "prefs" },

  // Painéis: abre a aba, abre o painel recolhido e leva até ele.
  {
    id: "panel.initiative",
    label: "init.title",
    group: "panels",
    panel: { anchor: "initiative" },
    covers: ["init:roll", "init:set", "init:move", "turn:use", "combat:delay", "hazard:apply", "hazard:dismiss"],
  },
  { id: "panel.mobs", label: "mobs.title", group: "panels", gm: true, panel: { anchor: "mobs" } },
  { id: "panel.npcs", label: "npcs.title", group: "panels", gm: true, panel: { anchor: "npcs" }, covers: ["npc:add"] },
  { id: "panel.allies", label: "allies.title", group: "panels", panel: { anchor: "allies" }, covers: ["ally:create", "sheets:import", "rest:all"] },
  {
    id: "panel.effects",
    label: "effects.title",
    group: "panels",
    panel: { anchor: "effects" },
    covers: ["effect:toggle", "effect:remove", "effect:follow", "effect:damage", "effect:transform"],
  },
  {
    id: "panel.scenes",
    label: "scenes.title",
    group: "panels",
    gm: true,
    panel: { anchor: "scenes" },
    covers: ["scene:add", "scene:rename", "scene:remove", "scene:switch", "scene:duplicate", "scene:import", "allies:gather"],
  },
  {
    id: "panel.kits",
    label: "kits.title",
    group: "panels",
    gm: true,
    panel: { anchor: "kits" },
    covers: ["kit:save", "kit:rename", "kit:remove", "kit:place", "kit:undo", "kit:import"],
  },
  { id: "panel.map", label: "mapPanel.title", group: "panels", gm: true, panel: { anchor: "map" }, covers: ["battle:setMap", "battle:grid", "map:importUvtt"] },
  { id: "panel.clock", label: "clock.title", group: "panels", gm: true, panel: { anchor: "clock" }, covers: ["clock:set", "clock:advance"] },
  {
    id: "panel.sound",
    label: "sound.title",
    group: "panels",
    gm: true,
    panel: { anchor: "sound" },
    covers: ["sound:play", "sound:stop", "sound:volume", "sound:refresh"],
  },
  { id: "panel.handout", label: "handout.title", group: "panels", gm: true, panel: { anchor: "handout" }, covers: ["handout:show"] },
  {
    id: "panel.bestiary",
    label: "bestiary.title",
    group: "panels",
    gm: true,
    panel: { anchor: "bestiary" },
    covers: ["mob:add", "mob:addFromTemplate", "npc:addFromTemplate", "template:upsert", "template:remove", "template:restore", "catalog:add"],
  },
  { id: "panel.tables", label: "tables.title", group: "panels", gm: true, panel: { anchor: "tables" }, covers: ["table:upsert", "table:remove", "table:roll"] },
  { id: "panel.journal", label: "cmd.journalPanel", group: "panels", gm: true, panel: { anchor: "journal" } },
  { id: "panel.players", label: "players.title", group: "panels", panel: { anchor: "players" } },
  {
    id: "panel.selected",
    label: "selected.title",
    group: "panels",
    panel: { anchor: "selected" },
    covers: [
      "combatant:update",
      "hp:change",
      "hp:set",
      "hp:full",
      "hp:undo",
      "hp:temp",
      "condition:add",
      "condition:remove",
      "death:set",
      "attack:upsert",
      "attack:remove",
      "item:upsert",
      "item:addFromCatalog",
      "item:remove",
      "item:wield",
      "item:use",
      "item:identify",
      "coins:set",
      "resource:upsert",
      "resource:remove",
      "resource:use",
      "savedRoll:upsert",
      "savedRoll:remove",
      "slot:set",
      "slots:restore",
      "spell:add",
      "spell:addFromCatalog",
      "spell:remove",
      "summon:add",
      "aura:set",
      "torch:set",
      "combatant:setHidden",
      "token:pose",
      "ally:transfer",
      // as ações do grupo escolhido (B-86)
      "group:hp",
      "group:hpUndo",
      "group:condition",
      "group:hidden",
      "group:move",
      "group:remove",
    ],
  },
  { id: "panel.log", label: "dice.goToLog", words: "words.chat", group: "panels", panel: { anchor: "log" }, covers: ["chat:send"] },
  { id: "panel.dice", label: "dice.title", group: "panels", panel: { anchor: "dice" }, covers: ["dice:roll", "roll:request", "roll:cancel", "reaction:use"] },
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
  const named: Record<string, string> = { Del: "Delete", Esc: "Escape", "−": "-", PgUp: "PageUp", PgDn: "PageDown" };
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

/**
 * Ações que a busca alcança pelas coisas do jogo (`gameItems` em runCommand.ts), além das fichas: abrir cena, rolar
 * tabela, tocar ambiente, mudar o clima.
 */
export const GAME_ITEM_COVERS: readonly ActionName[] = ["scene:switch", "table:roll", "sound:play", "weather:set"];

/**
 * Ações que ficam fora da busca de propósito, com o motivo. Ação nova chamada pelo client entra num comando (`covers`)
 * ou aqui; senão o teste de cobertura falha.
 */
export const NOT_IN_PALETTE: Partial<Record<ActionName, string>> = {
  "token:resetWalk": "Zerar, ao lado do que o token andou no turno, no painel Selecionado (B-85).",
  "effect:move": "Arrastar a alça do efeito: gesto no mapa (B-60).",
  "roll:outcome": "Acertou/Errou na linha do log, da rolagem que acabou de sair.",
  "player:remove": "Botão ao lado de quem já saiu, na lista Na sessão.",
  "roll:apply": "Aplicar na linha do log, da cura ou do dano que acabou de sair (B-67).",
  "roll:reopen": "Desfazer ao lado do selo, na linha do log (B-98).",
  "storey:duplicate": "Menu do andar, no seletor do canto do mapa (B-88): precisa dizer qual.",
  "storey:rename": "Menu do andar, no seletor do canto do mapa (B-88): precisa dizer qual.",
  "storey:move": "Menu do andar, no seletor do canto do mapa (B-88): precisa dizer qual.",
  "storey:entry": "Menu do andar, no seletor do canto do mapa (B-88): precisa dizer qual.",
  "storey:indoor": "Menu do andar, no seletor do canto do mapa (B-88): precisa dizer qual.",
  "storey:remove": "Menu do andar, no seletor do canto do mapa (B-88): precisa dizer qual.",
  "zone:show": "Cartão de quem entrou na zona, que aparece sozinho para o mestre (B-93).",
  "zone:send": "Cartão de quem entrou na zona, que aparece sozinho para o mestre (B-93).",
  "zone:dismiss": "Cartão de quem entrou na zona, que aparece sozinho para o mestre (B-93).",
  "loot:want": "Janela do baú aberto, que aparece sozinha para todos.",
  "loot:take": "Janela do baú aberto, que aparece sozinha para todos.",
  "loot:give": "Janela do baú aberto, que aparece sozinha para todos.",
  "loot:end": "Janela do baú aberto, que aparece sozinha para todos.",
  "mob:restore": "Desfazer do aviso que aparece ao remover um mob.",
  "group:restore": "Desfazer do aviso que aparece ao remover o grupo.",
  "sheet:undo": "Desfazer do aviso que aparece ao mudar uma ficha.",
};
