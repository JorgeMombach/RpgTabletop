import {
  BRIDGE_KINDS,
  CHEST_STYLES,
  CONDITIONS,
  EFFECT_PRESETS,
  FRAME_SIZE_IDS,
  FRAME_STYLES,
  GRID_KINDS,
  HOUSE_COVERS,
  HOUSE_MODELS,
  MAP_QUALITIES,
  MAP_TORCH_COLORS,
  MAP_TORCH_STYLES,
  RULE_KEYS,
  SCENE_KINDS,
  STAIR_EXITS,
  STAIR_MATERIALS,
  STAIR_SHAPES,
  TABLE_STYLES,
  WALL_STYLES,
  WORLD_CLIMATES,
  WORLD_PIN_ICONS,
  WORLD_SHAPES,
  WORLD_STYLES,
  WORLD_SYMBOLS,
  type AreaKind,
  type BridgeKind,
  type ChestStyle,
  type EffectPreset,
  type FloorMaterial,
  type HouseCover,
  type HouseModel,
  type MapTorchColor,
  type MapTorchStyle,
  type SceneKind,
  type ShipKind,
  type ShipSize,
  type StairExit,
  type StairMaterial,
  type StairShape,
  type WallStyle,
} from "@rpg/shared";
import type { WorldWanted } from "../components/worldGenStore";
import type { MessageKey } from "../i18n/pt-BR";
import { BRIDGE_LABEL } from "../map/bridge/bridgeArt";
import type { MapTool } from "../map/mapTool";
import { SCATTER_SETS, type ScatterSet } from "../map/scatter";
import { SHIP_MODELS } from "../map/ship/shipLayout";
import {
  AREA_KINDS,
  AREA_LABEL,
  CHEST_LABEL,
  CONDITION_KEYS,
  DRAW_MODE_LABEL,
  DRAW_MODES,
  FRAME_LABEL,
  FRAME_SIZE_LABEL,
  GRID_LABEL,
  HOUSE_COVER_LABEL,
  HOUSE_MODEL_LABEL,
  OUTSIDE_LABEL,
  PLAYER_DRAW_MODES,
  QUALITY_LABEL,
  RULE_LABEL,
  SCATTER_LABEL,
  SCENE_KIND_LABEL,
  SHIP_MODEL_LABEL,
  STAIR_EXIT_LABEL,
  STAIR_MATERIAL_LABEL,
  STAIR_SHAPE_LABEL,
  TABLE_LABEL,
  TORCH_COLOR_LABEL,
  TORCH_LABEL,
  WALL_MODE_LABEL,
  WALL_MODES,
  WALL_STYLE_LABEL,
  WORLD_CLIMATE_LABEL,
  WORLD_SHAPE_LABEL,
  WORLD_STYLE_LABEL,
  type DrawMode,
  type FogShape,
  type SettingsTab,
  type WallMode,
} from "../optionLabels";
import { SCREEN_LAYOUT_LABEL, SCREEN_LAYOUTS } from "../screenLayout";
import { THEME_IDS, THEME_LABEL } from "../themes/themes";
import type { CommandId } from "./commandList";

/**
 * As opções de dentro das ferramentas, janelas e configurações que a busca Ctrl+K acha (B-101): *Galeão* abre a
 * ferramenta Navio já no galeão. Só dado (sem React nem DOM): o teste de cobertura (`server/test/palette-options.test.ts`)
 * lê as telas e o contrato e falha quando uma lista de opções não está aqui nem em `OPTIONS_NOT_IN_PALETTE`.
 */

/**
 * O que muda na ferramenta para a opção ficar marcada (campos de `AppStore`). Dos pincéis, só o campo da opção: o resto
 * fica como a pessoa deixou.
 */
export interface ToolChoice {
  areaKind?: AreaKind;
  areaPreset?: EffectPreset;
  drawMode?: DrawMode;
  wallMode?: WallMode;
  wallDrawStyle?: WallStyle;
  torchStyle?: MapTorchStyle;
  torchColor?: MapTorchColor;
  torchErase?: boolean;
  chestStyle?: ChestStyle;
  propMode?: "scatter" | "erase";
  scatterSet?: ScatterSet;
  paintPreset?: EffectPreset;
  paintErase?: boolean;
  fogReveal?: boolean;
  fogShape?: FogShape;
  shipBrush?: { kind: ShipKind; size: ShipSize };
  houseBrush?: { model?: HouseModel; cover?: HouseCover };
  bridgeBrush?: { kind: BridgeKind };
  stairBrush?: { shape?: StairShape; material?: StairMaterial; exit?: StairExit };
  reliefBrush?: { mode: "level" | "dunes"; soft?: boolean };
  terrainBrush?: { terrain: "current" | "erase" | "streetErase" };
  floorBrush?: { material?: FloorMaterial; mode: "room" | "rect" | "brush" | "erase" };
}

