import { randomUUID } from "node:crypto";
import {
  areaAnchor,
  cellsInsideFrame,
  emptyFog,
  freeSpotThisSide,
  geometryOf,
  GRID_KINDS,
  inRows,
  isColor,
  isRevealed,
  isTrail,
  FRAME_STYLES,
  LIMITS,
  occupiedCells,
  shapesOverlap,
  sharesCell,
  TABLE_STYLES,
  WALL_STYLES,
  seeThrough,
  type Combatant,
  type Drawing,
  type FrameStyle,
  type GridKind,
  type SceneFrame,
  type Storey,
  type GridPos,
  type MapConfig,
  type MapTorch,
  type TableStyle,
  type Wall,
  type WallStyle,
} from "@rpg/shared";
import { allCombatants, currentGroup, resetCombat } from "../combat";
import type { ServerPlayer, Store } from "../store";
import { currentSight, forgetSight } from "../sight";
import { fail, requireImage, requireInt, requireNumber } from "../validate";
import { defaultWeather } from "../weather";
import { syncLight } from "./clock";
import { editable, requireGm } from "./combatants";
import { areasCarriedBy, moveFollowers } from "./effects";
import { noteZoneEntries } from "../zones";
import { warnOnCarried, warnOnEnter } from "./hazards";
import { requireTurnFor } from "./rules";
import { parseMapTorch } from "./mapTorches";
import { markFloors } from "./floor";
import { requireTokenInFrame } from "./frameRule";
import { markRelief } from "./relief";
import { markTerrain } from "./terrain";
import type { HandlerMap } from "./types";
import { parseWall } from "./walls";
import { entryStorey, nextImageVersion, onStorey, putAt, requireHere, sceneWeather, storeyOf, takeOff } from "../storey";

export function gridPosOf(raw: unknown): GridPos | null {
  if (raw === null) return null;
  const p = raw as GridPos | undefined;
  if (typeof p !== "object" || !p) fail("Posição inválida.");
  if (!Number.isInteger(p.col) || !Number.isInteger(p.row)) fail("Posição inválida.");
  const lim = LIMITS.gridCoord;
  return {
    col: requireInt(p.col, "Coluna", -lim, lim),
    row: requireInt(p.row, "Linha", -lim, lim),
  };
}

/** Caminho do token (B-85): da casa em que `c` está até `to`, de vizinha em vizinha. */
function pathOf({ map }: Storey, c: Combatant, to: GridPos | null, raw: unknown): GridPos[] {
  if (!Array.isArray(raw) || !to || raw.length === 0 || raw.length > LIMITS.movePath) fail("Caminho inválido.");
  const path = raw.map((cell) => gridPosOf(cell) ?? fail("Caminho inválido."));
  const [start] = path;
  const end = path[path.length - 1];
  if (end.col !== to.col || end.row !== to.row || !isTrail(path, map.grid)) fail("Caminho inválido.");
  if (start.col !== c.pos?.col || start.row !== c.pos.row) fail("{name} saiu do lugar enquanto você movia. Tente de novo.", { name: c.name });
  return path;
}

/** Jogo pausado (Passo 7): os jogadores esperam; o mestre continua ajeitando a cena. */
export function requireNotPaused(store: Store, player: ServerPlayer) {
  if (store.pause && player.role !== "gm") fail("O jogo está pausado: espere o mestre retomar.");
}

/**
 * Quem conta como ocupante de casa para `player`. Para o jogador, um oculto ou alguém sob a névoa não conta: a recusa
 * (ou o desvio) entregaria que há alguém ali (E21). O mestre separa os dois quando revelar.
 */
export function occupantsSeenBy(store: Store, player: ServerPlayer, storey: Storey): (other: Combatant) => boolean {
  const { fog, map } = storey;
  const geometry = geometryOf(map.grid);
  const sight = currentSight(store, storey);
  const seen = (other: Combatant) =>
    other.type === "ally" ||
    !other.pos ||
    !fog.enabled ||
    geometry.footprint(other.pos, other.size).some((cell) => isRevealed(fog, cell.col, cell.row) || inRows(sight, cell.col, cell.row));
  return (other) => player.role === "gm" || (!other.hidden && seen(other));
}

/** Quanto andou na vez: só soma, sem limite (ADR-06). Empurrado na vez de outro não conta. */
export function addWalked(store: Store, combatant: Combatant, steps: number) {
  if (steps > 0 && currentGroup(store).includes(combatant)) combatant.walked = Math.min(LIMITS.walked, (combatant.walked ?? 0) + steps);
}

