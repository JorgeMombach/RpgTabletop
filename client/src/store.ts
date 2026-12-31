import { create } from "zustand";
import { useMemo } from "react";
import type { DrawMode, FogShape, WallMode } from "./optionLabels";
import { DEFAULT_THEME, parseTheme, type ThemeId } from "./themes/themes";
import { DEFAULT_SCREEN_LAYOUT, parseScreenLayout, type ScreenLayout } from "./screenLayout";
import type { ScatterSet } from "./map/scatter";
import {
  WALL_THICKNESS,
  type Area,
  type AreaKind,
  type ClientState,
  type Handout,
  type JournalEntry,
  type FloorChunks,
  type FloorMaterial,
  type ReliefChunks,
  type TerrainChunks,
  type StreetMaterial,
  type TerrainId,
  type JoinError,
  type MapImagePayload,
  type MapPoint,
  type ChestStyle,
  type EffectPreset,
  type MapTorchColor,
  type MapTorchStyle,
  type PropKind,
  type Role,
  type Ruler,
  type WallStyle,
  type BridgeKind,
  type BridgeWidth,
  type StairExit,
  type ShipKind,
  type HouseCover,
  type HouseModel,
  type ShipSize,
  type StairMaterial,
  type StairShape,
  parseMapQuality,
  type MapQuality,
} from "@rpg/shared";
import type { MapTool } from "./map/mapTool";
import { IS_BIG_SCREEN, ON_TABLE_COMPUTER } from "./bigscreen/bigScreenMode";
import { addToGroup, coherentSelection, groupEligible, NO_GROUP, removeFromSelection, toggleInGroup, type Selection } from "./map/groupSelection";

/** Quanto tempo um ping fica no mapa. */
export const PING_MS = 2600;

export type { MapTool };

/** Pincel do Piso (docs/design/pisos.md): material, sentido das tábuas, modo e raio (pincel e borracha), em casas. */
/**
 * O que o pincel da ferramenta Terreno faz: um terreno, o calçamento de rua (que é piso por dentro), a borracha de tudo
 * isso, a borracha só do calçamento, ou a linha de correnteza e a borracha dela.
 */
export type TerrainBrushKind = TerrainId | StreetMaterial | "erase" | "streetErase" | "current" | "currentErase";

export interface FloorBrush {
  material: FloorMaterial;
  vertical: boolean;
  mode: "room" | "rect" | "brush" | "erase";
  radius: number;
}

/** Tamanho inicial de cada forma, em pés (os exemplos mais comuns do 5e). */
export const AREA_DEFAULT_FEET: Record<AreaKind, number> = { cone: 15, sphere: 20, cylinder: 20, line: 30, cube: 10 };

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Preferências deste navegador: animação dos dados e log destacado (E22); efeitos reduzidos (E26, L6); câmera seguindo a
 * vez (L6); medidor de fps e qualidade do mapa (docs/design/desempenho.md); tema da interface.
 */
const PREFS_KEY = "rpg.dicePrefs";
type DicePrefs = {
  diceAnim: boolean;
  logDetached: boolean;
  reduceFx: boolean;
  followTurn: boolean;
  pingLook: boolean;
  showFps: boolean;
  mapQuality: MapQuality;
  /** Tema da interface (B-106). */
  theme: ThemeId;
  /** Colunas dos lados, ou o mapa na tela toda (ADR-32). */
  screenLayout: ScreenLayout;
  /** Seletor de andares recolhido, e o contorno do andar de baixo (B-88, mestre). */
  storeysFolded: boolean;
  storeyGuide: boolean;
};

function readPrefs(): DicePrefs {
  const prefs = readSavedPrefs();
  // No telão (B-94), os dados sempre rolam e a câmera é a dele: o que está guardado pode ser a escolha do mestre para a mesa.
  return IS_BIG_SCREEN ? { ...prefs, diceAnim: true, followTurn: false, showFps: false, mapQuality: "auto" } : prefs;
}