export type OptionTarget =
  /** Pega a ferramenta com a opção marcada. */
  | { kind: "tool"; tool: MapTool; choice: ToolChoice }
  /**
   * Leva aonde a opção mora, sem marcá-la: ali marcar já muda a cena ou a mesa de todos (moldura, grid, regras), e isso
   * fica para o clique da pessoa.
   */
  | { kind: "command"; id: CommandId }
  | { kind: "settings"; tab: SettingsTab }
  | { kind: "sceneKind"; id: SceneKind }
  | { kind: "world"; wanted: WorldWanted }
  /** Condições do combatente escolhido. */
  | { kind: "conditions" }
  | { kind: "monsterCatalog" }
  | { kind: "itemCatalog" }
  | { kind: "spellCatalog" };

export interface PaletteOption {
  /** O valor da opção na lista dela. */
  id: string;
  label: MessageKey;
  /** Outros textos que também acham a opção (não aparecem). */
  words?: readonly MessageKey[];
  target: OptionTarget;
}

export interface OptionFamily {
  id: string;
  /** Onde a opção mora: aparece à direita do nome. */
  group: MessageKey;
  /** Qual das listas de lá, quando há mais de uma ("Telhado"). */
  detail?: MessageKey;
  /** Listas da tela que esta família cobre, como o teste as nomeia (`arquivo:nome da lista`). */
  pickers: readonly string[];
  /** Quem usa; sem isso, todos. */
  who?: "gm" | "player";
  options: readonly PaletteOption[];
}

/** Uma opção para cada valor de uma lista. */
function optionsOf<Id extends string>(ids: readonly Id[], labels: Record<Id, MessageKey>, targetOf: (id: Id) => OptionTarget): PaletteOption[] {
  return ids.map((id) => ({ id, label: labels[id], target: targetOf(id) }));
}

const tool = (name: MapTool, choice: ToolChoice = {}): OptionTarget => ({ kind: "tool", tool: name, choice });
const command = (id: CommandId): OptionTarget => ({ kind: "command", id });
const settings = (tab: SettingsTab): OptionTarget => ({ kind: "settings", tab });

const PRESETS = Object.keys(EFFECT_PRESETS) as EffectPreset[];
const presetOptions = (targetOf: (preset: EffectPreset) => OptionTarget): PaletteOption[] =>
  PRESETS.map((id) => ({ id, label: `preset.${id}`, target: targetOf(id) }));

