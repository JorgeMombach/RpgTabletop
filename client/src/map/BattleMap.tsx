import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type DragEvent as ReactDragEvent } from "react";
// Group/Text do Mantine renomeados: os nomes colidem com os do react-konva.
import { ActionIcon, Button, Divider, Group as MGroup, NumberInput, Paper, SegmentedControl, Text as MText, Tooltip, UnstyledButton } from "@mantine/core";
import {
  IconArrowUpRight,
  IconCloudFog,
  IconFocusCentered,
  IconMinus,
  IconPlus,
  IconX,
  IconHammer,
  IconHandFinger,
  IconHandStop,
  IconPencil,
  IconPin,
  IconRuler2,
  IconSparkles,
} from "@tabler/icons-react";
import Konva from "konva";
import { Circle, Group, Image as KImage, Layer, Line, Rect, Shape, Stage, Text } from "react-konva";
import {
  type Bridge,
  bridgeAt,
  bridgeLength,
  type Stair,
  stairAt,
  brushCells,
  currentEndNear,
  snapBridgeEnd,
  doorLayouts,
  extendCurrent,
  floorRoomAt,
  magnetWallEnds,
  magnetWallPoint,
  hasFloorPart,
  paintFloor,
  type FloorChunks,
  type FloorStroke,
  type LightPoint,
  duneDustLevel,
  lightBlockers,
  paintRelief,
  paintRows,
  sightVolumes,
  paintTerrain,
  type ReliefChunks,
  type TerrainChunks,
  type TerrainStrokeMemory,
  cellsToRects,
  cellsWithCenterIn,
  cellsAlong,
  geometryOf,
  isHex,
  LIMITS,
  effectCenter,
  PROP_DEFAULTS,
  type GridPos,
  type Area,
  type AreaKind,
  type ClientState,
  type CombatantView,
  type MapConfig,
  type MapTorchStyle,
  type Ruler,
  type SceneFrame,
  type TableStyle,
  type Wall,
  type Drawing,
  type MapEffect,
  type MapProp,
  effectMovable,
  type MapTorch,
  harmfulEffectOn,
  wallRooms,
  cellsInsideFrame,
} from "@rpg/shared";
import { act } from "../actions";
import { localizeServer, useT } from "../i18n";
import { socket } from "../socket";
import { addGroup, AREA_DEFAULT_FEET, openSheet, select, setPlacing, setTool, toggleGroup, useApp, type MapTool, type TerrainBrushKind } from "../store";
import { presetLabel } from "../labels";
import { gatherParty } from "./gatherParty";
import { isGroupModifier, tokensInRect, type LassoRect } from "./groupSelection";
import { IS_MAC, startLasso } from "./lasso";
import { allCombatants, currentGroup, inTheDark, turnLocked, trackShown } from "../format";
import { InitiativeTrack } from "./InitiativeTrack";
import { tourSignal } from "../tour/runTrail";
import { GroupMenu } from "./GroupMenu";
import { TokenMenu, type MenuFocus } from "./TokenMenu";
import { MapMenu } from "./MapMenu";
import { pickMapThing, type MapThing } from "./mapPick";
import { ViewTracker, zoomAround } from "./viewTracker";
import { BestiaryModal } from "../components/BestiaryPanel";
import { BuildDock, closeBuildDock, isBuildTool, openBuildDock, useBuildDockShown, startWithFrame } from "../components/BuildPanel";
import { useGmMode } from "../components/gmMode";
import { useOpenView } from "../components/open/openView";
import { escapesMap, typingOrDialog } from "../components/Shortcuts";
import { escapeStep, openGameMenu } from "../gameMenu";
import { spendEscape } from "../menuEscape";
import { removeCombatant, removeGroup, toggleGroupHidden } from "../commands";
import { COMMANDS, TOOL_KEYS, hotkeyOf, requireHotkey } from "../palette/commandList";
import { registerMapBridge } from "../palette/mapBridge";
import { DarkReminder } from "./DarkReminder";
import { FixEffectModal } from "../components/FixEffectModal";
import { LootWindow } from "../components/LootWindow";
import { TipTitle } from "../components/TipTitle";
import { CALIBRATE_HINT } from "../components/MapPanel";
import { onlyStreet, rectAllowed, streetStrokeOf } from "./terrain/TerrainOptions";
import { strokePointsTo } from "./brushStroke";
import { toolCursor } from "./toolCursor";
import { markMapBusy } from "./windStall";
import { keyPanStep, panNeedsSync } from "./stagePan";
import { pauseStage, resumeStage } from "./stagePause";
import { TerrainLayer } from "./terrain/TerrainLayer";
import { BandAnchor, GroundLayer } from "./ground/GroundLayer";
import { HouseEditLayer } from "./house/HouseEditLayer";
import { HouseLayer } from "./house/HouseLayer";
import { cancelHouse, leaveWithHouse, moveHouse, pressHouse, releaseHouse } from "./house/houseTool";
import { ShipEditLayer } from "./ship/ShipEditLayer";
import { ShipLayer } from "./ship/ShipLayer";
import { cancelShip, leaveWithShip, moveShip, pressShip, releaseShip } from "./ship/shipTool";
import { GroundRenderer } from "./ground/GroundRenderer";
import type { FrameInput } from "./ground/framePass";
import { useGroundOutputs } from "./ground/groundOutputs";
import { addTime, timed } from "./ground/groundDiagnostics";
import type { WeatherInput } from "./weather/weatherPass";
import { fogLit, fogViewers, type FogRows, type FogScene } from "./ground/fogGeometry";
import type { FogInput } from "./ground/fogPass";
import { useTokenDrag } from "./dragFollow";
import { NO_FOLLOWERS } from "./groupDrag";
import { lightSources, type Dragging } from "./ground/lightSources";
import { gmFloor, litClock, sceneLightAt } from "./ground/sceneLight";
import type { LightingInput } from "./ground/lightPass";
import { CurrentLines } from "./water/CurrentLines";
import { BridgeLayer } from "./bridge/BridgeLayer";
import { endArrival, placeArrival, useStairArrival } from "./stair/stairArrival";
import { CoveredStairs } from "./stair/CoveredStairs";
import { StairCard } from "./stair/StairCard";
import { StairLayer } from "./stair/StairLayer";
import { insertStairPoint, spiralEdge, stairSizeWarning } from "./stair/stairArt";
import { CURRENT_CONTINUE, CURRENT_ERASER, CURRENT_STEP, currentsNear, simplifyCurrent, type CurrentDraft } from "./water/currentTool";

/** O navegador desenha a água animada (WebGL 2): conferido uma vez. */
const WEBGL_GROUND = GroundRenderer.supported();
/** Quanto tempo sem rodinha encerra o gesto de zoom (a visão vai para o React). */
const ZOOM_GESTURE_MS = 120;
/**
 * Arrastando a visão (docs/design/desempenho.md): só o palco do Konva anda, e a visão vai para o React quando ele passa
 * disto (fração da tela) desde a última vez. Cabe na folga do arraste (`PAN_MARGIN`), que o chão e o grid desenham.
 */
const PAN_SYNC = 0.15;
/** Folga em volta da tela (fração dela, de cada lado) que o chão (1,4×) e o grid desenham para o arraste. */
const PAN_MARGIN = 0.2;
/** Afastando no gesto, a visão vai para o React a cada vez que a escala cai isso (2 passos; cabe na folga de 1,4× do chão). */
const ZOOM_OUT_SYNC = 1.25;
/** Nenhuma peça que dá luz sendo arrastada (o mesmo objeto sempre: não redesenha à toa). */
const NO_DRAG: Dragging = { id: null, dx: 0, dy: 0, followers: NO_FOLLOWERS };
import { useSmallScreen } from "../layout";
import { useAutoCamera } from "../bigscreen/useAutoCamera";
import { cellAt, cellCenter, placeFor, sameCell, shapeCenterAt, toCellUnits, toWorld, type Point } from "./geometry";
import { AREA_KINDS, AREA_LABEL, type DrawMode } from "../optionLabels";
import { AREA_MEASURE, AreaShape, areaOrigin } from "./AreaShape";
import { AREA_TURN, aimCaster, aimedArea, AreaAimPreview, useAimOrigin, useAreaAim } from "./areaAim";
import { nextPropSeed, usePlaceAim } from "./placeAim";
import { KitCard } from "./kits/KitCard";
import { KitHint, KitOnMap } from "./kits/KitOnMap";
import { closeKit, placeKitAt, reviewKit, useKitTool } from "./kits/kitTool";
import { PlacePreview } from "./PlacePreview";
import { fitContent, fitView, frameContent, freeArea, NO_INSETS, sceneContent, type ContentBox, type Insets, type SceneContent } from "./fitView";
import type { PhotoArea } from "../photo/photoMode";
import { AuraShape } from "./AuraShape";
import { LandingDust } from "./LandingDust";
import { AttackFxLayer } from "./AttackFxLayer";
import { bringPanel } from "../components/Panel";
import { chooseGridOnly, useSetupFlags } from "../components/setupFlags";
import { AimBar } from "../components/AimButton";
import { toggleAimEffect, toggleAimTarget } from "../aim";
import { DrawingShape, DrawOptions, ERASER_CELLS } from "./DrawingShape";
import { wallPointAt, wallSpan, WallPreview, WallShape } from "./WallShape";
import { WallChains } from "./WallChains";
import { paintColorOf } from "./PaintOptions";
import { MapPropLayer, propSpot, propUnderToken, tokenSpots } from "./MapProps";
import { scatter } from "./scatter";
import { toast } from "../notify";
import { GmWallGuide } from "./GmWallGuide";
import { StoreyGhost } from "./storeys/StoreyGhost";
import { farStairAt, weatherInside } from "./storeys/storeyList";
import { StoreyPicker } from "./storeys/StoreyPicker";
import { StoreySwitch } from "./storeys/StoreySwitch";
import { cancelTaking, finishTaking, useStoreyTaking } from "./storeys/storeyTaking";
import { TakingHint } from "./storeys/TakingHint";
import { openingAt } from "./openingAt";
import {
  addBridge,
  removeHouses,
  removeShips,
  addStair,
  removeStairs,
  updateStair,
  addChest,
  addCurrent,
  removeBridges,
  removeCurrents,
  updateCurrent,
  addDrawing,
  addProp,
  addProps,
  removeProps,
  addWall,
  erasePaint,
  paintCells,
  paintFloorStroke,
  paintStreetStroke,
  paintReliefStroke,
  paintTerrainStroke,
  restyleWalls,
  recordDrawingErase,
  recordTorchErase,
  recordWallErase,
  undo,
  type UndoScope,
} from "./mapHistory";
import { reliefStrokeOf } from "./terrain/reliefStroke";
import { FloorLayer } from "./floor/FloorLayer";
import { floorStrokeOf } from "./floor/FloorOptions";
import { tableTile, TILE_CELLS } from "./tableArt";
import { brushRect, FogLayer, FogOptions, rectBetween, sendFog, type FogDraft } from "./Fog";
import { PingShape } from "./PingShape";
import { EffectShape } from "./EffectShape";
import { EffectTipLayer, effectContains, hideEffectTip, showEffectTip } from "./EffectTip";
import { EffectHandle } from "./EffectHandle";
import { Token } from "./Token";
import { TokenTrail } from "./TokenTrail";
import { useImage } from "./useImage";
import { isArrowKey } from "./arrowSteps";
import { useTokenWalk } from "./useTokenWalk";
import { LastSeenOverlay } from "./LastSeen";
import { screenLights, tokenCenter, TorchGlowLayer } from "./Torch";
import { castsGroundShadow, tokenCaster, tokenGroundShadow } from "./ground/shadowCasters";
import { MapTorchLayer, placeTorch, SconcePreview, TORCH_DRAG_MIME } from "./MapTorches";
import { ChestEditor, MapChestLayer } from "./MapChests";
import { MarkerCard } from "./MarkerCard";
import { ZoneAlerts } from "./zones/ZoneAlerts";
import { ZonePanels } from "./zones/ZoneCard";
import { ZonesOnMap, ZoneTags } from "./zones/ZonesOnMap";
import { pickZone, pressZone, useZoneTool } from "./zones/zoneTool";
import { MARKER_NODE, MarkerFaces, MarkerTip, pickMarker, SceneMarkers, TOKEN_LAYER, useMarkers } from "./SceneMarkers";
import { PauseButton, PauseOverlay, PingOptions } from "./PauseOverlay";
import { ViewAsBanner } from "./ViewAsBanner";
import { SkyClock, closeSkyClock } from "./SkyClock";
import { WeatherOverlay } from "./WeatherOverlay";
import { FpsMeter } from "./FpsMeter";
import { SceneLoading } from "./SceneLoading";
import { useShallow } from "zustand/react/shallow";

/** Tipo usado ao arrastar um combatente da lista para o mapa. */
export const DRAG_MIME = "application/x-combatant";

/** O quanto a trilha de iniciativa cresce no telão (`.big-screen .init-track`). */
const BIG_TRACK_ZOOM = 1.6;
const MIN_SCALE = 0.1;
const MAX_SCALE = 6;
/** Tocar e segurar no chão abre o menu do mapa (como no token): quanto segurar e quanto o dedo pode escorregar. */
const LONG_PRESS_MS = 500;
const PRESS_SLOP = 8;
/** Folga da borda, em pixels da tela, para um token contar como à vista. */
const VIEW_MARGIN = 80;

interface View {
  x: number;
  y: number;
  scale: number;
}
/** Visão antes do primeiro enquadramento. */
const INITIAL_VIEW: View = { x: 40, y: 40, scale: 1 };

/**
 * Posição da imagem girada (sentido horário) e escalada para ocupar [0, largura] × [0, altura]
 * do mapa a partir da origem: o grid e os tokens não se mexem (E17).
 */

function imageLayout(image: HTMLImageElement, rotation: number, scale: number) {
  const w = image.width * scale;
  const h = image.height * scale;
  const at: Record<number, Point> = { 0: { x: 0, y: 0 }, 90: { x: h, y: 0 }, 180: { x: w, y: h }, 270: { x: 0, y: w } };
  const turned = rotation % 180 !== 0;
  return { ...(at[rotation] ?? at[0]), w, h, bounds: { width: turned ? h : w, height: turned ? w : h } };
}

/** Tecla de atalho de cada ferramenta (L8), mostrada no tooltip; a lista completa fica na ajuda (`?`). */
/** Tecla de cada ferramenta, do registro de comandos (B-32); repetida aqui para quem já importava do mapa. */
export { TOOL_KEYS };

/** Ferramenta de cada tecla (minúscula), do registro: as do mestre separadas. */
const TOOL_BY_KEY = COMMANDS.flatMap((command): { key: string; tool: MapTool; gm: boolean }[] => {
  const hotkey = "tool" in command ? hotkeyOf(command.id) : null;
  return hotkey && "tool" in command ? [{ key: hotkey.key, tool: command.tool, gm: "gm" in command && command.gm }] : [];
});

/** Teclas do token escolhido, do registro de comandos. */
const TOKEN_KEYS = {
  menu: requireHotkey("token.menu").key,
  damage: requireHotkey("token.damage").key,
  heal: requireHotkey("token.heal").key,
  conditions: requireHotkey("token.conditions").key,
  torch: requireHotkey("token.torch").key,
  hide: requireHotkey("token.hide").key,
  remove: requireHotkey("token.remove").key,
  fit: requireHotkey("view.fit").key,
  nextTurn: requireHotkey("combat.next").key,
};

/** O que está posto na cena, para enquadrar um mapa sem imagem e sem moldura. */
function placedContent(): SceneContent {
  const { state, terrain, relief, floors } = useApp.getState();
  if (!state) return { points: [], chunks: [] };
  const { walls, props, torches, chests, bridges, ships, houses, stairs } = state.battle;
  return {
    points: [
      ...walls.flatMap((wall) => [wall.from, wall.to]),
      ...props.map(({ col, row, size }) => ({ col, row, reach: size / 2 })),
      ...torches,
      ...chests.map(({ col, row }) => ({ col: col + 0.5, row: row + 0.5, reach: 0.5 })),
      ...[...bridges, ...stairs.map(({ points }) => ({ from: points[0], to: points[points.length - 1] }))].flatMap(({ from, to }) => [
        { col: from.x, row: from.y },
        { col: to.x, row: to.y },
      ]),
      ...[...ships, ...houses].map(({ col, row }) => ({ col, row, reach: 5 })),
      ...allCombatants(state).flatMap(({ pos }) => (pos ? [{ col: pos.col + 0.5, row: pos.row + 0.5, reach: 0.5 }] : [])),
    ],
    chunks: [...Object.keys(terrain), ...Object.keys(relief), ...Object.keys(floors)],
  };
}

/** `compact` = tela de celular (E23): barra só com ícones; zoom com pinça. */
/** Velocidade do mapa com W, A, S, D (pixels da tela por segundo). */
const PAN_SPEED = 700;

/** Raio da borracha das paredes, em casas. */
const WALL_ERASER = 0.25;

/**
 * O que o mapa lê do estado (B-38). Cada envio do estado traz um objeto novo e o mapa inteiro redesenhava a cada um
 * (17–25 ms na cena pesada, até num chat). Agora redesenha só quando muda um campo que ele (ou um filho que recebe o
 * estado por prop) lê. Os ignorados são lidos por quem assina o estado sozinho (log, relógio, som, tabelas...).
 * As duas listas juntas têm que cobrir o tipo inteiro (conferido abaixo): campo novo no estado obriga a escolher.
 */
const MAP_STATE_KEYS = [
  "self",
  "players",
  "maxPlayers",
  "templates",
  "allies",
  "battle",
  "sceneId",
  "rules",
  "lootSeconds",
  "turnSeconds",
  "pause",
  "host",
  "storeys",
] as const satisfies readonly (keyof ClientState)[];
const MAP_STATE_IGNORED = [
  "log",
  "scenes",
  "tables",
  "kits",
  "screens",
  "clock",
  "sound",
  "unsaved",
  "soundLibrary",
  "worlds",
] as const satisfies readonly (keyof ClientState)[];
const MAP_BATTLE_KEYS = [
  "storeyId",
  "under",
  "map",
  "mobs",
  "npcs",
  "combat",
  "effects",
  "drawings",
  "walls",
  "torches",
  "markers",
  "zones",
  "chests",
  "props",
  "bridges",
  "ships",
  "houses",
  "stairs",
  "currents",
  "lootCount",
  "lootResults",
  "weather",
  "fog",
  "sight",
] as const satisfies readonly (keyof ClientState["battle"])[];
/** As rolagens (pedido, reações, trava) só valem para os painéis de dados; o relógio da vez assina o estado sozinho; o cartão de quem entrou numa zona é interface. */
const MAP_BATTLE_IGNORED = ["rolls", "turnClock", "zoneAlerts"] as const satisfies readonly (keyof ClientState["battle"])[];
type Uncovered<T, Listed> = [Exclude<keyof T, Listed>] extends [never] ? true : Exclude<keyof T, Listed>;
const STATE_COVERED: Uncovered<ClientState, (typeof MAP_STATE_KEYS)[number] | (typeof MAP_STATE_IGNORED)[number]> = true;
const BATTLE_COVERED: Uncovered<ClientState["battle"], (typeof MAP_BATTLE_KEYS)[number] | (typeof MAP_BATTLE_IGNORED)[number]> = true;
void STATE_COVERED;
void BATTLE_COVERED;

interface BattleMapProps {
  state: ClientState;
  compact?: boolean;
  /** Celular com outra aba aberta (B-62): o mapa continua montado e em dia, mas não anima nem desenha à toa. */
  offscreen?: boolean;
  readOnly?: boolean;
  /** Foto para a IA (B-69): a tela mostra exatamente esta área, em casas. */
  photoArea?: PhotoArea;
  /** Telão (B-94), junto com `readOnly`: a câmera anda sozinha, e por cima do mapa ficam só a trilha e a pausa. */
  bigScreen?: boolean;
}

/** Mesmo mapa se nada que ele lê mudou (o `shareEqual` mantém o mesmo objeto no que não mudou). */
function sameMapProps(before: BattleMapProps, after: BattleMapProps): boolean {
  if (before.offscreen !== after.offscreen) return false;
  if (before.compact !== after.compact || before.readOnly !== after.readOnly || before.photoArea !== after.photoArea) return false;
  if (before.state === after.state) return true;
  if (MAP_STATE_KEYS.some((key) => key !== "battle" && before.state[key] !== after.state[key])) return false;
  const battleBefore = before.state.battle;
  const battleAfter = after.state.battle;
  return battleBefore === battleAfter || MAP_BATTLE_KEYS.every((key) => battleBefore[key] === battleAfter[key]);
}

export const BattleMap = memo(BattleMapView, sameMapProps);