function readSavedPrefs(): DicePrefs {
  try {
    const p = JSON.parse(localStorage.getItem(PREFS_KEY) ?? "{}");
    return {
      diceAnim: p.diceAnim !== false,
      logDetached: p.logDetached === true,
      reduceFx: p.reduceFx === true,
      followTurn: p.followTurn === true,
      pingLook: p.pingLook === true,
      showFps: p.showFps === true,
      mapQuality: parseMapQuality(p.mapQuality),
      theme: parseTheme(p.theme),
      screenLayout: parseScreenLayout(p.screenLayout),
      storeysFolded: p.storeysFolded === true,
      storeyGuide: p.storeyGuide !== false,
    };
  } catch {
    return {
      diceAnim: true,
      logDetached: false,
      reduceFx: false,
      followTurn: false,
      pingLook: false,
      showFps: false,
      mapQuality: "auto",
      theme: DEFAULT_THEME,
      screenLayout: DEFAULT_SCREEN_LAYOUT,
      storeysFolded: false,
      storeyGuide: true,
    };
  }
}

export interface AppStore extends DicePrefs {
  connected: boolean;
  /** Papel que esta conexão receberá (antes de entrar). */
  probedRole: Role | null;
  joining: boolean;
  joinError: JoinError | null;
  /** Espelho do estado do servidor, já filtrado para este cliente. */
  state: ClientState | null;
  /** Imagem do mapa (chega separada do estado). */
  mapImage: MapImagePayload;
  /** Réguas que outras pessoas estão medindo agora. */
  rulers: Record<string, { name: string; ruler: Ruler }>;
  /**
   * Pings no mapa dos últimos segundos (de todos, inclusive os meus). `color`: a do personagem de quem pingou
   * (B-61); sem ela (mestre, jogador sem personagem), a cor de sempre.
   */
  pings: { id: number; playerId: string; name: string; at: MapPoint; color?: string }[];
  /** Mestre vendo como um jogador (Passo 11): o jogador escolhido e o estado que ele recebe. */
  viewAsId: string | null;
  preview: ClientState | null;
  /** "Olhem aqui" do mestre (Passo 7): o mapa desliza até o ponto; `seq` muda a cada pedido. */
  lookAt: { at: MapPoint; seq: number } | null;
  /** Áreas de magia que outras pessoas estão mostrando agora. */
  areas: Record<string, { name: string; area: Area; spell?: string }>;
  /** Forma e tamanho escolhidos na ferramenta de área. */
  areaKind: AreaKind;
  areaFeet: number;
  /** Magia que abriu a ferramenta *Área* (B-98): o nome vai junto da área até trocar a forma ou a ferramenta. */
  areaSpell: string | null;
  /** Ferramenta de desenho do mestre: formato (ou borracha), cor, espessura e "só eu vejo". */
  drawMode: DrawMode;
  drawColor: string;
  drawWidth: number;
  drawHidden: boolean;
  /** Ferramenta Paredes do mestre: modo e a porta escolhida (para trancar, esconder ou apagar). */
  wallMode: WallMode;
  /** Pontas da parede: nos cantos do grid ou livres (L5). */
  wallSnap: boolean;
  /** Espessura das próximas paredes e portas, em casas (L5). */
  wallThick: number;
  /** Desenho das próximas paredes (e do "Trocar desenho"); `null` = o da cena. */
  wallDrawStyle: WallStyle | null;
  selectedDoorId: string | null;
  /** Ferramenta Névoa do mestre: revelar ou cobrir, pincel ou retângulo, lado do pincel em casas. */
  fogReveal: boolean;
  fogShape: FogShape;
  fogBrush: number;
  /** Combatente aberto no painel "Selecionado" (local, não sincroniza). */
  selectedId: string | null;
  /**
   * Seleção múltipla (B-86, local): o grupo, com `selectedId` (o principal) dentro; vazio com um só. Quem mantém os dois
   * coerentes é o próprio store (abaixo do `create`).
   */
  groupIds: string[];
  /** Conta cada escolha: clicar de novo em quem já está escolhido também traz a ficha à vista. */
  picks: number;
  /** Uma rolagem de iniciativa por template: vale nas duas disposições da tela e em *Iniciativa de novo*. */
  initGrouped: boolean;
  /**
   * Mira do ataque (B-30), só neste navegador: os alvos escolhidos (valem para as rolagens seguintes de ataque e dano)
   * e se o próximo clique num token mira em vez de selecionar.
   */
  aimIds: string[];
  /** Área do mapa na mira (B-30, ataque em área): o clarão cobre a forma dela. */
  aimEffectId: string | null;
  aiming: boolean;
  /** Área que esta pessoa marcou com a ferramenta Área, ainda não fixada: o dano rolado lista quem está dentro (B-97). */
  markedArea: Area | null;
  /** Nome usado antes de "Sair", para preencher a tela de entrada. */
  lastName: string;
  tool: MapTool;
  /** Retângulo desenhado pelo mestre na calibração (pixels do mapa). */
  calibRect: Rect | null;
  /** Centro da visão atual do mapa, em pixels do mapa. */
  viewCenter: { x: number; y: number };
  /** Hora do último arquivo salvo ou carregado (E18); `null` = nenhum. Se há o que salvar, quem diz é o servidor. */
  savedAt: Date | null;
  /**
   * Tokens esperando um clique no mapa: conjurados (E21), um por clique, com a distância até quem conjurou
   * (`fromId`), ou o personagem posto pelo celular (sem `fromId`).
   */
  placing: { ids: string[]; fromId?: string } | null;
  /** Levar o grupo: o próximo clique no mapa diz onde os aliados chegam (painel Cenas). */
  gathering: boolean;
  /** *Levar o grupo ao abrir* (painel Cenas): vale para qualquer cena aberta, também a recém-gerada. */
  bringParty: boolean;
  /**
   * Rolagens que ainda estão caindo na animação deste navegador (E26): o log mostra "rolando…"
   * e só revela o resultado quando os dados param.
   */
  rolling: string[];
  /** Ferramenta Tochas: desenho que o próximo clique coloca, ou a borracha. */
  torchStyle: MapTorchStyle;
  torchErase: boolean;
  /** Cor da luz da próxima fonte (docs/design/luzes.md). */
  torchColor: MapTorchColor;
  /** Ferramenta Baús: desenho do próximo baú; baú aberto no editor (mestre). */
  chestStyle: ChestStyle;
  editingChestId: string | null;
  /** Baú que acabou de ser posto e ainda não foi salvo: fechar a janela sem salvar tira ele do mapa. */
  newChestId: string | null;
  /** Baú com a janela de loot aberta nesta tela (abre sozinha quando alguém abre um baú). */
  lootChestId: string | null;
  /** Efeito que a área vai virar ao fixar, escolhido na busca Ctrl+K (B-101); `null` = escolhe na janela. Trocar de ferramenta limpa. */
  areaPreset: EffectPreset | null;
  /** Ferramenta Pincel (mestre): tipo e cor do efeito, apagar em vez de pintar, lado do pincel em casas. */
  paintPreset: EffectPreset;
  paintColor: string;
  paintErase: boolean;
  paintSize: number;
  /**
   * Ferramenta Terreno (mestre): um terreno, a borracha ou os modos da correnteza (riscar e apagar linhas); raio em
   * casas, força e `shape` (pincel livre ou retângulo de canto a canto).
   */
  terrainBrush: { terrain: TerrainBrushKind; radius: number; strength: number; shape: "brush" | "rect" };
  /** Pincel do Relevo (docs/design/relevo.md): nível e borda, ou (modo `dunes`) só a altura das dunas, de 0 a 3. */
  reliefBrush: { level: number; soft: boolean; radius: number; mode: "level" | "dunes"; dune: number };
  floorBrush: FloorBrush;
  /** Ferramenta Ponte (docs/design/pontes.md): o tipo e a largura da próxima ponte. */
  bridgeBrush: { kind: BridgeKind; width: BridgeWidth };
  /** Ponte escolhida com a ferramenta Ponte (alças nas pontas; o painel muda tipo e largura dela). */
  selectedBridgeId: string | null;
  /** Ferramenta Navio (docs/design/navio.md): tamanho, mastros e variação do próximo (a prévia mostra esse, o clique põe o mesmo). */
  shipBrush: { kind: ShipKind; size: ShipSize; rigging: boolean; seed: number };
  /** Navio escolhido com a ferramenta Navio (alça de giro na proa; o painel muda o tamanho, os mastros e a variação). */
  selectedShipId: string | null;
  /** Ferramenta Casa (docs/design/gerador.md): formato, telhado, giro e variação da próxima (a prévia mostra essa). */
  houseBrush: { model: HouseModel; cover: HouseCover; rotation: number; seed: number; blocks: boolean };
  /** Casa escolhida com a ferramenta Casa (alça de giro; o painel muda as opções dela). */
  selectedHouseId: string | null;
  /** Ferramenta Escada (docs/design/escadas.md): formato, material, largura (ou diâmetro) e sentido da próxima escada. */
  stairBrush: { shape: StairShape; material: StairMaterial; width: BridgeWidth; exit: StairExit };
  /** Escada escolhida com a ferramenta Escada (alças nos pontos; o painel muda as opções dela). */
  selectedStairId: string | null;
  /** Ferramenta Objetos (mestre): o tipo do próximo e o objeto escolhido (alças de tamanho e giro). */
  propKind: PropKind;
  selectedPropId: string | null;
  /** Pôr um objeto, espalhar um conjunto (pincel) ou apagar com o pincel; conjunto, lado do pincel e densidade. */
  propMode: "place" | "scatter" | "erase";
  scatterSet: ScatterSet;
  scatterSize: number;
  scatterDensity: number;
  /** Ficha completa aberta no modal (duplo clique no token ou botão Ficha; só no computador). */
  sheetId: string | null;
  /** Aba pedida ao abrir a ficha (busca Ctrl+K, B-72): vale para este combatente; objeto novo a cada pedido. */
  sheetTab: { id: string; tab: SheetTab } | null;
  /** O log de rolagens está numa janela fora da mesa (outro monitor): a mesa não mostra o log. */
  logOut: boolean;
  /** O que o mestre está mostrando para a mesa (chega à parte, com a imagem) e qual deles esta pessoa já fechou. */
  handout: Handout | null;
  handoutDismissed: string | null;
  /** Diário da campanha (Passo 14): chega à parte, já filtrado (o jogador só tem as liberadas, sem nota). */
  journal: JournalEntry[];
  /** Já chegou o primeiro diário desta conexão (o que vem depois disso é novidade). */
  journalLoaded: boolean;
  /** Terreno pintado da cena (criação de mapa): chega à parte, pedaço a pedaço. */
  terrain: TerrainChunks;
  /**
   * Prévia da passada de terreno do mestre (pincel ou retângulo, até o servidor responder); `null` = sem passada. Fica
   * no estado do app para o chão assinar sozinho (B-22): assinada pelo mapa, cada passo redesenhava o mapa inteiro.
   */
  terrainPreview: TerrainChunks | null;
  /** Relevo da cena (vem por evento próprio, como o terreno). */
  relief: ReliefChunks;
  /** Sobe quando o relevo chega inteiro (troca de cena, entrada). */
  reliefEpoch: number;
  /** Prévia da pincelada de relevo do mestre (até o servidor responder); `null` = sem pincelada. */
  reliefPreview: ReliefChunks | null;
  /** Piso da cena (vem por evento próprio, como o relevo). */
  floors: FloorChunks;
  /** Sobe quando o piso chega inteiro (troca de cena, entrada). */
  floorEpoch: number;
  /** Prévia da passada de piso do mestre (até o servidor responder); `null` = sem passada. */
  floorPreview: FloorChunks | null;
  /** Sobe a cada terreno inteiro recebido (entrar, trocar de cena, carregar arquivo, apagar tudo, Limpar campo). */
  terrainEpoch: number;
  /** Este aparelho não aguentou as plantas balançando (vento nas plantas): ficam paradas até recarregar a página. */
  /** Até quando (`performance.now()`) a animação fica parada pelo vigia de aparelho lento; 0 = não está. */
  windStalledUntil: number;
  /** O chão em WebGL (terreno e água) falhou ou perdeu o contexto: o mapa volta ao desenho de antes. */
  groundFailed: boolean;
  /** Combatente com o mouse em cima no mapa: fica por cima dos vizinhos, com o nome visível (E26). */
  hoverId: string | null;
}

