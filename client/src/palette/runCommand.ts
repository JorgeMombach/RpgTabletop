import {
  GEN_SOUNDS,
  LIMITS,
  WEATHERS,
  type ClientState,
  type CombatantView,
  type GenAmbientId,
  type GenSfxId,
  type JournalEntry,
  type WeatherId,
} from "@rpg/shared";
import { act } from "../actions";
import {
  confirmEndCombat,
  confirmRerollAll,
  currentMembers,
  removeCombatant,
  removeFallen,
  removeGroup,
  saveAndTell,
  switchScene,
  takeGroupOffMap,
  toggleGroupHidden,
} from "../commands";
import { flashPanel } from "../components/Panel";
import { addStorey, stepStorey, climbStair } from "../map/storeys/storeyActions";
import { takeToStorey } from "../map/storeys/storeyTaking";
import { storeyBeside, storeysToGo, waysFrom } from "../map/storeys/storeyList";
import { viewStorey } from "../map/viewStorey";
import { askRoll } from "../components/askRoll";
import { currentGmMode, openGmPanel, setGmMode } from "../components/gmMode";
import { openBuildDock, openFrameOptions } from "../components/BuildPanel";
import { useCatalogs } from "../catalogs";
import { openBestiaryAt, openMonsterCatalog } from "../components/BestiaryPanel";
import { openItemCatalog } from "../components/ItemCatalogWindow";
import { openSpellCatalog } from "../components/SpellCatalogWindow";
import { toast } from "../notify";
import { showMobileTab, useMobileTab } from "../components/mobileTab";
import { openSceneGen, openSceneGenAt } from "../components/sceneGenStore";
import { openWorldGen, openWorldGenAt, openWorldImport } from "../components/worldGenStore";
import { openWorldMap } from "../components/worldMapStore";
import { openJournal, openSessionRecap } from "../components/JournalWindow";
import { openSettings } from "../components/Settings";
import { useShortcutsHelp } from "../components/Shortcuts";
import { allCombatants, currentGroup, isDown } from "../format";
import { t, useLang, type MessageKey } from "../i18n";
import { effectLabel, soundLabel, weatherLabel } from "../labels";
import { fireSfx } from "../components/SoundPanel";
import { AREA_DEFAULT_FEET, canOpenSheet, openSheet, select, setDicePrefs, setTool, setVolume, useApp, useVolume, type SheetTab } from "../store";
import { viewAs } from "../viewAs";
import { goToLog } from "../logSight";
import { sheetForms } from "../unsavedForms";
import { leaveForms } from "../useUnsaved";
import { openBigScreen } from "../bigscreen/openBigScreen";
import { CAN_POP_OUT } from "../logWindow";
import { COMMANDS, commandById, type CommandDef, type CommandGroup, type CommandId, type KeyPart } from "./commandList";
import { gameNames, type NameTarget } from "./gameNames";
import type { OptionTarget, ToolChoice } from "./toolOptions";
import { useMapBridge } from "./mapBridge";
import { shouldHideGroup } from "../map/groupActions";
import { pickFloor } from "../map/floor/FloorOptions";
import { showProp } from "../map/PropPicker";
import { placeMarker } from "../map/SceneMarkers";
import { drawZone } from "../map/zones/zoneTool";
import { toCellUnits } from "../map/geometry";
import type { MapTool } from "../map/mapTool";
import { pickTerrain } from "../map/terrain/TerrainOptions";
import { openSkyClock } from "../map/SkyClock";
import { openTourList, trailsFor } from "../tour/runTrail";

/** O que um comando enxerga ao ser listado e executado. */
export interface CommandContext {
  state: ClientState;
  gm: boolean;
  /** Combatente escolhido (no mapa ou nas listas), se houver; com um grupo, o principal. */
  selected: CombatantView | undefined;
  /** O grupo escolhido (B-86); vazio com um só. */
  group: CombatantView[];
  /** Diário que chegou para esta pessoa (o jogador só tem o liberado). */
  journal: JournalEntry[];
}