/** `readOnly` (Passo 11): o mestre vendo como um jogador; só olhar, sem ferramentas nem mexer em nada. */
function BattleMapView({ state, compact = false, offscreen = false, readOnly = false, photoArea, bigScreen = false }: BattleMapProps) {
  // Cronômetro do diagnóstico (B-10): do começo deste redesenho até o fim da montagem dos filhos na tela.
  const renderStarted = performance.now();
  useLayoutEffect(() => addTime("battleMapRender", performance.now() - renderStarted));
  const t = useT();
  const weather = useMemo(() => weatherInside(state), [state]);
  const storeyGuide = useApp((app) => app.storeyGuide);
  const containerRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<Konva.Stage>(null);
  // Sem lista de dependências: o palco só monta quando o tamanho chega, e repetir não faz nada.
  useLayoutEffect(() => {
    if (!stageRef.current) return;
    if (offscreen) pauseStage(stageRef.current);
    else resumeStage(stageRef.current);
  });
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [view, setViewState] = useState<View>(INITIAL_VIEW);
  const [mapLeft, setMapLeft] = useState(0);
  /** Quantas vezes o mapa se enquadrou: ao abrir a cena, os cartões da zona escolhem o lado só depois disso (B-98). */
  const [fits, setFits] = useState(0);
  // Zoom no gesto (docs/design/desempenho.md): cada passo da rodinha mexe só no palco do Konva (sem redesenhar o
  // mapa no React); a visão vai para o React quando a rodinha para. Qualquer outra mudança de visão aplica antes o
  // zoom pendente (nada pula). Toda mudança parte da visão mais nova, mesmo a que o React ainda não desenhou (B-56).
  const [views] = useState(() => new ViewTracker(INITIAL_VIEW));
  /** A visão na hora, para quem mede a tela fora do desenho (sempre a mesma função). */
  const viewNow = useCallback(() => views.latest(), [views]);
  const zoomTimer = useRef<number | null>(null);
  const setView = useCallback(
    (update: View | ((current: View) => View)) => {
      if (zoomTimer.current !== null) window.clearTimeout(zoomTimer.current);
      zoomTimer.current = null;
      setViewState(views.request(update));
    },
    [views],
  );
  useEffect(
    () => () => {
      if (zoomTimer.current !== null) window.clearTimeout(zoomTimer.current);
    },
    [],
  );
  // O que o canvas enxerga: a área visível mais o pedaço embaixo da coluna da esquerda.
  const stageX = view.x + mapLeft;
  const stageView = useMemo(() => ({ x: stageX, y: view.y, scale: view.scale }), [stageX, view.y, view.scale]);
  // Onde o palco fica: a visão mais nova. Redesenhando no meio de um gesto (a rodinha deu mais passos depois da visão
  // que o React recebeu), o palco não volta para a visão recebida (B-56); o resto do mapa segue a do React.
  const stagePlace = views.latest();
  const stageSize = useMemo(() => ({ width: size.width + mapLeft, height: size.height }), [size.width, mapLeft, size.height]);
  // Visão atual para efeitos que não devem rodar a cada mudança dela (câmera seguindo a vez).
  // `group`: aberto num token do grupo, o menu vale para todos (B-86).
  const [menu, setMenu] = useState<{ id: string; x: number; y: number; focus?: MenuFocus; group?: boolean } | null>(null);
  // Menu do botão direito no chão e nos objetos (B-32): o que foi achado, onde (em casas e em pixels do mapa) e a tela.
  const [mapMenu, setMapMenu] = useState<{ thing: MapThing; point: Point; world: Point; x: number; y: number } | null>(null);
  // *Pôr mob aqui*: o Bestiário aberto, com a casa onde os mobs entram.
  const [mobDropAt, setMobDropAt] = useState<GridPos | null>(null);
  const floorPress = useRef<{ x: number; y: number; timer: number } | null>(null);
  const viewRef = useRef(view);
  viewRef.current = view;
  // O palco andou para (x, y) da tela, no arraste ou no W A S D (B-07): o que fica fora do palco (os "?" de visto por
  // último) anda junto pelo CSS, e a visão vai para o React só quando o palco sai da folga do chão (PAN_SYNC).
  const stageMovedRef = useRef<(x: number, y: number) => void>(() => undefined);
  stageMovedRef.current = (x, y) => {
    markMapBusy();
    const synced = viewRef.current;
    containerRef.current?.style.setProperty("--pan-x", `${x - synced.x}px`);
    containerRef.current?.style.setProperty("--pan-y", `${y - synced.y}px`);
    if (panNeedsSync({ x, y }, synced, size, PAN_SYNC)) setView((v) => ({ ...v, x, y }));
  };
  // mapa saindo no meio do arraste (sem o soltar): o chão volta a animar
  useEffect(() => () => useGroundOutputs.setState({ panning: false }), []);
  // a visão chegou ao React: o deslocamento do arraste pelo CSS volta a zero
  useLayoutEffect(() => {
    containerRef.current?.style.setProperty("--pan-x", "0px");
    containerRef.current?.style.setProperty("--pan-y", "0px");
  }, [view.x, view.y]);
  const [shiftHeld, setShiftHeld] = useState(false);
  const [myRuler, setMyRuler] = useState<Ruler | null>(null);
  const myArea = useApp((s) => s.markedArea);
  const [fixing, setFixing] = useState(false);
  const calibStart = useRef<Point | null>(null);
  // Pinça com dois dedos (E23): distância e centro do último quadro, em pixels da tela.
  const pinch = useRef<{ dist: number; center: Point } | null>(null);

  const {
    drawMode,
    drawColor,
    drawWidth,
    drawHidden,
    wallMode,
    wallSnap,
    selectedDoorId,
    wallDrawStyle,
    fogReveal,
    fogShape,
    fogBrush,
    paintPreset,
    paintColor,
    paintErase,
    paintSize,
    terrainBrush,
    reliefBrush,
    floorBrush,
    reduceFx,
  } = useApp(
    useShallow((s) => ({
      drawMode: s.drawMode,
      drawColor: s.drawColor,
      drawWidth: s.drawWidth,
      drawHidden: s.drawHidden,
      wallMode: s.wallMode,
      wallSnap: s.wallSnap,
      selectedDoorId: s.selectedDoorId,
      wallDrawStyle: s.wallDrawStyle,
      fogReveal: s.fogReveal,
      fogShape: s.fogShape,
      fogBrush: s.fogBrush,
      paintPreset: s.paintPreset,
      paintColor: s.paintColor,
      paintErase: s.paintErase,
      paintSize: s.paintSize,
      terrainBrush: s.terrainBrush,
      reliefBrush: s.reliefBrush,
      floorBrush: s.floorBrush,
      reduceFx: s.reduceFx,
    })),
  );
  const selectedPropId = useApp((s) => s.selectedPropId);
  const selectedBridgeId = useApp((s) => s.selectedBridgeId);
  const selectedStairId = useApp((s) => s.selectedStairId);
  const stairShape = useApp((s) => s.stairBrush.shape);
  // Lidos no desenho da prévia do pincel dos objetos.
  const { propMode: propBrushMode, scatterSize: propBrushSize } = useApp(useShallow((s) => ({ propMode: s.propMode, scatterSize: s.scatterSize })));
  const {
    tool,
    selectedId,
    groupIds,
    hoverId,
    rulers,
    pings,
    areas,
    areaKind,
    areaFeet,
    areaSpell,
    calibRect,
    mapImage,
    placing,
    gathering,
    terrain,
    terrainEpoch,
    relief,
    reliefEpoch,
    floors,
    groundFailed,
  } = useApp(
    useShallow((s) => ({
      tool: s.tool,
      selectedId: s.selectedId,
      groupIds: s.groupIds,
      hoverId: s.hoverId,
      rulers: s.rulers,
      pings: s.pings,
      areas: s.areas,
      areaKind: s.areaKind,
      areaFeet: s.areaFeet,
      areaSpell: s.areaSpell,
      calibRect: s.calibRect,
      mapImage: s.mapImage,
      placing: s.placing,
      gathering: s.gathering,
      terrain: s.terrain,
      terrainEpoch: s.terrainEpoch,
      relief: s.relief,
      reliefEpoch: s.reliefEpoch,
      floors: s.floors,
      groundFailed: s.groundFailed,
    })),
  );
  // Celular: o terreno é desenhado com menos pixels por casa (pesa menos).
  const smallScreen = useSmallScreen();
  // Pôr conjurados no mapa (E21): casa sob o mouse, para a régua até quem conjurou.
  const [hoverCell, setHoverCell] = useState<GridPos | null>(null);
  const image = useImage(mapImage.image);
  const grid = state.battle.map;
  const layout = useMemo(() => (image ? imageLayout(image, grid.rotation, grid.imageScale) : null), [image, grid.rotation, grid.imageScale]);
  const gm = state.self.role === "gm";
  // Jogador desenha só setas (e apaga as dele com a borracha).
  const myDrawMode: DrawMode = gm || drawMode === "erase" ? drawMode : "arrow";
  // Conjuntos (B-89): esperando o retângulo ou o clique de onde pôr, o mapa não faz mais nada com o ponteiro.
  const kitStep = useKitTool((kit) => (kit.step?.kind === "review" ? null : (kit.step?.kind ?? null)));
  // Zonas com gatilho (B-93): desenhando as casas ou escolhendo para onde levar.
  const zoneOpen = useZoneTool((zoneTool) => zoneTool.step !== null);
  // Onde a escada chega (B-88): o próximo clique, no andar de destino.
  const arrival = useStairArrival((picking) => picking.arrival);
  // Onde chega quem o mestre leva a outro andar (B-104): também o próximo clique, já no andar de destino.
  const taking = useStoreyTaking((choosing) => choosing.taking);
  /** O próximo clique no mapa já tem dono (alguém ou um conjunto sendo posto, uma zona sendo desenhada, a chegada de uma escada ou de quem troca de andar). */
  const clickTaken = !!placing || !!arrival || !!taking || kitStep !== null || zoneOpen;
  const rulerMode = !clickTaken && (tool === "ruler" || (tool === "move" && shiftHeld));
  // Próximo da fila que já chegou no estado e está fora do mapa (a resposta da ação pode vir antes do estado).
  const placingNext = placing ? placing.ids.map((id) => allCombatants(state).find((c) => c.id === id)).find((c) => c && !c.pos) : undefined;
  const placingLeft = placing ? placing.ids.filter((id) => allCombatants(state).some((c) => c.id === id && !c.pos)).length : 0;
  const placingFrom = placing ? allCombatants(state).find((c) => c.id === placing.fromId) : undefined;

  // Levar o grupo: Esc desiste (os aliados ficam onde estavam na cena).
  useEffect(() => {
    if (!gathering) return;
    const esc = (e: KeyboardEvent) => escapesMap(e) && useApp.setState({ gathering: false });
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [gathering]);

  // Chegada da escada (B-88) ou de quem troca de andar (B-104): Esc volta ao andar de antes sem mudar nada; ir a outro
  // andar ou abrir uma ferramenta larga a escolha.
  useEffect(() => {
    if (!arrival && !taking) return;
    const esc = (e: KeyboardEvent) => {
      if (!escapesMap(e)) return;
      spendEscape(e);
      void (arrival ? endArrival() : cancelTaking());
    };
    window.addEventListener("keydown", esc, true);
    return () => window.removeEventListener("keydown", esc, true);
  }, [arrival, taking]);
  useEffect(() => {
    setHoverCell(null);
    if (arrival && (tool !== "move" || placing || gathering || readOnly || state.battle.storeyId !== arrival.storeyId))
      useStairArrival.setState({ arrival: null });
  }, [arrival, tool, placing, gathering, readOnly, state.battle.storeyId]);
  useEffect(() => {
    setHoverCell(null);
    if (taking && (tool !== "move" || placing || arrival || gathering || readOnly || state.battle.storeyId !== taking.storeyId))
      useStoreyTaking.setState({ taking: null });
  }, [taking, tool, placing, arrival, gathering, readOnly, state.battle.storeyId]);

  // Conjunto (B-89): Esc desiste, venha de onde vier; a escolha do token fica para o Esc seguinte.
  const kitOpen = useKitTool((kit) => kit.step !== null);
  useEffect(() => {
    if (!kitOpen) return;
    const esc = (e: KeyboardEvent) => {
      if (!escapesMap(e)) return;
      spendEscape(e);
      closeKit();
    };
    window.addEventListener("keydown", esc, true);
    return () => window.removeEventListener("keydown", esc, true);
  }, [kitOpen]);
  // Outra ferramenta, ou outra coisa esperando o clique, larga o retângulo e a silhueta; a conferência continua.
  useEffect(() => {
    if (kitStep && (tool !== "move" || placing || gathering || taking)) closeKit();
  }, [kitStep, tool, placing, gathering, taking]);
  // A área e o conjunto são desta cena; vendo como jogador, nada se põe.
  useEffect(() => closeKit, [state.sceneId, readOnly]);

  // Esc encerra a colocação: quem sobrou fica fora do mapa (dá para arrastar da lista depois).
  useEffect(() => {
    // Casa marcada de antes não confirma sozinha o primeiro toque (celular).
    setHoverCell(null);
    if (!placing) return;
    const esc = (e: KeyboardEvent) => escapesMap(e) && setPlacing(null);
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [placing]);

  // Mapa aberto (ADR-32): as placas ficam por cima do mapa, e as sobreposições dele, no espaço que sobra entre elas.
  const open = useApp((s) => s.screenLayout === "open") && !compact && !bigScreen && !photoArea && !offscreen;
  const overlaysRef = useRef<HTMLDivElement>(null);
  const covered = useRef<Insets>(NO_INSETS);
  const measureCovered = useRef(() => {});
  useLayoutEffect(() => {
    const el = overlaysRef.current;
    if (!open || !el) {
      covered.current = NO_INSETS;
      return;
    }
    const measure = () => {
      const style = getComputedStyle(el);
      const px = (value: string) => parseFloat(value) || 0;
      covered.current = { left: px(style.left), right: px(style.right), bottom: px(style.bottom), top: px(style.getPropertyValue("--fit-top")) };
    };
    measure();
    measureCovered.current = measure;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
    // a luta põe e tira os estandartes do topo
  }, [open, state.battle.combat.active]);

  // Tamanho do palco acompanha o painel.
  useLayoutEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    // A tela do mapa começa embaixo da coluna da esquerda (--map-left, do Shell) e vai até a borda da direita:
    // mexer na coluna não move nem redimensiona o canvas, ela só cobre ou descobre um pedaço. `view` continua
    // contando a partir da área visível (é o que os painéis e sobreposições usam), então anda junto com a coluna.
    const leftOf = () => parseFloat(getComputedStyle(el).getPropertyValue("--map-left")) || 0;
    let left = leftOf();
    const ro = new ResizeObserver(([entry]) => {
      const now = leftOf();
      const moved = now - left;
      left = now;
      setMapLeft(now);
      setSize({ width: entry.contentRect.width, height: entry.contentRect.height });
      if (moved !== 0)
        setView((v) => {
          const beside = { ...v, x: v.x - moved };
          // Só a coluna andou: para quem não mexeu no mapa, o enquadramento continua sendo o último.
          if (v === fittedView.current) fittedView.current = beside;
          return beside;
        });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Ctrl+Z (fora de campos de texto): nas ferramentas Paredes, Desenho e Tochas, desfaz o último dela; nas
  // outras, o último que esta pessoa fez no mapa.
  useEffect(() => {
    const scope: UndoScope | undefined =
      tool === "walls"
        ? "walls"
        : tool === "draw"
          ? "drawings"
          : tool === "torches"
            ? "torches"
            : tool === "chests"
              ? "chests"
              : tool === "paint"
                ? "paint"
                : tool === "props"
                  ? "props"
                  : tool === "terrain"
                    ? "terrain"
                    : tool === "relief"
                      ? "relief"
                      : tool === "floor"
                        ? "floor"
                        : tool === "bridge"
                          ? "bridge"
                          : tool === "ship"
                            ? "ship"
                            : tool === "house"
                              ? "house"
                              : tool === "stair"
                                ? "stair"
                                : undefined;
    const down = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== "z" || e.shiftKey) return;
      const el = e.target as HTMLElement | null;
      if (el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))) return;
      e.preventDefault();
      void undo(scope);
    };
    window.addEventListener("keydown", down);
    return () => window.removeEventListener("keydown", down);
  }, [tool]);

  // Pontes (mestre): Delete apaga a escolhida.
  useEffect(() => {
    if (!gm || tool !== "bridge") return;
    const down = (e: KeyboardEvent) => {
      if (typingOrDialog(e)) return;
      const key = e.key.toLowerCase();
      if (key !== "delete" && key !== "backspace") return;
      const { state: current, selectedBridgeId } = useApp.getState();
      const picked = current?.battle.bridges.find((bridge) => bridge.id === selectedBridgeId);
      if (!picked) return;
      e.preventDefault();
      void removeBridges([picked]);
      useApp.setState({ selectedBridgeId: null });
    };
    window.addEventListener("keydown", down);
    return () => window.removeEventListener("keydown", down);
  }, [gm, tool]);

  // Navios (mestre): Delete apaga o escolhido.
  useEffect(() => {
    if (!gm || tool !== "ship") return;
    const down = (event: KeyboardEvent) => {
      if (typingOrDialog(event)) return;
      const key = event.key.toLowerCase();
      if (key !== "delete" && key !== "backspace") return;
      const { state: current, selectedShipId } = useApp.getState();
      const picked = current?.battle.ships.find((ship) => ship.id === selectedShipId);
      if (!picked) return;
      event.preventDefault();
      cancelShip();
      void removeShips([picked]);
      useApp.setState({ selectedShipId: null });
    };
    window.addEventListener("keydown", down);
    return () => window.removeEventListener("keydown", down);
  }, [gm, tool]);

  // Casas de telhado (mestre): Delete apaga a escolhida.
  useEffect(() => {
    if (!gm || tool !== "house") return;
    const down = (event: KeyboardEvent) => {
      if (typingOrDialog(event)) return;
      const key = event.key.toLowerCase();
      if (key !== "delete" && key !== "backspace") return;
      const { state: current, selectedHouseId } = useApp.getState();
      const picked = current?.battle.houses.find((house) => house.id === selectedHouseId);
      if (!picked) return;
      event.preventDefault();
      cancelHouse();
      void removeHouses([picked]);
      useApp.setState({ selectedHouseId: null });
    };
    window.addEventListener("keydown", down);
    return () => window.removeEventListener("keydown", down);
  }, [gm, tool]);

  // Escadas (mestre): Delete apaga a escolhida (enquanto desenha, as teclas são do desenho).
  useEffect(() => {
    if (!gm || tool !== "stair") return;
    const down = (e: KeyboardEvent) => {
      if (typingOrDialog(e) || stairDrawingRef.current) return;
      const key = e.key.toLowerCase();
      if (key !== "delete" && key !== "backspace") return;
      const { state: current, selectedStairId } = useApp.getState();
      const picked = current?.battle.stairs.find((stair) => stair.id === selectedStairId);
      if (!picked) return;
      e.preventDefault();
      void removeStairs([picked]);
      useApp.setState({ selectedStairId: null });
    };
    window.addEventListener("keydown", down);
    return () => window.removeEventListener("keydown", down);
  }, [gm, tool]);

  // Objetos (mestre): Delete apaga o escolhido; Ctrl+C copia e Ctrl+V cola onde está o mouse.
  const lastPoint = useRef<Point | null>(null);
  const propClip = useRef<MapProp | null>(null);
  useEffect(() => {
    if (!gm || tool !== "props") return;
    const down = (e: KeyboardEvent) => {
      if (typingOrDialog(e)) return;
      const { state: s, selectedPropId } = useApp.getState();
      const picked = s?.battle.props.find((p) => p.id === selectedPropId);
      const key = e.key.toLowerCase();
      if ((key === "delete" || key === "backspace") && picked) {
        e.preventDefault();
        void removeProps([picked]);
        useApp.setState({ selectedPropId: null });
      } else if ((e.ctrlKey || e.metaKey) && key === "c" && picked) {
        propClip.current = picked;
      } else if ((e.ctrlKey || e.metaKey) && key === "v" && propClip.current && lastPoint.current && s) {
        e.preventDefault();
        const { id: _, ...copy } = propClip.current;
        const spot = propSpot(lastPoint.current.x, lastPoint.current.y, s.battle.map, false);
        void addProp({ ...copy, ...spot }).then((r) => r.ok && r.ids?.[0] && useApp.setState({ selectedPropId: r.ids[0] }));
      }
    };
    window.addEventListener("keydown", down);
    return () => window.removeEventListener("keydown", down);
  }, [gm, tool]);

  // Shift segurado = régua temporária.
  useEffect(() => {
    const down = (e: KeyboardEvent) => e.key === "Shift" && setShiftHeld(true);
    const up = (e: KeyboardEvent) => e.key === "Shift" && setShiftHeld(false);
    const blur = () => setShiftHeld(false);
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", blur);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", blur);
    };
  }, []);

  // Centro da visão, usado pelo "Colocar no mapa".
  useEffect(() => {
    if (!size.width) return;
    const free = freeArea(size, covered.current);
    useApp.setState({
      viewCenter: { x: (free.x + free.width / 2 - view.x) / view.scale, y: (free.y + free.height / 2 - view.y) / view.scale },
    });
  }, [view, size]);

  const fitFrame = grid.frame && (grid.grid ?? "square") === "square" ? grid.frame : null;
  // A visão que o último enquadramento deixou: enquanto for ela, ninguém mexeu no mapa.
  const fittedView = useRef<typeof view | null>(null);
  const fit = useCallback(() => {
    if (!size.width) return;
    // O pedaço do mapa que as placas da tela aberta deixam livre (nas colunas, ele todo).
    const free = freeArea(size, covered.current);
    const fitFree = (content: ContentBox, how: typeof fitView) => {
      const placed = how(content, free);
      return (fittedView.current = { ...placed, x: placed.x + free.x, y: placed.y + free.y });
    };
    setFits((count) => count + 1);
    if (photoArea) {
      const scale = size.width / (photoArea.cols * grid.cellPx);
      setView({ scale, x: -(grid.offsetX + photoArea.col * grid.cellPx) * scale, y: -(grid.offsetY + photoArea.row * grid.cellPx) * scale });
      return;
    }
    if (image) {
      const { width, height } = imageLayout(image, grid.rotation, grid.imageScale).bounds;
      setView(fitFree({ x: 0, y: 0, width, height }, fitView));
      return;
    }
    // Sem imagem e com moldura (cena gerada, B-35): a moldura inteira.
    if (fitFrame) {
      setView(fitFree(frameContent(fitFrame, grid), fitView));
      return;
    }
    // Sem imagem e sem moldura (só o grid): o que está posto no mapa. Lido na hora, para não refazer a função a cada mudança.
    const content = sceneContent(placedContent(), grid);
    setView(content ? fitFree(content, fitContent) : { x: 40, y: 40, scale: 1 });
  }, [image, size, grid, fitFrame, photoArea]);
  useLayoutEffect(() => {
    if (photoArea) fit();
  }, [photoArea, fit]);

  // Câmera segue a vez (L6, opção de cada um): a cada troca de turno, o mapa desliza até quem joga agora.
  const followTurn = useApp((s) => s.followTurn);
  const turn = state.battle.combat.turn;
  const activeTokenId = state.battle.combat.active ? currentGroup(state).find((c) => c.pos)?.id : undefined;
  // Desliza a câmera até o token (vez nova, clique na trilha de iniciativa); um deslize novo cancela o anterior.
  const glide = useRef<number>(0);
  function glideTo(c: CombatantView) {
    if (!c.pos) return;
    glideToPoint(shapeCenterAt(c.pos, c.size, grid));
  }
  /** O ponto (em pixels do mundo) aparece na tela, com folga da borda? */
  function inView({ x, y }: Point) {
    const { x: left, y: top, scale } = views.latest();
    const across = left + x * scale;
    const down = top + y * scale;
    return across > VIEW_MARGIN && across < size.width - VIEW_MARGIN && down > VIEW_MARGIN && down < size.height - VIEW_MARGIN;
  }
  /** Desliza a câmera até um ponto do mapa (em pixels do mundo), no zoom de agora. */
  function glideToPoint(target: Point) {
    cancelAnimationFrame(glide.current);
    const from = { ...views.latest() };
    const free = freeArea(size, covered.current);
    const to = { x: free.x + free.width / 2 - target.x * from.scale, y: free.y + free.height / 2 - target.y * from.scale };
    if (useApp.getState().reduceFx) return void setView({ ...from, ...to });
    const start = performance.now();
    const step = () => {
      const t = Math.min(1, (performance.now() - start) / 450);
      const e = 1 - (1 - t) * (1 - t);
      setView({ scale: from.scale, x: from.x + (to.x - from.x) * e, y: from.y + (to.y - from.y) * e });
      if (t < 1) glide.current = requestAnimationFrame(step);
    };
    glide.current = requestAnimationFrame(step);
  }
  useEffect(() => {
    if (!followTurn || !activeTokenId || !size.width) return;
    const c = allCombatants(state).find((o) => o.id === activeTokenId);
    if (c) glideTo(c);
    return () => cancelAnimationFrame(glide.current);
    // Só na troca de turno (e ao ligar a opção): não persegue o token enquanto ele anda.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [turn, followTurn, activeTokenId]);

  // Na vez de alguém de outro andar (B-88), a tela do mestre vai até lá; o deslize acima vem quando o andar chegar. Só na
  // troca de vez: quem voltar para o próprio andar fica nele. A dos jogadores não sai do lugar.
  useEffect(() => {
    if (!followTurn || state.self.role !== "gm" || !state.battle.combat.active) return;
    const acting = currentGroup(state);
    const away = acting.some(({ pos }) => pos) ? undefined : acting.find(({ storeyId }) => storeyId)?.storeyId;
    if (away) void act("storey:view", { id: away });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [turn, followTurn, state.battle.combat.active]);

  // Trocar de andar (B-88) larga quem ficou no outro: o menu e as teclas não mexem em quem não está à vista.
  useEffect(() => {
    const { selectedId: chosen } = useApp.getState();
    const left = allCombatants(state).find(({ id }) => id === chosen);
    if (left && !left.pos && left.storeyId) select(null);
    useApp.setState({ selectedDoorId: null });
    // O jogador (e o mestre em *Ver como jogador*) chega aonde o personagem está, ou o invocado, se só ele está ali: com a
    // casa fora da tela, a câmera vai até ela.
    const here = gm || bigScreen || photoArea ? [] : state.allies.filter((ally) => ally.ownerId === state.self.id && ally.pos);
    const own = here.find(({ summonerId }) => !summonerId) ?? here[0];
    if (own?.pos && !inView(shapeCenterAt(own.pos, own.size, grid))) glideTo(own);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.battle.storeyId]);

  // "Olhem aqui" do mestre (Passo 7): o mapa desliza até o ping, no zoom de cada um.
  const lookAt = useApp((s) => s.lookAt);
  useEffect(() => {
    if (!lookAt || !size.width || bigScreen) return;
    glideToPoint({ x: grid.offsetX + lookAt.at.col * grid.cellPx, y: grid.offsetY + lookAt.at.row * grid.cellPx });
    // Só a cada pedido novo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lookAt?.seq]);

  // Mapa novo: enquadra a imagem inteira.
  const fittedFor = useRef<HTMLImageElement | null>(null);
  useEffect(() => {
    if (image && size.width && fittedFor.current !== image && !bigScreen) {
      fittedFor.current = image;
      fit();
    }
  }, [image, size.width, fit, bigScreen]);

  // Mapa aberto: a gaveta ou os estandartes mudaram o espaço livre. Enquadra de novo só se a pessoa não mexeu na visão.
  const drawerOpen = useOpenView((v) => open && v.drawer !== null);
  useEffect(() => {
    if (!open || view !== fittedView.current) return;
    measureCovered.current();
    fit();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- só quando o espaço livre muda
  }, [open, drawerOpen, state.battle.combat.active]);

  // Entrou na mesa ou a cena trocou: enquadra a cena, para o mestre e para os jogadores (B-84). Dois quadros depois,
  // com o terreno e o tamanho do mapa já no lugar; com imagem, ela enquadra de novo quando chega.
  const latestFit = useRef(fit);
  latestFit.current = fit;
  const measured = size.width > 0;
  // A janela mudou de tamanho (B-106): enquadra de novo quando ela para, só se a pessoa não mexeu na visão.
  useEffect(() => {
    if (bigScreen || photoArea) return;
    let settle = 0;
    const onResize = () => {
      window.clearTimeout(settle);
      settle = window.setTimeout(() => {
        if (!fittedView.current || views.latest() !== fittedView.current) return;
        measureCovered.current();
        latestFit.current();
      }, 150);
    };
    window.addEventListener("resize", onResize);
    return () => {
      window.clearTimeout(settle);
      window.removeEventListener("resize", onResize);
    };
  }, [bigScreen, photoArea, views]);
  useEffect(() => {
    if (!measured || bigScreen) return;
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => latestFit.current());
    });
    return () => cancelAnimationFrame(frame);
  }, [state.sceneId, measured, bigScreen]);

  // O deslize do telão (B-94) anda como o arraste: só o palco, com o chão na folga já desenhada. A cada quadro pelo React,
  // o chão inteiro seria redesenhado.
  const dropGlide = () => useGroundOutputs.setState({ panning: false });
  function glideStep(next: View, last: boolean) {
    const stage = stageRef.current;
    if (last || !stage || next.scale !== viewRef.current.scale) {
      dropGlide();
      return setView(next);
    }
    useGroundOutputs.setState({ panning: true });
    Konva.autoDrawEnabled = false;
    stage.position({ x: next.x + mapLeft, y: next.y });
    Konva.autoDrawEnabled = true;
    for (const layer of stage.getLayers()) layer.drawScene();
    views.hold(next);
    stageMovedRef.current(next.x, next.y);
  }
  useAutoCamera({ enabled: bigScreen, state, size, image, latest: () => views.latest(), setView, glideStep, dropGlide, fit });

  // Zoom pelos botões da barra (no meio da tela): função estável, a barra fica em memo.
  const zoomCenter = useRef<(factor: number) => void>(() => undefined);
  zoomCenter.current = (factor) => zoomAt({ x: size.width / 2, y: size.height / 2 }, factor);
  const zoomFromToolbar = useCallback((factor: number) => zoomCenter.current(factor), []);

  function zoomAt(point: Point, factor: number) {
    // trabalho pontual: os quadros lentos do zoom não contam como aparelho lento
    markMapBusy();
    // o passo parte do gesto ou da última visão mandada ao React (a desenhada pode estar uns passos atrás)
    const next = zoomAround(views.latest(), point, factor, MIN_SCALE, MAX_SCALE);
    const stage = stageRef.current;
    if (!stage) return setView(next);
    // só o palco agora (as imagens do chão esticam junto, como no zoom provisório); o React, quando a rodinha parar
    stage.scale({ x: next.scale, y: next.scale });
    stage.position({ x: next.x + mapLeft, y: next.y });
    stage.batchDraw();
    // Afastando, o que entra pelas bordas ainda não foi desenhado: a visão vai para o React quando a tela passa da
    // folga que o chão pinta ao afastar (1,4×). Aproximando, nada falta (só amplia) e fica tudo no palco.
    if (next.scale < viewRef.current.scale / ZOOM_OUT_SYNC) return setView(next);
    views.hold(next);
    if (zoomTimer.current !== null) window.clearTimeout(zoomTimer.current);
    zoomTimer.current = window.setTimeout(() => {
      zoomTimer.current = null;
      const settled = views.settle();
      if (settled) setViewState(settled);
    }, ZOOM_GESTURE_MS);
  }

  /**
   * Clique no chão com a mira ligada (B-30): dentro de uma área do mapa (a de cima, ligada e com forma; pintura não
   * conta), ela entra ou sai da mira; fora de qualquer área, a mira desliga.
   */
  function aimAt(p: Point | null) {
    const effects = state.battle.effects;
    let hit: string | undefined;
    for (let i = effects.length - 1; i >= 0 && p && !hit; i--) {
      const effect = effects[i];
      if (effect.active && !effect.cells && effectContains(effect, grid, p)) hit = effect.id;
    }
    if (hit) toggleAimEffect(hit);
    else useApp.setState({ aiming: false });
  }

  /** Clique ou toque simples no chão vazio (arrastar o mapa não dispara o clique). */
  function pickFloor() {
    closeSkyClock();
    const world = worldPointer();
    // Com a mira ligada, clicar numa área mira nela e fora dela sai da mira; senão, desmarca o token.
    if (useApp.getState().aiming) aimAt(world);
    else {
      select(null);
      const way = world && !readOnly && farStairAt(state, toCellUnits(world, grid));
      if (way) toast({ kind: "info", text: t(way.up ? "stair.stepToGoUp" : "stair.stepToGoDown", { storey: way.name }), mark: "far-stair" });
    }
    pickMarker(null);
    pickZone(null);
  }

  function worldPointer(): Point | null {
    return stageRef.current?.getRelativePointerPosition() ?? null;
  }

  // Ping: ferramenta Ping (um toque e volta para Mover), Alt+clique ou botão do meio do mouse.
  // Segurar parado não pinga: brigava com arrastar a visão e os tokens.
  /** Acabou de pingar: o clique que vem junto não tira a seleção. */
  const pinged = useRef(false);
  function sendPing(p: Point, look = false) {
    pinged.current = true;
    tourSignal("ping");
    socket.emit("map:ping", { col: (p.x - grid.offsetX) / grid.cellPx, row: (p.y - grid.offsetY) / grid.cellPx, ...(look && { look }) });
  }
  // Desenho do mestre: o traço fica só aqui enquanto o botão está apertado; ao soltar vai para todos.
  const strokeRef = useRef<number[] | null>(null);
  const [stroke, setStroke] = useState<number[] | null>(null);
  function finishStroke() {
    // O último trecho (entre o último movimento e o soltar) também entra.
    const end = worldPointer();
    const cur = strokeRef.current;
    const pts = cur && end ? (myDrawMode === "free" ? [...cur, end.x, end.y] : [cur[0], cur[1], end.x, end.y]) : cur;
    strokeRef.current = null;
    setStroke(null);
    if (!pts || myDrawMode === "erase") return;
    const long = myDrawMode === "free" ? pts.length >= 4 : Math.hypot(pts[2] - pts[0], pts[3] - pts[1]) > 4 / view.scale;
    if (long) void addDrawing({ kind: myDrawMode, points: pts, color: drawColor, width: drawWidth, ...(gm && drawHidden && { hidden: true }) });
  }

  // Borracha (M): apaga só por onde passa, como uma borracha de verdade. O caminho vai ao servidor em
  // pedaços enquanto arrasta (o apagado some na hora); nas paredes, a passada inteira vira um passo do Desfazer.
  const { torchStyle, torchErase } = useApp(useShallow((s) => ({ torchStyle: s.torchStyle, torchErase: s.torchErase })));
  const eraseMode = (tool === "draw" && drawMode === "erase") || (gm && tool === "walls" && wallMode === "erase") || (gm && tool === "torches" && torchErase);
  /** Raio da borracha (pixels do mapa): no desenho, pelo tamanho escolhido; nas paredes, um quarto de casa. */
  const eraserRadius =
    tool === "walls" || tool === "torches" ? grid.cellPx * WALL_ERASER : Math.max(4 / view.scale, grid.cellPx * (ERASER_CELLS[drawWidth] ?? 0.25));
  const eraserRef = useRef<{
    kind: "draw" | "walls" | "torches";
    pending: number[];
    sent: boolean;
    timer: number | null;
    before: { id: string }[];
    torches: MapTorch[];
    acts: Promise<unknown>[];
  } | null>(null);
  const [eraserAt, setEraserAt] = useState<Point | null>(null);
  // Trocar desenho das paredes: mesmo círculo da borracha; as paredes tocadas na passada mudam ao soltar.
  const restyleMode = gm && tool === "walls" && wallMode === "restyle";
  const restyleRef = useRef<Set<string> | null>(null);
  const [restyleIds, setRestyleIds] = useState<Set<string> | null>(null);
  function restyleAt(p: Point) {
    const set = restyleRef.current;
    if (!set) return;
    const r = grid.cellPx * WALL_ERASER;
    let grew = false;
    for (const w of state.battle.walls) {
      if (set.has(w.id)) continue;
      const a = { x: grid.offsetX + w.from.col * grid.cellPx, y: grid.offsetY + w.from.row * grid.cellPx };
      const b = { x: grid.offsetX + w.to.col * grid.cellPx, y: grid.offsetY + w.to.row * grid.cellPx };
      const len2 = (b.x - a.x) ** 2 + (b.y - a.y) ** 2 || 1;
      const k = Math.max(0, Math.min(1, ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / len2));
      if (Math.hypot(p.x - (a.x + (b.x - a.x) * k), p.y - (a.y + (b.y - a.y) * k)) > r) continue;
      set.add(w.id);
      grew = true;
    }
    if (grew) setRestyleIds(new Set(set));
  }
  function finishRestyle() {
    const set = restyleRef.current;
    restyleRef.current = null;
    if (!set || set.size === 0) return setRestyleIds(null);
    // A prévia fica até o servidor responder (sem piscar o desenho antigo).
    void restyleWalls([...set], wallDrawStyle).then(() => setRestyleIds(null));
  }
  useEffect(() => {
    if (!eraseMode && !restyleMode) setEraserAt(null);
  }, [eraseMode, restyleMode]);
  function flushErase() {
    const e = eraserRef.current;
    if (!e) return;
    if (e.timer !== null) window.clearTimeout(e.timer);
    e.timer = null;
    const pts = e.pending;
    // Depois do primeiro envio, um ponto só é o fim do pedaço anterior: nada novo.
    if (pts.length < 2 || (e.sent && pts.length < 4)) return;
    e.sent = true;
    // O próximo pedaço começa onde este acabou (sem falha no caminho).
    e.pending = pts.slice(-2);
    if (e.kind === "draw") {
      const radius = Math.min(LIMITS.eraserRadius.max, Math.max(LIMITS.eraserRadius.min, eraserRadius));
      e.acts.push(act("draw:erase", { points: pts.map((n) => Math.round(n * 2) / 2), radius }));
    } else {
      const cells = pts.map((n, i) => Math.round(((n - (i % 2 ? grid.offsetY : grid.offsetX)) / grid.cellPx) * 100) / 100);
      e.acts.push(act(e.kind === "walls" ? "wall:erase" : "maptorch:erase", { points: cells, radius: WALL_ERASER }));
    }
  }
  function eraseTo(p: Point) {
    const e = eraserRef.current;
    if (!e) return;
    const n = e.pending.length;
    if (n >= 2 && Math.hypot(p.x - e.pending[n - 2], p.y - e.pending[n - 1]) < eraserRadius / 3) return;
    e.pending.push(p.x, p.y);
    if (e.pending.length >= LIMITS.eraserNumbers - 2) flushErase();
    else if (e.timer === null) e.timer = window.setTimeout(flushErase, 60);
  }
  function finishErase() {
    const e = eraserRef.current;
    if (!e) return;
    // O último trecho (entre o último movimento e o soltar) também apaga.
    const end = worldPointer();
    if (end) eraseTo(end);
    flushErase();
    eraserRef.current = null;
    // A passada inteira vira um passo do Desfazer: compara o antes e o depois.
    void Promise.all(e.acts).then(() => {
      const battle = useApp.getState().state?.battle;
      if (!battle) return;
      if (e.kind === "walls") recordWallErase(e.before as Wall[], battle.walls, e.torches);
      else if (e.kind === "torches") recordTorchErase(e.before as MapTorch[], battle.torches);
      else recordDrawingErase(e.before as Drawing[], battle.drawings);
    });
  }

  // Parede sendo traçada pelo mestre: de canto a canto do grid (ou livre); ao soltar vai para todos.
  // No traço livre, a ponta gruda na ponta ou no corpo de uma parede perto (ímã, `wallSnap.ts`), para emendar e
  // fechar o cômodo; com Ctrl (Cmd no Mac) segurado, fica exatamente onde foi solta. Alt+clique já é o ping.
  const wallRef = useRef<{ from: GridPos; to: GridPos; magnet: boolean; point: GridPos } | null>(null);
  const [wallDraft, setWallDraft] = useState<{ from: GridPos; to: GridPos } | null>(null);
  /** A ponta da parede sob o ponteiro: nos cantos, no grid; livre, com ímã (menos com Ctrl). */
  function wallEndAt(p: Point, magnet: boolean): GridPos {
    const point = wallPointAt(p, grid, wallSnap);
    return !wallSnap && magnet ? magnetWallPoint(point, state.battle.walls) : point;
  }
  function finishWall() {
    const w = wallRef.current;
    wallRef.current = null;
    setWallDraft(null);
    if (!w) return;
    // As duas pontas com ímã de novo, juntas: a que encosta no meio de uma parede inclinada passa um fio da linha.
    const ends = !wallSnap && w.magnet ? magnetWallEnds(w.from, w.to, state.battle.walls) : w;
    const opening = wallMode === "door" || wallMode === "window" ? wallMode : null;
    // Clique sem arrastar com *Porta* ou *Janela*: abre uma de uma casa na parede dali (B-84).
    if (opening && wallSpan(ends.from, ends.to) < 0.1) {
      const spot = openingAt(w.point, state.battle.walls);
      if (spot) void addWall(spot.from, spot.to, opening, useApp.getState().wallThick, wallDrawStyle ?? undefined);
      else toast({ kind: "info", text: t(opening === "door" ? "walls.hintDoor" : "walls.hintWindow") });
      return;
    }
    if (wallSpan(ends.from, ends.to) >= 0.1)
      void addWall(ends.from, ends.to, wallMode === "door" || wallMode === "window" ? wallMode : null, useApp.getState().wallThick, wallDrawStyle ?? undefined);
  }

  // Névoa sendo pintada pelo mestre: aparece na hora; ao soltar vai para o servidor.
  const fogRef = useRef<{ draft: FogDraft; start: GridPos; seen: Set<string> } | null>(null);
  const [fogDraft, setFogDraft] = useState<FogDraft | null>(null);
  function fogAt(cell: GridPos) {
    const f = fogRef.current;
    if (!f) return;
    const geometry = geometryOf(grid.grid);
    if (fogShape === "rect") {
      // Hex (Passo 16): os hexes com o centro entre os dois cantos; no quadrado, o retângulo de sempre.
      f.draft = {
        ...f.draft,
        rects:
          isHex(grid) && grid.grid ? cellsToRects(cellsWithCenterIn(geometry.center(f.start), geometry.center(cell), grid.grid)) : [rectBetween(f.start, cell)],
      };
    } else {
      const key = `${cell.col},${cell.row}`;
      if (f.seen.has(key)) return;
      f.seen.add(key);
      const brushed = isHex(grid) ? cellsToRects(brushCells(cell, fogBrush, grid.grid)) : [brushRect(cell, fogBrush)];
      f.draft = { ...f.draft, rects: [...f.draft.rects, ...brushed] };
    }
    setFogDraft(f.draft);
  }
  function finishFog() {
    const f = fogRef.current;
    fogRef.current = null;
    if (!f) return;
    // A prévia fica até o servidor responder (sem piscar a névoa de volta).
    void sendFog(f.draft).then(() => setFogDraft(null));
  }
  // Pincel de efeitos (mestre): as casas da pincelada aparecem na hora; ao soltar vão para o servidor.
  const paintRef = useRef<Set<string> | null>(null);
  const [paintDraft, setPaintDraft] = useState<GridPos[] | null>(null);
  const [paintHover, setPaintHover] = useState<GridPos | null>(null);
  function paintAt(cell: GridPos) {
    const seen = paintRef.current;
    if (!seen) return;
    let grew = false;
    // Quadrado: o retângulo do pincel; hex (Passo 16): os hexes em volta (1, 7 ou 19).
    for (const brushed of brushCells(cell, paintSize, grid.grid)) {
      const k = `${brushed.col},${brushed.row}`;
      if (seen.has(k) || seen.size * 2 >= LIMITS.paintNumbers) continue;
      seen.add(k);
      grew = true;
    }
    if (grew) setPaintDraft([...seen].map((k) => ({ col: Number(k.split(",")[0]), row: Number(k.split(",")[1]) })));
  }
  function finishPaint() {
    const seen = paintRef.current;
    paintRef.current = null;
    if (!seen || seen.size === 0) return;
    const cells = [...seen].flatMap((k) => k.split(",").map(Number));
    const sent = paintErase ? erasePaint(cells) : paintCells(paintPreset, paintColorOf(paintPreset, paintColor), cells, paintPreset === "custom");
    // A prévia fica até o servidor responder (sem piscar).
    void sent.then(() => setPaintDraft(null));
  }

  // Pincel de terreno (mestre): a passada é pintada numa cópia local na hora (a mesma conta do servidor) e vai
  // inteira ao soltar. O contorno do pincel anda sob o mouse sem redesenhar o mapa (mexe direto no Konva).
  // A passada do pincel: os pontos, a cópia local pintada (prévia) e o que a passada já deixou em cada ponto (a força
  // entra uma vez por passada, como no servidor).
  const terrainRef = useRef<{ points: number[]; local: TerrainChunks; memory: TerrainStrokeMemory; floors: FloorChunks | null } | null>(null);
  // `floors`: o piso, quando a passada mexe no calçamento (põe pedras, ou tira as que estão embaixo do pincel).
  const terrainFloors = (brushTerrain: TerrainBrushKind): FloorChunks | null => {
    const { floors } = useApp.getState();
    return onlyStreet(brushTerrain) || hasFloorPart(floors, "street") ? { ...floors } : null;
  };
  /** Pinta o calçamento da passada em `floors` (muda o objeto) e mostra a prévia. */
  function previewStreet(floors: FloorChunks, brushTerrain: TerrainBrushKind, shape: FloorStroke["shape"]) {
    const changed = paintFloor(floors, streetStrokeOf(brushTerrain, shape), [], "stone", state.battle.map.frame, useApp.getState().terrain);
    if (changed?.length) useApp.setState({ floorPreview: { ...floors } });
  }
  const clearTerrainPreview = () => useApp.setState({ terrainPreview: null, floorPreview: null });
  // Retângulo de terreno: de canto a canto, nas casas (com Shift, na meia casa); a prévia mostra o terreno pintado.
  const [terrainRect, setTerrainRect] = useState<{ from: LightPoint; to: LightPoint; base: TerrainChunks; floors: FloorChunks | null } | null>(null);
  function terrainRectTo(p: Point) {
    if (!terrainRect) return;
    const to = snapFloor(toCells(p), shiftHeld);
    if (to.x === terrainRect.to.x && to.y === terrainRect.to.y) return;
    setTerrainRect({ ...terrainRect, to });
    const { terrain: brushTerrain, ...brushSize } = useApp.getState().terrainBrush;
    if (brushTerrain === "current" || brushTerrain === "currentErase") return;
    if (terrainRect.floors) {
      useApp.setState({ floorPreview: null });
      previewStreet({ ...terrainRect.floors }, brushTerrain, { kind: "rect", from: terrainRect.from, to });
    }
    if (onlyStreet(brushTerrain)) return;
    const local = { ...terrainRect.base };
    // a prévia com o mesmo recorte da moldura que o servidor usa (docs/design/moldura.md)
    paintTerrain(local, { ...brushSize, terrain: brushTerrain, points: [], rect: { from: terrainRect.from, to } }, undefined, state.battle.map.frame);
    setTerrainPreview(local);
  }
  function finishTerrainRect() {
    const rect = terrainRect;
    setTerrainRect(null);
    if (!rect) return;
    const { terrain: brushTerrain, ...brushSize } = useApp.getState().terrainBrush;
    // Sem área (só um clique): nada a pintar.
    if (brushTerrain === "current" || brushTerrain === "currentErase" || rect.from.x === rect.to.x || rect.from.y === rect.to.y) return clearTerrainPreview();
    const { from, to } = rect;
    strokeSent(
      "terrain",
      onlyStreet(brushTerrain)
        ? paintStreetStroke(streetStrokeOf(brushTerrain, { kind: "rect", from, to }))
        : paintTerrainStroke({ ...brushSize, terrain: brushTerrain, points: [], rect: { from, to } }),
      clearTerrainPreview,
      () => !!terrainRef.current,
    );
  }
  // A prévia vai ao estado do app e só o chão a assina (B-22): aqui, cada passo do pincel redesenharia o mapa inteiro.
  const setTerrainPreview = (terrainPreview: TerrainChunks | null) => useApp.setState({ terrainPreview });
  // Pinceladas que ainda não voltaram do servidor (terreno, relevo, piso): a prévia só some quando nenhuma falta e
  // nenhuma está sendo pintada (numa conexão lenta, a resposta da primeira não apaga a prévia da segunda).
  const strokesOut = useRef({ terrain: 0, relief: 0, floor: 0 });
  const strokeSent = (kind: "terrain" | "relief" | "floor", sent: Promise<unknown>, clear: () => void, drawing: () => boolean) => {
    strokesOut.current[kind]++;
    void sent.finally(() => {
      strokesOut.current[kind]--;
      if (strokesOut.current[kind] === 0 && !drawing()) clear();
    });
  };
  const terrainErasing = terrainBrush.terrain === "erase" || terrainBrush.terrain === "streetErase";
  const terrainCursor = useRef<Konva.Circle>(null);
  function terrainAt(p: Point) {
    const cursor = terrainCursor.current;
    if (cursor) {
      // no retângulo, o contorno do pincel não aparece
      const { shape, terrain } = useApp.getState().terrainBrush;
      cursor.position(p);
      cursor.visible(shape === "brush" || !rectAllowed(terrain));
      cursor.getLayer()?.batchDraw();
    }
    const draft = terrainRef.current;
    if (!draft) return;
    const { terrain: brushTerrain, ...brushSize } = useApp.getState().terrainBrush;
    if (brushTerrain === "current" || brushTerrain === "currentErase") return;
    const at = toCells(p);
    const points = strokePointsTo(draft.points, at.x, at.y, brushSize.radius, 0.15);
    if (points.length === 0) return;
    draft.points.push(...points);
    if (draft.floors) previewStreet(draft.floors, brushTerrain, { kind: "brush", radius: brushSize.radius, points });
    if (onlyStreet(brushTerrain)) return;
    paintTerrain(draft.local, { ...brushSize, terrain: brushTerrain, points }, draft.memory, state.battle.map.frame);
    setTerrainPreview({ ...draft.local });
  }
  function finishTerrain() {
    finishCurrent();
    finishTerrainRect();
    const draft = terrainRef.current;
    terrainRef.current = null;
    const { terrain: brushTerrain, ...brushSize } = useApp.getState().terrainBrush;
    if (!draft || draft.points.length === 0 || brushTerrain === "current" || brushTerrain === "currentErase") return;
    // A prévia fica até o servidor responder (o terreno novo chega antes da resposta: sem piscar).
    strokeSent(
      "terrain",
      onlyStreet(brushTerrain)
        ? paintStreetStroke(streetStrokeOf(brushTerrain, { kind: "brush", radius: brushSize.radius, points: draft.points }))
        : paintTerrainStroke({ ...brushSize, terrain: brushTerrain, points: draft.points }),
      clearTerrainPreview,
      () => !!terrainRef.current,
    );
  }

  // Pincel de relevo (mestre, docs/design/relevo.md): como o do terreno, a passada é pintada numa cópia local na hora
  // (a mesma conta do servidor; prévia em `reliefPreview`, no estado do app) e vai inteira ao soltar. O contorno do
  // pincel anda sob o mouse sem redesenhar o mapa.
  const reliefRef = useRef<{ points: number[]; local: ReliefChunks } | null>(null);
  const reliefCursor = useRef<Konva.Circle>(null);
  function reliefAt(p: Point) {
    const cursor = reliefCursor.current;
    if (cursor) {
      cursor.position(p);
      cursor.visible(true);
      cursor.getLayer()?.batchDraw();
    }
    const draft = reliefRef.current;
    if (!draft) return;
    const brush = useApp.getState().reliefBrush;
    const at = toCells(p);
    const points = strokePointsTo(draft.points, at.x, at.y, brush.radius, 0.15);
    if (points.length === 0) return;
    draft.points.push(...points);
    timed("reliefPreviewPaint", () => paintRelief(draft.local, reliefStrokeOf(brush, points), state.battle.map.frame));
    // o redesenho do React que isso pede vem depois (numa microtarefa): só o observador de quadros longos o vê
    timed("reliefPreviewState", () => useApp.setState({ reliefPreview: { ...draft.local } }));
  }
  function finishRelief() {
    const draft = reliefRef.current;
    reliefRef.current = null;
    if (!draft || draft.points.length === 0) return;
    // A prévia fica até o servidor responder (o relevo novo chega antes da resposta: sem piscar).
    strokeSent(
      "relief",
      paintReliefStroke(reliefStrokeOf(useApp.getState().reliefBrush, draft.points)),
      () => useApp.setState({ reliefPreview: null }),
      () => !!reliefRef.current,
    );
  }

  // Piso (mestre, docs/design/pisos.md). Pincel e borracha: como o relevo, a passada vai numa cópia local na hora
  // (prévia em `floorPreview`) e inteira ao soltar. Retângulo: os cantos encaixam na casa (Shift: meia casa), contorno
  // enquanto arrasta. Cômodo: o contorno do lugar fechado sob o mouse e, no clique, a passada.
  const floorRef = useRef<{ points: number[]; local: FloorChunks } | null>(null);
  // Trocou de cena no meio de uma passada (piso ou relevo inteiro novo): a passada era da cena anterior e acaba ali.
  const floorEpoch = useApp((s) => s.floorEpoch);
  useEffect(() => {
    floorRef.current = null;
  }, [floorEpoch]);
  useEffect(() => {
    reliefRef.current = null;
  }, [reliefEpoch]);
  const floorCursor = useRef<Konva.Circle>(null);
  const [floorRect, setFloorRect] = useState<{ from: LightPoint; to: LightPoint } | null>(null);
  const [floorHover, setFloorHover] = useState<{ key: string; outlines: number[][] } | null>(null);
  const toCells = (p: Point): LightPoint => ({ x: (p.x - grid.offsetX) / grid.cellPx, y: (p.y - grid.offsetY) / grid.cellPx });

  // Ponte (mestre, docs/design/pontes.md): arrastar põe uma ponte nova (mesmo começando em cima de outra); clique
  // sem arrastar escolhe a ponte sob o ponteiro (ou solta a escolhida). Pontas na meia casa; com Shift, livres.
  const bridgePress = useRef<{ at: LightPoint; dragged: boolean } | null>(null);
  const [bridgeDraft, setBridgeDraft] = useState<Omit<Bridge, "id"> | null>(null);
  function startBridge(p: Point) {
    bridgePress.current = { at: toCells(p), dragged: false };
  }
  function moveBridge(p: Point) {
    const press = bridgePress.current;
    if (!press) return;
    const at = toCells(p);
    if (!press.dragged && Math.hypot(at.x - press.at.x, at.y - press.at.y) < 0.3) return;
    press.dragged = true;
    const { kind, width } = useApp.getState().bridgeBrush;
    setBridgeDraft({ from: snapBridgeEnd(press.at, shiftHeld), to: snapBridgeEnd(at, shiftHeld), width, kind });
  }
  function finishBridge() {
    const press = bridgePress.current;
    bridgePress.current = null;
    if (!press) return;
    const draft = bridgeDraft;
    setBridgeDraft(null);
    if (!press.dragged) {
      const picked = bridgeAt(useApp.getState().state?.battle.bridges ?? [], press.at);
      useApp.setState({ selectedBridgeId: picked?.id ?? null });
      return;
    }
    // arrastou, mas a ponte ficou com menos de 1 casa: avisa em vez de não fazer nada
    if (draft && bridgeLength(draft) < 1) return void toast({ kind: "error", text: t("bridge.tooShort") });
    if (draft) void addBridge(draft).then((result) => result.ok && result.ids?.[0] && useApp.setState({ selectedBridgeId: result.ids[0] }));
  }
  // Escada (mestre, docs/design/escadas.md). Escada com caminho: clique no pé, em cada virada e duas vezes (ou Enter)
  // no topo; Backspace tira o último ponto, Esc cancela. Caracol e de mão: arrastar. Clique sem arrastar escolhe a
  // escada sob o ponteiro (na escolhida com caminho, clique num trecho acrescenta um ponto); Shift+clique começa uma
  // nova em cima de outra. Pontos na meia casa; com Shift, livres.
  const stairPress = useRef<{ at: LightPoint; dragged: boolean; shift: boolean; chosenId: string | null; repeat: boolean } | null>(null);
  /** Quando um clique escolheu uma escada (para o segundo clique de um duplo não acrescentar ponto nela). */
  const stairPickedAt = useRef<{ id: string; time: number } | null>(null);
  const [stairDrawing, setStairDrawing] = useState<LightPoint[] | null>(null);
  const stairDrawingRef = useRef<LightPoint[] | null>(null);
  stairDrawingRef.current = stairDrawing;
  const [stairHover, setStairHover] = useState<LightPoint | null>(null);
  const [stairDrag, setStairDrag] = useState<Omit<Stair, "id"> | null>(null);
  // Trocar de ferramenta ou de formato larga o desenho pela metade.
  useEffect(() => {
    setStairDrawing(null);
    setStairHover(null);
  }, [tool, stairShape]);
  const stairOf = (points: LightPoint[]): Omit<Stair, "id"> => {
    const { shape, material, width, exit } = useApp.getState().stairBrush;
    return { shape, points, width, material, exit };
  };
  /** Termina a escada clique a clique: curta demais vira aviso (nada é criado). */
  function commitStair(points: LightPoint[]) {
    setStairDrawing(null);
    setStairHover(null);
    const warning = stairSizeWarning("path", points);
    if (warning) return void toast({ kind: "error", text: warning });
    void addStair({ ...stairOf(points), shape: "path" }).then((result) => result.ok && result.ids?.[0] && useApp.setState({ selectedStairId: result.ids[0] }));
  }
  const commitStairRef = useRef(commitStair);
  commitStairRef.current = commitStair;
  // A escada escolhida quando o aperto começou e se é o segundo clique de um duplo (menos de meio segundo depois do
  // clique que a escolheu): acrescentar ponto só vale numa escada que já estava escolhida, fora desse segundo clique.
  function startStair(p: Point, shift: boolean) {
    const chosenId = useApp.getState().selectedStairId;
    const picked = stairPickedAt.current;
    const repeat = !!picked && picked.id === chosenId && performance.now() - picked.time < 500;
    stairPress.current = { at: toCells(p), dragged: false, shift, chosenId, repeat };
  }
  function moveStair(p: Point, shift: boolean) {
    const at = toCells(p);
    if (stairDrawingRef.current) setStairHover(snapBridgeEnd(at, shift));
    const press = stairPress.current;
    if (!press || stairDrawingRef.current || useApp.getState().stairBrush.shape === "path") return;
    if (!press.dragged && Math.hypot(at.x - press.at.x, at.y - press.at.y) < 0.3) return;
    press.dragged = true;
    const foot = snapBridgeEnd(press.at, shift);
    const brush = useApp.getState().stairBrush;
    // caracol: a borda fica no raio, na direção do arraste
    let top = brush.shape === "spiral" ? spiralEdge(foot, at, brush.width) : snapBridgeEnd(at, shift);
    const span = Math.hypot(top.x - foot.x, top.y - foot.y);
    const longest = LIMITS.ladderLength.max;
    if (useApp.getState().stairBrush.shape === "ladder" && span > longest) {
      // a escada de mão vai até 4 casas: o topo para ali, na direção do mouse
      const cent = (value: number) => Math.floor(value * 100) / 100;
      top = { x: foot.x + cent(((top.x - foot.x) / span) * longest), y: foot.y + cent(((top.y - foot.y) / span) * longest) };
    }
    setStairDrag(stairOf([foot, top]));
  }
  function finishStair() {
    const press = stairPress.current;
    stairPress.current = null;
    if (!press) return;
    const drag = stairDrag;
    setStairDrag(null);
    const at = snapBridgeEnd(press.at, press.shift);
    const drawing = stairDrawingRef.current;
    if (drawing) {
      // Clique de novo no último ponto (dois cliques): termina; senão, mais uma virada (no limite, termina ali).
      const last = drawing[drawing.length - 1];
      if (last.x === at.x && last.y === at.y) return commitStair(drawing);
      const next = [...drawing, at];
      if (next.length >= LIMITS.stairPoints) return commitStair(next);
      return setStairDrawing(next);
    }
    if (press.dragged && drag) {
      const warning = stairSizeWarning(drag.shape, drag.points);
      if (warning) return void toast({ kind: "error", text: warning });
      void addStair(drag).then((result) => result.ok && result.ids?.[0] && useApp.setState({ selectedStairId: result.ids[0] }));
      return;
    }
    const { state: current, selectedStairId: chosenId } = useApp.getState();
    const stairs = current?.battle.stairs ?? [];
    const chosen = stairs.find((stair) => stair.id === chosenId) ?? null;
    if (!press.shift) {
      if (chosen && chosen.shape === "path" && chosen.id === press.chosenId && !press.repeat) {
        const points = insertStairPoint(chosen.points, chosen.width, at, LIMITS.stairPoints);
        if (points) return void updateStair(chosen, { points });
      }
      const picked = stairAt(stairs, press.at);
      if (picked) {
        stairPickedAt.current = { id: picked.id, time: performance.now() };
        return useApp.setState({ selectedStairId: picked.id });
      }
      if (chosen) return useApp.setState({ selectedStairId: null });
    }
    if (useApp.getState().stairBrush.shape !== "path") return;
    useApp.setState({ selectedStairId: null });
    setStairDrawing([at]);
    setStairHover(at);
  }
  /** Teclas do desenho clique a clique: Enter termina, Esc cancela, Backspace tira o último ponto. */
  const stairKeyRef = useRef((key: string): boolean => {
    const drawing = stairDrawingRef.current;
    if (!drawing) return false;
    if (key === "Enter") commitStairRef.current(drawing);
    else if (key === "Escape") {
      setStairDrawing(null);
      setStairHover(null);
    } else if (key === "Backspace") setStairDrawing(drawing.length > 1 ? drawing.slice(0, -1) : null);
    else return false;
    return true;
  });
  // guardada entre redesenhos: o chão refaz o rascunho na placa só quando ele muda de fato (B-12)
  const stairDraft: Omit<Stair, "id"> | null = useMemo(
    () =>
      stairDrawing
        ? stairOf(
            stairHover && !stairDrawing.some((point) => point.x === stairHover.x && point.y === stairHover.y) ? [...stairDrawing, stairHover] : stairDrawing,
          )
        : stairDrag,
    // stairOf lê o pincel da escada no estado do app; trocar o formato larga o desenho (efeito acima)
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [stairDrawing, stairHover, stairDrag],
  );
  const snapFloor = (at: LightPoint, half: boolean): LightPoint =>
    half ? { x: Math.round(at.x * 2) / 2, y: Math.round(at.y * 2) / 2 } : { x: Math.round(at.x), y: Math.round(at.y) };
  function floorBrushAt(p: Point) {
    const cursor = floorCursor.current;
    if (cursor) {
      cursor.position(p);
      cursor.visible(true);
      cursor.getLayer()?.batchDraw();
    }
    const draft = floorRef.current;
    if (!draft) return;
    const brush = useApp.getState().floorBrush;
    const { x, y } = toCells(p);
    const points = strokePointsTo(draft.points, x, y, brush.radius, 0.1);
    if (points.length === 0) return;
    draft.points.push(...points);
    paintFloor(
      draft.local,
      floorStrokeOf(brush, { kind: "brush", radius: brush.radius, points }),
      [],
      "stone",
      state.battle.map.frame,
      useApp.getState().terrain,
    );
    useApp.setState({ floorPreview: { ...draft.local } });
  }
  /** Contorno do lugar fechado sob o mouse (refeito só quando o mouse anda meia casa). */
  function floorHoverAt(p: Point) {
    const at = toCells(p);
    const key = `${Math.floor(at.x * 2)},${Math.floor(at.y * 2)}`;
    if (floorHover?.key === key) return;
    const room = floorRoomAt(state.battle.walls, at, state.battle.map.wallStyle ?? "stone");
    setFloorHover({ key, outlines: room ? [room.outer, ...room.holes] : [] });
  }
  function startFloor(p: Point) {
    const brush = useApp.getState().floorBrush;
    if (brush.mode === "room") {
      void paintFloorStroke(floorStrokeOf(brush, { kind: "room", at: toCells(p) }));
      return;
    }
    if (brush.mode === "rect") {
      const corner = snapFloor(toCells(p), shiftHeld);
      setFloorRect({ from: corner, to: corner });
      return;
    }
    floorRef.current = { points: [], local: { ...useApp.getState().floors } };
    floorBrushAt(p);
  }
  function moveFloor(p: Point) {
    const mode = useApp.getState().floorBrush.mode;
    if (mode === "room") return floorHoverAt(p);
    if (mode === "rect") {
      if (floorRect) setFloorRect({ from: floorRect.from, to: snapFloor(toCells(p), shiftHeld) });
      return;
    }
    floorBrushAt(p);
  }
  function finishFloor() {
    const brush = useApp.getState().floorBrush;
    if (floorRect) {
      const { from, to } = floorRect;
      setFloorRect(null);
      if (from.x !== to.x && from.y !== to.y) void paintFloorStroke(floorStrokeOf(brush, { kind: "rect", from, to }));
      return;
    }
    const draft = floorRef.current;
    floorRef.current = null;
    if (!draft || draft.points.length === 0) return;
    // A prévia fica até o servidor responder (o piso novo chega antes da resposta: sem piscar).
    strokeSent(
      "floor",
      paintFloorStroke(floorStrokeOf(brush, { kind: "brush", radius: brush.radius, points: draft.points })),
      () => useApp.setState({ floorPreview: null }),
      () => !!floorRef.current,
    );
  }

  // Correnteza (água animada, mestre): a linha vai no sentido em que a água corre. Clique a clique (cada clique põe
  // um ponto; duplo clique ou Enter termina, Esc cancela) ou arrastando (risca à mão e termina ao soltar). Começar
  // perto da ponta de uma linha continua essa linha. Na borracha de correnteza, apaga as linhas tocadas. As linhas
  // aparecem só com a ferramenta Terreno aberta.
  const currentRef = useRef<CurrentDraft | null>(null);
  const currentErasing = useRef(false);
  /** Linhas já apagadas nesta passada da borracha (o servidor ainda não respondeu: não apaga duas vezes). */
  const currentErased = useRef(new Set<string>());
  /** A linha da prévia (a ponta da linha continuada, os pontos e, entre cliques, até o ponteiro). */
  const [currentDraft, setCurrentDraft] = useState<number[] | null>(null);
  const cellsOf = (p: Point): LightPoint => ({ x: (p.x - grid.offsetX) / grid.cellPx, y: (p.y - grid.offsetY) / grid.cellPx });
  function showCurrentDraft(hover: LightPoint | null) {
    const draft = currentRef.current;
    if (!draft) return setCurrentDraft(null);
    const line = [...(draft.anchor ?? []), ...draft.points];
    if (hover && !draft.pressed) line.push(hover.x, hover.y);
    setCurrentDraft(line.length >= 4 ? line : null);
  }
  /** O último ponto da linha sendo traçada (ou a ponta da linha continuada). */
  function lastCurrentPoint(draft: CurrentDraft): LightPoint | null {
    const { points, anchor } = draft;
    if (points.length >= 2) return { x: points[points.length - 2], y: points[points.length - 1] };
    return anchor ? { x: anchor[0], y: anchor[1] } : null;
  }
  function pushCurrentPoint(draft: CurrentDraft, at: LightPoint) {
    const last = lastCurrentPoint(draft);
    if (last && Math.hypot(at.x - last.x, at.y - last.y) < CURRENT_STEP) return;
    draft.points.push(at.x, at.y);
  }
  function currentAt(p: Point) {
    const at = cellsOf(p);
    if (currentErasing.current) {
      const touched = currentsNear(useApp.getState().state?.battle.currents ?? [], at.x, at.y, CURRENT_ERASER).filter(
        (current) => !currentErased.current.has(current.id),
      );
      for (const current of touched) currentErased.current.add(current.id);
      if (touched.length > 0) void removeCurrents(touched);
      return;
    }
    const draft = currentRef.current;
    if (!draft) return;
    if (draft.pressed) {
      // Arrastando: risca à mão (a partir de um passo de distância do aperto, para um clique trêmulo não virar traço).
      if (!draft.dragged && Math.hypot(at.x - draft.pressAt.x, at.y - draft.pressAt.y) < CURRENT_STEP) return;
      draft.dragged = true;
      pushCurrentPoint(draft, at);
    }
    showCurrentDraft(at);
  }
  function startCurrent(p: Point, erasing: boolean) {
    currentErasing.current = erasing;
    currentErased.current.clear();
    if (erasing) return currentAt(p);
    const at = cellsOf(p);
    const draft = currentRef.current;
    if (draft) {
      // Linha já aberta: este aperto é mais um clique (ou um trecho arrastado).
      Object.assign(draft, { pressed: true, dragged: false, startedNow: false, pressAt: at });
      return;
    }
    const currents = useApp.getState().state?.battle.currents ?? [];
    const near = currentEndNear(currents, at.x, at.y, CURRENT_CONTINUE);
    const line = near ? currents.find((current) => current.id === near.id) : undefined;
    if (near && line) {
      const anchor: [number, number] =
        near.end === "end" ? [line.points[line.points.length - 2], line.points[line.points.length - 1]] : [line.points[0], line.points[1]];
      currentRef.current = { points: [], anchor, continues: near, pressed: true, dragged: false, startedNow: true, pressAt: at };
    } else {
      currentRef.current = { points: [at.x, at.y], anchor: null, continues: null, pressed: true, dragged: false, startedNow: true, pressAt: at };
    }
    showCurrentDraft(null);
  }
  /** Soltou o botão: arrastou uma linha nova de uma vez, termina; clicou, põe o ponto e espera o próximo. */
  function finishCurrent() {
    currentErasing.current = false;
    const draft = currentRef.current;
    if (!draft?.pressed) return;
    draft.pressed = false;
    if (draft.dragged && draft.startedNow) return commitCurrent();
    if (!draft.dragged && !draft.startedNow) pushCurrentPoint(draft, draft.pressAt);
    showCurrentDraft(null);
  }
  /** Termina a linha (duplo clique, Enter, outra ferramenta): nova, ou emendada na linha continuada. */
  function commitCurrent() {
    const draft = currentRef.current;
    currentRef.current = null;
    setCurrentDraft(null);
    if (!draft) return;
    const line = draft.continues ? (useApp.getState().state?.battle.currents ?? []).find((current) => current.id === draft.continues?.id) : undefined;
    if (draft.continues && line) {
      if (draft.points.length >= 2)
        void updateCurrent(line, simplifyCurrent(extendCurrent(line.points, draft.continues.end, draft.points), LIMITS.currentNumbers));
      return;
    }
    if (draft.points.length >= 4) void addCurrent(simplifyCurrent(draft.points, LIMITS.currentNumbers));
  }
  function cancelCurrent() {
    currentRef.current = null;
    setCurrentDraft(null);
  }
  // Enter termina e Esc cancela a linha aberta (nos atalhos do mapa, antes do resto); trocar de ferramenta (ou de
  // pincel) termina o que já foi traçado.
  const commitCurrentRef = useRef(commitCurrent);
  commitCurrentRef.current = commitCurrent;
  useEffect(() => () => commitCurrentRef.current(), [tool, terrainBrush.terrain]);

  // Pincel de espalhar (ou de apagar objetos): as casas da passada aparecem de leve; ao soltar, vai tudo junto.
  const propBrushRef = useRef<Set<string> | null>(null);
  const [propDraft, setPropDraft] = useState<GridPos[] | null>(null);
  const propCells = (keys: Set<string>): GridPos[] => [...keys].map((key) => ({ col: Number(key.split(",")[0]), row: Number(key.split(",")[1]) }));
  function propBrushAt(cell: GridPos) {
    const seen = propBrushRef.current;
    if (!seen) return;
    let grew = false;
    for (const brushed of brushCells(cell, useApp.getState().scatterSize, grid.grid)) {
      const k = `${brushed.col},${brushed.row}`;
      if (seen.has(k) || seen.size >= 4000) continue;
      seen.add(k);
      grew = true;
    }
    if (grew) setPropDraft(propCells(seen));
  }
  function finishPropBrush() {
    const seen = propBrushRef.current;
    propBrushRef.current = null;
    if (!seen || seen.size === 0) return;
    const { propMode, scatterSet, scatterDensity } = useApp.getState();
    const all = state.battle.props;
    let sent: Promise<unknown>;
    if (propMode === "erase") {
      // O objeto está no hex (ou quadrado) em que cai o ponto dele.
      const geometry = geometryOf(grid.grid);
      const hit = all.filter((p) => {
        const cell = geometry.cellAt({ x: p.col, y: p.row });
        return seen.has(`${cell.col},${cell.row}`);
      });
      sent = hit.length ? removeProps(hit) : Promise.resolve();
    } else {
      // Até o limite da cena; passou, avisa.
      const room = LIMITS.props - all.length;
      const items = scatter(scatterSet, seen, scatterDensity, all, Math.random, grid.grid, state.battle.walls, state.battle.map.frame).slice(
        0,
        Math.max(0, room),
      );
      if (room <= 0) toast({ kind: "error", text: t("props.limit", { n: LIMITS.props }) });
      // A pincelada toda fora da moldura não põe nada: diz por quê.
      const { frame } = state.battle.map;
      if (frame && !propCells(seen).some((cell) => cellsInsideFrame(frame, [cell]))) toast({ kind: "error", text: localizeServer("Fora da moldura.") });
      sent = items.length ? addProps(items) : Promise.resolve();
    }
    // A prévia fica até o servidor responder (sem piscar).
    void sent.then(() => setPropDraft(null));
  }

  /** "Revelar o mapa": todas as casas da imagem ou, sem imagem (B-84), da moldura ou do que está construído. */
  function revealMap() {
    const area =
      image && layout
        ? { x: 0, y: 0, width: layout.bounds.width, height: layout.bounds.height }
        : fitFrame
          ? frameContent(fitFrame, grid)
          : sceneContent(placedContent(), grid);
    if (!area) return;
    const corner = { x: area.x + area.width, y: area.y + area.height };
    if (isHex(grid) && grid.grid) {
      // Hex: os hexes com o centro na área, mais uma casa em volta (as bordas cortadas também aparecem).
      const start = toCellUnits(area, grid);
      const end = toCellUnits(corner, grid);
      const cells = cellsWithCenterIn({ x: start.x - 1, y: start.y - 1 }, { x: end.x + 1, y: end.y + 1 }, grid.grid);
      return void sendFog({ reveal: true, rects: cellsToRects(cells) });
    }
    void sendFog({ reveal: true, rects: [rectBetween(cellAt(area, grid), cellAt({ x: corner.x - 0.01, y: corner.y - 0.01 }, grid))] });
  }

  // Seleção múltipla (B-86): só com a ferramenta Mover, no computador e fora da visão só de olhar.
  const grouping = tool === "move" && !compact && !readOnly && !clickTaken && !gathering;
  /** Aperto com a tecla do grupo (Ctrl; Cmd no Mac), sem os outros gestos: Shift é a régua e Alt, o ping. */
  const groupPress = (event: MouseEvent) => grouping && event.button === 0 && !event.shiftKey && !event.altKey && isGroupModifier(event, IS_MAC);

  function clickToken(id: string, event: MouseEvent | TouchEvent) {
    // O clique era do conjunto (o retângulo ou o lugar dele), não do token que está embaixo.
    if (lasso.current.dragged || clickTakenRef.current) return;
    if (useApp.getState().aiming) return toggleAimTarget(id, LIMITS.attackTargets);
    const mouse = "button" in event ? event : null;
    // Botão do meio e Alt + clique são ping, e o direito (no Mac, também Ctrl + clique) abre o menu: não desfazem o grupo.
    if (mouse && (mouse.button !== 0 || mouse.altKey || (IS_MAC && mouse.ctrlKey)) && useApp.getState().groupIds.length) return;
    if (mouse && groupPress(mouse)) {
      // Quem não pode entrar (o jogador num token que não é dele) não muda nem avisa nada.
      if (toggleGroup(id)) bringPanel("selected");
      return;
    }
    select(id);
    bringPanel("selected");
  }
  function openToken(id: string, event: MouseEvent) {
    if (clickTakenRef.current) return;
    // Dois Ctrl + cliques seguidos põem e tiram do grupo, sem abrir a ficha.
    if (!groupPress(event)) openSheet(id);
  }
  // Os tokens ficam em `memo`: o que eles chamam lê sempre o desenho mais novo do mapa.
  const tokenActions = useRef({ clickToken, openToken });
  tokenActions.current = { clickToken, openToken };

  // Laço (Ctrl + arrastar o fundo): o gesto vive em `lasso.ts`; aqui, o que o palco faz enquanto isso.
  const lassoShape = useRef<Konva.Rect>(null);
  const lasso = useRef<{ cancel: (() => void) | null; dragged: boolean; pressed: boolean }>({ cancel: null, dragged: false, pressed: false });
  const canPan = tool === "move" && !shiftHeld && !clickTaken;
  const canPanRef = useRef(canPan);
  canPanRef.current = canPan;
  const clickTakenRef = useRef(clickTaken);
  clickTakenRef.current = clickTaken;
  function startMapLasso(event: PointerEvent, onSelect: (rect: LassoRect) => void) {
    const stage = stageRef.current;
    const shape = lassoShape.current;
    if (!stage || !shape) return;
    lasso.current.cancel?.();
    lasso.current.pressed = true;
    // Antes do `mousedown` do Konva: a visão não vem junto.
    stage.draggable(false);
    lasso.current.cancel = startLasso({
      stage,
      shape,
      event,
      onDrag: () => (lasso.current.dragged = true),
      onSelect,
      onEnd: () => {
        lasso.current.cancel = null;
        stage.draggable(canPanRef.current);
      },
    });
  }
  function groupInRect(rect: LassoRect) {
    const current = useApp.getState().state;
    if (!current) return;
    const onMap = [...current.battle.mobs, ...current.battle.npcs, ...current.allies];
    if (addGroup(tokensInRect(onMap, current.battle.map, rect))) bringPanel("selected");
  }
  // Ferramenta trocada, outra cena ou o mapa saindo: o laço pela metade é largado.
  useEffect(() => () => lasso.current.cancel?.(), [tool, state.sceneId, compact, readOnly]);

  /** Clique numa parede ou porta: depende da ferramenta (abrir a porta, escolher, apagar). */
  function onWallClick(w: Wall) {
    // Laço que começou e acabou em cima dela não é clique.
    if (lasso.current.dragged || kitStep || zoneOpen) return;
    // Janela: o mestre escolhe (Paredes › Janela) ou abre e fecha a persiana com um clique (Mover).
    if (w.window) {
      if (!gm) return;
      if (tool === "walls" && wallMode === "window") return useApp.setState({ selectedDoorId: w.id });
      if (tool === "move") void act("window:set", { id: w.id, closed: !w.window.closed });
      return;
    }
    if (!w.door) return;
    if (tool === "walls" && wallMode === "door") return useApp.setState({ selectedDoorId: w.id });
    // O jogador fica sabendo por que não abre (B-84).
    if (tool === "move" && !gm && w.door.locked) return toast({ kind: "info", text: t("walls.lockedHint") });
    if (tool === "move") void act("door:set", { id: w.id, open: !w.door.open });
  }

  // Ref espelha a régua para os handlers de mouse não dependerem do último render.
  const rulerRef = useRef<Ruler | null>(null);
  function updateRuler(next: Ruler | null) {
    const prev = rulerRef.current;
    if (!next && !prev) return;
    const changed = !next || !prev || !sameCell(prev.from, next.from) || !sameCell(prev.to, next.to);
    if (!changed) return;
    rulerRef.current = next;
    setMyRuler(next);
    socket.emit("ruler:update", next);
    // Tutorial (B-34): medir de uma casa a outra conta como "usou a régua".
    if (next && !sameCell(next.from, next.to)) tourSignal("ruler");
  }

  // Área de magia: fica no mapa depois de soltar o mouse, até trocar de ferramenta ou apertar Esc.
  const areaRef = useRef<Area | null>(null);
  const sentSpell = useRef<string | null>(null);
  const areaDragging = useRef(false);
  function updateArea(next: Area | null) {
    const prev = areaRef.current;
    if (!next && !prev) return;
    const spell = useApp.getState().areaSpell;
    if (next && prev && spell === sentSpell.current && JSON.stringify(next) === JSON.stringify(prev)) return;
    sentSpell.current = spell;
    areaRef.current = next;
    useApp.setState({ markedArea: next });
    socket.emit("area:update", next, spell ?? undefined);
  }

  useEffect(() => {
    if (tool !== "area") {
      updateArea(null);
      useAreaAim.setState({ at: null });
    }
    // a peça que ia ser posta some ao trocar de ferramenta (volta ao passar o mouse de novo)
    usePlaceAim.setState({ at: null });
  }, [tool]);

  // O mapa saiu da tela (saiu da mesa, trocou de layout): a área sai junto, para o dano não usar uma que não se vê.
  useEffect(() => () => useApp.setState({ markedArea: null }), []);

  /** Q/E e Shift + roda (ferramenta Área): giram a prévia e a área posta, de 15 em 15°. */
  function turnArea(steps: number) {
    useAreaAim.setState((aim) => ({ angle: aim.angle + steps * AREA_TURN }));
    const placed = areaRef.current;
    if (placed && !areaDragging.current) updateArea({ ...placed, angle: placed.angle + steps * AREA_TURN });
  }
  const turnAreaRef = useRef(turnArea);
  turnAreaRef.current = turnArea;

  // Trocar forma ou tamanho atualiza a área que já está no mapa.
  useEffect(() => {
    const a = areaRef.current;
    if (a) updateArea({ ...a, kind: areaKind, feet: areaFeet });
  }, [areaKind, areaFeet, areaSpell]);

  useEffect(() => {
    // Com uma janela ou lista aberta (*Fixar como efeito*), o Esc é dela: a área fica (B-84).
    const esc = (e: KeyboardEvent) => escapesMap(e) && updateArea(null);
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, []);

  // Fechar ou recarregar a mesa com a janela do log aberta: a pessoa continua conectada e o servidor não limpa.
  useEffect(() => {
    const clearDrawings = () => {
      updateRuler(null);
      updateArea(null);
    };
    window.addEventListener("pagehide", clearDrawings);
    return () => window.removeEventListener("pagehide", clearDrawings);
  }, []);

  /** Direção da origem até o ponteiro, em passos de 1° (evita mandar mudança mínima a cada pixel). */
  function angleTo(a: Area, p: Point): number {
    const o = { x: grid.offsetX + a.origin.col * grid.cellPx, y: grid.offsetY + a.origin.row * grid.cellPx };
    if (Math.hypot(p.x - o.x, p.y - o.y) < grid.cellPx / 4) return a.angle;
    const step = Math.PI / 180;
    return Math.round(Math.atan2(p.y - o.y, p.x - o.x) / step) * step;
  }

  // Eventos de ponteiro: valem para mouse, dedo e caneta (E23).
  function onMouseDown(e: Konva.KonvaEventObject<PointerEvent>) {
    // Botão do meio = ping (sem abrir a rolagem automática do navegador).
    if (e.evt.button === 1) {
      e.evt.preventDefault();
      stageRef.current?.setPointersPositions(e.evt);
      const at = worldPointer();
      if (at) sendPing(at);
      return;
    }
    if (e.evt.button !== 0 || pinch.current) return;
    lasso.current.pressed = false;
    lasso.current.dragged = false;
    // Clique sem mover o mouse antes: garante que o Konva saiba onde está o ponteiro.
    stageRef.current?.setPointersPositions(e.evt);
    const p = worldPointer();
    // No celular não tem "passar o mouse": tocar no efeito mostra o nome por um instante.
    if (p && e.evt.pointerType === "touch") showEffectTip(state.battle.effects, grid, p, true);
    if (!p) return;
    // A alça do efeito (B-60) arrasta sozinha; com Shift (prender na casa) a régua não começa junto.
    if (e.target.findAncestor(".effect-handle", true)) return;
    if (zoneOpen && stageRef.current) {
      // Este clique já foi usado: não abre a porta nem escolhe o token que está embaixo.
      lasso.current.pressed = lasso.current.dragged = true;
      return pressZone(stageRef.current, e.evt);
    }
    if (arrival || taking) {
      const cell = cellAt(p, grid);
      // Dedo: o primeiro toque mostra a casa; tocar de novo nela confirma.
      if (e.evt.pointerType === "touch" && !sameCell(hoverCell, cell)) return setHoverCell(cell);
      // Este clique já foi usado: não abre a porta nem escolhe o token que está embaixo.
      lasso.current.pressed = lasso.current.dragged = true;
      return void (arrival ? placeArrival(cell) : finishTaking(cell));
    }
    if (kitStep === "area") return startMapLasso(e.evt, reviewKit);
    if (kitStep === "place") {
      const cell = cellAt(p, grid);
      const { at: aimed } = usePlaceAim.getState();
      usePlaceAim.setState({ at: p });
      // Dedo não tem "passar por cima": o primeiro toque mostra a silhueta; tocar de novo na mesma casa põe.
      if (e.evt.pointerType === "touch" && !(aimed && sameCell(cellAt(aimed, grid), cell))) return;
      // Este clique já foi usado: não abre a porta nem escolhe o token que está embaixo.
      lasso.current.pressed = lasso.current.dragged = true;
      void placeKitAt(cell);
      return;
    }
    if (gathering) {
      void gatherParty(cellAt(p, grid)).then((gathered) => gathered && useApp.setState({ gathering: false }));
      return;
    }
    if (placing && placingNext) {
      const cell = cellAt(p, grid);
      // Dedo não tem "passar por cima": o primeiro toque mostra a casa (e a régua); tocar de novo nela confirma.
      if (e.evt.pointerType === "touch" && !sameCell(hoverCell, cell)) {
        setHoverCell(cell);
        return;
      }
      const rest = placing.ids.filter((id) => id !== placingNext.id);
      void act("token:move", { id: placingNext.id, pos: placeFor(placingNext, cell, allCombatants(state), state.battle) }).then((r) => {
        if (r.ok) setPlacing(rest.length ? { ...placing, ids: rest } : null);
      });
      return;
    }
    // Todos já estão no mapa (ex.: arrastados da lista): a colocação acabou.
    if (placing) setPlacing(null);
    pinged.current = false;
    if (e.evt.altKey) return sendPing(p);
    if (tool === "ping") {
      // Só pela ferramenta (não no Alt+clique): o mestre escolhe levar a visão de todos.
      sendPing(p, gm && useApp.getState().pingLook);
      setTool("move");
      return;
    }
    // Ctrl + arrastar o fundo (B-86); no token, quem trata é o clique dele. Com a mira ligada, o fundo é dela.
    if (e.evt.pointerType !== "touch" && groupPress(e.evt) && !useApp.getState().aiming && !e.target.findAncestor(".token", true))
      return startMapLasso(e.evt, groupInRect);
    if (eraseMode) {
      eraserRef.current = {
        kind: tool === "walls" || tool === "torches" ? tool : "draw",
        pending: [],
        sent: false,
        timer: null,
        before: tool === "walls" ? state.battle.walls : tool === "torches" ? state.battle.torches : state.battle.drawings,
        torches: state.battle.torches,
        acts: [],
      };
      setEraserAt(p);
      eraseTo(p);
      return;
    }
    if (tool === "chests") {
      // Clicou num baú: abre o editor (no próprio baú). Na casa vazia, põe um e já abre o editor.
      if (e.target.name() === "map-chest") return;
      const cell = cellAt(p, grid);
      void addChest(cell.col, cell.row, useApp.getState().chestStyle).then(
        (r) => r.ok && r.ids?.[0] && useApp.setState({ editingChestId: r.ids[0], newChestId: r.ids[0] }),
      );
      return;
    }
    if (tool === "props" && gm && useApp.getState().propMode !== "place") {
      // Espalhar ou apagar com o pincel: junta as casas da passada; ao soltar, vai tudo de uma vez.
      propBrushRef.current = new Set();
      propBrushAt(cellAt(p, grid));
      return;
    }
    if (tool === "props" && gm) {
      // Clicou num objeto (ou nas alças dele): escolher, arrastar ou mudar tamanho e giro.
      if (e.target.name() === "map-prop" || e.target.findAncestor("Transformer")) return;
      // Com um escolhido, o clique no vazio só tira a escolha; senão, põe o objeto do catálogo (Shift: no centro da casa).
      if (useApp.getState().selectedPropId) return void useApp.setState({ selectedPropId: null });
      const spot = propSpot(p.x, p.y, grid, e.evt.shiftKey);
      // a variação que a prévia mostrava; o próximo vem com outra
      const propKind = useApp.getState().propKind;
      void addProp({ kind: propKind, ...spot, size: PROP_DEFAULTS[propKind].size, rotation: 0, seed: usePlaceAim.getState().propSeed });
      nextPropSeed();
      return;
    }
    if (tool === "torches") {
      // Clicou numa tocha: é para arrastar, não para pôr outra em cima.
      if (e.target.name() === "map-torch") return;
      void placeTorch((p.x - grid.offsetX) / grid.cellPx, (p.y - grid.offsetY) / grid.cellPx, torchStyle, state.battle.walls);
      return;
    }
    if (restyleMode) {
      restyleRef.current = new Set();
      restyleAt(p);
      return;
    }
    if (tool === "walls") {
      const magnet = !(e.evt.ctrlKey || e.evt.metaKey);
      const c = wallEndAt(p, magnet);
      wallRef.current = { from: c, to: c, magnet, point: wallPointAt(p, grid, false) };
      setWallDraft(wallRef.current);
      return;
    }
    if (tool === "fog") {
      if (!state.battle.fog.enabled) return;
      const cell = cellAt(p, grid);
      // Cômodo: um clique revela (ou cobre) até as paredes; o servidor faz a conta.
      if (fogShape === "room") return void act("fog:room", { cell, reveal: fogReveal });
      fogRef.current = { draft: { reveal: fogReveal, rects: [] }, start: cell, seen: new Set() };
      fogAt(cell);
      return;
    }
    if (tool === "relief" && gm) {
      reliefRef.current = { points: [], local: { ...useApp.getState().relief } };
      reliefAt(p);
      return;
    }
    if (tool === "floor" && gm) {
      startFloor(p);
      return;
    }
    if (tool === "bridge" && gm) {
      // A alça da ponte escolhida é arrastada por ela mesma (Konva).
      if (e.target.name() === "bridge-handle") return;
      startBridge(p);
      return;
    }
    if (tool === "ship" && gm) {
      // A alça de giro do navio escolhido é arrastada por ela mesma (Konva).
      if (e.target.name() === "ship-handle") return;
      pressShip(toCells(p));
      return;
    }
    if (tool === "house" && gm) {
      // A alça de giro da casa escolhida é arrastada por ela mesma (Konva).
      if (e.target.name() === "house-handle") return;
      pressHouse(toCells(p));
      return;
    }
    if (tool === "stair" && gm) {
      // A alça da escada escolhida é arrastada por ela mesma (Konva).
      if (e.target.name() === "stair-handle") return;
      startStair(p, e.evt.shiftKey);
      return;
    }
    if (tool === "terrain" && gm) {
      const mode = useApp.getState().terrainBrush.terrain;
      if (mode === "current" || mode === "currentErase") return startCurrent(p, mode === "currentErase");
      if (useApp.getState().terrainBrush.shape === "rect" && rectAllowed(mode)) {
        const corner = snapFloor(toCells(p), shiftHeld);
        setTerrainRect({ from: corner, to: corner, base: { ...useApp.getState().terrain }, floors: terrainFloors(mode) });
        return;
      }
      terrainRef.current = { points: [], local: { ...useApp.getState().terrain }, memory: new Map(), floors: terrainFloors(mode) };
      terrainAt(p);
      return;
    }
    if (tool === "paint" && gm) {
      paintRef.current = new Set();
      paintAt(cellAt(p, grid));
      return;
    }
    if (tool === "draw") {
      strokeRef.current = myDrawMode === "free" ? [p.x, p.y] : [p.x, p.y, p.x, p.y];
      setStroke(strokeRef.current);
      return;
    }
    if (tool === "calibrate") {
      calibStart.current = p;
      useApp.setState({ calibRect: { x: p.x, y: p.y, width: 0, height: 0 } });
    } else if (tool === "area") {
      // com a mira ligada, o clique num token só mira: a área já posta fica onde está
      if (useApp.getState().aiming && e.target.findAncestor(".token", true)) return;
      areaDragging.current = true;
      // põe o que a prévia mostrava: do token escolhido para o mouse, ou no mouse com o ângulo do Q/E
      updateArea(aimedArea(areaKind, areaFeet, p, useAreaAim.getState().angle, aimCaster(selectedId, state), grid, e.evt.shiftKey));
    } else if (rulerMode) {
      const cell = cellAt(p, grid);
      updateRuler({ from: cell, to: cell });
    }
  }

  function onMouseMove(e?: Konva.KonvaEventObject<PointerEvent>) {
    if (pinch.current) return;
    const p = worldPointer();
    if (!p) return;
    lastPoint.current = p;
    // Onde a peça vai cair (B-12): a prévia do objeto, do baú e da tocha seguem o mouse (estado próprio, sem redesenhar o mapa)
    if (gm && (kitStep === "place" || tool === "chests" || tool === "torches" || (tool === "props" && useApp.getState().propMode === "place")))
      usePlaceAim.setState({ at: p, shift: e?.evt.shiftKey ?? false });
    // Nome do efeito sob o mouse (o mapa não fica com texto escrito); com o dedo, some sozinho.
    showEffectTip(state.battle.effects, grid, p, e?.evt.pointerType === "touch");
    if (eraseMode) {
      setEraserAt(p);
      eraseTo(p);
      return;
    }
    if (fogRef.current) {
      fogAt(cellAt(p, grid));
      return;
    }
    if (restyleMode) {
      setEraserAt(p);
      restyleAt(p);
      return;
    }
    if (tool === "terrain") {
      if (currentRef.current || currentErasing.current) currentAt(p);
      else if (terrainRect) terrainRectTo(p);
      else terrainAt(p);
      return;
    }
    if (tool === "relief") {
      reliefAt(p);
      return;
    }
    if (tool === "floor") {
      moveFloor(p);
      return;
    }
    if (tool === "bridge") {
      moveBridge(p);
      return;
    }
    if (tool === "ship") {
      if (gm) moveShip(toCells(p), e?.evt.shiftKey ?? shiftHeld);
      return;
    }
    if (tool === "house") {
      if (gm) moveHouse(toCells(p), e?.evt.shiftKey ?? shiftHeld);
      return;
    }
    if (tool === "stair") {
      moveStair(p, e?.evt.shiftKey ?? shiftHeld);
      return;
    }
    if (tool === "paint" || (tool === "props" && useApp.getState().propMode !== "place")) {
      const cell = cellAt(p, grid);
      setPaintHover((h) => (h && sameCell(h, cell) ? h : cell));
      if (tool === "paint") paintAt(cell);
      else propBrushAt(cell);
      return;
    }
    if (wallRef.current) {
      const magnet = !(e?.evt.ctrlKey || e?.evt.metaKey);
      const to = wallEndAt(p, magnet);
      if (!sameCell(to, wallRef.current.to) || magnet !== wallRef.current.magnet) {
        wallRef.current = { ...wallRef.current, to, magnet };
        setWallDraft(wallRef.current);
      }
      return;
    }
    if (strokeRef.current) {
      const s = strokeRef.current;
      if (myDrawMode !== "free") strokeRef.current = [s[0], s[1], p.x, p.y];
      // Ponto novo só depois de andar um pouco (na tela), para o traço não ficar pesado.
      else if (Math.hypot(p.x - s[s.length - 2], p.y - s[s.length - 1]) > 3 / view.scale && s.length < LIMITS.drawingNumbers - 2)
        strokeRef.current = [...s, p.x, p.y];
      else return;
      setStroke(strokeRef.current);
      return;
    }
    if (placing || arrival || taking) {
      const cell = cellAt(p, grid);
      setHoverCell((h) => (sameCell(h, cell) ? h : cell));
      return;
    }
    // prévia da área seguindo o mouse (só de quem mira; não vai para o servidor)
    if (tool === "area" && !areaDragging.current) useAreaAim.setState({ at: p });
    if (tool === "calibrate" && calibStart.current) {
      const s = calibStart.current;
      useApp.setState({
        calibRect: { x: Math.min(s.x, p.x), y: Math.min(s.y, p.y), width: Math.abs(p.x - s.x), height: Math.abs(p.y - s.y) },
      });
    } else if (tool === "area" && areaDragging.current && areaRef.current) {
      const a = areaRef.current;
      // Esfera e cilindro: arrastar move o centro; as outras formas giram em volta da origem.
      const round = a.kind === "sphere" || a.kind === "cylinder";
      const next = round ? { ...a, origin: areaOrigin(p, grid, e?.evt.shiftKey ?? shiftHeld) } : { ...a, angle: angleTo(a, p) };
      updateArea(next);
      // a próxima prévia começa no ângulo em que esta ficou
      if (!round) useAreaAim.setState({ angle: next.angle });
    } else if (rulerRef.current) {
      updateRuler({ from: rulerRef.current.from, to: cellAt(p, grid) });
    }
  }

  function onMouseUp() {
    finishErase();
    finishStroke();
    finishWall();
    finishFog();
    finishPaint();
    finishTerrain();
    finishRelief();
    finishFloor();
    finishBridge();
    releaseShip(shiftHeld);
    releaseHouse(shiftHeld);
    finishStair();
    finishPropBrush();
    finishRestyle();
    calibStart.current = null;
    areaDragging.current = false;
    updateRuler(null);
  }

  // Dois dedos: aproxima/afasta em volta do meio deles e arrasta a visão junto (E23).
  // Ouvido direto no elemento (antes do Konva): com a visão sendo arrastada, o Konva engole o toque.
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const move = (e: TouchEvent) => {
      const t = e.touches;
      const stage = stageRef.current;
      if (t.length !== 2 || !stage) return;
      e.preventDefault();
      if (stage.isDragging()) stage.stopDrag();
      // Segundo dedo no meio de uma régua ou área: a medição para.
      if (!pinch.current) {
        updateRuler(null);
        cancelShip();
        cancelHouse();
        areaDragging.current = false;
      }
      const box = el.getBoundingClientRect();
      const a = { x: t[0].clientX - box.left, y: t[0].clientY - box.top };
      const b = { x: t[1].clientX - box.left, y: t[1].clientY - box.top };
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      const center = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      const last = pinch.current;
      pinch.current = { dist, center };
      if (!last || last.dist === 0) return;
      setView((v) => {
        const scale = Math.max(MIN_SCALE, Math.min(MAX_SCALE, (v.scale * dist) / last.dist));
        const world = { x: (last.center.x - v.x) / v.scale, y: (last.center.y - v.y) / v.scale };
        return { scale, x: center.x - world.x * scale, y: center.y - world.y * scale };
      });
    };
    const end = (e: TouchEvent) => {
      if (e.touches.length < 2) pinch.current = null;
    };
    el.addEventListener("touchmove", move, { capture: true, passive: false });
    el.addEventListener("touchend", end, { capture: true });
    el.addEventListener("touchcancel", end, { capture: true });
    return () => {
      el.removeEventListener("touchmove", move, { capture: true });
      el.removeEventListener("touchend", end, { capture: true });
      el.removeEventListener("touchcancel", end, { capture: true });
    };
  }, []);

  function onDrop(e: ReactDragEvent<HTMLDivElement>) {
    const id = e.dataTransfer.getData(DRAG_MIME);
    const torch = e.dataTransfer.getData(TORCH_DRAG_MIME);
    const stage = stageRef.current;
    if ((!id && !torch) || !stage) return;
    e.preventDefault();
    stage.setPointersPositions(e.nativeEvent);
    const p = stage.getRelativePointerPosition();
    if (!p) return;
    // Desenho de tocha arrastado do seletor: fica exatamente onde foi solto.
    if (torch) return void placeTorch((p.x - grid.offsetX) / grid.cellPx, (p.y - grid.offsetY) / grid.cellPx, torch as MapTorchStyle, state.battle.walls);
    // Soltar da lista é "colocar": se a casa estiver ocupada, vai para a livre mais perto.
    const all = allCombatants(state);
    const c = all.find((o) => o.id === id);
    if (c) void act("token:move", { id, pos: placeFor(c, cellAt(p, grid), all, state.battle) });
  }

  // Aliados por cima (desenhados por último).
  const tokens = [...state.battle.mobs, ...state.battle.npcs, ...state.allies].filter((c) => c.pos);
  const grouped = new Set(groupIds);
  const tokenKey = tokenSpots(tokens);
  // Tokens que fazem sombra (docs/design/sombras.md): disco em casas, refeito só quando um token anda, muda de tamanho ou de altura.
  const tokenCasters = useMemo(
    () =>
      tokens.filter(castsGroundShadow).map((c) => {
        const center = tokenCenter(c, grid);
        return tokenCaster(c.id, { x: (center.x - grid.offsetX) / grid.cellPx, y: (center.y - grid.offsetY) / grid.cellPx }, center.span, c.size ?? "medium");
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- tokenKey resume onde os tokens estão
    [tokenKey, tokens.map((c) => `${c.size}${castsGroundShadow(c)}`).join("|"), grid],
  );
  // Token dentro de efeito com dano (B-59): a marca no token. Só refaz quando um token anda ou os efeitos mudam.
  const hazardByToken = useMemo(() => {
    const marks = new Map<string, MapEffect>();
    for (const c of tokens) {
      const effect = harmfulEffectOn(c, state.battle.effects, grid);
      if (effect) marks.set(c.id, effect);
    }
    return marks;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- tokenKey resume onde os tokens estão
  }, [tokenKey, tokens.map((c) => `${c.id}:${c.size ?? ""}`).join("|"), state.battle.effects, grid]);
  // Copas com token embaixo (meio transparentes e paradas): só refaz quando um token anda ou os objetos mudam.
  const fadedProps = useMemo(
    () => new Set(state.battle.props.filter((p) => p.above && propUnderToken(p, tokens, grid)).map((p) => p.id)),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- tokenKey resume onde os tokens estão
    [state.battle.props, tokenKey, grid],
  );
  // Luz (docs/design/luz.md): com o chão em WebGL, a luz da cena, as sombras e as tochas saem da placa de vídeo.
  const groundLit = WEBGL_GROUND && !groundFailed;
  const torchKey = tokens
    .filter((c) => c.torch)
    .map((c) => `${c.id}:${c.pos?.col},${c.pos?.row},${c.size}`)
    .join("|");
  // Só o arrasto de uma peça que dá luz (tocha ou token com tocha) muda a luz: arrastar outro token não redesenha o mapa.
  const lightIds = groundLit ? new Set([...state.battle.torches.map((torch) => torch.id), ...tokens.filter((c) => c.torch).map((c) => c.id)]) : null;
  const dragging = useTokenDrag((drag) =>
    drag.id !== null && lightIds && (lightIds.has(drag.id) || drag.followers.some((id) => lightIds.has(id))) ? drag : NO_DRAG,
  );
  const blockers = useMemo(() => lightBlockers(state.battle.walls), [state.battle.walls]);
  // casas de telhado que tapam a visão: seguram também a luz (os objetos só seguram a visão)
  const roofVolumes = useMemo(() => sightVolumes(state.battle.houses, []), [state.battle.houses]);
  // Telhado invisível (docs/design/paredes.md): cômodos com as paredes que este jogador tem (o mestre, todas).
  const roofs = useMemo(
    () => ({
      rooms: wallRooms(state.battle.walls, state.battle.map.wallStyle),
      windows: state.battle.walls
        .filter((w) => w.window && !w.window.closed)
        .map((w) => ({ x1: w.from.col, y1: w.from.row, x2: w.to.col, y2: w.to.row, seeThrough: false })),
    }),
    [state.battle.walls, state.battle.map.wallStyle],
  );
  // a moldura corta a luz da cena (só o tamanho: não refaz a luz à toa)
  const frameCols = state.battle.map.frame?.cols;
  const frameRows = state.battle.map.frame?.rows;
  const lightFrame = useMemo(() => (frameCols !== undefined && frameRows !== undefined ? { cols: frameCols, rows: frameRows } : null), [frameCols, frameRows]);
  // Cena fechada (B-32): o mapa acende como noite sem lua, qualquer que seja a hora do jogo.
  const { minutes: litMinutes, moon: litMoon } = litClock(weather);
  // Só na tela dele, e nunca na imagem exportada nem no telão.
  const closedSky = !!weather.indoor && !readOnly && !offscreen && !photoArea;
  // Pôr alguém no mapa também é montar a cena (B-71, caso 13).
  const building = (isBuildTool(tool) || !!placing || !!arrival || !!taking) && !readOnly && !offscreen && !photoArea;
  const lighting = useMemo<LightingInput | null>(
    () =>
      groundLit
        ? {
            blockers,
            volumes: roofVolumes,
            sources: lightSources(tokens, state.battle.torches, grid, dragging, blockers, roofVolumes),
            ...roofs,
            minutes: litMinutes,
            moon: litMoon,
            // O mestre nunca fica no breu (dá para trabalhar); quem vê como jogador (outra visão) vê o breu deles.
            floor: gm ? gmFloor(litMinutes, litMoon, building, closedSky) : null,
            frame: lightFrame,
          }
        : null,
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `torchKey` resume o que importa dos tokens
    [groundLit, blockers, roofVolumes, roofs, state.battle.torches, torchKey, litMinutes, litMoon, closedSky, gm, building, dragging, grid, lightFrame],
  );
  // Névoa pela placa (docs/design/nevoa.md): as casas que chegaram, quem vê e o que para a visão. Refeita só quando o que
  // se vê muda (o estado chega como objetos novos a cada envio: a chave é pelo conteúdo, como a da névoa de hoje).
  const fogState = state.battle.fog;
  const litTorches = state.battle.torches.filter((torch) => !torch.out);
  const fogKey =
    groundLit && fogState.enabled
      ? JSON.stringify([
          grid.grid ?? "square",
          fogState.vision,
          fogState.range,
          fogState.revealed,
          fogState.vision ? fogState.explored : 0,
          fogState.vision ? state.battle.sight : 0,
          state.allies.map((ally) => (ally.pos ? [ally.pos.col, ally.pos.row, ally.size ?? "", ally.darkvision ? 1 : 0, ally.torch ? 1 : 0] : 0)),
          // quem carrega tocha à vista e as tochas fixas: a luz além da visão
          tokens.filter((c) => c.torch && !c.hidden).map((c) => [c.pos?.col, c.pos?.row, c.size ?? ""]),
          litTorches.map((torch) => [torch.col, torch.row]),
          weather.light,
          state.battle.map.feetPerCell,
          gm,
        ])
      : "";
  const fogInput = useMemo<FogInput | null>(() => {
    if (!fogKey) return null;
    // a pincelada em andamento do mestre aparece na hora (antes de o servidor confirmar)
    const revealed: FogRows = Object.fromEntries(Object.entries(fogState.revealed).map(([row, runs]) => [row, [...runs]]));
    const cover: FogRows = {};
    for (const rect of fogDraft?.rects ?? []) paintRows(fogDraft?.reveal ? revealed : cover, rect, true);
    const scene: FogScene = {
      kind: grid.grid,
      feetPerCell: state.battle.map.feetPerCell,
      light: weather.light,
      range: fogState.range,
      vision: fogState.vision,
    };
    return {
      now: fogState.vision ? state.battle.sight : {},
      explored: fogState.vision ? fogState.explored : {},
      revealed,
      cover,
      viewers: fogViewers(state.allies, scene),
      ...fogLit(state.allies, tokens, litTorches, scene),
      blockers,
      volumes: sightVolumes(state.battle.houses, state.battle.props),
      kind: grid.grid,
      vision: fogState.vision,
      look: gm ? "mist" : "dark",
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- fogKey resume a névoa, a visão e quem vê
  }, [fogKey, fogDraft, blockers, state.battle.houses, state.battle.props]);
  // Clima vivendo no mapa (docs/design/clima.md): com o chão na placa, a placa desenha o clima; os cômodos (o telhado)
  // são os mesmos da luz, das paredes que este cliente tem.
  // Moldura da cena (docs/design/moldura.md): a placa desenha a mesa de fora e a moldura; sem a placa, o Konva.
  const sceneFrame = state.battle.map.frame;
  const sceneTable = state.battle.map.tableStyle ?? "wood";
  const frameInput = useMemo<FrameInput | null>(
    () => (groundLit && sceneFrame ? { frame: sceneFrame, tableStyle: sceneTable } : null),
    [groundLit, sceneFrame, sceneTable],
  );
  const weatherInput = useMemo<WeatherInput | null>(
    () =>
      groundLit && weather.kind
        ? {
            kind: weather.kind,
            intensity: weather.intensity,
            wind: weather.wind,
            startedAt: weather.startedAt,
            reduce: reduceFx,
            rooms: roofs.rooms,
          }
        : null,
    [groundLit, weather.kind, weather.intensity, weather.wind, weather.startedAt, reduceFx, roofs.rooms],
  );
  // Chuva, neve e afins escurecem com a luz da cena (sem sombra de parede); o que brilha sozinho não muda.
  const sceneLight = sceneLightAt(litMinutes, litMoon);
  // Poeira das dunas (docs/design/relevo.md, etapa 3): com clima de vento, para o lado do vento do clima.
  const dustLevel = duneDustLevel(weather);
  const dustDirection: 1 | -1 = weather.wind < 0 ? -1 : 1;
  const dust = useMemo(() => ({ level: dustLevel, direction: dustDirection }), [dustLevel, dustDirection]);
  const weatherDim = Math.min(
    1,
    Math.max(0.3, (sceneLight.ambient[0] + sceneLight.ambient[1] + sceneLight.ambient[2] + sceneLight.sun[0] + sceneLight.sun[1] + sceneLight.sun[2]) / 3),
  );
  const plateNumbers = repeatedNumbers(tokens);
  const wallStyle = state.battle.map.wallStyle ?? "stone";
  const doors = doorLayouts(state.battle.walls);
  // Paredes emendadas (docs/design/paredes.md): com a prévia de *Trocar desenho* já aplicada.
  const chainWalls = useMemo(
    () => (restyleIds ? state.battle.walls.map((w) => (restyleIds.has(w.id) ? { ...w, style: wallDrawStyle ?? wallStyle } : w)) : state.battle.walls),
    [state.battle.walls, restyleIds, wallDrawStyle, wallStyle],
  );
  // Grupo de mobs iguais: todos os tokens do grupo ficam marcados como na vez.
  const activeIds = new Set(currentGroup(state).map((c) => c.id));
  // Com a regra "movimento só na vez" ligada, o jogador só arrasta os seus na vez dele.
  // Cena já construída (gerada ou à mão): os avisos de "suba a imagem" e "aguardando o mestre" não valem mais (B-84).
  const groundBuilt = useApp((s) => Object.keys(s.terrain).length + Object.keys(s.floors).length > 0);
  const fieldBuilt = groundBuilt || state.battle.walls.length > 0 || state.battle.props.length > 0;
  const gridOnly = useSetupFlags((flags) => !!flags.gridOnly);
  const framed = !!state.battle.map.frame;
  const moveLocked = turnLocked(state, "moveOnTurn");
  const canMove = (c: CombatantView) => gm || (c.type === "ally" && c.ownerId === state.self.id && !moveLocked);
  // Por cima de todos: o token com o mouse em cima e, abaixo dele, o selecionado. Assim o nome
  // (que aparece em cima do token) nunca fica escondido atrás do vizinho (E26).
  const rank = (c: CombatantView) => (c.id === hoverId ? 2 : c.id === selectedId ? 1 : 0);
  tokens.sort((a, b) => rank(a) - rank(b));

  // Menu de contexto do token (L8): botão direito ou tocar e segurar.
  const closeMenu = useCallback(() => setMenu(null), []);
  const closeMapMenu = useCallback(() => setMapMenu(null), []);
  const markersClickable = tool === "move" && !clickTaken && !gathering;

  /** Menu do mapa no ponto da tela: acha o que está embaixo (marcador, porta, baú, tocha, objeto ou chão). */
  function openMapMenu(clientX: number, clientY: number, target: Konva.Node) {
    const stage = stageRef.current;
    if (!stage) return;
    const box = stage.container().getBoundingClientRect();
    const world = stage
      .getAbsoluteTransform()
      .copy()
      .invert()
      .point({ x: clientX - box.left, y: clientY - box.top });
    const point = toCellUnits(world, grid);
    setMenu(null);
    // com o menu aberto, o mouse não sai do marcador: a dica ficaria presa
    useMarkers.setState({ hoverId: null });
    useZoneTool.setState({ hoverId: null });
    const marker = gm && target.name() === MARKER_NODE ? state.battle.markers.find(({ id }) => id === target.id()) : undefined;
    const thing: MapThing = marker ? { kind: "marker", marker } : pickMapThing(state.battle, point, grid.grid, gm);
    setMapMenu({ thing, point, world, x: clientX, y: clientY });
  }
  function cancelFloorPress() {
    if (!floorPress.current) return;
    window.clearTimeout(floorPress.current.timer);
    floorPress.current = null;
  }
  /** Mexeu o dedo, ou pôs o segundo: não é segurar. */
  function cancelFloorPressIfMoved(touches: TouchList) {
    const press = floorPress.current;
    const touch = touches[0];
    if (press && (!touch || touches.length > 1 || Math.hypot(touch.clientX - press.x, touch.clientY - press.y) > PRESS_SLOP)) cancelFloorPress();
  }

  // Atalhos do mapa e do token selecionado (L8; lista na ajuda, `?`). As letras não valem com o foco num campo
  // de texto nem com uma janela ou o menu do token abertos. O servidor confere as permissões de novo.
  // W, A, S, D andam com o mapa enquanto seguradas, em qualquer ferramenta: dá para ir traçando parede sem
  // voltar ao Mover. Velocidade em pixels da tela, então é a mesma em qualquer zoom.
  // Pelo mesmo caminho do arraste (B-07): só o palco anda a cada quadro e o chão pinta com folga; a visão vai para o
  // React ao sair da folga e ao soltar as teclas. Antes cada quadro gravava a visão: o React refazia o mapa e o chão
  // pintava inteiro, e o fps caía bem mais que no arraste.
  const mapLeftRef = useRef(mapLeft);
  mapLeftRef.current = mapLeft;
  useEffect(() => {
    if (compact) return;
    const held = new Set<string>();
    let frame = 0;
    let last = 0;
    // posição do palco na tela, sem a coluna da esquerda (a mesma conta do arraste)
    const stagePosition = (stage: Konva.Stage) => ({ x: stage.x() - mapLeftRef.current, y: stage.y() });
    const finish = () => {
      cancelAnimationFrame(frame);
      frame = 0;
      const stage = stageRef.current;
      if (stage) {
        const { x, y } = stagePosition(stage);
        setView((v) => ({ ...v, x, y }));
        // a camada de clique volta a acompanhar o mapa
        stage.batchDraw();
      }
      useGroundOutputs.setState({ panning: false });
    };
    const step = (now: number) => {
      const stage = stageRef.current;
      if (held.size === 0 || !stage) return finish();
      const seconds = Math.min(0.05, (now - last) / 1000);
      last = now;
      const moved = keyPanStep(held, seconds, PAN_SPEED);
      if (moved.x || moved.y) {
        // Desenha já, neste quadro, e só a imagem das camadas. Com o desenho automático do Konva (pedido de dentro
        // deste requestAnimationFrame, com a camada de clique junto) o fps caía à metade na integrada (B-07). A camada
        // de clique fica parada até soltar as teclas, como no arraste do palco.
        Konva.autoDrawEnabled = false;
        stage.position({ x: stage.x() + moved.x, y: stage.y() + moved.y });
        Konva.autoDrawEnabled = true;
        for (const layer of stage.getLayers()) layer.drawScene();
        const { x, y } = stagePosition(stage);
        stageMovedRef.current(x, y);
      }
      frame = requestAnimationFrame(step);
    };
    const down = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      if (!"wasd".includes(key) || key.length !== 1 || e.ctrlKey || e.metaKey || e.altKey || typingOrDialog(e)) return;
      e.preventDefault();
      held.add(key);
      if (!frame && stageRef.current) {
        cancelAnimationFrame(glide.current);
        useGroundOutputs.setState({ panning: true });
        last = performance.now();
        frame = requestAnimationFrame(step);
      }
    };
    const up = (e: KeyboardEvent) => held.delete(e.key.toLowerCase());
    const blur = () => held.clear();
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", blur);
    return () => {
      if (frame) finish();
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", blur);
    };
  }, [compact, setView]);

  const keyCtx = useRef({ tool, selectedId, state, canMove, view, size, fit, zoomAt, glideTo, glideToPoint });
  keyCtx.current = { tool, selectedId, state, canMove, view, size, fit, zoomAt, glideTo, glideToPoint };
  const tokenWalk = useTokenWalk(keyCtx, selectedId);

  /** Abre o menu do token ao lado dele (sem posição no mapa, no meio da tela). Tecla Enter e busca Ctrl+K. */
  function openTokenMenu(c: CombatantView, focus?: MenuFocus) {
    const { state, size, view } = keyCtx.current;
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const g = state.battle.map;
    // Ao lado do token: a borda direita, na altura de cima dele.
    const radius = (geometryOf(g.grid).drawSpan(c.size) * g.cellPx) / 2;
    const middle = c.pos ? shapeCenterAt(c.pos, c.size, g) : null;
    const world = middle
      ? { x: middle.x + radius, y: middle.y - radius }
      : { x: (size.width / 2 - view.x) / view.scale, y: (size.height / 2 - view.y) / view.scale };
    setMapMenu(null);
    const group = useApp.getState().groupIds.includes(c.id);
    setMenu({ id: c.id, x: rect.left + view.x + world.x * view.scale, y: rect.top + view.y + world.y * view.scale, focus, group });
  }
  const openTokenMenuRef = useRef(openTokenMenu);
  openTokenMenuRef.current = openTokenMenu;

  // O que a busca Ctrl+K pede ao mapa (B-32): enquadrar, zoom, deslizar até um token ou efeito e abrir o menu do escolhido.
  // Vale também no celular (enquadrar e zoom pela busca); a cópia só de olhar (ver como jogador) não registra.
  useEffect(() => {
    if (readOnly) return;
    registerMapBridge({
      fit: () => keyCtx.current.fit(),
      zoom: (factor) => {
        const { size, zoomAt } = keyCtx.current;
        zoomAt({ x: size.width / 2, y: size.height / 2 }, factor);
      },
      glideTo: (combatantId) => {
        const target = allCombatants(keyCtx.current.state).find((combatant) => combatant.id === combatantId);
        if (target) keyCtx.current.glideTo(target);
      },
      glideToEffect: (effectId) => {
        const { state, glideToPoint } = keyCtx.current;
        const { effects, map } = state.battle;
        const effect = effects.find((candidate) => candidate.id === effectId);
        if (!effect) return;
        const center = effectCenter(effect, map.feetPerCell, map.grid);
        glideToPoint({ x: map.offsetX + center.x * map.cellPx, y: map.offsetY + center.y * map.cellPx });
      },
      openTokenMenu: (focus) => {
        const { selectedId, state } = keyCtx.current;
        const target = selectedId ? allCombatants(state).find((combatant) => combatant.id === selectedId) : undefined;
        if (target) openTokenMenuRef.current(target, focus);
      },
    });
    return () => registerMapBridge(null);
  }, [readOnly]);
  // Vendo como jogador não há o que cancelar: Esc só abre o menu do jogo (B-110).
  const previewing = readOnly && !compact && !bigScreen && !photoArea;
  useEffect(() => {
    if (!previewing) return;
    const esc = (e: KeyboardEvent) => !e.repeat && !typingOrDialog(e) && escapesMap(e) && openGameMenu();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [previewing]);
  useEffect(() => {
    if (compact || readOnly) return;
    const down = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || typingOrDialog(e)) return;
      const { tool, selectedId, state, canMove, size, fit, zoomAt } = keyCtx.current;
      const gm = state.self.role === "gm";
      const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      const done = () => e.preventDefault();
      // Linha de correnteza aberta: Enter termina, Esc cancela (sem abrir menu nem sair da ferramenta).
      if (currentRef.current && (key === "Enter" || key === "Escape")) {
        done();
        if (key === "Enter") commitCurrentRef.current();
        else cancelCurrent();
        return;
      }
      // Escada sendo desenhada clique a clique: Enter termina, Esc cancela, Backspace tira o último ponto.
      if (tool === "stair" && stairKeyRef.current(e.key)) return done();
      // Visão do mapa.
      if (key === "+" || key === "=") return (done(), zoomAt({ x: size.width / 2, y: size.height / 2 }, 1.2));
      if (key === "-" || key === "_") return (done(), zoomAt({ x: size.width / 2, y: size.height / 2 }, 1 / 1.2));
      if (key === TOKEN_KEYS.fit) return (done(), fit());
      // Ferramenta Área: Q e E giram a forma (no lugar dos atalhos de Área e Pintar efeitos; V ou Esc saem).
      if (tool === "area" && (key === "q" || key === "e")) return (done(), turnAreaRef.current(key === "q" ? -1 : 1));
      // Ferramentas (repetir a tecla volta para Mover, como no botão).
      const keyTool = TOOL_BY_KEY.find((entry) => entry.key === key && (gm || !entry.gm))?.tool;
      // Teclas que também são do token ou do combate: com um token escolhido, K abre as Condições (não o Piso); em
      // combate, N passa o turno (atalho geral, Shortcuts.tsx) e não troca para o Relevo.
      const tokenPicked = !!selectedId && allCombatants(state).some((combatant) => combatant.id === selectedId);
      const taken = (key === TOKEN_KEYS.conditions && tokenPicked) || (gm && key === TOKEN_KEYS.nextTurn && state.battle.combat.active);
      if (keyTool && !e.repeat && !taken) return (done(), setTool(tool === keyTool && keyTool !== "move" ? "move" : keyTool));
      if (key === "Escape") {
        const { aiming, placing, gathering } = useApp.getState();
        const step = escapeStep({ aiming, tool, waitingClick: !!placing || gathering, selected: !!selectedId });
        // Mira do ataque (B-30): Esc sai da mira (os alvos já escolhidos ficam).
        if (step === "aim") useApp.setState({ aiming: false });
        else if (step === "tool") setTool("move");
        else if (step === "selection") select(null);
        // Segurar o Esc não emenda no menu; quem espera o clique se cancela no próprio aviso, acima.
        else if (step === "menu" && !e.repeat) openGameMenu();
        return;
      }
      // Token selecionado.
      const c = selectedId ? allCombatants(state).find((o) => o.id === selectedId) : undefined;
      if (!c) return;
      const canEdit = gm || (c.type === "ally" && c.ownerId === state.self.id);
      const openMenu = (focus?: MenuFocus) => openTokenMenu(c, focus);
      if (key === TOKEN_KEYS.menu) return (done(), openMenu());
      // O resto é de quem edita o token; segurar a tecla só anda com as setas (B-82).
      if (!canEdit || (e.repeat && !key.startsWith("Arrow"))) return;
      // Com um grupo (B-86), ocultar e remover valem para todos (dano, cura, condições e menu abrem o do grupo); tocha,
      // altura, direção e setas continuam só no principal.
      const grouped = useApp.getState().groupIds.length > 0;
      if (grouped && gm && key === TOKEN_KEYS.hide) return (done(), toggleGroupHidden());
      if (grouped && key === TOKEN_KEYS.remove) {
        if (!e.defaultPrevented && tool === "move") (done(), void removeGroup());
        return;
      }
      if (key === TOKEN_KEYS.damage) return (done(), openMenu("damage"));
      if (key === TOKEN_KEYS.heal) return (done(), openMenu("heal"));
      if (key === TOKEN_KEYS.conditions) return (done(), openMenu("conditions"));
      if (key === TOKEN_KEYS.torch) return (done(), void act("torch:set", { id: c.id, lit: !c.torch }));
      if (key === TOKEN_KEYS.hide && gm && c.type !== "ally") return (done(), void act("combatant:setHidden", { id: c.id, hidden: !c.hidden }));
      // Com uma ferramenta aberta, o Delete é dela (objeto, ponte, escada): o token escolhido antes fica (B-84).
      if (key === TOKEN_KEYS.remove && !e.defaultPrevented && tool === "move" && (gm || c.type === "ally")) return (done(), void removeCombatant(c));
      // Altura e direção (Passo 10; com Shift, as teclas trocam de andar, StoreyPicker): PgUp/PgDn sobe e desce 5 ft; vírgula e ponto giram 45°.
      if (c.pos && !e.shiftKey && (key === "PageUp" || key === "PageDown"))
        return (done(), void act("token:pose", { id: c.id, elevation: (c.elevation ?? 0) + (key === "PageUp" ? 5 : -5) }));
      if (c.pos && (key === "," || key === ".")) return (done(), void act("token:pose", { id: c.id, facing: (c.facing ?? 0) + (key === "." ? 45 : -45) }));
      if (isArrowKey(key) && c.pos && canMove(c)) {
        done();
        tokenWalk.press(key, e.repeat);
      }
    };
    window.addEventListener("keydown", down);
    return () => window.removeEventListener("keydown", down);
  }, [compact, readOnly, tokenWalk]);

  // Trilha de iniciativa no topo (L7): só no combate e com alguém visível na ordem; os avisos do topo descem.
  const hasTrack = trackShown(state);
  // Ponteiro da ferramenta (B-11); segurando o mapa, `.grabbing` (classe posta direto, sem refazer o mapa).
  const mapCursor = toolCursor({
    tool,
    gm,
    placing: !!placing || !!arrival || !!taking || gathering || kitStep === "place" || zoneOpen,
    rulerMode,
    terrainBrush,
    floorMode: floorBrush.mode,
    fogShape,
    propMode: propBrushMode,
    torchErase,
  });
  // Trocou a ferramenta com o mouse sobre uma peça: a peça para de ouvir o mouse e não avisa que ele saiu;
  // limpar o ponteiro dela para valer o da ferramenta.
  useEffect(() => {
    const container = stageRef.current?.container();
    if (container) container.style.cursor = "";
  }, [mapCursor]);

  const overlays = (
    <>
      {readOnly && !bigScreen && <ViewAsBanner onFit={fit} />}
      {!readOnly && !compact && !open && <MapZoom onZoom={zoomFromToolbar} onFit={fit} />}
      {!readOnly && !open && <MapToolbar tool={tool} gm={gm} compact={compact} narrow={size.width < 720} onFit={fit} paused={!!state.pause} />}
      {/* Construir (B-32): barra vertical na borda esquerda do mapa, com as opções ao lado. */}
      {gm && !readOnly && !compact && <BuildDock viewNow={viewNow} />}
      {/* Hora do dia e clima (B-31): medalhão no canto; o mestre abre o relógio, o jogador só olha. */}
      {!compact && !bigScreen && (
        <SkyClock weather={state.battle.weather} gm={gm && !readOnly} darkNames={gm && !readOnly ? inTheDark(state).map((ally) => ally.name) : []} />
      )}
      {gm && !readOnly && !photoArea && !bigScreen && <StoreyPicker state={state} compact={compact} />}
      {!gm && !readOnly && !state.pause && <StoreySwitch state={state} compact={compact} />}
      {(gm || !open) && <PauseOverlay pause={state.pause} gm={gm} />}
      <FpsMeter />
      <SceneLoading />
      {gm && tool === "ping" && <PingOptions />}

      {!image && tokens.length === 0 && !(gm && fieldBuilt) && !(bigScreen && fieldBuilt) && (
        <Paper className="map-hint" px="md" py="sm" shadow="md">
          <MText size="sm" c="dimmed" ta="center">
            {gm
              ? t(gridOnly || framed ? "map.emptyGrid" : "map.emptyGm")
              : t(bigScreen ? "bigScreen.waiting" : fieldBuilt ? (compact ? "map.readyMobile" : "map.ready") : compact ? "map.waitingMobile" : "map.waiting")}
          </MText>
          {gm && !gridOnly && !framed && (
            <MGroup justify="center" mt={6} gap="xs">
              {!compact && (
                <Tooltip label={t("map.useFrameTip")}>
                  <Button size="compact-sm" onClick={startWithFrame}>
                    {t("map.useFrame")}
                  </Button>
                </Tooltip>
              )}
              <Button size="compact-sm" variant="default" onClick={chooseGridOnly}>
                {t("map.useGrid")}
              </Button>
            </MGroup>
          )}
        </Paper>
      )}
      {!gm && !bigScreen && (
        <div className="map-foot">
          {(image || tokens.length > 0) && <DarkReminder state={state} />}
          {!readOnly && !state.pause && <StairCard state={state} />}
        </div>
      )}
      {gathering && (
        <Paper className="map-hint top" px="md" py="sm" shadow="md">
          <MText size="sm" c="bronze.4" ta="center">
            {t(compact ? "gather.tap" : "gather.click")} {!compact && t("gather.esc")}
          </MText>
          <MGroup justify="center" mt={6}>
            <Button size="compact-sm" variant="default" onClick={() => useApp.setState({ gathering: false })}>
              {t("place.cancel")}
            </Button>
          </MGroup>
        </Paper>
      )}
      {gm && !readOnly && !photoArea && <ZonePanels state={state} compact={compact} fits={fits} viewNow={() => views.latest()} />}
      {gm && !readOnly && !photoArea && <ZoneAlerts compact={compact} fits={fits} viewNow={() => views.latest()} />}
      {gm && !readOnly && <KitHint compact={compact} />}
      {gm && !readOnly && <KitCard state={state} />}
      {!readOnly && <AimBar compact={compact} />}
      {arrival && (
        <Paper className="map-hint top" px="md" py="sm" shadow="md">
          <MText size="sm" c="bronze.4" ta="center">
            {t(compact ? "stair.arrivalTap" : "stair.arrivalClick")}
          </MText>
          <MGroup justify="center" mt={6}>
            <Button size="compact-sm" variant="default" onClick={() => void endArrival()}>
              {t("place.cancel")}
            </Button>
          </MGroup>
        </Paper>
      )}
      {taking && <TakingHint taking={taking} compact={compact} />}
      {placing && placingNext && (
        <Paper className="map-hint top" px="md" py="sm" shadow="md">
          <MText size="sm" c="bronze.4" ta="center">
            {t(compact ? "place.tap" : "place.click", { name: placingNext.name })}
            {placingLeft > 1 && ` ${t("place.left", { n: placingLeft })}`}
            {placingFrom?.pos ? ` ${t("place.ruler", { name: placingFrom.name })}` : ""} {!compact && t(placingLeft > 1 ? "place.esc" : "place.escOne")}
          </MText>
          {compact && (
            <MGroup justify="center" mt={6}>
              <Button size="compact-sm" variant="default" onClick={() => setPlacing(null)}>
                {t("place.cancel")}
              </Button>
            </MGroup>
          )}
        </Paper>
      )}
      {tool === "area" && <AreaOptions canFix={!!myArea} locked={turnLocked(state, "effectOnTurn")} onFix={() => setFixing(true)} />}
      {tool === "draw" && <DrawOptions drawings={state.battle.drawings} gm={gm} selfId={state.self.id} />}
      {gm && <ChestEditor chests={state.battle.chests} />}
      {!bigScreen && <LootWindow state={state} />}
      {gm && tool === "fog" && <FogOptions fog={state.battle.fog} onRevealMap={image || fieldBuilt ? revealMap : null} />}
      {fixing && myArea && (
        <FixEffectModal
          state={state}
          area={myArea}
          onClose={() => setFixing(false)}
          onFixed={() => {
            setFixing(false);
            updateArea(null);
          }}
        />
      )}
      {tool === "calibrate" && (
        <Paper className="map-hint top" px="md" py="sm" shadow="md">
          <MText size="sm" c="bronze.4" ta="center">
            {t(isHex(grid) ? CALIBRATE_HINT[grid.grid ?? "square"] : "map.calibrateHint")}
          </MText>
        </Paper>
      )}
    </>
  );

  return (
    <div
      ref={containerRef}
      className={`battle-map${hasTrack ? " has-track" : ""}`}
      style={{ cursor: mapCursor }}
      // Botão do meio é ping: sem a rolagem automática do navegador.
      onMouseDown={(e) => e.button === 1 && e.preventDefault()}
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes(DRAG_MIME) || e.dataTransfer.types.includes(TORCH_DRAG_MIME)) e.preventDefault();
      }}
      onDrop={onDrop}
    >
      {size.width > 0 && (
        <Stage
          ref={stageRef}
          style={{ position: "absolute", top: 0, left: "calc(var(--map-left, 0px) * -1)" }}
          width={stageSize.width}
          height={stageSize.height}
          x={stagePlace.x + mapLeft}
          y={stagePlace.y}
          scaleX={stagePlace.scale}
          scaleY={stagePlace.scale}
          draggable={canPan}
          onDragStart={(e) => {
            if (e.target !== e.target.getStage()) return;
            useGroundOutputs.setState({ panning: true });
            containerRef.current?.classList.add("grabbing");
          }}
          onDragMove={(e) => {
            // Arrastando, o Konva não manda mais o `touchmove`: sem isto, o menu abria no meio de um arraste devagar.
            const { touches } = e.evt as unknown as TouchEvent;
            if (touches) cancelFloorPressIfMoved(touches);
            if (e.target !== e.target.getStage()) return;
            stageMovedRef.current(e.target.x() - mapLeft, e.target.y());
          }}
          onDragEnd={(e) => {
            if (e.target !== e.target.getStage()) return;
            const x = e.target.x() - mapLeft;
            const y = e.target.y();
            setView((v) => ({ ...v, x, y }));
            useGroundOutputs.setState({ panning: false });
            containerRef.current?.classList.remove("grabbing");
          }}
          onWheel={(e) => {
            e.evt.preventDefault();
            // Área: Shift + roda gira a forma (a roda sozinha continua sendo o zoom); com Shift, alguns navegadores
            // mandam a roda de lado (deltaX)
            if (tool === "area" && e.evt.shiftKey) return turnArea(Math.sign(e.evt.deltaY || e.evt.deltaX));
            const pointer = e.target.getStage()?.getPointerPosition();
            if (pointer) zoomAt({ x: pointer.x - mapLeft, y: pointer.y }, e.evt.deltaY < 0 ? 1.12 : 1 / 1.12);
          }}
          onPointerDown={readOnly ? undefined : onMouseDown}
          onContextMenu={(e) => {
            e.evt.preventDefault();
            if (!readOnly) openMapMenu(e.evt.clientX, e.evt.clientY, e.target);
          }}
          // No celular, tocar e segurar no chão (ou numa porta, num baú) abre o mesmo menu; o token tem o dele.
          onTouchStart={(e) => {
            cancelFloorPress();
            const touch = e.evt.touches[0];
            if (readOnly || !touch || e.evt.touches.length > 1 || e.target.findAncestor(".token", true)) return;
            const { clientX, clientY } = touch;
            floorPress.current = {
              x: clientX,
              y: clientY,
              timer: window.setTimeout(() => {
                floorPress.current = null;
                stageRef.current?.stopDrag();
                openMapMenu(clientX, clientY, e.target);
              }, LONG_PRESS_MS),
            };
          }}
          onTouchMove={(e) => {
            cancelFloorPressIfMoved(e.evt.touches);
          }}
          onTouchEnd={cancelFloorPress}
          onPointerMove={onMouseMove}
          onPointerUp={onMouseUp}
          // Duplo clique (mouse, toque ou caneta) termina a linha de correnteza aberta.
          onPointerDblClick={() => currentRef.current && commitCurrent()}
          onPointerLeave={() => {
            leaveWithShip();
            leaveWithHouse();
            onMouseUp();
            hideEffectTip();
            useAreaAim.setState({ at: null });
            usePlaceAim.setState({ at: null });
            // o mouse saiu do mapa (para o submenu, por exemplo): os contornos dos pincéis somem
            for (const cursor of [terrainCursor.current, reliefCursor.current, floorCursor.current]) {
              if (!cursor?.visible()) continue;
              cursor.visible(false);
              cursor.getLayer()?.batchDraw();
            }
          }}
          onClick={(e) => {
            // O botão direito abre o menu do mapa: não tira a seleção.
            if (e.evt.button !== 0) return;
            // O clique que fecha um laço (ou um Ctrl + clique no chão) não solta o grupo.
            if (lasso.current.pressed) return;
            if (e.target === e.target.getStage() && tool === "move" && !clickTaken && !pinged.current) {
              pickFloor();
            }
          }}
          onTap={(e) => {
            if (e.target === e.target.getStage() && tool === "move" && !clickTaken && !pinged.current) pickFloor();
          }}
        >
          <Layer listening={false}>
            <MemoTable style={state.battle.map.tableStyle ?? "wood"} grid={grid} view={stageView} size={stageSize} bounds={layout?.bounds ?? null} />
            {image && layout && <KImage image={image} x={layout.x} y={layout.y} width={layout.w} height={layout.h} rotation={grid.rotation} />}
            {/* Terreno pintado, desenhado no processador: só sem WebGL 2 (ou com o chão em WebGL falhando). */}
            {(!WEBGL_GROUND || groundFailed) && <TerrainLayer committed={terrain} grid={grid} pixelsPerCell={smallScreen ? 16 : 32} epoch={terrainEpoch} />}
            {/* Pisos no processador (cor chapada): só sem WebGL 2. */}
            {(!WEBGL_GROUND || groundFailed) && <FloorLayer committed={floors} grid={grid} />}
          </Layer>

          {/* O chão (docs/design/renderizador-chao.md): terreno e água animada em WebGL, numa camada própria. */}
          {WEBGL_GROUND && (
            <GroundLayer
              committed={terrain}
              epoch={terrainEpoch}
              currents={state.battle.currents}
              props={state.battle.props}
              grid={grid}
              view={stageView}
              size={stageSize}
              lighting={lighting}
              reliefEpoch={reliefEpoch}
              smallScreen={smallScreen}
              offscreen={offscreen}
              walls={chainWalls}
              sceneStyle={wallStyle}
              gm={gm}
              dust={dust}
              confirmedFloors={floors}
              bridges={state.battle.bridges}
              ships={state.battle.ships}
              houses={state.battle.houses}
              stairs={state.battle.stairs}
              bridgeDraft={bridgeDraft}
              stairDraft={stairDraft}
              confirmedRelief={relief}
              fadedProps={fadedProps}
              tokenCasters={tokenCasters}
              fog={fogInput}
              effects={groundLit ? state.battle.effects : null}
              weatherInput={weatherInput}
              frameInput={frameInput}
              weather={weather}
            />
          )}

          {/* Clima vivendo no mapa (docs/design/clima.md): a cobertura do chão sai no bloco do chão, logo acima dele. */}

          {/* Borda e grid: por cima do terreno e da água. Com o chão na placa, o grid sai no bloco do chão (entre o clima
              no chão e os efeitos) e a borda sobe para a camada dos contornos dos efeitos (docs/design/saidas.md). */}
          {!groundLit && (
            <Layer listening={false}>
              {layout && !reduceFx && <MemoEdge bounds={layout.bounds} grid={grid} />}
              {grid.showGrid && <MemoGrid grid={grid} view={stageView} size={stageSize} onImage />}
            </Layer>
          )}

          {/* Efeitos no mapa: acima da imagem e do grid, abaixo dos tokens (E19). Com o chão na placa, o desenho sai no
              bloco do chão (docs/design/efeitos.md, docs/design/saidas.md); a camada fica com a borda do mapa e o
              contorno dos efeitos. */}
          <Layer listening={false}>
            {groundLit && layout && !reduceFx && <MemoEdge bounds={layout.bounds} grid={grid} />}
            {state.battle.effects.map((e) => (
              <EffectShape key={e.id} effect={e} grid={grid} scale={view.scale} outlineOnly={groundLit} />
            ))}
          </Layer>

          {/* Pincel de espalhar objetos: a área da passada (de leve) e o quadrado do pincel. */}
          {gm && tool === "props" && propBrushMode !== "place" && (
            <Layer listening={false}>
              {propDraft && isHex(grid) && (
                <CellMarks
                  cells={propDraft}
                  grid={grid}
                  fill={propBrushMode === "erase" ? "#000000" : "#d8b47a"}
                  opacity={propBrushMode === "erase" ? 0.3 : 0.16}
                />
              )}
              {!isHex(grid) &&
                propDraft?.map((c) => (
                  <Rect
                    key={`${c.col},${c.row}`}
                    x={grid.offsetX + c.col * grid.cellPx}
                    y={grid.offsetY + c.row * grid.cellPx}
                    width={grid.cellPx}
                    height={grid.cellPx}
                    fill={propBrushMode === "erase" ? "#000000" : "#d8b47a"}
                    opacity={propBrushMode === "erase" ? 0.3 : 0.16}
                  />
                ))}
              {paintHover && isHex(grid) && (
                <CellMarks
                  cells={brushCells(paintHover, propBrushSize, grid.grid)}
                  grid={grid}
                  stroke={propBrushMode === "erase" ? "#e05a5a" : "#d8b47a"}
                  strokeWidth={1.5 / view.scale}
                  dash={[6 / view.scale, 4 / view.scale]}
                />
              )}
              {paintHover &&
                !isHex(grid) &&
                (() => {
                  const r = brushRect(paintHover, propBrushSize);
                  return (
                    <Rect
                      x={grid.offsetX + r.col * grid.cellPx}
                      y={grid.offsetY + r.row * grid.cellPx}
                      width={r.w * grid.cellPx}
                      height={r.h * grid.cellPx}
                      stroke={propBrushMode === "erase" ? "#e05a5a" : "#d8b47a"}
                      strokeWidth={1.5 / view.scale}
                      dash={[6 / view.scale, 4 / view.scale]}
                    />
                  );
                })()}
            </Layer>
          )}

          {/* Correnteza da água: as linhas (e a que está sendo riscada), só para o mestre com o Terreno aberto. */}
          {gm && tool === "terrain" && <CurrentLines currents={state.battle.currents} draft={currentDraft} grid={grid} scale={view.scale} />}

          {/* Pincel de terreno: o contorno do pincel sob o mouse (posto direto no Konva, em terrainAt). */}
          {gm && tool === "terrain" && terrainBrush.terrain !== "current" && terrainBrush.terrain !== "currentErase" && (
            <Layer listening={false}>
              {terrainRect && (
                <Rect
                  x={grid.offsetX + Math.min(terrainRect.from.x, terrainRect.to.x) * grid.cellPx}
                  y={grid.offsetY + Math.min(terrainRect.from.y, terrainRect.to.y) * grid.cellPx}
                  width={Math.abs(terrainRect.to.x - terrainRect.from.x) * grid.cellPx}
                  height={Math.abs(terrainRect.to.y - terrainRect.from.y) * grid.cellPx}
                  stroke={terrainErasing ? "#e05a5a" : "#d8b47a"}
                  strokeWidth={2 / view.scale}
                  dash={[6 / view.scale, 4 / view.scale]}
                />
              )}
              <Circle
                ref={terrainCursor}
                visible={false}
                radius={terrainBrush.radius * grid.cellPx}
                stroke={terrainErasing ? "#e05a5a" : "#d8b47a"}
                strokeWidth={1.5 / view.scale}
                dash={[6 / view.scale, 4 / view.scale]}
              />
            </Layer>
          )}

          {/* Navios sem WebGL 2: o desenho chapado, embaixo das pontes. */}
          {(!WEBGL_GROUND || groundFailed) && state.battle.houses.length > 0 && <HouseLayer houses={state.battle.houses} grid={grid} scale={view.scale} />}
          {(!WEBGL_GROUND || groundFailed) && state.battle.ships.length > 0 && <ShipLayer ships={state.battle.ships} grid={grid} scale={view.scale} />}
          {/* Pontes sem WebGL 2: o desenho chapado, no chão (a prévia e as alças ficam no alto do palco). */}
          <BridgeLayer
            bridges={state.battle.bridges}
            grid={grid}
            scale={view.scale}
            flat={!WEBGL_GROUND || groundFailed}
            editing={false}
            selectedId={null}
            draft={null}
          />
          {/* Escadas sem WebGL 2: o desenho chapado, por cima das pontes. */}
          <StairLayer
            stairs={state.battle.stairs}
            grid={grid}
            scale={view.scale}
            flat={!WEBGL_GROUND || groundFailed}
            editing={false}
            selectedId={null}
            draft={null}
          />

          {/* Piso: o contorno do pincel sob o mouse, o retângulo enquanto arrasta e o lugar fechado sob o mouse. */}
          {gm && tool === "floor" && (
            <Layer listening={false}>
              {(floorBrush.mode === "brush" || floorBrush.mode === "erase") && (
                <Circle
                  ref={floorCursor}
                  visible={false}
                  radius={floorBrush.radius * grid.cellPx}
                  stroke="#b9a27a"
                  strokeWidth={1.5 / view.scale}
                  dash={[6 / view.scale, 4 / view.scale]}
                />
              )}
              {floorBrush.mode === "rect" && floorRect && (
                <Rect
                  x={grid.offsetX + Math.min(floorRect.from.x, floorRect.to.x) * grid.cellPx}
                  y={grid.offsetY + Math.min(floorRect.from.y, floorRect.to.y) * grid.cellPx}
                  width={Math.abs(floorRect.to.x - floorRect.from.x) * grid.cellPx}
                  height={Math.abs(floorRect.to.y - floorRect.from.y) * grid.cellPx}
                  stroke="#b9a27a"
                  strokeWidth={2 / view.scale}
                  dash={[6 / view.scale, 4 / view.scale]}
                />
              )}
              {floorBrush.mode === "room" &&
                floorHover?.outlines.map((outline, index) => (
                  <Line
                    key={index}
                    points={outline.map((value, at) => (at % 2 === 0 ? grid.offsetX + value * grid.cellPx : grid.offsetY + value * grid.cellPx))}
                    closed
                    stroke={index === 0 ? "#b9a27a" : "#8a7a5c"}
                    strokeWidth={2 / view.scale}
                    dash={[6 / view.scale, 4 / view.scale]}
                  />
                ))}
            </Layer>
          )}

          {/* Pincel de relevo: o contorno do pincel sob o mouse (posto direto no Konva, em reliefAt). */}
          {gm && tool === "relief" && (
            <Layer listening={false}>
              <Circle
                ref={reliefCursor}
                visible={false}
                radius={reliefBrush.radius * grid.cellPx}
                stroke="#b9a27a"
                strokeWidth={1.5 / view.scale}
                dash={[6 / view.scale, 4 / view.scale]}
              />
            </Layer>
          )}

          {/* Pincel de efeitos: a pincelada antes de ir ao servidor e o quadrado do pincel sob o mouse. */}
          {gm && tool === "paint" && (
            <Layer listening={false}>
              {paintDraft && isHex(grid) && (
                <CellMarks
                  cells={paintDraft}
                  grid={grid}
                  fill={paintErase ? "#000000" : paintColorOf(paintPreset, paintColor)}
                  opacity={paintErase ? 0.35 : 0.45}
                />
              )}
              {!isHex(grid) &&
                paintDraft?.map((c) => (
                  <Rect
                    key={`${c.col},${c.row}`}
                    x={grid.offsetX + c.col * grid.cellPx}
                    y={grid.offsetY + c.row * grid.cellPx}
                    width={grid.cellPx}
                    height={grid.cellPx}
                    fill={paintErase ? "#000000" : paintColorOf(paintPreset, paintColor)}
                    opacity={paintErase ? 0.35 : 0.45}
                  />
                ))}
              {paintHover && isHex(grid) && (
                <CellMarks
                  cells={brushCells(paintHover, paintSize, grid.grid)}
                  grid={grid}
                  stroke={paintErase ? "#e05a5a" : "#d8b47a"}
                  strokeWidth={1.5 / view.scale}
                  dash={[6 / view.scale, 4 / view.scale]}
                />
              )}
              {paintHover &&
                !isHex(grid) &&
                (() => {
                  const r = brushRect(paintHover, paintSize);
                  return (
                    <Rect
                      x={grid.offsetX + r.col * grid.cellPx}
                      y={grid.offsetY + r.row * grid.cellPx}
                      width={r.w * grid.cellPx}
                      height={r.h * grid.cellPx}
                      stroke={paintErase ? "#e05a5a" : "#d8b47a"}
                      strokeWidth={1.5 / view.scale}
                      dash={[6 / view.scale, 4 / view.scale]}
                    />
                  );
                })()}
            </Layer>
          )}

          {/* Desenhos (do mestre e setas dos jogadores): acima dos efeitos, abaixo dos tokens. */}
          <Layer listening={false}>
            {state.battle.drawings.map((d) => (
              <DrawingShape key={d.id} d={d} />
            ))}
            {stroke && myDrawMode !== "erase" && (
              <DrawingShape d={{ kind: myDrawMode, points: stroke, color: drawColor, width: drawWidth, hidden: gm && drawHidden }} />
            )}
          </Layer>

          {/* Paredes e portas: acima dos desenhos. Porta abre com um clique (Mover); a ferramenta Paredes escolhe ou apaga.
              Com o chão em WebGL, paredes, portas e janelas vêm da placa de vídeo (docs/design/relevo.md, etapa 2), no bloco
              das estruturas junto dos objetos de baixo e das tochas (docs/design/saidas.md): esta camada fica por cima
              dele, com a seleção e os cliques. */}
          {groundLit && <BandAnchor band="structures" />}
          <Layer listening={tool === "move" || (gm && tool === "walls")}>
            {!groundLit && <WallChains walls={chainWalls} grid={grid} sceneStyle={wallStyle} />}
            {state.battle.walls.map((w) => (
              <WallShape
                key={w.id}
                w={w}
                grid={grid}
                gm={gm}
                style={restyleIds?.has(w.id) ? (wallDrawStyle ?? wallStyle) : (w.style ?? wallStyle)}
                layout={doors.get(w.id)}
                selected={w.id === selectedDoorId}
                gpu={groundLit}
                onClick={() => onWallClick(w)}
              />
            ))}
            {wallDraft && wallSpan(wallDraft.from, wallDraft.to) >= 0.1 && (
              <WallPreview
                from={wallDraft.from}
                to={wallDraft.to}
                opening={wallMode === "door" || wallMode === "window" ? wallMode : null}
                grid={grid}
                style={wallDrawStyle ?? wallStyle}
              />
            )}
          </Layer>

          {/* Objetos do cenário que ficam no chão (abaixo dos tokens): a luz das tochas e a névoa passam por cima. Com o
              chão na placa, saem no bloco das estruturas; aqui ficam os nós de clique. */}
          <MapPropLayer
            props={state.battle.props}
            grid={grid}
            scale={view.scale}
            layer="below"
            editing={gm && tool === "props"}
            selectedId={selectedPropId}
            tokens={tokens}
            tokenKey={tokenKey}
            weather={weather}
            gpu={groundLit}
          />

          {/* Tochas: brilho quente em volta de quem tem tocha acesa. Abaixo da névoa: a luz só aparece
              onde se vê (não "vaza" pela parede para dentro de um cômodo coberto). */}
          {/* com o chão na placa, o corpo das fontes de luz e as chamas saem no bloco das estruturas */}
          {!groundLit && <TorchGlowLayer tokens={tokens} torches={state.battle.torches} grid={grid} light={weather.light} />}
          <MapTorchLayer
            torches={state.battle.torches}
            grid={grid}
            editing={gm && tool === "torches" && !torchErase}
            fire={!groundLit}
            walls={state.battle.walls}
          />
          <MapChestLayer chests={state.battle.chests} grid={grid} editing={gm && tool === "chests"} clickable={tool === "move" && !clickTaken && !gathering} />

          {/* Névoa de guerra (G): cobre mapa, efeitos, desenhos, paredes e brilho das tochas; os tokens ficam por cima. */}
          {/* da placa: o véu cinza (mistura por saturação) e a fumaça, cada um num bloco */}
          {fogInput ? (
            <>
              <BandAnchor band="fogTint" />
              <BandAnchor band="fog" />
            </>
          ) : (
            <FogLayer fog={state.battle.fog} sight={state.battle.sight} grid={grid} gm={gm} draft={fogDraft} />
          )}

          {/* Alcance e aura: abaixo dos tokens. A poeira do pouso dos tokens (B-29) também. */}
          <Layer listening={false}>
            {gm && !readOnly && storeyGuide && !photoArea && state.battle.under && (
              <StoreyGhost under={state.battle.under} walls={state.battle.walls} stairs={state.battle.stairs} grid={grid} />
            )}
            {gm && !readOnly && fogState.enabled && <CoveredStairs stairs={state.battle.stairs} fog={fogState} sight={state.battle.sight} grid={grid} />}
            {gm && !readOnly && fogState.enabled && <GmWallGuide walls={state.battle.walls} grid={grid} scale={view.scale} />}
            {tokens.map((c) => (
              <AuraShape key={c.id} c={c} grid={grid} />
            ))}
            <LandingDust />
          </Layer>

          <Layer name={TOKEN_LAYER}>
            {/* Alça do efeito sob o mouse (B-60): na camada dos tokens, por baixo deles (sem canvas a mais). */}
            {tool === "move" && !clickTaken && !readOnly && !(state.pause && !gm) && (
              <EffectHandle
                effects={state.battle.effects}
                grid={grid}
                view={view}
                size={size}
                canEdit={(effect) => gm || effect.ownerId === state.self.id}
                snap={shiftHeld}
              />
            )}
            {/* Marcadores (B-91): os cliques aqui, atrás dos tokens; o desenho sai acima da luz (`MarkerFaces`). A foto para a IA do mestre sai sem eles: são anotação da mesa. */}
            {!photoArea && (
              <SceneMarkers
                markers={state.battle.markers}
                grid={grid}
                scale={view.scale}
                clickable={markersClickable}
                draggable={markersClickable && gm && !readOnly && !shiftHeld}
                onPick={(marker) => {
                  // o toque que abriu o menu, o Alt + clique (ping), o laço e a mira passam por cima do marcador
                  if (mapMenu || pinged.current || lasso.current.pressed) return;
                  if (useApp.getState().aiming) aimAt(worldPointer());
                  else pickMarker(marker.id);
                }}
              />
            )}
            {gm && !readOnly && !photoArea && (
              <ZoneTags
                zones={state.battle.zones}
                grid={grid}
                scale={view.scale}
                clickable={markersClickable}
                onPick={(zone) => {
                  if (mapMenu || pinged.current || lasso.current.pressed) return;
                  if (useApp.getState().aiming) aimAt(worldPointer());
                  else pickZone(zone.id);
                }}
              />
            )}
            {tokens.map((c) => (
              <Token
                key={c.id}
                c={c}
                grid={grid}
                selected={c.id === selectedId}
                grouped={c.id !== selectedId && grouped.has(c.id)}
                active={activeIds.has(c.id)}
                plateNumber={plateNumbers.get(c.id)}
                groundShadow={tokenGroundShadow(groundLit, lighting !== null)}
                turnKey={state.battle.combat.turn}
                hazard={hazardByToken.get(c.id)}
                draggable={canMove(c) && tool === "move" && !shiftHeld && !clickTaken && !(state.pause && !gm) && !readOnly}
                blockedHint={moveLocked && c.type === "ally" && c.ownerId === state.self.id ? t("rules.moveLocked") : undefined}
                onSelect={(event) => tokenActions.current.clickToken(c.id, event)}
                onOpen={(event) => tokenActions.current.openToken(c.id, event)}
                onMenu={
                  readOnly
                    ? undefined
                    : (x, y) => {
                        const { groupIds } = useApp.getState();
                        // Com um grupo, o botão direito não o desfaz: nele, o menu do grupo; fora, o do token.
                        if (!groupIds.length) select(c.id);
                        setMapMenu(null);
                        setMenu({ id: c.id, x, y, group: groupIds.includes(c.id) });
                      }
                }
                onMove={async (pos, path) => (await act("token:move", { id: c.id, pos, path })).ok}
              />
            ))}
          </Layer>

          {/* Copas e o que fica por cima dos tokens (o token passa por baixo; com alguém embaixo, fica meio transparente),
              o que anda no ar (chuva, neve…: acima das copas, abaixo da luz, escurece à noite) e a moldura da cena (a mesa
              cobre o que está fora; acima de tudo o que é do mapa, abaixo da luz). Com o chão na placa, os três saem no
              bloco de cima (docs/design/saidas.md); os nós de clique dos objetos de cima ficam por cima dele. */}
          {groundLit && <BandAnchor band="above" />}
          <MapPropLayer
            props={state.battle.props}
            grid={grid}
            scale={view.scale}
            layer="above"
            editing={gm && tool === "props"}
            selectedId={selectedPropId}
            tokens={tokens}
            tokenKey={tokenKey}
            weather={weather}
            gpu={groundLit}
          />

          {/* Luz da cena, sombras e tochas (docs/design/luz.md): multiplica tudo o que está embaixo; a interface do mapa
              (áreas, régua, pings) fica por cima, legível à noite. */}
          {!groundLit && sceneFrame && (
            <Layer listening={false}>
              <FrameFallback frame={sceneFrame} style={sceneTable} grid={grid} view={view} size={size} />
            </Layer>
          )}
          {groundLit && <BandAnchor band="light" />}
          {/* O que brilha sozinho no clima (brasas, vagalumes…) e o clarão do relâmpago: acima da luz. */}
          {groundLit && <BandAnchor band="glow" />}

          {/* Efeitos de ataque (B-30): acima dos tokens e da luz (o fogo brilha à noite), abaixo das réguas e áreas. */}
          <Layer listening={false}>
            {gm && !readOnly && !photoArea && <ZonesOnMap zones={state.battle.zones} grid={grid} />}
            {!photoArea && <MarkerFaces cellPx={grid.cellPx} scale={view.scale} />}
            <AttackFxLayer tokens={tokens} grid={grid} />
          </Layer>

          <Layer listening={false}>
            {Object.entries(areas).map(([pid, a]) => (
              <AreaShape key={pid} area={a.area} grid={grid} scale={view.scale} label={a.name} spell={a.spell} color="#5ba3e6" />
            ))}
            {myArea && <AreaShape area={myArea} spell={areaSpell} grid={grid} scale={view.scale} color="#d8b47a" />}
            {/* a mira antes do clique (B-12): some quando a área é posta */}
            {tool === "area" && !myArea && !readOnly && (
              <AreaAimPreview grid={grid} scale={view.scale} caster={aimCaster(selectedId, state)} snap={shiftHeld} />
            )}
          </Layer>

          <Layer listening={false}>
            {pings.map((p) => (
              <PingShape
                key={p.id}
                at={p.at}
                name={p.name}
                color={p.color ?? (p.playerId === state.self.id ? "#d8b47a" : "#5ba3e6")}
                grid={grid}
                scale={view.scale}
              />
            ))}
          </Layer>

          <Layer listening={false}>
            {/* Rastro e contador do token arrastado (B-85): aqui, e não com os tokens, para ler à noite. */}
            <TokenTrail tokens={tokens} effects={state.battle.effects} activeIds={activeIds} grid={grid} view={view} width={size.width} />
            {Object.entries(rulers).map(([pid, r]) => (
              <RulerShape key={pid} ruler={r.ruler} grid={grid} scale={view.scale} label={r.name} color="#5ba3e6" />
            ))}
            {myRuler && <RulerShape ruler={myRuler} grid={grid} scale={view.scale} color="#d8b47a" />}
            {gm && tool === "torches" && !torchErase && torchStyle === "sconce" && <SconcePreview grid={grid} walls={state.battle.walls} />}
            {/* objeto, baú e tocha que vão ser postos, seguindo o mouse (B-12) */}
            {gm && !readOnly && (tool === "props" || tool === "chests" || tool === "torches") && (
              <PlacePreview grid={grid} scale={view.scale} chests={state.battle.chests} />
            )}
            {(eraseMode || restyleMode) && eraserAt && (
              <Circle
                x={eraserAt.x}
                y={eraserAt.y}
                radius={eraserRadius}
                stroke="#f1e6d0"
                strokeWidth={1.5 / view.scale}
                dash={[4 / view.scale, 3 / view.scale]}
                fill="rgba(241, 230, 208, 0.1)"
              />
            )}
            {placing && hoverCell && (
              // Distância até quem conjurou; sem ele no mapa, só a casa.
              // Mede da borda de quem conjurou (criatura grande ocupa várias casas).
              <RulerShape
                ruler={{
                  from: placingFrom?.pos ? geometryOf(grid.grid).nearestCellOf(placingFrom.pos, placingFrom.size, hoverCell) : hoverCell,
                  to: hoverCell,
                }}
                grid={grid}
                scale={view.scale}
                label={placingNext?.name}
                color="#d8b47a"
                cellOnly={!placingFrom?.pos}
              />
            )}
            {arrival && (
              <RulerShape
                ruler={{ from: hoverCell ?? arrival.now, to: hoverCell ?? arrival.now }}
                grid={grid}
                scale={view.scale}
                label={t("stair.arrival")}
                color="#d8b47a"
                cellOnly
              />
            )}
            {taking && hoverCell && (
              <RulerShape
                ruler={{ from: hoverCell, to: hoverCell }}
                grid={grid}
                scale={view.scale}
                label={taking.ids.length > 1 ? `${taking.leader} +${taking.ids.length - 1}` : taking.leader}
                color="#d8b47a"
                cellOnly
              />
            )}
            {/* Laço (B-86): posto direto no Konva, em `lasso.ts`. */}
            <Rect ref={lassoShape} visible={false} stroke="#d8b47a" fill="#d8b47a1f" />
            {gm && !readOnly && <KitOnMap state={state} scale={view.scale} />}
            {calibRect && <Rect {...calibRect} stroke="#d8b47a" strokeWidth={2 / view.scale} dash={[8 / view.scale, 4 / view.scale]} fill="#d8b47a22" />}
          </Layer>
          {/* Ferramenta Ponte: a prévia e a escolhida com as alças, por cima de tudo (a alça recebe o aperto). */}
          <BridgeLayer
            bridges={state.battle.bridges}
            grid={grid}
            scale={view.scale}
            flat={false}
            editing={gm && tool === "bridge" && !readOnly}
            selectedId={selectedBridgeId}
            draft={bridgeDraft}
            draftOnGpu={groundLit}
          />
          {/* Ferramenta Navio: a prévia e o escolhido com a alça de giro. */}
          {gm && tool === "house" && !readOnly && <HouseEditLayer houses={state.battle.houses} grid={grid} scale={view.scale} />}
          {gm && tool === "ship" && !readOnly && <ShipEditLayer ships={state.battle.ships} grid={grid} scale={view.scale} />}
          {/* Ferramenta Escada: a prévia e a escolhida com as alças. */}
          <StairLayer
            stairs={state.battle.stairs}
            grid={grid}
            scale={view.scale}
            flat={false}
            editing={gm && tool === "stair" && !readOnly}
            selectedId={selectedStairId}
            draft={stairDraft}
            draftOnGpu={groundLit}
          />
          <EffectTipLayer
            effects={state.battle.effects}
            view={view}
            width={size.width}
            casterName={(id) => allCombatants(state).find((c) => c.id === id)?.name}
            canMove={(effect) =>
              tool === "move" && !clickTaken && !readOnly && !(state.pause && !gm) && effectMovable(effect) && (gm || effect.ownerId === state.self.id)
            }
          />
        </Stage>
      )}

      {/* Vinheta: bordas da área do mapa escurecidas (luz de cena no centro); some com "Reduzir efeitos". */}
      {!reduceFx && <div className="map-vignette" />}
      {/* Clima e luz (E26): por cima do mapa e dos tokens, abaixo da barra e dos avisos. */}
      <WeatherOverlay
        weather={weather}
        lights={groundLit ? [] : screenLights(tokens, state.battle.torches, grid, view)}
        film={!groundLit}
        dim={groundLit ? weatherDim : 1}
        soundOnly={weatherInput !== null || offscreen}
      />
      {/* Onde o grupo perdeu inimigos de vista ("?" vermelho): por cima da luz do clima, legível à noite. */}
      {state.battle.fog.enabled && state.battle.fog.vision && <LastSeenOverlay marks={state.battle.fog.lastSeen} grid={grid} view={view} gm={gm} />}

      {!photoArea && !bigScreen && (
        <>
          <MarkerTip markers={state.battle.markers} grid={grid} view={view} />
          <MarkerCard markers={state.battle.markers} gm={gm && !readOnly} compact={compact} />
        </>
      )}
      {menu?.group && <GroupMenu key={`${menu.focus ?? ""}-${menu.x}`} state={state} x={menu.x} y={menu.y} focus={menu.focus} onClose={closeMenu} />}
      {menu && !menu.group && (
        <TokenMenu key={`${menu.id}-${menu.focus ?? ""}-${menu.x}`} state={state} id={menu.id} x={menu.x} y={menu.y} focus={menu.focus} onClose={closeMenu} />
      )}
      {mapMenu && (
        <MapMenu
          key={`${mapMenu.x},${mapMenu.y}`}
          state={state}
          thing={mapMenu.thing}
          point={mapMenu.point}
          x={mapMenu.x}
          y={mapMenu.y}
          onPing={() => sendPing(mapMenu.world)}
          onAddMob={() => setMobDropAt(cellAt(mapMenu.world, grid))}
          onClose={closeMapMenu}
        />
      )}
      {gm && !readOnly && <BestiaryModal templates={state.templates} opened={!!mobDropAt} dropAt={mobDropAt} onClose={() => setMobDropAt(null)} />}
      {hasTrack && !open && <InitiativeTrack state={state} width={bigScreen ? size.width / BIG_TRACK_ZOOM : size.width} onFocus={glideTo} />}
      {open ? (
        <>
          {!readOnly && <MapToolbar tool={tool} gm={gm} compact={false} narrow onFit={fit} onZoom={zoomFromToolbar} paused={!!state.pause} rail />}
          {!gm && <PauseOverlay pause={state.pause} gm={false} />}
          <div className="map-overlays" ref={overlaysRef}>
            {overlays}
          </div>
        </>
      ) : (
        overlays
      )}
    </div>
  );
}