const HANDOUT_KEY = "rpg.handoutDismissed";

/** A carta que esta aba já fechou: recarregar a página não a abre de novo (B-84). */
function readDismissedHandout(): string | null {
  try {
    return sessionStorage.getItem(HANDOUT_KEY);
  } catch {
    return null;
  }
}

export function dismissHandout(id: string | null) {
  useApp.setState({ handoutDismissed: id });
  try {
    if (id) sessionStorage.setItem(HANDOUT_KEY, id);
    else sessionStorage.removeItem(HANDOUT_KEY);
  } catch {
    // sem armazenamento: vale até recarregar
  }
}

export const useApp = create<AppStore>(() => ({
  connected: false,
  probedRole: null,
  joining: false,
  joinError: null,
  state: null,
  mapImage: { version: 0, image: null },
  rulers: {},
  pings: [],
  lookAt: null,
  viewAsId: null,
  preview: null,
  areas: {},
  areaKind: "cone",
  areaFeet: AREA_DEFAULT_FEET.cone,
  areaSpell: null,
  drawMode: "free",
  // Azul: o bronze sumia no piso de madeira (B-84).
  drawColor: "#5ba3e6",
  drawWidth: 6,
  drawHidden: false,
  wallMode: "wall",
  wallSnap: true,
  wallThick: WALL_THICKNESS.default,
  wallDrawStyle: null,
  selectedDoorId: null,
  fogReveal: true,
  fogShape: "brush",
  fogBrush: 3,
  selectedId: null,
  groupIds: NO_GROUP,
  picks: 0,
  initGrouped: false,
  aimIds: [],
  aimEffectId: null,
  aiming: false,
  markedArea: null,
  lastName: "",
  tool: "move",
  calibRect: null,
  viewCenter: { x: 0, y: 0 },
  savedAt: null,
  placing: null,
  gathering: false,
  bringParty: false,
  rolling: [],
  torchStyle: "stick",
  torchErase: false,
  torchColor: "flame",
  chestStyle: "wood",
  editingChestId: null,
  newChestId: null,
  lootChestId: null,
  areaPreset: null,
  paintPreset: "fire",
  paintColor: "#d4a24c",
  paintErase: false,
  paintSize: 3,
  terrainBrush: { terrain: "grass", radius: 1.5, strength: 1, shape: "brush" },
  reliefBrush: { level: 1, soft: false, radius: 1.5, mode: "level", dune: 2 },
  floorBrush: { material: "plank", vertical: false, mode: "room", radius: 1 },
  bridgeBrush: { kind: "plank", width: 2 },
  selectedBridgeId: null,
  shipBrush: { kind: "schooner", size: "large", rigging: true, seed: Math.floor(Math.random() * 2 ** 16) },
  selectedShipId: null,
  houseBrush: { model: "house", cover: "clay", rotation: 0, seed: Math.floor(Math.random() * 2 ** 16), blocks: true },
  selectedHouseId: null,
  stairBrush: { shape: "path", material: "stone", width: 1, exit: "up" },
  selectedStairId: null,
  propKind: "tree",
  selectedPropId: null,
  propMode: "place",
  scatterSet: "forest",
  scatterSize: 5,
  scatterDensity: 0.6,
  sheetId: null,
  sheetTab: null,
  hoverId: null,
  logOut: false,
  handout: null,
  handoutDismissed: readDismissedHandout(),
  journal: [],
  journalLoaded: false,
  terrain: {},
  terrainPreview: null,
  terrainEpoch: 0,
  relief: {},
  reliefEpoch: 0,
  reliefPreview: null,
  floors: {},
  floorEpoch: 0,
  floorPreview: null,
  windStalledUntil: 0,
  groundFailed: false,
  ...readPrefs(),
}));