interface Runner {
  /** Vale agora (além de "só o mestre", que vem da ficha). Sem isso, vale sempre. */
  when?: (ctx: CommandContext) => boolean;
  run: (ctx: CommandContext) => void;
  /** Liga/desliga: mostra o estado de agora na busca. */
  on?: (ctx: CommandContext) => boolean;
}

/** Quem pode mexer no combatente escolhido: o mestre, ou o dono do aliado. */
const editsSelected = ({ gm, selected, state }: CommandContext) => !!selected && (gm || (selected.type === "ally" && selected.ownerId === state.self.id));

const map = () => useMapBridge.getState().bridge;
const inCombat = ({ state }: CommandContext) => state.battle.combat.active;
/** Os jogadores da mesa, os conectados primeiro. */
const seatsOf = ({ players }: ClientState) =>
  players.filter(({ role }) => role === "player").sort((one, other) => Number(other.connected) - Number(one.connected));
const roomForStorey = ({ state }: CommandContext) => (state.storeys?.list.length ?? 1) < LIMITS.storeys;

function toggleDevicePref(pref: "diceAnim" | "reduceFx" | "followTurn" | "showFps"): Runner {
  return { run: () => setDicePrefs({ [pref]: !useApp.getState()[pref] }), on: () => useApp.getState()[pref] };
}

function goToPanel(def: CommandDef, gm: boolean) {
  if (!def.panel) return;
  if (gm) openGmPanel(def.panel.anchor);
  else flashPanel(def.panel.anchor);
}

/** A busca funciona por cima da ficha: ir para a de outro fecha a que está aberta, então pergunta antes se há algo não salvo. */
async function goToSheet(id: string, tab?: SheetTab) {
  const { sheetId } = useApp.getState();
  if (sheetId && sheetId !== id && !(await leaveForms(sheetForms))) return;
  openSheet(id, tab);
}

/** Quem está escolhido: o grupo ou o do painel Selecionado. */
function chosenIds(selected: { id: string } | undefined, group: readonly { id: string }[]): string[] {
  if (group.length) return group.map(({ id }) => id);
  return selected ? [selected.id] : [];
}

/**
 * O que cada comando faz. `null` = só aparece na ajuda de atalhos (gesto). O tipo exige uma entrada para cada ficha
 * de `commandList.ts`: ficha sem execução não compila.
 */