/** Rotação em passos de 90° (E17); qualquer múltiplo de 90 vira 0–270. */
function rotationOf(raw: unknown): number {
  if (typeof raw !== "number" || !Number.isInteger(raw) || raw % 90 !== 0) fail("Rotação: use passos de 90°.");
  return ((raw % 360) + 360) % 360;
}

/** Mesa em volta do mapa (L5); madeira fica sem campo (era o padrão até a 2.11: arquivos antigos abrem iguais). */
export function tableStyleOf(raw: unknown): TableStyle | undefined {
  if (!TABLE_STYLES.includes(raw as TableStyle)) fail("Estilo de mesa inválido.");
  return raw === "wood" ? undefined : (raw as TableStyle);
}

/** Moldura da cena (docs/design/moldura.md): largura e altura inteiras em casas e um dos desenhos. */
export function frameOf(raw: unknown): SceneFrame {
  const frame = (raw ?? {}) as Record<string, unknown>;
  const { min, max } = LIMITS.frameCells;
  // casas inteiras: meia casa de moldura não bate com o grid
  if (!Number.isInteger(frame.cols) || !Number.isInteger(frame.rows)) fail("A moldura vai em casas inteiras.");
  const cols = requireInt(frame.cols, "Largura da moldura", min, max);
  const rows = requireInt(frame.rows, "Altura da moldura", min, max);
  if (!FRAME_STYLES.includes(frame.style as FrameStyle)) fail("Desenho de moldura inválido.");
  return { cols, rows, style: frame.style as FrameStyle };
}

/** Cor do grid da cena; preto fica sem campo. */
export function gridColorOf(raw: unknown): string | undefined {
  if (!isColor(raw)) fail("Cor do grid inválida.");
  return raw.toLowerCase() === "#000000" ? undefined : raw.toLowerCase();
}

/**
 * Estilo das paredes da cena (L5); pedra lavrada é o padrão e fica sem campo. Só os que bloqueiam a visão: a
 * parede sem desenho próprio sempre bloqueia (a visão olha só a parede).
 */
export function wallStyleOf(raw: unknown): WallStyle | undefined {
  if (!WALL_STYLES.includes(raw as WallStyle) || seeThrough(raw as WallStyle)) fail("Estilo de parede inválido.");
  return raw === "stone" ? undefined : (raw as WallStyle);
}

/** Grade da cena (Passo 16); quadrado fica sem campo (arquivos antigos abrem iguais). */
export function gridKindOf(raw: unknown): GridKind | undefined {
  if (!GRID_KINDS.includes(raw as GridKind)) fail("Grid desconhecido.");
  return raw === "square" ? undefined : (raw as GridKind);
}

type GridPlace = Pick<MapConfig, "cellPx" | "offsetX" | "offsetY">;

/** Leva os desenhos (em pixels do mapa) do lugar que tinham no grid de antes para o mesmo lugar no de agora. */
function moveDrawings(drawings: Drawing[], before: GridPlace, now: GridPlace) {
  if (before.cellPx === now.cellPx && before.offsetX === now.offsetX && before.offsetY === now.offsetY) return;
  const ratio = now.cellPx / before.cellPx;
  for (const drawing of drawings)
    drawing.points = drawing.points.map((value, index) => {
      const axis = index % 2 === 0 ? "offsetX" : "offsetY";
      return Math.round((now[axis] + (value - before[axis]) * ratio) * 100) / 100;
    });
}

/**
 * Troca a grade de um andar. Tokens e baús mantêm `col`/`row` (o app não reposiciona ninguém); paredes, pinturas
 * de efeito e névoa só valem na geometria em que foram feitas e saem. A névoa desliga (com a visão): o revelado
 * era da grade antiga, e ligada os jogadores ficariam sem nada à vista até o mestre revelar de novo.
 */
function changeGrid(store: Store, storey: Storey, grid: GridKind | undefined) {
  if (grid) storey.map.grid = grid;
  else delete storey.map.grid;
  storey.walls = [];
  // O piso acompanha os cômodos das paredes (docs/design/pisos.md): sai junto.
  delete storey.floors;
  markFloors(store, storey, "all");
  storey.effects = storey.effects.filter((effect) => !effect.cells);
  // Área que andava com o token fica parada: o passo de quem segue é contado em casas do quadrado (Fase 2).
  for (const effect of storey.effects) delete effect.followId;
  // Área fixada no hex tem a origem no centro ou vértice do hex (centésimos); no quadrado ela vai para a meia casa
  // mais perto, que é o que o quadrado aceita (inclusive ao carregar o arquivo de sessão).
  if (!grid) {
    for (const effect of storey.effects) {
      const anchor = areaAnchor({ x: effect.area.origin.col, y: effect.area.origin.row }, undefined);
      effect.area = { ...effect.area, origin: { col: anchor.x, row: anchor.y } };
    }
  }
  // Alcance e NPCs encontrados não dependem da grade.
  storey.fog = { ...emptyFog(), range: storey.fog.range, foundNpcs: storey.fog.foundNpcs };
  forgetSight(storey);
}

