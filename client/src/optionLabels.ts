import type {
  AreaKind,
  ChestStyle,
  DrawingKind,
  FrameSizeId,
  FrameStyle,
  GridKind,
  HouseCover,
  HouseModel,
  MapQuality,
  MapTorchColor,
  MapTorchStyle,
  OutsideRolls,
  SceneKind,
  StairExit,
  StairMaterial,
  StairShape,
  TableRules,
  TableStyle,
  WallStyle,
  WorldClimate,
  WorldShape,
  WorldStyle,
} from "@rpg/shared";
import type { MessageKey } from "./i18n/pt-BR";
import type { ScatterSet } from "./map/scatter";
import type { ShipModel } from "./map/ship/shipLayout";

/**
 * Nome de cada opção das listas do app. Só dado (sem React nem DOM): a tela mostra e a busca Ctrl+K acha pelo mesmo nome
 * (B-101), e o teste de cobertura do servidor importa daqui. O tipo exige um nome para cada opção nova.
 */

/** As formas da ferramenta Área, na ordem da tela. */
export const AREA_KINDS: readonly AreaKind[] = ["cone", "sphere", "cylinder", "line", "cube"];
export const AREA_LABEL: Record<AreaKind, MessageKey> = {
  cone: "area.cone",
  sphere: "area.sphere",
  cylinder: "area.cylinder",
  line: "area.line",
  cube: "area.cube",
};

/** Ferramenta de desenho: um dos formatos ou a borracha (arrastar apaga por onde passa). */
export type DrawMode = DrawingKind | "erase";
export const DRAW_MODES: readonly DrawMode[] = ["free", "arrow", "circle", "erase"];
/** O jogador só aponta com seta (e apaga as dele). */
export const PLAYER_DRAW_MODES: readonly DrawMode[] = ["arrow", "erase"];
export const DRAW_MODE_LABEL: Record<DrawMode, MessageKey> = {
  free: "draw.free",
  arrow: "draw.arrow",
  circle: "draw.circle",
  erase: "draw.erase",
};

/** Ferramenta Paredes: traçar parede, traçar porta (ou escolher uma para trancar/esconder), trocar o desenho ou apagar. */
export type WallMode = "wall" | "door" | "window" | "restyle" | "erase";
export const WALL_MODES: readonly WallMode[] = ["wall", "door", "window", "restyle", "erase"];
export const WALL_MODE_LABEL: Record<WallMode, MessageKey> = {
  wall: "walls.wall",
  door: "walls.door",
  window: "walls.window",
  restyle: "walls.restyle",
  erase: "walls.erase",
};
export const WALL_STYLE_LABEL: Record<WallStyle, MessageKey> = {
  stone: "walls.styleStone",
  rock: "walls.styleRock",
  wood: "walls.styleWood",
  brick: "walls.styleBrick",
  palisade: "walls.stylePalisade",
  rampart: "walls.styleRampart",
  fence: "walls.styleFence",
  iron: "walls.styleIron",
  barbed: "walls.styleBarbed",
  hedge: "walls.styleHedge",
  lowstone: "walls.styleLowstone",
  battlement: "walls.styleBattlement",
};

export const TORCH_LABEL: Record<MapTorchStyle, MessageKey> = {
  stick: "torches.stick",
  iron: "torches.iron",
  brazier: "torches.brazier",
  sconce: "torches.sconce",
  campfire: "torches.campfire",
  lantern: "torches.lantern",
  candles: "torches.candles",
  candelabra: "torches.candelabra",
  oilLamp: "torches.oilLamp",
  orb: "torches.orb",
};
export const TORCH_COLOR_LABEL: Record<MapTorchColor, MessageKey> = {
  flame: "torches.color.flame",
  blue: "torches.color.blue",
  green: "torches.color.green",
  purple: "torches.color.purple",
  white: "torches.color.white",
};

export const CHEST_LABEL: Record<ChestStyle, MessageKey> = { wood: "chests.wood", iron: "chests.iron", ornate: "chests.ornate" };

export const SCATTER_LABEL: Record<ScatterSet, MessageKey> = {
  forest: "props.setForest",
  grove: "props.setGrove",
  rocks: "props.setRocks",
  rubble: "props.setRubble",
  field: "props.setField",
};

export const SHIP_MODEL_LABEL: Record<ShipModel["id"], MessageKey> = {
  "schooner-small": "ship.schoonerSmall",
  "schooner-large": "ship.schooner",
  galleon: "ship.galleon",
};

export const HOUSE_MODEL_LABEL: Record<HouseModel, MessageKey> = {
  hut: "house.hut",
  house: "house.house",
  narrow: "house.narrow",
  townhouse: "house.townhouse",
  lshape: "house.lshape",
  inn: "house.inn",
};
export const HOUSE_COVER_LABEL: Record<HouseCover, MessageKey> = {
  clay: "house.clay",
  thatch: "house.thatch",
  slate: "house.slate",
  shingle: "house.shingle",
};