const RUNNERS: Record<CommandId, Runner | null> = {
  "token.group": null,
  "token.lasso": null,
  "token.damage": { when: editsSelected, run: () => map()?.openTokenMenu("damage") },
  "token.heal": { when: editsSelected, run: () => map()?.openTokenMenu("heal") },
  "token.conditions": { when: editsSelected, run: () => map()?.openTokenMenu("conditions") },
  "token.menu": { when: ({ selected }) => !!selected, run: () => map()?.openTokenMenu() },
  "token.step": null,
  "token.dropDirect": null,
  "token.torch": {
    when: editsSelected,
    run: ({ selected }) => selected && void act("torch:set", { id: selected.id, lit: !selected.torch }),
    on: ({ selected }) => !!selected?.torch,
  },
  "token.height": null,
  "token.facing": null,
  // Com um grupo, os dois aparecem mesmo bloqueados: como a tecla, avisam o motivo em vez de agir só no principal.
  "token.hide": {
    when: ({ selected, group }) => group.length > 0 || (!!selected && selected.type !== "ally"),
    run: ({ selected, group }) => {
      if (group.length) return toggleGroupHidden();
      if (selected) void act("combatant:setHidden", { id: selected.id, hidden: !selected.hidden });
    },
    on: ({ selected, group }) => (group.length ? !shouldHideGroup(group) : !!selected?.hidden),
  },
  "token.remove": {
    when: (ctx) => ctx.group.length > 0 || (editsSelected(ctx) && (ctx.gm || ctx.selected?.type === "ally")),
    run: ({ selected, group }) => {
      if (group.length) return void removeGroup();
      if (selected) void removeCombatant(selected);
    },
  },
  "token.offMap": {
    when: (ctx) => editsSelected(ctx) && (ctx.group.length > 0 || !!ctx.selected?.pos),
    run: ({ selected, group }) => {
      if (group.length) return takeGroupOffMap();
      if (selected) void act("token:move", { id: selected.id, pos: null });
    },
  },
  "token.stair": {
    when: (ctx) => editsSelected(ctx) && ctx.group.length === 0 && !!ctx.selected && waysFrom(ctx.state, ctx.selected).length > 0,
    run: ({ state, selected }) => {
      const way = selected && waysFrom(state, selected)[0];
      if (way) void climbStair(way.id, selected.id);
    },
  },
  "token.storey": {
    when: ({ state, selected, group }) => storeysToGo(state, chosenIds(selected, group)).length > 0,
    run: () => map()?.openTokenMenu("storeys"),
  },
  "token.sheet": {
    when: ({ state, selected }) => !!selected && canOpenSheet(state, selected.id),
    run: ({ selected }) => selected && void goToSheet(selected.id),
  },
  "token.deselect": { when: ({ selected }) => !!selected, run: () => select(null) },

  "tool.move": { run: () => setTool("move") },
  "tool.ruler": { run: () => setTool("ruler") },
  "tool.area": { run: () => setTool("area") },
  "tool.ping": { run: () => setTool("ping") },
  "tool.draw": { run: () => setTool("draw") },
  "tool.walls": { run: () => setTool("walls") },
  "tool.torches": { run: () => setTool("torches") },
  "tool.chests": { run: () => setTool("chests") },
  "tool.props": { run: () => setTool("props") },
  "tool.paint": { run: () => setTool("paint") },
  "tool.terrain": { run: () => setTool("terrain") },
  "tool.relief": { run: () => setTool("relief") },
  "tool.floor": { run: () => setTool("floor") },
  "tool.bridge": { run: () => setTool("bridge") },
  "tool.ship": { run: () => setTool("ship") },
  "tool.house": { run: () => setTool("house") },
  "tool.stair": { run: () => setTool("stair") },
  "tool.fog": { run: () => setTool("fog") },
  "tool.frame": { run: openFrameOptions },
  "tool.generateScene": { run: () => openSceneGen() },
  "tool.generateWorld": { run: () => openWorldGen() },
  "tool.importWorld": { run: () => openWorldImport() },
  // Construir não é mais painel (B-32): é a barra na borda do mapa.
  "tool.buildBar": { run: () => openBuildDock() },
  // No meio do que se vê: dali o mestre arrasta para o lugar.
  "tool.marker": {
    run: ({ state }) => {
      setTool("move");
      const spot = toCellUnits(useApp.getState().viewCenter, state.battle.map);
      void placeMarker(spot.x, spot.y);
    },
  },
  "tool.zone": { run: () => drawZone() },
  "tool.areaTurn": null,
  "tool.quickRuler": null,
  "tool.quickPing": null,

  "view.zoomIn": { run: () => map()?.zoom(1.2) },
  "view.zoomOut": { run: () => map()?.zoom(1 / 1.2) },
  "view.pan": null,
  "view.fit": { run: () => map()?.fit() },

  // Com mais de um jogador, começa pelo primeiro: a faixa de cima troca de jogador.
  "view.asPlayer": { when: ({ state }) => seatsOf(state).length > 0, run: ({ state }) => viewAs(seatsOf(state)[0].id) },
  "view.storeyUp": { when: ({ state }) => !!storeyBeside(state, 1), run: () => stepStorey(1) },
  "view.storeyDown": { when: ({ state }) => !!storeyBeside(state, -1), run: () => stepStorey(-1) },
  "view.storeyAddAbove": { when: roomForStorey, run: () => void addStorey(false) },
  "view.storeyAddBelow": { when: roomForStorey, run: () => void addStorey(true) },
  "view.storeyGuide": {
    when: ({ state }) => !!state.battle.under,
    run: () => setDicePrefs({ storeyGuide: !useApp.getState().storeyGuide }),
    on: () => useApp.getState().storeyGuide,
  },

  "combat.start": { when: ({ state }) => !state.battle.combat.active && state.battle.combat.order.length > 0, run: () => void act("combat:start", {}) },
  "combat.next": { when: inCombat, run: () => void act("combat:next", {}) },
  "combat.prev": { when: inCombat, run: () => void act("combat:prev", {}) },
  "combat.end": { when: inCombat, run: () => void confirmEndCombat() },
  "combat.reroll": { when: inCombat, run: () => void confirmRerollAll() },
  "combat.rollMobs": { when: (ctx) => !inCombat(ctx), run: () => void act("init:rollMobs", {}) },
  "combat.clearFallen": { when: ({ state }) => state.battle.mobs.some(isDown), run: () => void removeFallen() },
  "combat.askRoll": { when: ({ state }) => state.players.some(({ role }) => role === "player"), run: askRoll },
  "combat.pass": {
    when: ({ state, gm }) => !gm && currentGroup(state).some((combatant) => combatant.ownerId === state.self.id),
    run: () => void act("combat:pass", {}),
  },

  "general.palette": null,
  "general.help": { run: () => useShortcutsHelp.setState({ open: true }) },
  "general.undo": null,
  "general.escape": null,
  "general.settings": { run: () => openSettings() },
  "general.connectAi": { run: () => openSettings("ai") },
  "general.journal": { when: ({ gm, journal }) => gm || journal.length > 0, run: () => void openJournal() },
  "general.recap": { when: ({ journal }) => journal.length < LIMITS.journal, run: () => void openSessionRecap() },
  "general.worldMap": { when: ({ gm, state }) => gm || state.worlds.length > 0, run: () => openWorldMap() },
  "general.bigScreen": { when: () => CAN_POP_OUT, run: () => openBigScreen() },
  "general.pause": { run: ({ state }) => void act("pause:set", { paused: !state.pause }), on: ({ state }) => !!state.pause },
  "general.stopShowing": { when: () => !!useApp.getState().handout, run: () => void act("handout:close", {}) },
  "general.save": {
    run: () => void saveAndTell(),
  },
  "general.modePrepare": { when: () => currentGmMode() !== "prepare", run: () => setGmMode("prepare") },
  "general.modePlay": { when: () => currentGmMode() !== "play", run: () => setGmMode("play") },
  "general.tutorials": { when: ({ gm }) => trailsFor(gm ? "gm" : "player").length > 0, run: () => openTourList() },

  "time.plus1h": { run: () => void act("clock:advance", { minutes: 60 }) },
  "time.plus8h": { run: () => void act("clock:advance", { minutes: 8 * 60 }) },
  "time.skyClock": { run: () => openSkyClock() },

  "prefs.diceAnim": toggleDevicePref("diceAnim"),
  "prefs.reduceFx": toggleDevicePref("reduceFx"),
  "prefs.followTurn": toggleDevicePref("followTurn"),
  "prefs.showFps": toggleDevicePref("showFps"),
  "prefs.mute": { run: () => setVolume({ muted: !useVolume.getState().muted }), on: () => useVolume.getState().muted },

  "panel.initiative": { run: ({ gm }) => goToPanel(commandById("panel.initiative"), gm) },
  "panel.mobs": { run: ({ gm }) => goToPanel(commandById("panel.mobs"), gm) },
  "panel.npcs": { run: ({ gm }) => goToPanel(commandById("panel.npcs"), gm) },
  "panel.allies": { run: ({ gm }) => goToPanel(commandById("panel.allies"), gm) },
  "panel.effects": { run: ({ gm }) => goToPanel(commandById("panel.effects"), gm) },
  "panel.scenes": { run: ({ gm }) => goToPanel(commandById("panel.scenes"), gm) },
  "panel.kits": { run: ({ gm }) => goToPanel(commandById("panel.kits"), gm) },
  "panel.map": { run: ({ gm }) => goToPanel(commandById("panel.map"), gm) },
  "panel.clock": { run: ({ gm }) => goToPanel(commandById("panel.clock"), gm) },
  "panel.sound": { run: ({ gm }) => goToPanel(commandById("panel.sound"), gm) },
  "panel.handout": { run: ({ gm }) => goToPanel(commandById("panel.handout"), gm) },
  "panel.bestiary": { run: ({ gm }) => goToPanel(commandById("panel.bestiary"), gm) },
  "panel.tables": { run: ({ gm }) => goToPanel(commandById("panel.tables"), gm) },
  "panel.journal": { run: ({ gm }) => goToPanel(commandById("panel.journal"), gm) },
  "panel.players": { run: ({ gm }) => goToPanel(commandById("panel.players"), gm) },
  "panel.session": { run: ({ gm }) => goToPanel(commandById("panel.session"), gm) },
  "panel.invite": { when: ({ state }) => !!state.host, run: ({ gm }) => goToPanel(commandById("panel.invite"), gm) },
  "panel.selected": { run: ({ gm }) => goToPanel(commandById("panel.selected"), gm) },
  "panel.log": { run: () => goToLog() },
  "panel.dice": { run: ({ gm }) => goToPanel(commandById("panel.dice"), gm) },
};