/** Volume geral desta pessoa (E25): só neste navegador, aplicado depois do volume do mestre. */
const VOLUME_KEY = "rpg.volume";

function readVolume(): { volume: number; muted: boolean } {
  try {
    const v = JSON.parse(localStorage.getItem(VOLUME_KEY) ?? "{}");
    return { volume: typeof v.volume === "number" ? Math.min(1, Math.max(0, v.volume)) : 0.8, muted: v.muted === true };
  } catch {
    return { volume: 0.8, muted: false };
  }
}

export const useVolume = create<{ volume: number; muted: boolean }>(() => ({ ...readVolume(), ...(IS_BIG_SCREEN && { muted: ON_TABLE_COMPUTER }) }));

export function setVolume(patch: Partial<{ volume: number; muted: boolean }>) {
  useVolume.setState(patch);
  try {
    localStorage.setItem(VOLUME_KEY, JSON.stringify(useVolume.getState()));
  } catch {
    // sem armazenamento: vale só nesta aba
  }
}

export function setDicePrefs(patch: Partial<DicePrefs>) {
  useApp.setState(patch);
  const { diceAnim, logDetached, reduceFx, followTurn, pingLook, showFps, mapQuality, theme, screenLayout, storeysFolded, storeyGuide } = useApp.getState();
  const prefs: DicePrefs = { diceAnim, logDetached, reduceFx, followTurn, pingLook, showFps, mapQuality, theme, screenLayout, storeysFolded, storeyGuide };
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // sem armazenamento (aba anônima…): vale só nesta aba
  }
}