/**
 * A mesa em volta do mapa (L5): o ladrilho do estilo da cena cobre a parte visível (acompanha o zoom: o
 * tamanho é em casas) e, com imagem, o mapa ganha uma sombra projetada, como papel pousado na mesa.
 */
/**
 * Moldura sem a placa de vídeo (docs/design/moldura.md): só o recurso de emergência. A mesa cobre o que está fora
 * da cena e uma faixa escura com filete claro marca a borda.
 */
function FrameFallback({
  frame,
  style,
  grid,
  view,
  size,
}: {
  frame: SceneFrame;
  style: TableStyle;
  grid: MapConfig;
  view: View;
  size: { width: number; height: number };
}) {
  return (
    <Shape
      sceneFunc={(kctx) => {
        const ctx = kctx._context;
        const { x0, y0, x1, y1 } = visibleWorld(view, size);
        const w = x1 - x0;
        const h = y1 - y0;
        const left = grid.offsetX;
        const top = grid.offsetY;
        const right = left + frame.cols * grid.cellPx;
        const bottom = top + frame.rows * grid.cellPx;
        const tile = tableTile(style);
        const pattern = ctx.createPattern(tile, "repeat");
        if (pattern) {
          pattern.setTransform(new DOMMatrix().translate(grid.offsetX, grid.offsetY).scale((TILE_CELLS[style] * grid.cellPx) / tile.width));
          ctx.fillStyle = pattern;
          ctx.beginPath();
          ctx.rect(x0, y0, w, h);
          ctx.rect(left, top, right - left, bottom - top);
          ctx.fill("evenodd");
        }
        const band = grid.cellPx * 0.75;
        ctx.lineWidth = band;
        ctx.strokeStyle = "#5a3a1c";
        ctx.strokeRect(left - band / 2, top - band / 2, right - left + band, bottom - top + band);
        ctx.lineWidth = Math.max(1, grid.cellPx * 0.05);
        ctx.strokeStyle = "#c8a05a";
        ctx.strokeRect(left - band * 0.2, top - band * 0.2, right - left + band * 0.4, bottom - top + band * 0.4);
      }}
    />
  );
}