export const OPTION_FAMILIES: readonly OptionFamily[] = [
  // Ferramenta Área: jogador também usa.
  {
    id: "area",
    group: "map.area",
    detail: "area.shape",
    pickers: ["map/BattleMap.tsx:area.shape"],
    options: AREA_KINDS.map((id) => ({ id, label: AREA_LABEL[id], words: ["words.area"], target: tool("area", { areaKind: id }) })),
  },
  {
    id: "area-effect",
    group: "map.area",
    detail: "area.fix",
    pickers: ["components/FixEffectModal.tsx:effects.effect"],
    options: presetOptions((areaPreset) => tool("area", { areaPreset })),
  },
  {
    id: "paint",
    group: "paint.tool",
    pickers: ["map/PaintOptions.tsx:effects.effect", "map/PaintOptions.tsx:paint.mode"],
    who: "gm",
    options: [
      ...presetOptions((paintPreset) => tool("paint", { paintPreset, paintErase: false })),
      { id: "erase", label: "paint.erase", words: ["torches.erase"], target: tool("paint", { paintErase: true }) },
    ],
  },
  {
    id: "draw",
    group: "cmd.draw",
    pickers: ["map/DrawingShape.tsx:draw.mode"],
    who: "gm",
    options: optionsOf(DRAW_MODES, DRAW_MODE_LABEL, (drawMode) => tool("draw", { drawMode })),
  },
  {
    id: "player-draw",
    group: "cmd.draw",
    pickers: ["map/DrawingShape.tsx:draw.mode"],
    who: "player",
    options: optionsOf(PLAYER_DRAW_MODES, DRAW_MODE_LABEL, (drawMode) => tool("draw", { drawMode })),
  },

  // Construir.
  {
    id: "wall-mode",
    group: "walls.tool",
    pickers: ["map/WallShape.tsx:walls.mode"],
    who: "gm",
    options: optionsOf(WALL_MODES, WALL_MODE_LABEL, (wallMode) => tool("walls", { wallMode })),
  },
  {
    id: "wall-style",
    group: "walls.tool",
    detail: "walls.style",
    pickers: ["map/WallShape.tsx:walls.style"],
    who: "gm",
    options: optionsOf(WALL_STYLES, WALL_STYLE_LABEL, (wallDrawStyle) => tool("walls", { wallMode: "wall", wallDrawStyle })),
  },
  {
    id: "torch",
    group: "torches.tool",
    pickers: ["map/MapTorches.tsx:torches.pick"],
    who: "gm",
    options: [
      ...optionsOf(MAP_TORCH_STYLES, TORCH_LABEL, (torchStyle) => tool("torches", { torchStyle, torchErase: false })),
      { id: "erase", label: "torches.erase", target: tool("torches", { torchErase: true }) },
    ],
  },
  {
    id: "torch-color",
    group: "torches.tool",
    detail: "torches.colorPick",
    pickers: ["map/MapTorches.tsx:torches.colorPick"],
    who: "gm",
    options: optionsOf(MAP_TORCH_COLORS, TORCH_COLOR_LABEL, (torchColor) => tool("torches", { torchColor, torchErase: false })),
  },
  {
    id: "chest",
    group: "chests.tool",
    pickers: ["map/MapChests.tsx:chests.pick"],
    who: "gm",
    options: optionsOf(CHEST_STYLES, CHEST_LABEL, (chestStyle) => tool("chests", { chestStyle })),
  },
  {
    id: "scatter",
    group: "props.tool",
    detail: "props.modeScatter",
    pickers: ["map/MapProps.tsx:props.set"],
    who: "gm",
    options: optionsOf(SCATTER_SETS, SCATTER_LABEL, (scatterSet) => tool("props", { propMode: "scatter", scatterSet })),
  },
  {
    id: "prop-mode",
    group: "props.tool",
    pickers: ["map/MapProps.tsx:props.mode"],
    who: "gm",
    options: [
      { id: "scatter", label: "props.modeScatter", target: tool("props", { propMode: "scatter" }) },
      { id: "erase", label: "props.modeErase", words: ["torches.erase"], target: tool("props", { propMode: "erase" }) },
    ],
  },
  {
    id: "terrain-mode",
    group: "terrain.tool",
    pickers: [],
    who: "gm",
    options: [
      { id: "current", label: "terrain.current", target: tool("terrain", { terrainBrush: { terrain: "current" } }) },
      { id: "erase", label: "terrain.eraser", target: tool("terrain", { terrainBrush: { terrain: "erase" } }) },
      { id: "street-erase", label: "terrain.streetEraser", target: tool("terrain", { terrainBrush: { terrain: "streetErase" } }) },
    ],
  },
  {
    id: "relief",
    group: "relief.tool",
    pickers: ["map/terrain/ReliefOptions.tsx:relief.paint", "map/terrain/ReliefOptions.tsx:relief.edge"],
    who: "gm",
    options: [
      { id: "dunes", label: "relief.paintDunes", target: tool("relief", { reliefBrush: { mode: "dunes" } }) },
      { id: "level", label: "relief.paintLevel", target: tool("relief", { reliefBrush: { mode: "level" } }) },
      { id: "cliff", label: "relief.cliff", words: ["relief.edge"], target: tool("relief", { reliefBrush: { mode: "level", soft: false } }) },
      { id: "soft", label: "relief.soft", words: ["relief.edge"], target: tool("relief", { reliefBrush: { mode: "level", soft: true } }) },
    ],
  },
  {
    id: "floor-mode",
    group: "floor.tool",
    detail: "floor.mode",
    pickers: ["map/floor/FloorOptions.tsx:floor.mode"],
    who: "gm",
    options: [
      { id: "room", label: "floor.room", target: tool("floor", { floorBrush: { mode: "room" } }) },
      { id: "rect", label: "floor.rect", target: tool("floor", { floorBrush: { mode: "rect" } }) },
      { id: "brush", label: "floor.brush", target: tool("floor", { floorBrush: { mode: "brush" } }) },
      { id: "erase", label: "floor.erase", target: tool("floor", { floorBrush: { mode: "erase" } }) },
    ],
  },
  {
    id: "bridge",
    group: "bridge.tool",
    pickers: ["map/bridge/BridgeOptions.tsx:bridge.kind"],
    who: "gm",
    options: optionsOf(BRIDGE_KINDS, BRIDGE_LABEL, (kind) => tool("bridge", { bridgeBrush: { kind } })),
  },
  // O píer é o Piso de tábuas em retângulo (B-17): o mesmo que o botão *Píer* da ferramenta Ponte faz.
  {
    id: "pier",
    group: "floor.tool",
    pickers: [],
    who: "gm",
    options: [{ id: "pier", label: "bridge.pier", target: tool("floor", { floorBrush: { material: "plank", mode: "rect" } }) }],
  },
  {
    id: "ship",
    group: "ship.tool",
    pickers: ["map/ship/ShipOptions.tsx:ship.model"],
    who: "gm",
    options: SHIP_MODELS.map(({ id, kind, size }) => ({ id, label: SHIP_MODEL_LABEL[id], target: tool("ship", { shipBrush: { kind, size } }) })),
  },
  {
    id: "house",
    group: "house.tool",
    detail: "house.model",
    pickers: ["map/house/HouseOptions.tsx:{props.label}"],
    who: "gm",
    options: optionsOf(HOUSE_MODELS, HOUSE_MODEL_LABEL, (model) => tool("house", { houseBrush: { model } })),
  },
  {
    id: "house-cover",
    group: "house.tool",
    detail: "house.cover",
    pickers: ["map/house/HouseOptions.tsx:{props.label}"],
    who: "gm",
    options: optionsOf(HOUSE_COVERS, HOUSE_COVER_LABEL, (cover) => tool("house", { houseBrush: { cover } })),
  },
  {
    id: "stair",
    group: "stair.tool",
    detail: "stair.shape",
    pickers: ["map/stair/StairOptions.tsx:stair.shape"],
    who: "gm",
    options: optionsOf(STAIR_SHAPES, STAIR_SHAPE_LABEL, (shape) => tool("stair", { stairBrush: { shape } })),
  },
  {
    id: "stair-material",
    group: "stair.tool",
    detail: "stair.material",
    pickers: ["map/stair/StairOptions.tsx:stair.material"],
    who: "gm",
    // a de mão não tem material (é sempre de madeira): a de degraus mostra a escolha
    options: optionsOf(STAIR_MATERIALS, STAIR_MATERIAL_LABEL, (material) => tool("stair", { stairBrush: { shape: "path", material } })),
  },
  {
    id: "stair-exit",
    group: "stair.tool",
    detail: "stair.exit",
    pickers: ["map/stair/StairOptions.tsx:stair.exit"],
    who: "gm",
    // só a de degraus encosta num piso
    options: optionsOf(STAIR_EXITS, STAIR_EXIT_LABEL, (exit) => tool("stair", { stairBrush: exit === "landing" ? { shape: "path", exit } : { exit } })),
  },
  {
    id: "fog",
    group: "fog.tool",
    pickers: ["map/Fog.tsx:fog.mode", "map/Fog.tsx:fog.range"],
    who: "gm",
    options: [
      { id: "reveal", label: "fog.reveal", target: tool("fog", { fogReveal: true }) },
      { id: "cover", label: "fog.cover", target: tool("fog", { fogReveal: false }) },
      { id: "enabled", label: "fog.enabled", target: tool("fog") },
      { id: "vision", label: "fog.vision", target: tool("fog") },
      { id: "range", label: "fog.range", target: tool("fog") },
    ],
  },
  {
    id: "fog-shape",
    group: "fog.tool",
    detail: "fog.shape",
    pickers: ["map/Fog.tsx:fog.shape"],
    who: "gm",
    options: [
      { id: "brush", label: "fog.brush", target: tool("fog", { fogShape: "brush" }) },
      { id: "rect", label: "fog.rect", target: tool("fog", { fogShape: "rect" }) },
      { id: "room", label: "fog.room", target: tool("fog", { fogShape: "room" }) },
    ],
  },
  {
    id: "frame",
    group: "mapPanel.frame",
    pickers: ["components/FrameOptions.tsx:mapPanel.frame", "components/ScenesPanel.tsx:mapPanel.frame"],
    who: "gm",
    options: optionsOf(FRAME_STYLES, FRAME_LABEL, () => command("tool.frame")),
  },
  {
    id: "frame-size",
    group: "mapPanel.frame",
    detail: "mapPanel.frameSize",
    pickers: [],
    who: "gm",
    options: optionsOf(FRAME_SIZE_IDS, FRAME_SIZE_LABEL, () => command("tool.frame")),
  },
  {
    id: "table",
    group: "mapPanel.title",
    detail: "mapPanel.table",
    pickers: ["components/MapPanel.tsx:mapPanel.table"],
    who: "gm",
    options: optionsOf(TABLE_STYLES, TABLE_LABEL, () => command("panel.map")),
  },
  {
    id: "grid",
    group: "mapPanel.title",
    detail: "mapPanel.grid",
    pickers: ["components/MapPanel.tsx:mapPanel.grid"],
    who: "gm",
    options: [
      ...GRID_KINDS.map((id): PaletteOption => {
        const { label, title } = GRID_LABEL[id];
        return { id, label: title ?? label, words: ["words.grid"], target: command("panel.map") };
      }),
      { id: "color", label: "mapPanel.gridColor", target: command("panel.map") },
    ],
  },

  // Geradores: a janela abre no tipo procurado.
  {
    id: "scene",
    group: "sceneGen.title",
    pickers: ["components/SceneGenDialog.tsx:sceneGen.kind"],
    who: "gm",
    options: optionsOf(SCENE_KINDS, SCENE_KIND_LABEL, (id) => ({ kind: "sceneKind", id })),
  },
  {
    id: "world-shape",
    group: "worldGen.title",
    detail: "worldGen.shape",
    pickers: ["components/WorldGenDialog.tsx:worldGen.shape"],
    who: "gm",
    options: optionsOf(WORLD_SHAPES, WORLD_SHAPE_LABEL, (shape) => ({ kind: "world", wanted: { shape } })),
  },
  {
    id: "world-climate",
    group: "worldGen.title",
    detail: "worldGen.climate",
    pickers: ["components/WorldGenDialog.tsx:{label}"],
    who: "gm",
    options: optionsOf(WORLD_CLIMATES, WORLD_CLIMATE_LABEL, (climate) => ({ kind: "world", wanted: { climate } })),
  },
  {
    id: "world-style",
    group: "worldGen.title",
    detail: "worldGen.style",
    pickers: ["components/WorldGenDialog.tsx:{label}", "components/WorldMapWindow.tsx:worldGen.style"],
    who: "gm",
    options: optionsOf(WORLD_STYLES, WORLD_STYLE_LABEL, (style) => ({ kind: "world", wanted: { style } })),
  },
  {
    id: "world-place",
    group: "worldMap.title",
    detail: "worldMap.tool.place",
    pickers: [],
    who: "gm",
    options: WORLD_SYMBOLS.map((id) => ({ id, label: `worldMap.symbol.${id}`, target: command("general.worldMap") })),
  },
  {
    id: "world-pin",
    group: "worldMap.title",
    detail: "worldMap.tool.pin",
    pickers: [],
    who: "gm",
    options: WORLD_PIN_ICONS.map((id) => ({ id, label: `worldMap.icon.${id}`, target: command("general.worldMap") })),
  },

  // Céu: a hora muda para todos, então abre o relógio.
  {
    id: "sky",
    group: "sky.label",
    pickers: [],
    who: "gm",
    options: (["dawn", "morning", "noon", "afternoon", "dusk", "night", "lateNight"] as const).map((id) => ({
      id,
      label: `sky.${id}`,
      target: command("time.skyClock"),
    })),
  },

  // Fichas e dados.
  {
    id: "condition",
    group: "conditions.name",
    pickers: ["components/ConditionsSection.tsx:conditions.name"],
    options: CONDITIONS.map((id) => ({ id, label: CONDITION_KEYS[id], target: { kind: "conditions" } })),
  },
  {
    id: "dice-mode",
    group: "dice.title",
    detail: "dice.mode",
    pickers: ["components/DicePanel.tsx:dice.mode"],
    options: [
      { id: "adv", label: "dice.adv", target: command("panel.dice") },
      { id: "dis", label: "dice.dis", words: ["words.disadvantage"], target: command("panel.dice") },
    ],
  },
  {
    id: "monster-catalog",
    group: "bestiary.title",
    pickers: ["components/BestiaryPanel.tsx:bestiary.title"],
    who: "gm",
    options: [{ id: "catalog", label: "palette.groupMonsterCatalog", target: { kind: "monsterCatalog" } }],
  },
  {
    id: "item-catalog",
    group: "palette.groupPanels",
    pickers: [],
    options: [{ id: "catalog", label: "items.title", target: { kind: "itemCatalog" } }],
  },
  {
    id: "spell-catalog",
    group: "palette.groupPanels",
    pickers: [],
    options: [{ id: "catalog", label: "spells.title", target: { kind: "spellCatalog" } }],
  },

  // Configurações. Os liga/desliga deste aparelho são comandos (`prefs.*`).
  {
    id: "rules",
    group: "settings.title",
    detail: "settings.table",
    pickers: ["components/Settings.tsx:{t(RULE_LABEL[key][0])}", "components/Settings.tsx:dice.outside"],
    who: "gm",
    options: [
      ...RULE_KEYS.map((id): PaletteOption => ({ id, label: RULE_LABEL[id][0], target: settings("table") })),
      { id: "outside", label: "dice.outside", words: [OUTSIDE_LABEL.free, OUTSIDE_LABEL.request, OUTSIDE_LABEL.locked], target: settings("table") },
    ],
  },
  {
    id: "table-times",
    group: "settings.title",
    detail: "settings.table",
    pickers: ["components/Settings.tsx:settings.turnSeconds", "components/Settings.tsx:settings.lootSeconds"],
    who: "gm",
    options: [
      { id: "turn", label: "settings.turnSeconds", target: settings("table") },
      { id: "loot", label: "settings.lootSeconds", target: settings("table") },
    ],
  },
  {
    id: "device",
    group: "settings.title",
    detail: "settings.device",
    pickers: [
      "components/Settings.tsx:lang.label",
      "components/Settings.tsx:volume.overall",
      "components/Settings.tsx:settings.theme",
      "components/Settings.tsx:settings.layout",
      "components/Settings.tsx:settings.mapQuality",
      "components/Settings.tsx:settings.title",
    ],
    options: [
      { id: "lang", label: "lang.label", words: ["words.lang"], target: settings("device") },
      { id: "theme", label: "settings.theme", words: THEME_IDS.map((id) => THEME_LABEL[id]), target: settings("device") },
      { id: "layout", label: "settings.layout", words: SCREEN_LAYOUTS.map((id) => SCREEN_LAYOUT_LABEL[id]), target: settings("device") },
      { id: "volume", label: "volume.overall", target: settings("device") },
      { id: "quality", label: "settings.mapQuality", words: MAP_QUALITIES.map((quality) => QUALITY_LABEL[quality]), target: settings("device") },
    ],
  },
  {
    id: "performance",
    group: "settings.title",
    detail: "settings.device",
    pickers: [],
    who: "gm",
    options: [{ id: "test", label: "perfTest.title", target: settings("device") }],
  },
];