// O grupo acompanha a mesa (B-86), num lugar só: quem some do estado (removido, fora do mapa, oculto ou de outro dono)
// sai dele; outra cena, ou o principal trocado por fora (recarregar, sair), o desfaz.
useApp.subscribe((app, before) => {
  if (!app.groupIds.length || (app.state === before.state && app.selectedId === before.selectedId)) return;
  const sameScene = app.state && app.state.sceneId === (before.state ?? app.state).sceneId;
  const current: Selection = { selectedId: app.selectedId, groupIds: app.groupIds };
  const next = coherentSelection(current, app.state && sameScene ? groupEligible(app.state) : null);
  if (next !== current) useApp.setState(next);
});

/** Seleciona um só (ou ninguém): desfaz o grupo. */
export function select(id: string | null) {
  useApp.setState((s) => ({ selectedId: id, groupIds: NO_GROUP, picks: s.picks + 1 }));
}

/** Aplica uma mudança no grupo; devolve se mudou algo. */
function changeGroup(change: (current: Selection) => Selection): boolean {
  const { selectedId, groupIds } = useApp.getState();
  const current: Selection = { selectedId, groupIds };
  const next = change(current);
  if (next === current) return false;
  useApp.setState(next);
  return true;
}

/** Ctrl + clique num token: põe ou tira do grupo (quem pode entrar, `groupEligible`). */
export function toggleGroup(id: string): boolean {
  const { state } = useApp.getState();
  return !!state && changeGroup((current) => toggleInGroup(current, id, groupEligible(state)));
}