function TableShape({
  style,
  grid,
  view,
  size,
  bounds,
}: {
  style: TableStyle;
  grid: MapConfig;
  view: View;
  size: { width: number; height: number };
  bounds: { width: number; height: number } | null;
}) {
  return (
    <Shape
      sceneFunc={(kctx) => {
        const ctx = kctx._context;
        const { x0, y0, x1, y1 } = visibleWorld(view, size);
        const w = x1 - x0;
        const h = y1 - y0;
        const tile = tableTile(style);
        const pattern = ctx.createPattern(tile, "repeat");
        if (pattern) {
          const k = (TILE_CELLS[style] * grid.cellPx) / tile.width;
          pattern.setTransform(new DOMMatrix().translate(grid.offsetX, grid.offsetY).scale(k));
          ctx.fillStyle = pattern;
          ctx.fillRect(x0, y0, w, h);
        }
        if (bounds && style === "leather") {
          // Tapete de mestre: costura em volta do mapa.
          const m = grid.cellPx * 0.3;
          ctx.save();
          ctx.setLineDash([grid.cellPx * 0.18, grid.cellPx * 0.12]);
          ctx.lineCap = "round";
          ctx.lineWidth = grid.cellPx * 0.045;
          ctx.strokeStyle = "rgba(0,0,0,.6)";
          ctx.strokeRect(-m, -m + ctx.lineWidth, bounds.width + m * 2, bounds.height + m * 2);
          ctx.strokeStyle = "rgba(226,200,150,.75)";
          ctx.strokeRect(-m, -m, bounds.width + m * 2, bounds.height + m * 2);
          ctx.restore();
        }
        if (bounds) {
          ctx.save();
          ctx.shadowColor = "rgba(0,0,0,.75)";
          ctx.shadowBlur = grid.cellPx * 0.6;
          ctx.shadowOffsetY = grid.cellPx * 0.2;
          ctx.fillStyle = "#000";
          ctx.fillRect(0, 0, bounds.width, bounds.height);
          ctx.restore();
        }
      }}
    />
  );
}