/** Listas da tela já cobertas por um comando (`commandList.ts`) ou pelos nomes do jogo (`gameNames.ts`, `gameItems`). */
export const PICKERS_ALREADY_FOUND: Record<string, string> = {
  "components/Settings.tsx:volume.mute": "Comando `prefs.mute`.",
  "components/Settings.tsx:dice.anim": "Comando `prefs.diceAnim`.",
  "components/Settings.tsx:map.reduceFx": "Comando `prefs.reduceFx`.",
  "components/Settings.tsx:map.followTurn": "Comando `prefs.followTurn`.",
  "components/Settings.tsx:settings.showFps": "Comando `prefs.showFps`.",
  "components/GmTabs.tsx:gmMode.label": "Comandos `general.modePrepare` e `general.modePlay`.",
  "components/BuildPanel.tsx:build.pick": "Cada ferramenta tem um comando `tool.*`.",
  "components/WorldGenDialog.tsx:worldGen.source": "Comandos `tool.generateWorld` e `tool.importWorld`.",
  "components/SoundPanel.tsx:sound.of": "Ambientes e efeitos sonoros pelo nome (`gameItems`).",
  "map/PropPicker.tsx:{label}": "Objetos pelo nome.",
  "map/PropPicker.tsx:props.pick": "Objetos pelo nome.",
  "map/PropPicker.tsx:props.category": "A categoria aparece ao lado de cada objeto e também acha.",
  "map/floor/FloorOptions.tsx:floor.material": "Pisos pelo nome.",
  "map/terrain/TerrainOptions.tsx:terrain.pick": "Terrenos pelo nome.",
};