/** O laço: soma ao grupo os tokens tocados. */
export function addGroup(ids: string[]): boolean {
  const { state } = useApp.getState();
  return !!state && changeGroup((current) => addToGroup(current, ids, groupEligible(state)));
}

/** Tira da seleção (removidos, ou um nome clicado na lista do grupo); o resto continua. */
export function unselect(ids: string[]) {
  changeGroup((current) => removeFromSelection(current, ids));
}

/**
 * Ficha completa em modal: o mestre abre a de qualquer combatente; o jogador, só a dos próprios aliados
 * (personagem, invocações, pets). Fora disso, o duplo clique só seleciona.
 */
export function canOpenSheet(state: ClientState, id: string): boolean {
  if (state.self.role === "gm") return [...state.allies, ...state.battle.mobs, ...state.battle.npcs].some((c) => c.id === id);
  return state.allies.some((a) => a.id === id && a.ownerId === state.self.id);
}

/** Abas da ficha pessoal (`SheetTabs`). */
export type SheetTab = "magic" | "resources" | "attacks" | "items";

export function openSheet(id: string, tab?: SheetTab) {
  const { state } = useApp.getState();
  useApp.setState({ selectedId: id, groupIds: NO_GROUP, sheetTab: tab ? { id, tab } : null, ...(state && canOpenSheet(state, id) && { sheetId: id }) });
}

export function setTool(tool: MapTool) {
  useApp.setState({
    tool,
    calibRect: null,
    placing: null,
    selectedDoorId: null,
    selectedPropId: null,
    selectedBridgeId: null,
    selectedShipId: null,
    selectedHouseId: null,
    selectedStairId: null,
    areaPreset: null,
    areaSpell: null,
  });
}

/** Conjurados para pôr no mapa com cliques; `null` encerra (os que sobrarem ficam fora do mapa). */
export function setPlacing(placing: AppStore["placing"]) {
  useApp.setState(placing ? { placing, tool: "move", calibRect: null } : { placing: null });
}

/**
 * Combatentes com a rolagem de iniciativa ainda nos dados 3D: o número só aparece quando os dados param
 * (senão o mestre via o resultado antes da animação). Volta uma chave em texto para não renderizar à toa.
 */
export function useInitHeld(): Set<string> {
  const key = useApp((s) =>
    s.rolling.length === 0 || !s.state
      ? ""
      : s.state.log
          .filter((e) => e.subjectId && s.rolling.includes(e.id))
          .map((e) => e.subjectId)
          .join(","),
  );
  return useMemo(() => new Set(key ? key.split(",") : []), [key]);
}