/** Borda do mapa escurecida por dentro (o papel pousado na mesa); some com "Reduzir efeitos". */
function MapEdgeShape({ bounds, grid }: { bounds: { width: number; height: number }; grid: MapConfig }) {
  return (
    <Shape
      sceneFunc={(kctx) => {
        const ctx = kctx._context;
        const { width: W, height: H } = bounds;
        const e = Math.min(grid.cellPx * 0.6, W / 4, H / 4);
        const side = (x: number, y: number, w: number, h: number, gx0: number, gy0: number, gx1: number, gy1: number) => {
          const g = ctx.createLinearGradient(gx0, gy0, gx1, gy1);
          g.addColorStop(0, "rgba(10,6,2,.45)");
          g.addColorStop(1, "rgba(10,6,2,0)");
          ctx.fillStyle = g;
          ctx.fillRect(x, y, w, h);
        };
        side(0, 0, W, e, 0, 0, 0, e);
        side(0, H - e, W, e, 0, H, 0, H - e);
        side(0, 0, e, H, 0, 0, e, 0);
        side(W - e, 0, e, H, W, 0, W - e, 0);
      }}
    />
  );
}

/**
 * Hexes de uma pincelada (Passo 16): a prévia da passada (preenchida) ou o pincel sob o mouse (contorno).
 * No quadrado, o mapa continua desenhando retângulos.
 */