const COLOR = "Cor: não tem nome para procurar.";
const SIZE = "Tamanho em números, ao lado da opção que a pessoa já abriu.";
const PEOPLE = "Pessoas e personagens da mesa, no meio de uma tarefa já aberta; pelo nome, a busca acha o combatente.";
const FIELD = "Campo de um formulário aberto (ficha, ataque, tabela, efeito): só existe com ele na tela.";
const FILTER = "Filtro da lista já aberta; a busca acha direto o que está nela.";
const INTERNAL = "Nomes internos do código: ninguém escolhe um deles numa lista.";
const GEN_AMOUNT = "Quanto de cada coisa na prévia da janela aberta: a busca abre a janela no tipo certo.";

/** Listas de opções que ficam fora da busca de propósito, com o motivo. */
export const OPTIONS_NOT_IN_PALETTE: Record<string, string> = {
  "components/AuraControl.tsx:aura.color": COLOR,
  "map/DrawingShape.tsx:draw.color": COLOR,
  "map/DrawingShape.tsx:draw.eraserLabel+draw.widthLabel": SIZE,
  "map/bridge/BridgeOptions.tsx:bridge.width": SIZE,
  "map/stair/StairOptions.tsx:stair.diameter+stair.width": SIZE,
  "map/stair/StairDestination.tsx:stair.leadsTo": "Da escada escolhida no mapa.",
  "map/terrain/ReliefOptions.tsx:relief.level": SIZE,
  "map/Fog.tsx:fog.brushSizeLabel": SIZE,
  "map/MapProps.tsx:fog.brushSizeLabel": SIZE,
  "map/PaintOptions.tsx:fog.brushSizeLabel": SIZE,
  "map/terrain/TerrainOptions.tsx:terrain.shape": "Passar o terreno à mão ou em retângulo: vale para o terreno que a busca já escolhe.",
  "map/floor/FloorOptions.tsx:floor.direction": "Sentido das tábuas: vale para o piso que a busca já escolhe.",
  "map/MapProps.tsx:props.layer": "Do objeto escolhido no mapa.",
  "map/WallShape.tsx:walls.snapLabel": "Encaixe do traço: vale para a parede que a busca já escolhe.",
  "map/zones/ZoneCard.tsx:zones.shape": FIELD,
  "map/zones/ZoneCard.tsx:zones.reveal": FIELD,
  "map/zones/ZoneCard.tsx:zones.sound": FIELD,
  "map/MapChests.tsx:chests.rollTable": FIELD,
  "map/MarkerCard.tsx:worldMap.journal": FIELD,
  "map/MarkerCard.tsx:worldMap.who": FIELD,
  "map/ViewAsBanner.tsx:viewAs.who": PEOPLE,
  "components/AiSettings.tsx:ai.program": "Programa a conectar, na tela que o comando *Conectar uma IA* abre.",
  "components/CatalogTab.tsx:catalog.crFilter": FILTER,
  "components/CatalogTab.tsx:catalog.typeFilter": FILTER,
  "components/ItemCatalogWindow.tsx:items.kind": FILTER,
  "components/ItemCatalogWindow.tsx:items.hands": FIELD,
  "components/ItemCatalogWindow.tsx:items.rarityField": FILTER,
  "components/ItemCatalogWindow.tsx:{baseLabel}": FIELD,
  "components/ItemCatalogWindow.tsx:items.bonusPlus": FIELD,
  "components/ItemCatalogWindow.tsx:items.version": FIELD,
  "components/SpellCatalogWindow.tsx:spells.class": FILTER,
  "components/SpellCatalogWindow.tsx:magic.levelLabel": FILTER,
  "components/SpellCatalogWindow.tsx:spells.school": FILTER,
  "components/JournalWindow.tsx:journal.filter": FILTER,
  "components/JournalWindow.tsx:journal.fieldTag": FIELD,
  "components/ChatBar.tsx:chat.to": PEOPLE,
  "components/Handout.tsx:handout.who": PEOPLE,
  "components/LootWindow.tsx:loot.giveTo": PEOPLE,
  "components/TransferAllyModal.tsx:transfer.to": PEOPLE,
  "components/DicePanel.tsx:dice.as": PEOPLE,
  "components/DicePanel.tsx:dice.askWho": PEOPLE,
  "components/open/ActionBar.tsx:dice.mode": "Normal, vantagem ou desvantagem: a mesma escolha do painel Dados, sempre à vista na barra do mapa aberto.",
  "components/open/OpenDrawer.tsx:open.show": "Luta ou elenco, na gaveta Combate: a busca abre a parte certa pelo nome do painel.",
  "components/DicePanel.tsx:{label ?? placeholder}": "Atributo ou perícia da rolagem que a pessoa está montando.",
  "components/DicePanel.tsx:dice.damageOrHeal": "O que o campo ao lado rola; sozinho, não faz nada.",
  "components/FixEffectModal.tsx:effects.caster": PEOPLE,
  "components/CombatantForm.tsx:form.size": FIELD,
  "components/ElementSelect.tsx:element.field": FIELD,
  "components/MagicSection.tsx:magic.levelLabel": FIELD,
  "components/SheetTabs.tsx:sheet.resources.recharge": FIELD,
  "components/SheetTabs.tsx:sheet.items.coin": FIELD,
  "components/SheetTabs.tsx:sheet.tabs": "Abas da ficha aberta; pelo nome, a busca acha o item e a magia dentro delas.",
  "components/EditConflict.tsx:{label}": "Aviso de duas pessoas mudando a mesma ficha, que aparece sozinho.",
  "components/SheetImportModal.tsx:sheetFile.all": "Passo da importação de fichas, com o arquivo já aberto.",
  "components/SheetImportModal.tsx:{item.table!.name}": "Passo da importação de fichas, com o arquivo já aberto.",
  "components/SoundPanel.tsx:sound.sfxFile": "Arquivos de som do mestre, no botão que ele está montando.",
  "components/SummonForm.tsx:summon.fromTemplate": FIELD,
  "components/SummonForm.tsx:summon.where": FIELD,
  "components/TablesPanel.tsx:tables.kind": FIELD,
  "components/TablesPanel.tsx:tables.lootKind": FIELD,
  "components/TablesPanel.tsx:tables.coin": FIELD,
  "components/SceneGenDialog.tsx:sceneGen.size": GEN_AMOUNT,
  "components/SceneGenDialog.tsx:{t(LEVEL_TEXT[key].label)}": GEN_AMOUNT,
  "components/WorldItemCard.tsx:worldMap.who": FIELD,
  "components/WorldItemCard.tsx:worldMap.labelKind": FIELD,
  "components/WorldItemCard.tsx:worldMap.size": FIELD,
  "components/WorldItemCard.tsx:worldMap.scene": FIELD,
  "components/WorldItemCard.tsx:worldMap.journal": FIELD,
  "components/WorldMapWindow.tsx:worldMap.pick": "Os mundos do mestre, na janela que o comando *Mapa do mundo* abre.",
};