/** Monta o contexto a partir do estado de agora. */
export function commandContext(state: ClientState): CommandContext {
  const { selectedId, journal } = useApp.getState();
  const selected = selectedId ? allCombatants(state).find((combatant) => combatant.id === selectedId) : undefined;
  return { state, gm: state.self.role === "gm", selected, group: currentMembers(), journal };
}

/**
 * Uma linha da busca: um comando do registro ou uma coisa do jogo (combatente, cena, objeto, item, som…). O nome já
 * vem traduzido; o grupo é o texto pequeno à direita.
 */
export interface PaletteItem {
  key: string;
  label: string;
  group: MessageKey;
  /** Texto apagado ao lado do nome: de quem é o item, a magia ou o efeito. */
  detail?: string;
  /** Outras palavras que também acham o comando (não aparecem). */
  words?: string;
  keys?: readonly KeyPart[];
  /** Liga/desliga: o estado de agora. */
  on?: boolean;
  run: () => void;
}

const GROUP_LABEL: Record<CommandGroup, MessageKey> = {
  token: "keys.groupToken",
  tools: "keys.groupTools",
  view: "keys.groupView",
  combat: "keys.groupCombat",
  general: "keys.groupGeneral",
  time: "palette.groupTime",
  prefs: "palette.groupPrefs",
  panels: "palette.groupPanels",
};