function CellMarks({
  cells,
  grid,
  ...style
}: {
  cells: GridPos[];
  grid: MapConfig;
  fill?: string;
  opacity?: number;
  stroke?: string;
  strokeWidth?: number;
  dash?: number[];
}) {
  return (
    <Shape
      listening={false}
      {...style}
      sceneFunc={(kctx, shape) => {
        const geometry = geometryOf(grid.grid);
        kctx.beginPath();
        for (const cell of cells) {
          const corners = geometry.polygon(cell).map((corner) => toWorld(corner, grid));
          kctx.moveTo(corners[0].x, corners[0].y);
          for (const corner of corners.slice(1)) kctx.lineTo(corner.x, corner.y);
          kctx.closePath();
        }
        kctx.fillStrokeShape(shape);
      }}
    />
  );
}

/** Hexes desenhados por quadro, no máximo (Passo 16); acima disso o grid hex não aparece. */
const HEX_GRID_MAX_CELLS = 12_000;
/** Lado da área desenhada com a folga do arraste, em telas (os limites de linhas do grid crescem junto). */
const PAN_AREA = 1 + 2 * PAN_MARGIN;

/**
 * A parte do mapa à vista (coordenadas do mapa), com a folga do arraste em volta: no meio do gesto o palco anda sem o
 * React redesenhar, e a borda que entra já está desenhada.
 */