export const STAIR_SHAPE_LABEL: Record<StairShape, MessageKey> = {
  path: "stair.path",
  spiral: "stair.spiral",
  ladder: "stair.ladder",
};
export const STAIR_MATERIAL_LABEL: Record<StairMaterial, MessageKey> = {
  stone: "stair.stone",
  wood: "stair.wood",
};
export const STAIR_EXIT_LABEL: Record<StairExit, MessageKey> = { up: "stair.up", down: "stair.down", landing: "stair.landing" };

export const SCENE_KIND_LABEL: Record<SceneKind, MessageKey> = {
  dungeon: "sceneGen.kindDungeon",
  cave: "sceneGen.kindCave",
  tavern: "sceneGen.kindTavern",
  forest: "sceneGen.kindForest",
  clearing: "sceneGen.kindClearing",
  field: "sceneGen.kindField",
  farm: "sceneGen.kindFarm",
  gates: "sceneGen.kindGates",
  river: "sceneGen.kindRiver",
  desert: "sceneGen.kindDesert",
  coast: "sceneGen.kindCoast",
  sea: "sceneGen.kindSea",
  city: "sceneGen.kindCity",
};

export const WORLD_SHAPE_LABEL: Record<WorldShape, MessageKey> = {
  continents: "worldGen.shapeContinents",
  single: "worldGen.shapeSingle",
  archipelago: "worldGen.shapeArchipelago",
  inland: "worldGen.shapeInland",
};
export const WORLD_CLIMATE_LABEL: Record<WorldClimate, MessageKey> = {
  cold: "worldGen.climateCold",
  temperate: "worldGen.climateTemperate",
  hot: "worldGen.climateHot",
};
export const WORLD_STYLE_LABEL: Record<WorldStyle, MessageKey> = { illustrated: "worldGen.styleIllustrated", parchment: "worldGen.styleParchment" };

export const FRAME_LABEL: Record<FrameStyle, MessageKey> = {
  wood: "mapPanel.frameWood",
  bronze: "mapPanel.frameBronze",
  iron: "mapPanel.frameIron",
  stone: "mapPanel.frameStone",
};
export const FRAME_SIZE_LABEL: Record<FrameSizeId, MessageKey> = {
  small: "mapPanel.frameSmall",
  medium: "mapPanel.frameMedium",
  large: "mapPanel.frameLarge",
};
export const TABLE_LABEL: Record<TableStyle, MessageKey> = { wood: "mapPanel.tableWood", leather: "mapPanel.tableLeather", slate: "mapPanel.tableSlate" };
export const GRID_LABEL: Record<GridKind, { label: MessageKey; title?: MessageKey }> = {
  square: { label: "mapPanel.gridSquare" },
  hexRows: { label: "mapPanel.gridHexRows", title: "mapPanel.gridHexRowsTitle" },
  hexCols: { label: "mapPanel.gridHexCols", title: "mapPanel.gridHexColsTitle" },
};

/** Partes da janela Configurações. */
export type SettingsTab = "table" | "device" | "ai";

/** Regras da mesa, cada uma com nome e explicação. */
export const RULE_LABEL: Record<keyof TableRules, [MessageKey, MessageKey]> = {
  moveOnTurn: ["rules.moveOnTurn", "rules.moveOnTurnHint"],
  summonOnTurn: ["rules.summonOnTurn", "rules.summonOnTurnHint"],
  effectOnTurn: ["rules.effectOnTurn", "rules.effectOnTurnHint"],
  hideFoeHits: ["rules.hideFoeHits", "rules.hideFoeHitsHint"],
  hideFoeInitiative: ["rules.hideFoeInitiative", "rules.hideFoeInitiativeHint"],
  darkReminder: ["rules.darkReminder", "rules.darkReminderHint"],
};
export const OUTSIDE_LABEL: Record<OutsideRolls, MessageKey> = {
  free: "dice.outsideFree",
  request: "dice.outsideRequest",
  locked: "dice.outsideLocked",
};
/** Qualidade do mapa (docs/design/desempenho.md). */
export const QUALITY_LABEL: Record<MapQuality, MessageKey> = { auto: "settings.qualityAuto", sharp: "settings.qualitySharp", light: "settings.qualityLight" };

/** Como a ferramenta Névoa pinta. */
export type FogShape = "brush" | "rect" | "room";

/** Condições de sempre: o nome gravado (em português) e a tradução dele. */
export const CONDITION_KEYS: Record<string, MessageKey> = {
  "Agarrado": "condition.grappled",
  "Amedrontado": "condition.frightened",
  "Atordoado": "condition.stunned",
  "Caído": "condition.prone",
  "Cego": "condition.blinded",
  "Concentração": "condition.concentration",
  "Contido": "condition.restrained",
  "Enfeitiçado": "condition.charmed",
  "Envenenado": "condition.poisoned",
  "Exausto": "condition.exhaustion",
  "Incapacitado": "condition.incapacitated",
  "Inconsciente": "condition.unconscious",
  "Invisível": "condition.invisible",
  "Paralisado": "condition.paralyzed",
  "Petrificado": "condition.petrified",
  "Surdo": "condition.deafened",
};