/** Comandos da busca que valem agora para esta pessoa, na ordem do registro. */
export function availableCommands(ctx: CommandContext): PaletteItem[] {
  return COMMANDS.flatMap((def): PaletteItem[] => {
    const runner = RUNNERS[def.id];
    if (!runner) return [];
    if ("gm" in def && def.gm && !ctx.gm) return [];
    if (runner.when && !runner.when(ctx)) return [];
    return [
      {
        key: def.id,
        label: t(def.label),
        group: GROUP_LABEL[def.group],
        words: "words" in def ? t(def.words) : undefined,
        keys: "keys" in def ? def.keys : undefined,
        on: runner.on?.(ctx),
        run: () => runner.run(ctx),
      },
    ];
  });
}

/** No celular, a aba Mapa acabou de aparecer: espera o mapa medir a tela antes de levar a câmera. */
const MOBILE_MAP_DELAY = 150;

/** Pega a ferramenta com a opção marcada (B-101). Dos pincéis, só o campo da opção muda. */
function chooseInTool(tool: MapTool, choice: ToolChoice) {
  showMobileTab("map");
  setTool(tool);
  const { shipBrush, houseBrush, bridgeBrush, stairBrush, reliefBrush, terrainBrush, floorBrush, ...plain } = choice;
  useApp.setState((app) => ({
    ...plain,
    // como no seletor da ferramenta, a forma começa no tamanho de costume dela
    ...(plain.areaKind && { areaFeet: AREA_DEFAULT_FEET[plain.areaKind] }),
    shipBrush: { ...app.shipBrush, ...shipBrush },
    houseBrush: { ...app.houseBrush, ...houseBrush },
    bridgeBrush: { ...app.bridgeBrush, ...bridgeBrush },
    stairBrush: { ...app.stairBrush, ...stairBrush },
    reliefBrush: { ...app.reliefBrush, ...reliefBrush },
    // correnteza e borrachas só vão com o pincel, como em `pickTerrain`
    terrainBrush: { ...app.terrainBrush, ...terrainBrush, ...(terrainBrush && { shape: "brush" as const }) },
    floorBrush: { ...app.floorBrush, ...floorBrush },
  }));
}