function visibleWorld(view: View, size: { width: number; height: number }): { x0: number; y0: number; x1: number; y1: number } {
  const marginX = (size.width * PAN_MARGIN) / view.scale;
  const marginY = (size.height * PAN_MARGIN) / view.scale;
  const x0 = -view.x / view.scale - marginX;
  const y0 = -view.y / view.scale - marginY;
  return { x0, y0, x1: x0 + size.width / view.scale + 2 * marginX, y1: y0 + size.height / view.scale + 2 * marginY };
}

function GridLines({ grid, view, size, onImage }: { grid: MapConfig; view: View; size: { width: number; height: number }; onImage: boolean }) {
  return (
    <Shape
      sceneFunc={(ctx) => {
        // Só desenha as linhas visíveis: o grid é "infinito".
        const { x0, y0, x1, y1 } = visibleWorld(view, size);
        const { cellPx, offsetX, offsetY } = grid;
        if ((x1 - x0) / cellPx + (y1 - y0) / cellPx > 800 * PAN_AREA) return;

        ctx.beginPath();
        if (isHex(grid)) {
          // Hex (Passo 16): o contorno de cada hex visível (uma casa de folga nas bordas).
          const geometry = geometryOf(grid.grid);
          const first = cellAt({ x: x0, y: y0 }, grid);
          const last = cellAt({ x: x1, y: y1 }, grid);
          // Desenha hex a hex: com o mapa muito afastado seriam centenas de milhares por quadro (trava o arraste).
          // Como no quadrado, a partir de um tanto o grid some (as casas já nem dão para ver).
          if ((last.col - first.col + 3) * (last.row - first.row + 3) > HEX_GRID_MAX_CELLS * PAN_AREA * PAN_AREA) return;
          // Os cantos do hex são os mesmos em volta de qualquer centro: calculados uma vez.
          const origin = geometry.center({ col: 0, row: 0 });
          const around = geometry.polygon({ col: 0, row: 0 }).map((corner) => ({ x: (corner.x - origin.x) * cellPx, y: (corner.y - origin.y) * cellPx }));
          for (let row = first.row - 1; row <= last.row + 1; row++) {
            for (let col = first.col - 1; col <= last.col + 1; col++) {
              const center = cellCenter({ col, row }, grid);
              ctx.moveTo(center.x + around[0].x, center.y + around[0].y);
              for (let corner = 1; corner < around.length; corner++) ctx.lineTo(center.x + around[corner].x, center.y + around[corner].y);
              ctx.closePath();
            }
          }
        } else {
          for (let x = offsetX + Math.floor((x0 - offsetX) / cellPx) * cellPx; x <= x1; x += cellPx) {
            ctx.moveTo(x, y0);
            ctx.lineTo(x, y1);
          }
          for (let y = offsetY + Math.floor((y0 - offsetY) / cellPx) * cellPx; y <= y1; y += cellPx) {
            ctx.moveTo(x0, y);
            ctx.lineTo(x1, y);
          }
        }
        // Linhas escuras: sobre a imagem e sobre a mesa (L5). Com cor escolhida pelo mestre, meio transparente.
        ctx.strokeStyle = !onImage ? "rgba(255,255,255,0.09)" : grid.gridColor ? `${grid.gridColor}80` : "rgba(0,0,0,0.45)";
        ctx.lineWidth = 1 / view.scale;
        ctx.stroke();
      }}
    />
  );
}