/** Listas do contrato (`shared/`) que não viram opção na busca, com o motivo. As outras têm que estar inteiras em alguma família. */
export const SHARED_LISTS_NOT_IN_PALETTE: Record<string, string> = {
  PROP_KINDS: "Nomes do jogo (`gameNames.ts`).",
  PROP_CATEGORIES: "Ao lado de cada objeto.",
  TERRAINS: "Nomes do jogo (`gameNames.ts`).",
  FLOOR_MATERIALS: "Nomes do jogo (`gameNames.ts`): os de dentro no Piso, os de rua no Terreno.",
  STREET_MATERIALS: "Nomes do jogo (`gameNames.ts`).",
  INDOOR_MATERIALS: "Nomes do jogo (`gameNames.ts`).",
  SHIP_KINDS: "Tipo e tamanho juntos são os modelos de navio da família `ship`.",
  SHIP_SIZES: "Tipo e tamanho juntos são os modelos de navio da família `ship`.",
  MAP_QUALITIES: "Palavras que acham *Qualidade do mapa*.",
  ALLY_COLORS: COLOR,
  MOB_COLORS: COLOR,
  NPC_COLORS: COLOR,
  CREATURE_TYPES: FILTER,
  SPELL_SCHOOLS: FILTER,
  MAGIC_TYPES: FILTER,
  RARITIES: FILTER,
  SPELL_CLASSES: FILTER,
  ITEM_KINDS: FILTER,
  WEAPON_PROPERTIES: FILTER,
  JOURNAL_TAGS: FILTER,
  ABILITIES: FIELD,
  COINS: FIELD,
  ATTACK_ELEMENTS: FIELD,
  WORLD_LABEL_KINDS: FIELD,
  WORLD_LABEL_SIZES: FIELD,
  SCENE_SIZE_IDS: GEN_AMOUNT,
  WORLD_AMOUNTS: GEN_AMOUNT,
  ATTACK_FORMS: INTERNAL,
  BIOMES: INTERNAL,
  CHARACTER_SHEET_KEYS: INTERNAL,
  FLOOR_PARTS: INTERNAL,
  GROUND_KINDS: INTERNAL,
  KIT_PARTS: INTERNAL,
  NATURAL_ROLLS: INTERNAL,
  SOUND_CHANNELS: INTERNAL,
  TAVERN_ROLES: INTERNAL,
  TURN_ACTIONS: "Marcas do que já se usou no turno, no painel *Iniciativa* (comando `panel.initiative`).",
  WORLD_NAMES: INTERNAL,
};