/** Os catálogos de itens e de magias abrem para uma ficha: a do aliado escolhido ou, sem ele, a primeira que a pessoa pode mudar. */
function openForSheet(ctx: CommandContext, open: (allyId: string, entryId: string | null) => void, entryId: string | null = null) {
  const { state, gm, selected } = ctx;
  const chosen = selected?.type === "ally" && editsSelected(ctx) ? selected : undefined;
  const ally = chosen ?? state.allies.find((candidate) => gm || candidate.ownerId === state.self.id);
  if (ally) open(ally.id, entryId);
  else toast({ kind: "info", text: t("palette.needAlly") });
}

function goToOption(target: OptionTarget, ctx: CommandContext) {
  switch (target.kind) {
    case "tool":
      return chooseInTool(target.tool, target.choice);
    case "command":
      return RUNNERS[target.id]?.run(ctx);
    case "settings":
      return openSettings(target.tab);
    case "sceneKind":
      return openSceneGenAt(target.id);
    case "world":
      return openWorldGenAt(target.wanted);
    case "conditions":
      if (editsSelected(ctx)) return map()?.openTokenMenu("conditions");
      return void toast({ kind: "info", text: t("palette.pickCombatant") });
    case "monsterCatalog":
      return openMonsterCatalog();
    case "itemCatalog":
      return openForSheet(ctx, openItemCatalog);
    case "spellCatalog":
      return openForSheet(ctx, openSpellCatalog);
  }
}

/** Escolher um nome do jogo (B-72): pega a ferramenta com ele, leva a câmera ou abre onde ele está. */
function goToName(target: NameTarget, ctx: CommandContext) {
  switch (target.kind) {
    case "prop":
      setTool("props");
      return showProp(target.id);
    case "terrain":
      setTool("terrain");
      return pickTerrain(target.id);
    case "floor":
      setTool("floor");
      return pickFloor(target.id);
    case "effect": {
      const delay = useMobileTab.getState().tab === "map" ? 0 : MOBILE_MAP_DELAY;
      showMobileTab("map");
      window.setTimeout(() => map()?.glideToEffect(target.id), delay);
      return;
    }
    case "template":
      return openBestiaryAt(target.id);
    case "journal":
      return void openJournal(target.id);
    case "sheet":
      showMobileTab("sheet");
      return void goToSheet(target.id, target.tab);
    case "option":
      return goToOption(target.option, ctx);
    case "catalogMonster":
      return openMonsterCatalog(target.id);
    case "catalogItem":
      return openForSheet(ctx, openItemCatalog, target.id);
    case "catalogSpell":
      return openForSheet(ctx, openSpellCatalog, target.id);
  }
}