function RulerShape({
  ruler,
  grid,
  scale,
  label,
  color,
  cellOnly = false,
}: {
  ruler: Ruler;
  grid: MapConfig;
  scale: number;
  label?: string;
  color: string;
  /** Só a casa de destino com o nome, sem medir (colocar no mapa sem ninguém de referência). */
  cellOnly?: boolean;
}) {
  const t = useT();
  const geometry = geometryOf(grid.grid);
  const hex = isHex(grid);
  const a = cellCenter(ruler.from, grid);
  const b = cellCenter(ruler.to, grid);
  const cells = geometry.distance(ruler.from, ruler.to);
  const feet = cells * grid.feetPerCell;
  const fs = 14 / scale;
  const counted = t(hex ? "map.hexes" : "map.squares", { n: cells });
  const text = cellOnly ? (label ?? "") : `${feet} ft · ${counted}${label ? ` (${label})` : ""}`;
  // Hex: realça os hexes por onde a linha passa (no quadrado, só a casa de destino, como sempre).
  const lit = hex && !cellOnly ? cellsAlong(ruler.from, ruler.to, grid.grid) : [ruler.to];

  return (
    <Group>
      {hex ? (
        <Shape
          listening={false}
          fill={`${color}33`}
          sceneFunc={(kctx, shape) => {
            kctx.beginPath();
            for (const cell of lit) {
              const corners = geometry.polygon(cell).map((corner) => toWorld(corner, grid));
              kctx.moveTo(corners[0].x, corners[0].y);
              for (const corner of corners.slice(1)) kctx.lineTo(corner.x, corner.y);
              kctx.closePath();
            }
            kctx.fillShape(shape);
          }}
        />
      ) : (
        <Rect
          x={grid.offsetX + ruler.to.col * grid.cellPx}
          y={grid.offsetY + ruler.to.row * grid.cellPx}
          width={grid.cellPx}
          height={grid.cellPx}
          fill={`${color}33`}
        />
      )}
      {!cellOnly && <Line points={[a.x, a.y, b.x, b.y]} stroke={color} strokeWidth={3 / scale} dash={[10 / scale, 6 / scale]} />}
      {!cellOnly && <Circle x={a.x} y={a.y} radius={5 / scale} fill={color} />}
      <Circle x={b.x} y={b.y} radius={5 / scale} fill={color} />
      <Text
        x={b.x + 10 / scale}
        y={b.y - fs * 1.6}
        text={text}
        fontSize={fs}
        fontStyle="bold"
        fill="#ffffff"
        stroke="#000000"
        strokeWidth={3 / scale}
        fillAfterStrokeEnabled
      />
    </Group>
  );
}

/** Em `memo`: a barra não muda com o envio do servidor (zoom e enquadrar chegam estáveis). */
/**
 * Martelo da barra do mapa, só no modo *Jogar* (B-32): abre a barra de construir sem trocar de modo, para um ajuste
 * rápido no meio da cena; aceso enquanto ela está à vista. No *Preparar* a barra já fica sempre aberta.
 */
function BuildHammer({ narrow }: { narrow: boolean }) {
  const t = useT();
  const mode = useGmMode();
  const shown = useBuildDockShown();
  // Voltando ao *Jogar*, a barra recolhe e o mapa volta a Mover (no *Preparar* ela ficava aberta por ser o modo).
  useEffect(() => {
    if (mode === "play") closeBuildDock();
  }, [mode]);
  if (mode !== "play") return null;
  const toggle = () => (shown ? closeBuildDock() : openBuildDock());
  return (
    <Tooltip label={<TipTitle title={t("build.title")}>{t("build.hammerTip")}</TipTitle>}>
      {narrow ? (
        <ActionIcon
          data-tour="build-hammer"
          size="lg"
          variant={shown ? "filled" : "subtle"}
          color={shown ? "bronze" : "gray"}
          onClick={toggle}
          aria-label={t("build.title")}
          aria-pressed={shown}
        >
          <IconHammer size={16} />
        </ActionIcon>
      ) : (
        <Button
          data-tour="build-hammer"
          variant={shown ? "filled" : "subtle"}
          color={shown ? "bronze" : "gray"}
          onClick={toggle}
          leftSection={<IconHammer size={14} />}
          aria-pressed={shown}
        >
          {t("build.title")}
        </Button>
      )}
    </Tooltip>
  );
}

const MapToolbar = memo(function MapToolbar({
  tool,
  gm,
  compact,
  narrow,
  onFit,
  onZoom,
  paused,
  rail = false,
}: {
  tool: string;
  gm: boolean;
  /** Jogo pausado (Passo 7): o botão de pausa do mestre vira Retomar. */
  paused: boolean;
  compact: boolean;
  /** Mapa estreito: ferramentas só com ícone. */
  narrow: boolean;
  onFit: () => void;
  onZoom?: (factor: number) => void;
  /** Mapa aberto: em pé na borda esquerda, com o nome embaixo de cada ícone e o zoom no fim. */
  rail?: boolean;
}) {
  const t = useT();
  // Reduzir efeitos e Câmera segue a vez ficam só em Configurações → Este dispositivo (B-32).
  if (compact) {
    // Celular (E23): só ícones, alvos de toque maiores; zoom é com pinça.
    const tools = [
      { id: "move", label: t("map.moveTip"), icon: IconHandStop },
      { id: "ruler", label: t("map.rulerTipMobile"), icon: IconRuler2 },
      { id: "area", label: t("map.areaTipMobile"), icon: IconSparkles },
      { id: "ping", label: t("map.pingTip"), icon: IconHandFinger },
      { id: "draw", label: t("draw.arrowsTip"), icon: IconArrowUpRight },
    ] as const;
    return (
      <Paper className="map-toolbar" p={4} shadow="md" radius="md">
        <MGroup gap={4} wrap="nowrap">
          {tools.map(({ id, label, icon: Icon }) => (
            <Tooltip key={id} label={label}>
              <ActionIcon
                size="lg"
                variant={tool === id ? "filled" : "subtle"}
                color={tool === id ? "bronze" : "gray"}
                onClick={() => setTool(tool === id && id !== "move" ? "move" : id)}
                data-tour={`tool-${id}`}
                aria-label={label}
                aria-pressed={tool === id}
              >
                <Icon size={18} />
              </ActionIcon>
            </Tooltip>
          ))}
          <Divider orientation="vertical" mx={2} />
          <Tooltip label={t("map.fit")}>
            <ActionIcon size="lg" variant="subtle" color="gray" onClick={onFit} aria-label={t("map.fit")}>
              <IconFocusCentered size={18} />
            </ActionIcon>
          </Tooltip>
        </MGroup>
      </Paper>
    );
  }

  // Mapa estreito (colunas largas): as ferramentas ficam só com o ícone, para a barra caber.
  const tools = [
    { id: "move", text: t("map.move"), label: t("map.moveTip"), icon: IconHandStop },
    { id: "ruler", text: t("map.ruler"), label: t("map.rulerTip"), icon: IconRuler2 },
    { id: "area", text: t("map.area"), label: t("map.areaTip"), icon: IconSparkles },
    { id: "ping", text: t("map.ping"), label: t("map.pingTip"), icon: IconHandFinger },
    gm
      ? ({ id: "draw", text: t("draw.tool"), label: t("draw.toolTip"), icon: IconPencil } as const)
      : ({ id: "draw", text: t("draw.arrows"), label: t("draw.arrowsTip"), icon: IconArrowUpRight } as const),
    ...(gm ? ([{ id: "fog", text: t("fog.tool"), label: t("fog.toolTip"), icon: IconCloudFog }] as const) : []),
  ] as const;
  if (rail)
    return (
      <Paper className="map-rail" component="nav" aria-label={t("map.tools")} shadow="md">
        {tools.map(({ id, text, label, icon: Icon }) => (
          <Tooltip
            key={id}
            position="right"
            label={
              <TipTitle title={text} shortcut={TOOL_KEYS[id]}>
                {label}
              </TipTitle>
            }
          >
            <UnstyledButton
              className="rail-btn"
              onClick={() => setTool(tool === id && id !== "move" ? "move" : id)}
              data-tour={`tool-${id}`}
              aria-pressed={tool === id}
            >
              <Icon size={20} />
              <span>{text}</span>
            </UnstyledButton>
          </Tooltip>
        ))}
        {gm && tool === "calibrate" && (
          <UnstyledButton className="rail-btn" onClick={() => setTool("move")}>
            <IconX size={20} />
            <span>{t("common.cancel")}</span>
          </UnstyledButton>
        )}
        <span className="rail-line" />
        {gm && (
          <span className="rail-pair">
            <BuildHammer narrow />
            <PauseButton paused={paused} size="lg" />
          </span>
        )}
        <span className="rail-pair">
          <Tooltip label={t("map.zoomOut")} position="right">
            <ActionIcon size="lg" onClick={() => onZoom?.(1 / 1.25)} aria-label={t("map.zoomOut")}>
              <IconMinus size={16} />
            </ActionIcon>
          </Tooltip>
          <Tooltip label={t("map.zoomIn")} position="right">
            <ActionIcon size="lg" onClick={() => onZoom?.(1.25)} aria-label={t("map.zoomIn")}>
              <IconPlus size={16} />
            </ActionIcon>
          </Tooltip>
        </span>
        <Tooltip label={t("map.fit")} position="right">
          <UnstyledButton className="rail-btn" onClick={onFit} aria-label={t("map.fit")}>
            <IconFocusCentered size={20} />
          </UnstyledButton>
        </Tooltip>
      </Paper>
    );
  return (
    <Paper className="map-toolbar" p={4} shadow="md" radius="md">
      <MGroup gap={4} wrap="nowrap">
        {tools.map(({ id, text, label, icon: Icon }) => (
          <Tooltip
            key={id}
            label={
              <TipTitle title={text} shortcut={TOOL_KEYS[id]}>
                {label}
              </TipTitle>
            }
          >
            {narrow ? (
              <ActionIcon
                size="lg"
                variant={tool === id ? "filled" : "subtle"}
                color={tool === id ? "bronze" : "gray"}
                onClick={() => setTool(tool === id && id !== "move" ? "move" : id)}
                data-tour={`tool-${id}`}
                aria-label={text}
                aria-pressed={tool === id}
              >
                <Icon size={16} />
              </ActionIcon>
            ) : (
              <Button
                data-tour={`tool-${id}`}
                variant={tool === id ? "filled" : "subtle"}
                color={tool === id ? "bronze" : "gray"}
                onClick={() => setTool(tool === id && id !== "move" ? "move" : id)}
                leftSection={<Icon size={14} />}
                aria-pressed={tool === id}
              >
                {text}
              </Button>
            )}
          </Tooltip>
        ))}
        {gm && tool === "calibrate" && <Button onClick={() => setTool("move")}>{t("map.cancelCalibration")}</Button>}
        {gm && <BuildHammer narrow={narrow} />}
        {gm && <PauseButton paused={paused} size="lg" />}
      </MGroup>
    </Paper>
  );
});

/** Zoom e enquadrar, no canto do mapa (B-106): são da vista, não ferramentas, e a barra de cima fica menor. */
const MapZoom = memo(function MapZoom({ onZoom, onFit }: { onZoom: (factor: number) => void; onFit: () => void }) {
  const t = useT();
  const buttons = [
    { label: t("map.zoomOut"), icon: IconMinus, run: () => onZoom(1 / 1.25) },
    { label: t("map.zoomIn"), icon: IconPlus, run: () => onZoom(1.25) },
    { label: t("map.fit"), icon: IconFocusCentered, run: onFit },
  ];
  return (
    <Paper className="map-zoom" p={4} shadow="md" radius="md">
      <MGroup gap={2} wrap="nowrap">
        {buttons.map(({ label, icon: Icon, run }) => (
          <Tooltip key={label} label={label}>
            <ActionIcon size="lg" onClick={run} aria-label={label}>
              <Icon size={16} />
            </ActionIcon>
          </Tooltip>
        ))}
      </MGroup>
    </Paper>
  );
});

/** Forma e tamanho da área (ferramenta Área). */
function AreaOptions({ canFix, locked, onFix }: { canFix: boolean; locked: boolean; onFix: () => void }) {
  const t = useT();
  const { areaKind, areaFeet, areaPreset } = useApp(useShallow((s) => ({ areaKind: s.areaKind, areaFeet: s.areaFeet, areaPreset: s.areaPreset })));
  const caster = useAimOrigin(areaKind);
  return (
    <Paper className="map-options" p="sm" shadow="md" radius="md">
      <MGroup gap="xs" wrap="nowrap" align="flex-end">
        <SegmentedControl
          size="xs"
          data={AREA_KINDS.map((k) => ({ value: k, label: t(AREA_LABEL[k]) }))}
          value={areaKind}
          onChange={(v) => useApp.setState({ areaKind: v as AreaKind, areaFeet: AREA_DEFAULT_FEET[v as AreaKind], areaSpell: null })}
          aria-label={t("area.shape")}
        />
        <Tooltip label={t("area.feetOf", { what: t(AREA_MEASURE[areaKind]) })}>
          <NumberInput
            w={84}
            min={LIMITS.areaFeet.min}
            max={LIMITS.areaFeet.max}
            step={5}
            allowDecimal={false}
            allowNegative={false}
            clampBehavior="blur"
            suffix=" ft"
            value={areaFeet}
            onChange={(v) => {
              const n = Number(v);
              if (Number.isInteger(n) && n >= LIMITS.areaFeet.min && n <= LIMITS.areaFeet.max) useApp.setState({ areaFeet: n });
            }}
            aria-label={t("area.sizeOf", { what: t(AREA_MEASURE[areaKind]) })}
          />
        </Tooltip>
      </MGroup>
      <MGroup gap="xs" wrap="nowrap" justify="space-between" mt={4}>
        <MText size="xs" c="dimmed">
          {caster ? t("area.hintFrom", { name: caster }) : t("area.hint")}
        </MText>
        {/* Regra da mesa: fora da vez, `data-disabled` para a dica explicar o porquê. */}
        <Tooltip label={locked ? t("rules.effectLocked") : t("area.fixTip")}>
          <Button
            size="compact-xs"
            disabled={!canFix}
            data-disabled={locked || undefined}
            leftSection={<IconPin size={12} />}
            onClick={() => !locked && onFix()}
            style={{ flex: "none" }}
          >
            {areaPreset ? t("area.fixAs", { effect: presetLabel(areaPreset) }) : t("area.fix")}
          </Button>
        </Tooltip>
      </MGroup>
    </Paper>
  );
}

/**
 * Mobs repetidos no mapa ("Goblin 1", "Goblin 2"…, numerados pelo servidor): o número de cada um, para a
 * placa mostrar só "2". Mob sozinho com aquele nome-base fica com o nome inteiro.
 */
function repeatedNumbers(tokens: CombatantView[]): Map<string, number> {
  const groups = new Map<string, { id: string; n: number }[]>();
  for (const c of tokens) {
    if (c.type !== "mob" || c.boss) continue;
    const m = /^(.*\S) (\d+)$/.exec(c.name);
    if (!m) continue;
    const list = groups.get(m[1]) ?? [];
    list.push({ id: c.id, n: Number(m[2]) });
    groups.set(m[1], list);
  }
  const out = new Map<string, number>();
  for (const list of groups.values()) if (list.length > 1) for (const { id, n } of list) out.set(id, n);
  return out;
}

// O fundo do mapa só redesenha quando muda (a função de desenho nova a cada render forçaria a camada com a
// imagem inteira a cada envio do servidor, e isso pesa em celular).
const MemoTable = memo(TableShape);
const MemoEdge = memo(MapEdgeShape);
const MemoGrid = memo(GridLines);