/** O tamanho e a posição do grid também são da cena. Sem imagem, o desenho acompanha as casas (B-84); com imagem, segue a imagem. */
function placeEveryGrid(store: Store, place: GridPlace) {
  for (const { map, drawings } of store.game.battle.storeys) {
    const before = { cellPx: map.cellPx, offsetX: map.offsetX, offsetY: map.offsetY };
    Object.assign(map, place);
    if (map.image === null) moveDrawings(drawings, before, map);
  }
}

/** O tipo de grid é da cena (B-88): a casa de um andar fica em cima da mesma casa do de baixo. */
function changeEveryGrid(store: Store, grid: GridKind | undefined) {
  for (const storey of store.game.battle.storeys) changeGrid(store, storey, grid);
}

export const mapHandlers: HandlerMap = {
  "battle:setMap": (store, player, payload) => {
    requireGm(player);
    const storey = storeyOf(store, player);
    const map = storey.map;
    map.image = payload?.image === null ? null : requireImage(payload?.image, "Mapa", LIMITS.mapImageChars);
    // Imagem nova começa sem rotação e no tamanho original.
    Object.assign(map, { rotation: 0, imageScale: 1 });
    // A versão faz o servidor reenviar a imagem (evento `map:image`) só quando muda.
    map.imageVersion = nextImageVersion(store);
  },

  // Mapa do Dungeondraft e similares (Passo 9): o cliente lê o arquivo (parseUvtt) e manda tudo de uma vez.
  // Imagem nova começa sem deslocamento, rotação nem escala; o grid é o do arquivo. Tudo validado antes de mexer.
  "map:importUvtt": (store, player, payload) => {
    requireGm(player);
    const image = requireImage(payload?.image, "Mapa", LIMITS.mapImageChars);
    const cellPx = Math.round(requireNumber(payload?.cellPx, "Tamanho do quadrado", LIMITS.cellPx.min, LIMITS.cellPx.max) * 100) / 100;
    const storey = storeyOf(store, player);
    let walls: Wall[] | undefined;
    if (payload.walls !== undefined) {
      if (!Array.isArray(payload.walls)) fail("Paredes inválidas.");
      if (payload.walls.length > LIMITS.walls) fail("Limite de {n} paredes por cena.", { n: LIMITS.walls });
      walls = payload.walls.map((w) => ({ id: randomUUID(), ...parseWall(w) }));
    }
    let torches: MapTorch[] = [];
    if (payload.torches !== undefined) {
      if (!Array.isArray(payload.torches)) fail("Tochas inválidas.");
      if (storey.torches.length + payload.torches.length > LIMITS.mapTorches) fail("Limite de {n} tochas no mapa: apague algumas.", { n: LIMITS.mapTorches });
      torches = payload.torches.map((t) => ({ id: randomUUID(), ...parseMapTorch({ ...t, style: "iron" }) }));
    }
    const map = storey.map;
    map.image = image;
    Object.assign(map, { rotation: 0, imageScale: 1 });
    placeEveryGrid(store, { cellPx, offsetX: 0, offsetY: 0 });
    map.imageVersion = nextImageVersion(store);
    // O formato só tem grid quadrado: a cena hex volta a ser quadrada (antes das paredes do arquivo).
    if (map.grid) changeEveryGrid(store, undefined);
    if (walls) storey.walls = walls;
    storey.torches.push(...torches);
  },

  "battle:grid": (store, player, input) => {
    requireGm(player);
    const storey = storeyOf(store, player);
    const map = storey.map;
    const { min, max } = LIMITS.cellPx;
    const cellPx = input?.cellPx !== undefined ? requireNumber(input.cellPx, "Tamanho do quadrado", min, max) : map.cellPx;
    const off = (raw: unknown, label: string, current: number) => (raw !== undefined ? requireNumber(raw, label, -max, max) : current);
    const offsetX = off(input.offsetX, "Deslocamento X", map.offsetX);
    const offsetY = off(input.offsetY, "Deslocamento Y", map.offsetY);
    const rotation = input.rotation !== undefined ? rotationOf(input.rotation) : map.rotation;
    const { min: sMin, max: sMax } = LIMITS.imageScale;
    const imageScale = input.imageScale !== undefined ? requireNumber(input.imageScale, "Escala do mapa", sMin, sMax) : map.imageScale;
    const grid = input.grid !== undefined ? gridKindOf(input.grid) : map.grid;
    const wallStyle = input.wallStyle !== undefined ? wallStyleOf(input.wallStyle) : map.wallStyle;
    const tableStyle = input.tableStyle !== undefined ? tableStyleOf(input.tableStyle) : map.tableStyle;
    const gridColor = input.gridColor !== undefined ? gridColorOf(input.gridColor) : map.gridColor;
    const frame = input.frame === undefined ? map.frame : input.frame === null ? undefined : frameOf(input.frame);

    // Validado tudo: aplica. Offset normalizado para um período do desenho do grid (no quadrado, [0, cellPx);
    // no hex o padrão só se repete a cada duas linhas ou colunas): mesmo grid, números mais previsíveis.
    const { period } = geometryOf(grid);
    const norm = (value: number, step: number) => Math.round((((value % step) + step) % step) * 100) / 100;
    Object.assign(map, { rotation, imageScale: Math.round(imageScale * 1000) / 1000 });
    placeEveryGrid(store, {
      cellPx: Math.round(cellPx * 100) / 100,
      offsetX: norm(offsetX, cellPx * period.x),
      offsetY: norm(offsetY, cellPx * period.y),
    });
    if (grid !== map.grid) changeEveryGrid(store, grid);
    if (typeof input.showGrid === "boolean") map.showGrid = input.showGrid;
    if (wallStyle) map.wallStyle = wallStyle;
    else delete map.wallStyle;
    if (tableStyle) map.tableStyle = tableStyle;
    else delete map.tableStyle;
    if (gridColor) map.gridColor = gridColor;
    else delete map.gridColor;
    if (frame) map.frame = frame;
    else delete map.frame;
  },

  "battle:clear": (store, player, payload) => {
    requireGm(player);
    const { game } = store;
    const { battle } = game;
    const storey = entryStorey(battle);
    const imageVersion = nextImageVersion(store);
    // Sobra só o andar de entrada, sem a marca: sozinho, não precisa dela.
    battle.storeys = [storey];
    delete storey.entry;
    // Grid continua: a próxima batalha costuma usar mapas na mesma escala.
    Object.assign(storey.map, { image: null, rotation: 0, imageScale: 1 });
    storey.map.imageVersion = imageVersion;
    battle.mobs = [];
    battle.npcs = [];
    storey.effects = [];
    storey.drawings = [];
    storey.walls = [];
    storey.torches = [];
    storey.markers = [];
    storey.zones = [];
    storey.chests = [];
    storey.props = [];
    storey.bridges = [];
    storey.ships = [];
    storey.houses = [];
    storey.stairs = [];
    storey.currents = [];
    // O terreno pintado também é do campo que se limpa.
    delete storey.terrain;
    delete storey.relief;
    delete storey.floors;
    markRelief(store, storey, "all");
    markFloors(store, storey, "all");
    markTerrain(store, storey, "all");
    // A disputa de loot era da batalha que acabou.
    store.lootCount = null;
    store.lootResults = null;
    // Cena nova: sem clima (E26), na hora do jogo (relógio único, B-32), e sem névoa.
    battle.weather = sceneWeather(defaultWeather());
    delete storey.indoor;
    syncLight(store);
    storey.fog = emptyFog();
    resetCombat(store);
    // Conjurados são da batalha: até os dos jogadores somem (E21).
    game.allies = game.allies.filter((a) => !a.summonerId);
    for (const a of game.allies) {
      takeOff(a);
      a.initiative = a.initRoll = null;
    }
    if (!payload?.keepTemplates) game.templates = [];
    store.removedMobs.clear();
    store.kitPlacements.clear();
    store.zoneAlerts = [];
    store.removedZones.clear();
    // Numeração dos mobs recomeça em "Goblin 1" na batalha nova.
    store.mobCounters.clear();
  },

  "allies:gather": (store, player, payload) => {
    requireGm(player);
    const storey = storeyOf(store, player);
    const at = gridPosOf(payload?.at) ?? fail("Posição inválida.");
    requireTokenInFrame(storey, at, undefined);
    const { allies } = store.game;
    if (allies.length === 0) fail("Nenhum aliado na mesa.");
    // Personagens primeiro, perto do ponto; conjurados depois, por fora. Ninguém em cima de mob, NPC ou outro aliado.
    // Quem está em outro andar fica lá: chamar não troca ninguém de andar.
    const near = allies.filter(({ pos, storeyId }) => !pos || storeyId === storey.id);
    const order = [...near.filter((a) => !a.summonerId), ...near.filter((a) => a.summonerId)];
    const placed: Combatant[] = onStorey(storey, allCombatants(store)).filter((c) => c.type !== "ally");
    const { grid } = storey.map;
    const geometry = geometryOf(grid);
    for (const a of order) {
      const pos = freeSpotThisSide(geometry.centeredOn(at, a.size), occupiedCells(placed, grid), a.size, grid, storey.walls);
      // com moldura, quem não cabe dentro dela fica onde estava
      const { frame } = storey.map;
      if (frame && !cellsInsideFrame(frame, geometry.footprint(pos, a.size))) continue;
      moveFollowers(store, a, a.pos, pos);
      putAt(storey, a, pos);
      placed.push(a);
    }
  },

  // Pausa (Passo 7): aviso na tela de todos; fica fora do arquivo de sessão.
  "pause:set": (store, player, payload) => {
    requireGm(player);
    if (payload?.paused !== true) {
      store.pause = null;
      return;
    }
    const message = typeof payload.message === "string" ? payload.message.replace(/\s+/g, " ").trim().slice(0, LIMITS.pauseMessage) : "";
    store.pause = { message };
  },

  // Altura e direção (Passo 10): só visual, como mover (quem move o token, muda; pausado, o jogador espera).
  "token:pose": (store, player, payload) => {
    const c = editable(store, player, payload?.id);
    requireNotPaused(store, player);
    const elevation = payload.elevation == null ? payload.elevation : requireInt(payload.elevation, "Altura", LIMITS.elevation.min, LIMITS.elevation.max);
    const facing = payload.facing == null ? payload.facing : ((requireInt(payload.facing, "Direção", -3600, 3600) % 360) + 360) % 360;
    // Validado tudo: aplica. 0 de altura = no chão (sem campo).
    if (elevation === null || elevation === 0) delete c.elevation;
    else if (elevation !== undefined) c.elevation = elevation;
    if (facing === null) delete c.facing;
    else if (facing !== undefined) c.facing = facing;
  },

  "token:move": (store, player, payload) => {
    const storey = storeyOf(store, player);
    // Movimento livre: sem limite de deslocamento (ADR-06); só a permissão importa e, com a regra
    // da mesa ligada, a vez em combate.
    const c = editable(store, player, payload?.id);
    requireNotPaused(store, player);
    requireTurnFor(store, player, "moveOnTurn", "Em combate, cada um move na sua vez.");
    const pos = gridPosOf(payload.pos);
    if (pos) requireHere(storey, [c]);
    const path = payload.path === undefined ? null : pathOf(storey, c, pos, payload.path);
    // com a moldura ligada, o token inteiro tem que caber dentro (tirar do mapa continua valendo)
    if (pos) requireTokenInFrame(storey, pos, c.size);
    // Dois corpos não ocupam o mesmo espaço; criaturas grandes ocupam várias casas e miúdas dividem a casa.
    const { map } = storey;
    const geometry = geometryOf(map.grid);
    const counts = occupantsSeenBy(store, player, storey);
    const other =
      pos &&
      !sharesCell(c.size) &&
      onStorey(storey, allCombatants(store)).find(
        (o) => o.id !== c.id && o.pos && !sharesCell(o.size) && shapesOverlap(pos, c.size, o.pos, o.size, map.grid) && counts(o),
      );
    if (other) fail(geometry.drawSpan(c.size) > 1 ? "Não cabe aí: {name} está no caminho." : "Essa casa já está ocupada por {name}.", { name: other.name });
    const walkers = new Set([c.id]);
    const carried = areasCarriedBy(storey, walkers);
    moveFollowers(store, c, c.pos, pos);
    const from = c.pos;
    if (pos) putAt(storey, c, pos);
    else takeOff(c);
    // Entrou num efeito com dano (B-27): aviso na hora, em qualquer turno. Com o caminho, vale também atravessar (B-85).
    const walk = path ?? (from && pos ? [from, pos] : []);
    warnOnEnter(store, c, walk);
    warnOnCarried(store, storey, carried, walkers);
    noteZoneEntries(store, [{ combatant: c, path: walk }]);
    addWalked(store, c, path ? path.length - 1 : 0);
  },

  "token:resetWalk": (store, player, payload) => {
    const c = editable(store, player, payload?.id);
    requireNotPaused(store, player);
    delete c.walked;
  },
};