/**
 * Coisas do jogo que a busca acha pelo nome (B-32, B-72): combatentes que a pessoa vê (escolhe e leva a câmera),
 * efeitos da cena, itens e magias das fichas que ela recebe e o diário; para o mestre, também o bestiário, objetos,
 * terrenos e pisos, as opções das ferramentas e os catálogos (B-101), cenas para abrir, tabelas para rolar, efeitos sonoros, ambientes e climas. Só aparecem com algo digitado.
 */
export function gameItems(ctx: CommandContext): PaletteItem[] {
  const { state, gm } = ctx;
  const items: PaletteItem[] = allCombatants(state).map((combatant) => ({
    key: `combatant:${combatant.id}`,
    label: combatant.name,
    group: "palette.groupCombatants",
    run: () => {
      select(combatant.id);
      if (combatant.pos) map()?.glideTo(combatant.id);
    },
  }));
  const { monsters, items: catalogItems, spells } = useCatalogs.getState();
  const names = gameNames(state, ctx.journal, { t, effect: effectLabel }, { lang: useLang.getState().lang, monsters, items: catalogItems, spells });
  for (const { target, ...name } of names) items.push({ ...name, run: () => goToName(target, ctx) });
  if (!gm) return items;
  if (!state.battle.combat.active) {
    for (const scene of state.scenes ?? []) {
      if (scene.id === state.sceneId) continue;
      items.push({ key: `scene:${scene.id}`, label: scene.name, group: "palette.groupScenes", run: () => void switchScene(state, scene) });
    }
  }
  for (const { id, name } of state.storeys?.list ?? []) {
    const here = id === state.storeys?.seen;
    items.push({
      key: `storey:${id}`,
      label: name,
      group: "palette.groupStoreys",
      ...(here && { detail: t("storeys.here") }),
      run: () => (here ? setDicePrefs({ storeysFolded: false }) : void viewStorey(id)),
    });
  }
  for (const { id, name } of seatsOf(state)) {
    items.push({ key: `viewAs:${id}`, label: name, group: "viewAs.pick", run: () => viewAs(id) });
  }
  const chosen = chosenIds(ctx.selected, ctx.group);
  for (const { id, name } of storeysToGo(state, chosen)) {
    items.push({ key: `take:${id}`, label: t("storeys.takeTo", { storey: name }), group: "keys.groupToken", run: () => void takeToStorey(chosen, id) });
  }
  for (const table of state.tables ?? []) {
    items.push({
      key: `table:${table.id}`,
      label: table.name,
      group: "palette.groupTables",
      run: () => void act("table:roll", { id: table.id, public: !!table.public }),
    });
  }
  for (const id of Object.keys(GEN_SOUNDS.sfx) as GenSfxId[]) {
    items.push({ key: `sfx:${id}`, label: soundLabel(id), group: "palette.groupSfx", run: () => void fireSfx({ kind: "gen", id }) });
  }
  for (const id of Object.keys(GEN_SOUNDS.ambient) as GenAmbientId[]) {
    items.push({
      key: `ambient:${id}`,
      label: soundLabel(id),
      group: "palette.groupAmbient",
      run: () => void act("sound:play", { channel: "ambient", source: { kind: "gen", id } }),
    });
  }
  for (const id of Object.keys(WEATHERS) as WeatherId[]) {
    items.push({ key: `weather:${id}`, label: weatherLabel(id), group: "palette.groupWeather", run: () => void act("weather:set", { kind: id }) });
  }
  items.push({ key: "weather:none", label: t("weather.none"), group: "palette.groupWeather", run: () => void act("weather:set", { kind: null }) });
  // Cena fechada (B-32): um item que liga ou desliga, com o nome do que vai fazer.
  const indoor = !!state.battle.weather.indoor;
  items.push({
    key: "weather:indoor",
    label: t(indoor ? "sky.indoorOpen" : "weather.indoor"),
    group: "palette.groupWeather",
    run: () => void act("weather:set", { indoor: !indoor }),
  });
  return items;
}
