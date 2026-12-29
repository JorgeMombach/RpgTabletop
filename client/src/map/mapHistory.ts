import {
  cutUnder,
  hasFloorPart,
  isWaterTerrain,
  paintFloor,
  sconceHasWall,
  type FloorChunks,
  type FloorStroke,
  paintRelief,
  paintTerrain,
  type ReliefChunks,
  type ReliefStroke,
  PROP_DEFAULTS,
  type TerrainChunk,
  type TerrainChunks,
  type TerrainStroke,
  LIMITS,
  type ActionResult,
  type ChestStyle,
  type ClientState,
  type Drawing,
  type EffectPreset,
  type GridPos,
  type LootEntry,
  type MapProp,
  type WallStyle,
  type LootInput,
  type MapChest,
  type MapTorch,
  type MapTorchColor,
  type MapTorchStyle,
  type SceneMarker,
  type TriggerZoneDraft,
  type TriggerZoneView,
  type Wall,
  type WaterCurrent,
  type Bridge,
  type House,
  type Ship,
  type Stair,
  type StairView,
} from "@rpg/shared";
import { create } from "zustand";
import { act } from "../actions";
import { t } from "../i18n";
import { toast } from "../notify";
import { useApp } from "../store";
import { rememberProp } from "./props/propCatalog";
import { drownedPlants } from "./terrain/drownedPlants";
import { stillValid, type UndoTable } from "./undoSteps";

/** A moldura da cena: a conta do Desfazer recorta como o servidor (docs/design/moldura.md). */
const sceneFrame = () => useApp.getState().state?.battle.map.frame;

/**
 * Desfazer do mapa (L5, ampliado depois da 2.11): paredes e portas, desenhos (livre, seta, círculo…), tochas
 * fixas e baús. Volta o que esta pessoa colocou, apagou com a borracha ou arrastou (tocha), pelo botão de cada
 * ferramenta ou Ctrl+Z. Uma pilha só, mas cada ferramenta desfaz só o que é dela; fora delas, Ctrl+Z desfaz o
 * último de qualquer uma. O histórico é deste navegador e desta cena (trocar de cena zera); "Apagar todas"
 * não entra: a confirmação diz que não tem volta, e os passos daquela ferramenta são esquecidos.
 */
export type UndoScope =
  | "walls"
  | "drawings"
  | "torches"
  | "chests"
  | "markers"
  | "zones"
  | "paint"
  | "props"
  | "terrain"
  | "relief"
  | "floor"
  | "bridge"
  | "ship"
  | "house"
  | "stair"
  | "kits";

type StepBody =
  | { scope: "walls"; kind: "added"; id: string }
  | { scope: "walls"; kind: "removed"; wall: Wall; sconces: MapTorch[] }
  | { scope: "walls"; kind: "erased"; removed: Wall[]; added: string[]; sconces: MapTorch[] }
  | { scope: "walls"; kind: "restyled"; before: { id: string; style?: WallStyle }[] }
  | { scope: "drawings"; kind: "added"; id: string }
  | { scope: "drawings"; kind: "erased"; removed: Drawing[]; added: string[] }
  | { scope: "torches"; kind: "added"; id: string }
  | { scope: "torches"; kind: "moved"; id: string; col: number; row: number; facing?: number }
  | { scope: "torches"; kind: "erased"; removed: MapTorch[] }
  | { scope: "chests"; kind: "added"; id: string }
  | { scope: "chests"; kind: "moved"; id: string; col: number; row: number }
  | { scope: "chests"; kind: "removed"; chest: MapChest }
  | { scope: "markers"; kind: "added"; id: string }
  /** `merge`: mudanças seguidas com a mesma marca são um passo só (o que se escreve com o cartão aberto). */
  | { scope: "markers"; kind: "edited"; before: SceneMarker; merge?: string }
  | { scope: "markers"; kind: "removed"; marker: SceneMarker }
  | { scope: "zones"; kind: "added"; id: string }
  | { scope: "zones"; kind: "edited"; before: TriggerZoneView; merge?: string }
  | { scope: "zones"; kind: "removed"; zone: TriggerZoneView }
  /** Conjunto posto (B-89): quem sabe o que veio nele é o servidor. */
  | { scope: "kits"; kind: "placed"; placementId: string }
  | { scope: "props"; kind: "added"; id: string }
  | { scope: "props"; kind: "addedMany"; ids: string[] }
  | { scope: "props"; kind: "changed"; id: string; before: Partial<MapProp> }
  | { scope: "props"; kind: "removed"; props: MapProp[] }
  | { scope: "bridge"; kind: "added"; id: string }
  | { scope: "bridge"; kind: "changed"; id: string; before: Partial<Omit<Bridge, "id">> }
  | { scope: "bridge"; kind: "removed"; bridges: Bridge[] }
  | { scope: "ship"; kind: "added"; id: string }
  | { scope: "ship"; kind: "changed"; id: string; before: Partial<Omit<Ship, "id">> }
  | { scope: "ship"; kind: "removed"; ships: Ship[] }
  | { scope: "house"; kind: "added"; id: string }
  | { scope: "house"; kind: "changed"; id: string; before: Partial<Omit<House, "id">> }
  | { scope: "house"; kind: "removed"; houses: House[] }
  | { scope: "stair"; kind: "added"; id: string }
  | { scope: "stair"; kind: "changed"; id: string; before: Partial<Omit<Stair, "id">> }
  | { scope: "stair"; kind: "removed"; stairs: Stair[] }
  | { scope: "paint"; kind: "painted"; preset: EffectPreset; color: string; cells: number[] }
  | { scope: "paint"; kind: "erased"; groups: PaintGroup[] }
  /** `plants`: as plantas que a água apagou nesta passada; `streets`: o calçamento que ela tirou (voltam junto no Desfazer). */
  | {
      scope: "terrain";
      kind: "painted";
      before: Record<string, TerrainChunk | null>;
      after: Record<string, TerrainChunk | null>;
      plants?: MapProp[];
      streets?: FloorChange;
    }
  /** Calçamento posto ou tirado sem mexer no terreno. */
  | ({ scope: "terrain"; kind: "paved" } & FloorChange)
  | { scope: "terrain"; kind: "currentAdded"; id: string }
  | { scope: "terrain"; kind: "currentChanged"; id: string; before: number[] }
  | { scope: "terrain"; kind: "currentsRemoved"; currents: WaterCurrent[] }
  | { scope: "relief"; kind: "painted"; before: Record<string, string | null>; after: Record<string, string | null> }
  | ({ scope: "floor"; kind: "painted" } & FloorChange);

/** Cada passo guarda o andar em que foi feito (B-88): é nele que se desfaz, mesmo com outro na tela. */
type Step = StepBody & { storeyId: string };

/** Pedaços de piso de antes e de depois de uma passada. */
interface FloorChange {
  before: Record<string, string | null>;
  after: Record<string, string | null>;
}

/** Casas tiradas de uma pintura (para pôr de volta no desfazer). */
interface PaintGroup {
  preset: EffectPreset;
  color: string;
  cells: number[];
}

const MAX_STEPS = 80;
const steps: Step[] = [];

/** Com o que se desfaz um passo: o andar dele e o `act` que anota se alguma ação deu certo. */
interface Undoing {
  storeyId: string;
  act: typeof act;
}

/** Quantos passos de cada ferramenta dá para desfazer (para os botões saberem se ficam habilitados). */
export const useMapUndo = create<Record<UndoScope, number>>(() => ({
  walls: 0,
  drawings: 0,
  torches: 0,
  chests: 0,
  markers: 0,
  zones: 0,
  paint: 0,
  props: 0,
  terrain: 0,
  relief: 0,
  floor: 0,
  bridge: 0,
  ship: 0,
  house: 0,
  stair: 0,
  kits: 0,
}));

function sync() {
  useMapUndo.setState({
    walls: steps.filter((s) => s.scope === "walls").length,
    drawings: steps.filter((s) => s.scope === "drawings").length,
    torches: steps.filter((s) => s.scope === "torches").length,
    chests: steps.filter((s) => s.scope === "chests").length,
    markers: steps.filter((s) => s.scope === "markers").length,
    zones: steps.filter((s) => s.scope === "zones").length,
    paint: steps.filter((s) => s.scope === "paint").length,
    props: steps.filter((s) => s.scope === "props").length,
    terrain: steps.filter((s) => s.scope === "terrain").length,
    relief: steps.filter((s) => s.scope === "relief").length,
    floor: steps.filter((s) => s.scope === "floor").length,
    bridge: steps.filter((s) => s.scope === "bridge").length,
    ship: steps.filter((s) => s.scope === "ship").length,
    house: steps.filter((s) => s.scope === "house").length,
    stair: steps.filter((s) => s.scope === "stair").length,
    kits: steps.filter((s) => s.scope === "kits").length,
  });
}

/** O andar à vista. */
const seenStorey = () => useApp.getState().state?.battle.storeyId ?? "";

/** `storeyId`: quem manda mais de uma ação guarda o andar do começo, porque a pessoa pode trocar no meio. */
function push(step: StepBody, storeyId = seenStorey()) {
  steps.push({ ...step, storeyId });
  if (steps.length > MAX_STEPS) steps.shift();
  sync();
}

/** Depois de *Apagar todas* (que não volta): os passos daquela ferramenta apontam para o que não existe mais. */
export function forgetSteps(scope: UndoScope) {
  const kept = steps.filter((step) => step.scope !== scope);
  if (kept.length === steps.length) return;
  steps.splice(0, steps.length, ...kept);
  sync();
}

/** O que diz se os passos da pilha ainda valem. */
function tableNow(): UndoTable {
  const { state, terrainEpoch } = useApp.getState();
  const storeyId = state?.battle.storeyId;
  return { sceneId: state?.sceneId, storeyId, known: state?.storeys?.list.map(({ id }) => id) ?? (storeyId ? [storeyId] : []), terrainEpoch };
}
let table = tableNow();
useApp.subscribe((app, before) => {
  if (app.state === before.state && app.terrainEpoch === before.terrainEpoch) return;
  const now = tableNow();
  const kept = stillValid(steps, table, now);
  table = now;
  if (kept.length === steps.length) return;
  steps.splice(0, steps.length, ...kept);
  sync();
});

/** Algo voltou com id novo: os passos anteriores que apontavam para o antigo passam a apontar para o novo. */
function renamed(scope: UndoScope, from: string, to: string) {
  for (const s of steps)
    if (
      s.scope === scope &&
      (s.kind === "added" || s.kind === "moved" || s.kind === "changed" || s.kind === "currentAdded" || s.kind === "currentChanged") &&
      s.id === from
    )
      s.id = to;
}

/** Compara a lista de antes e a de depois de uma passada da borracha: o que sumiu e o que nasceu (pedaços). */
function diff<T extends { id: string }>(before: T[], after: T[]) {
  const now = new Set(after.map((x) => x.id));
  const was = new Set(before.map((x) => x.id));
  return { removed: before.filter((x) => !now.has(x.id)), added: after.filter((x) => !was.has(x.id)).map((x) => x.id) };
}

// ---------- Paredes ----------

/** `opening`: porta ou janela; por cima de paredes alinhadas, corta essas paredes (desfazer volta tudo num passo). */
export async function addWall(from: GridPos, to: GridPos, opening: "door" | "window" | null, thickness: number, style?: WallStyle): Promise<ActionResult> {
  // As paredes que o servidor vai cortar (a mesma conta dele), para o desfazer pôr de volta.
  const walls = useApp.getState().state?.battle.walls ?? [];
  const { cut, pieces } = opening ? cutUnder({ from, to }, walls) : { cut: [], pieces: [] };
  // arandelas presas no trecho que vira vão saem junto (o servidor tira): o desfazer as põe de volta
  const after = [...walls.filter((wall) => !cut.includes(wall)), ...pieces.map((piece) => ({ ...piece, id: "" }))];
  const sconces = cut.length > 0 ? loosenedSconces(walls, after) : [];
  const res = await act("wall:add", { from, to, door: opening === "door", window: opening === "window", thickness, ...(style && { style }) });
  if (!res.ok || !res.ids?.[0]) return res;
  if (cut.length > 0) push({ scope: "walls", kind: "erased", removed: cut.map(copyWall), added: res.ids, sconces });
  else push({ scope: "walls", kind: "added", id: res.ids[0] });
  return res;
}

export async function removeWall(w: Wall): Promise<ActionResult> {
  const walls = useApp.getState().state?.battle.walls ?? [];
  const sconces = loosenedSconces(
    walls,
    walls.filter((wall) => wall.id !== w.id),
  );
  const res = await act("wall:remove", { id: w.id });
  if (res.ok) push({ scope: "walls", kind: "removed", wall: copyWall(w), sconces });
  return res;
}

/**
 * Arandelas que perdem a parede quando as paredes passam de `before` para `after` (o servidor tira essas,
 * docs/design/luzes.md). Cópias, com as fontes de agora: para o desfazer pôr de volta depois da parede.
 */
function loosenedSconces(before: Wall[], after: Wall[], torches: MapTorch[] = useApp.getState().state?.battle.torches ?? []): MapTorch[] {
  return torches
    .filter(
      (torch) => torch.style === "sconce" && sconceHasWall({ x: torch.col, y: torch.row }, before) && !sconceHasWall({ x: torch.col, y: torch.row }, after),
    )
    .map((torch) => ({ ...torch }));
}

const copyWall = (w: Wall): Wall => ({ ...w, from: { ...w.from }, to: { ...w.to }, door: w.door && { ...w.door }, window: w.window && { ...w.window } });

/**
 * Uma passada da borracha (do apertar ao soltar) é um passo só: compara as paredes de antes e de depois.
 * Desfazer tira os pedaços que sobraram e põe de volta as paredes inteiras.
 */
export function recordWallErase(before: Wall[], after: Wall[], torchesBefore: MapTorch[]) {
  const { removed, added } = diff(before, after);
  if (removed.length > 0)
    push({ scope: "walls", kind: "erased", removed: removed.map(copyWall), added, sconces: loosenedSconces(before, after, torchesBefore) });
}

/** Põe de volta uma parede apagada (com o estado da porta). */
async function restoreWall(wall: Wall, { storeyId, act }: Undoing) {
  const { from, to, door, window, thickness, style } = wall;
  const res = await act("wall:add", { storeyId, from, to, door: !!door, window: !!window, thickness, ...(style && { style }) });
  const id = res.ok ? res.ids?.[0] : undefined;
  if (!id) return;
  renamed("walls", wall.id, id);
  if (door && (door.open || door.locked || door.secret)) {
    await act("door:set", { id, open: door.open, locked: !!door.locked, secret: !!door.secret });
  }
  if (window?.closed) await act("window:set", { id, closed: true });
}

// ---------- Desenhos ----------

export async function addDrawing(d: Omit<Drawing, "id" | "authorId">): Promise<ActionResult> {
  const res = await act("draw:add", d);
  if (res.ok && res.ids?.[0]) push({ scope: "drawings", kind: "added", id: res.ids[0] });
  return res;
}

/** Borracha do desenho: como a das paredes, a passada inteira é um passo. */
export function recordDrawingErase(before: Drawing[], after: Drawing[]) {
  const { removed, added } = diff(before, after);
  if (removed.length > 0) push({ scope: "drawings", kind: "erased", removed: removed.map((d) => ({ ...d, points: [...d.points] })), added });
}

async function restoreDrawing(d: Drawing, { storeyId, act }: Undoing) {
  const res = await act("draw:add", { storeyId, kind: d.kind, points: d.points, color: d.color, width: d.width, ...(d.hidden && { hidden: true }) });
  const id = res.ok ? res.ids?.[0] : undefined;
  if (id) renamed("drawings", d.id, id);
}

// ---------- Conjuntos ----------

/** Põe um conjunto com a casa do meio em `at`; devolve o id desta vez, para o `undoKit`. */
export async function placeKit(id: string, at: GridPos): Promise<ActionResult> {
  const result = await act("kit:place", { id, at });
  if (result.ok && result.ids?.[0]) push({ scope: "kits", kind: "placed", placementId: result.ids[0] });
  return result;
}

/** O *Desfazer* do aviso: tira esse conjunto, mesmo que outro passo tenha vindo depois; o Ctrl+Z não o repete. */
export async function undoKit(placementId: string) {
  const index = steps.findIndex((step) => step.scope === "kits" && step.placementId === placementId);
  // já desfeito pelo Ctrl+Z, ou de outra cena
  if (index < 0) return toast({ kind: "info", text: t("undo.nothing") });
  steps.splice(index, 1);
  sync();
  await act("kit:undo", { placementId });
}

// ---------- Tochas ----------

/** Põe uma fonte de luz; a arandela leva a direção (`snapSconce`). */
export async function addTorch(col: number, row: number, style: MapTorchStyle, color: MapTorchColor = "flame", facing?: number): Promise<ActionResult> {
  const res = await act("maptorch:add", { col, row, style, ...(color !== "flame" && { color }), ...(facing !== undefined && { facing }) });
  if (res.ok && res.ids?.[0]) push({ scope: "torches", kind: "added", id: res.ids[0] });
  return res;
}

/** Tocha arrastada: desfazer volta para onde estava. */
export async function moveTorch(t: MapTorch, col: number, row: number, facing?: number): Promise<ActionResult> {
  const res = await act("maptorch:move", { id: t.id, col, row, ...(facing !== undefined && { facing }) });
  if (res.ok) push({ scope: "torches", kind: "moved", id: t.id, col: t.col, row: t.row, ...(t.facing !== undefined && { facing: t.facing }) });
  return res;
}

export function recordTorchErase(before: MapTorch[], after: MapTorch[]) {
  const { removed } = diff(before, after);
  if (removed.length > 0) push({ scope: "torches", kind: "erased", removed: removed.map((t) => ({ ...t })) });
}

async function restoreTorch(t: MapTorch, { storeyId, act }: Undoing) {
  const res = await act("maptorch:add", {
    storeyId,
    col: t.col,
    row: t.row,
    style: t.style,
    ...(t.color && { color: t.color }),
    ...(t.facing !== undefined && { facing: t.facing }),
    ...(t.out && { out: t.out }),
  });
  const id = res.ok ? res.ids?.[0] : undefined;
  if (id) renamed("torches", t.id, id);
}

// ---------- Marcadores ----------

export async function addMarker(marker: Omit<SceneMarker, "id">): Promise<ActionResult> {
  const result = await act("marker:put", marker);
  if (result.ok && result.ids?.[0]) push({ scope: "markers", kind: "added", id: result.ids[0] });
  return result;
}

/**
 * Mudanças seguidas no mesmo item. O que o mestre já pediu e o estado ainda não trouxe fica guardado: a mudança
 * seguinte parte daí, não do que está velho na tela.
 */
function editsOf<Item extends { id: string }>(current: (id: string) => Item | undefined, put: (item: Item) => Promise<ActionResult>) {
  const onTheWay = new Map<string, { item: Item; waiting: number }>();
  /** Devolve como o item era; `null` se não existe mais ou se o servidor recusou. */
  return async (id: string, changesOf: (before: Item) => Partial<Item>): Promise<Item | null> => {
    const pending = onTheWay.get(id);
    const before = pending?.item ?? current(id);
    if (!before) return null;
    const item = { ...before, ...changesOf(before) };
    onTheWay.set(id, { item, waiting: (pending?.waiting ?? 0) + 1 });
    const result = await put(item);
    const left = onTheWay.get(id);
    // Recusado: a próxima parte do que está no servidor.
    if (left && left.waiting > 1 && result.ok) left.waiting--;
    else onTheWay.delete(id);
    return result.ok ? before : null;
  };
}

const editMarker = editsOf<SceneMarker>(
  (id) => useApp.getState().state?.battle.markers.find((marker) => marker.id === id),
  (marker) => act("marker:put", marker),
);

/** O último passo é da mesma escrita no mesmo item: não vira outro. */
const sameWriting = (scope: "markers" | "zones", id: string, merge: string | undefined) => {
  const last = steps.at(-1);
  return merge !== undefined && last?.scope === scope && last.kind === "edited" && last.merge === merge && last.before.id === id;
};

/** Move ou edita um marcador; desfazer volta ele como era. `false` se não existe mais ou se o servidor recusou. */
export async function updateMarker(id: string, changes: Partial<Omit<SceneMarker, "id">>, merge?: string): Promise<boolean> {
  const before = await editMarker(id, () => changes);
  if (!before) return false;
  if (!sameWriting("markers", id, merge)) push({ scope: "markers", kind: "edited", before, ...(merge !== undefined && { merge }) });
  return true;
}

export async function removeMarker(marker: SceneMarker): Promise<ActionResult> {
  const result = await act("marker:remove", { id: marker.id });
  if (result.ok) push({ scope: "markers", kind: "removed", marker });
  return result;
}

// ---------- Zonas com gatilho (B-93) ----------

export async function addZone(zone: TriggerZoneDraft): Promise<ActionResult> {
  const result = await act("zone:put", zone);
  if (result.ok && result.ids?.[0]) push({ scope: "zones", kind: "added", id: result.ids[0] });
  return result;
}

/** Sem falar da imagem, o servidor mantém a que está lá. */
const zoneDraft = ({ spent: _spent, show, ...zone }: TriggerZoneView): TriggerZoneDraft => ({ ...zone, show: { title: show?.title, text: show?.text } });

const editZone = editsOf<TriggerZoneView>(
  (id) => useApp.getState().state?.battle.zones.find((zone) => zone.id === id),
  (zone) => act("zone:put", zoneDraft(zone)),
);

export async function updateZone(id: string, changesOf: (before: TriggerZoneView) => Partial<TriggerZoneView>, merge?: string): Promise<boolean> {
  const before = await editZone(id, changesOf);
  if (!before) return false;
  if (!sameWriting("zones", id, merge)) push({ scope: "zones", kind: "edited", before, ...(merge !== undefined && { merge }) });
  return true;
}

export async function removeZone(zone: TriggerZoneView): Promise<ActionResult> {
  const result = await act("zone:remove", { id: zone.id });
  if (result.ok) push({ scope: "zones", kind: "removed", zone });
  return result;
}

/** As imagens que este navegador mandou, para a miniatura: o estado só diz que há uma. */
const zoneImages = new Map<string, string>();
export const zoneImageSent = (id: string) => zoneImages.get(id);

/** Põe, troca ou tira (`null`) a imagem. Fica fora do Desfazer: a anterior não está neste navegador. */
export async function setZoneImage(id: string, image: string | null): Promise<void> {
  const zone = useApp.getState().state?.battle.zones.find((candidate) => candidate.id === id);
  if (!zone) return;
  const draft = zoneDraft(zone);
  const result = await act("zone:put", { ...draft, show: { ...draft.show, image } });
  if (!result.ok) return;
  if (image) zoneImages.set(id, image);
  else zoneImages.delete(id);
}

// ---------- Baús ----------

export async function addChest(col: number, row: number, style: ChestStyle): Promise<ActionResult> {
  const res = await act("chest:add", { col, row, style });
  if (res.ok && res.ids?.[0]) push({ scope: "chests", kind: "added", id: res.ids[0] });
  return res;
}

/** Baú posto e cancelado sem salvar: sai do mapa e o passo "posto" sai da pilha (não há o que desfazer). */
export async function discardNewChest(id: string): Promise<void> {
  const i = steps.map((s) => s.scope === "chests" && s.kind === "added" && s.id === id).lastIndexOf(true);
  if (i >= 0) {
    steps.splice(i, 1);
    sync();
  }
  await act("chest:remove", { id });
}

/** Baú arrastado para outra casa: desfazer volta para onde estava. */
export async function moveChest(c: MapChest, col: number, row: number): Promise<ActionResult> {
  const res = await act("chest:move", { id: c.id, col, row });
  if (res.ok) push({ scope: "chests", kind: "moved", id: c.id, col: c.col, row: c.row });
  return res;
}

/** Apagar o baú (no editor): desfazer põe de volta com nome, desenho, trancas e loot. */
export async function removeChest(c: MapChest): Promise<ActionResult> {
  const res = await act("chest:remove", { id: c.id });
  if (res.ok) push({ scope: "chests", kind: "removed", chest: structuredClone(c) });
  return res;
}

const lootInput = (e: LootEntry): LootInput => {
  const { id: _, ...rest } = e;
  return rest as LootInput;
};

async function restoreChest(c: MapChest, { storeyId, act }: Undoing) {
  const res = await act("chest:add", { storeyId, col: c.col, row: c.row, style: c.style });
  const id = res.ok ? res.ids?.[0] : undefined;
  if (!id) return;
  renamed("chests", c.id, id);
  await act("chest:update", { id, name: c.name, style: c.style, locked: !!c.locked, hidden: !!c.hidden, loot: c.loot.map(lootInput) });
}

/** Troca o desenho das paredes (`null` = o da cena). Desfazer devolve o desenho de antes de cada uma. */
export async function restyleWalls(ids: string[], style: WallStyle | null): Promise<ActionResult> {
  const walls = useApp.getState().state?.battle.walls ?? [];
  const before = walls.filter((w) => ids.includes(w.id)).map((w) => ({ id: w.id, ...(w.style && { style: w.style }) }));
  const res = await act("wall:style", { ids, style });
  if (res.ok && before.length > 0) push({ scope: "walls", kind: "restyled", before });
  return res;
}

// ---------- Objetos ----------

export async function addProp(
  input: Omit<MapProp, "id" | "seed" | "above" | "blocks"> & Partial<Pick<MapProp, "seed" | "above" | "blocks">>,
): Promise<ActionResult> {
  const res = await act("prop:add", input);
  if (res.ok && res.ids?.[0]) push({ scope: "props", kind: "added", id: res.ids[0] });
  if (res.ok) rememberProp(input.kind);
  return res;
}

/** Muda um objeto (lugar, tamanho, giro, variação, camada, bloqueio): desfazer volta só o que mudou. */
export async function updateProp(p: MapProp, changes: Partial<Omit<MapProp, "id" | "kind">>): Promise<ActionResult> {
  const before = Object.fromEntries(Object.keys(changes).map((k) => [k, p[k as keyof MapProp]])) as Partial<MapProp>;
  const res = await act("prop:update", { id: p.id, ...changes });
  if (res.ok) push({ scope: "props", kind: "changed", id: p.id, before });
  return res;
}

/** Pincelada do "Espalhar": todos num envio só; desfazer tira a pincelada inteira. */
export async function addProps(items: Omit<MapProp, "id" | "above" | "blocks">[]): Promise<ActionResult> {
  const res = await act("prop:addMany", { items });
  if (res.ok && res.ids?.length) push({ scope: "props", kind: "addedMany", ids: res.ids });
  return res;
}

/** Ponte nova (docs/design/pontes.md): desfazer apaga. */
export async function addBridge(bridge: Omit<Bridge, "id">): Promise<ActionResult> {
  const res = await act("bridge:add", bridge);
  if (res.ok && res.ids?.[0]) push({ scope: "bridge", kind: "added", id: res.ids[0] });
  return res;
}

/** Muda uma ponte (pontas, largura, tipo): desfazer volta só o que mudou. */
export async function updateBridge(before: Bridge, changes: Partial<Omit<Bridge, "id">>): Promise<ActionResult> {
  const previous: Partial<Omit<Bridge, "id">> = {};
  if (changes.from) previous.from = before.from;
  if (changes.to) previous.to = before.to;
  if (changes.width !== undefined) previous.width = before.width;
  if (changes.kind !== undefined) previous.kind = before.kind;
  const res = await act("bridge:update", { id: before.id, ...changes });
  if (res.ok) push({ scope: "bridge", kind: "changed", id: before.id, before: previous });
  return res;
}

/** Navio novo (docs/design/navio.md): desfazer apaga. */
export async function addShip(ship: Omit<Ship, "id">): Promise<ActionResult> {
  const result = await act("ship:add", ship);
  if (result.ok && result.ids?.[0]) push({ scope: "ship", kind: "added", id: result.ids[0] });
  return result;
}

/** Muda um navio (lugar, giro, tamanho, mastros, variação): desfazer volta só o que mudou. */
export async function updateShip(ship: Ship, changes: Partial<Omit<Ship, "id">>): Promise<ActionResult> {
  const before: Partial<Omit<Ship, "id">> = {
    ...(changes.kind !== undefined && { kind: ship.kind }),
    ...(changes.size !== undefined && { size: ship.size }),
    ...(changes.col !== undefined && { col: ship.col }),
    ...(changes.row !== undefined && { row: ship.row }),
    ...(changes.rotation !== undefined && { rotation: ship.rotation }),
    ...(changes.seed !== undefined && { seed: ship.seed }),
    ...(changes.rigging !== undefined && { rigging: ship.rigging }),
  };
  const result = await act("ship:update", { id: ship.id, ...changes });
  if (result.ok) push({ scope: "ship", kind: "changed", id: ship.id, before });
  return result;
}

/** Apaga navios: desfazer põe de volta (com ids novos). */
export async function removeShips(list: Ship[]): Promise<ActionResult> {
  const result = await act("ship:remove", { ids: list.map((ship) => ship.id) });
  if (result.ok) push({ scope: "ship", kind: "removed", ships: structuredClone(list) });
  return result;
}

/** Casa de telhado nova (docs/design/gerador.md): desfazer apaga. */
export async function addHouse(house: Omit<House, "id">): Promise<ActionResult> {
  const result = await act("house:add", house);
  if (result.ok && result.ids?.[0]) push({ scope: "house", kind: "added", id: result.ids[0] });
  return result;
}

/** Muda uma casa (lugar, giro, formato, telhado, variação): desfazer volta só o que mudou. */
export async function updateHouse(house: House, changes: Partial<Omit<House, "id">>): Promise<ActionResult> {
  const before: Partial<Omit<House, "id">> = {
    ...(changes.model !== undefined && { model: house.model }),
    ...(changes.cover !== undefined && { cover: house.cover }),
    ...(changes.col !== undefined && { col: house.col }),
    ...(changes.row !== undefined && { row: house.row }),
    ...(changes.rotation !== undefined && { rotation: house.rotation }),
    ...(changes.seed !== undefined && { seed: house.seed }),
    ...(changes.blocks !== undefined && { blocks: house.blocks }),
  };
  const result = await act("house:update", { id: house.id, ...changes });
  if (result.ok) push({ scope: "house", kind: "changed", id: house.id, before });
  return result;
}

/** Apaga casas: desfazer põe de volta (com ids novos). */
export async function removeHouses(list: House[]): Promise<ActionResult> {
  const result = await act("house:remove", { ids: list.map((house) => house.id) });
  if (result.ok) push({ scope: "house", kind: "removed", houses: structuredClone(list) });
  return result;
}

/** Apaga pontes: desfazer põe de volta (com ids novos). */
export async function removeBridges(list: Bridge[]): Promise<ActionResult> {
  const res = await act("bridge:remove", { ids: list.map((bridge) => bridge.id) });
  if (res.ok) push({ scope: "bridge", kind: "removed", bridges: structuredClone(list) });
  return res;
}

/** Escada nova (docs/design/escadas.md): desfazer apaga. */
export async function addStair(stair: Omit<Stair, "id">): Promise<ActionResult> {
  const res = await act("stair:add", stair);
  if (res.ok && res.ids?.[0]) push({ scope: "stair", kind: "added", id: res.ids[0] });
  return res;
}

/** A escada de volta, no outro andar (B-88): desfazer apaga, lá. */
export async function addStairBack({ id, link }: Pick<StairView, "id" | "link">): Promise<ActionResult> {
  const res = await act("stair:linkBack", { id });
  if (res.ok && res.ids?.[0] && link) push({ scope: "stair", kind: "added", id: res.ids[0] }, link.storeyId);
  return res;
}

/** Muda uma escada (pontos, formato, material, largura, sentido): desfazer volta só o que mudou. */
export async function updateStair(before: Stair, changes: Partial<Omit<Stair, "id">>): Promise<ActionResult> {
  const previous: Partial<Omit<Stair, "id">> = {};
  if (changes.points) previous.points = before.points;
  if (changes.shape !== undefined) previous.shape = before.shape;
  if (changes.material !== undefined) previous.material = before.material;
  if (changes.width !== undefined) previous.width = before.width;
  if (changes.exit !== undefined) previous.exit = before.exit;
  const res = await act("stair:update", { id: before.id, ...changes });
  if (res.ok) push({ scope: "stair", kind: "changed", id: before.id, before: previous });
  return res;
}

/** Apaga escadas: desfazer põe de volta (com ids novos). */
export async function removeStairs(list: Stair[]): Promise<ActionResult> {
  const res = await act("stair:remove", { ids: list.map((stair) => stair.id) });
  if (res.ok) push({ scope: "stair", kind: "removed", stairs: structuredClone(list) });
  return res;
}

export async function removeProps(list: MapProp[]): Promise<ActionResult> {
  const res = await act("prop:remove", { ids: list.map((p) => p.id) });
  if (res.ok) push({ scope: "props", kind: "removed", props: structuredClone(list) });
  return res;
}

/** Põe de volta os apagados (num envio só), com camada e bloqueio de antes; os passos antigos passam aos ids novos. */
async function restoreProps(list: MapProp[], { storeyId, act }: Undoing) {
  if (list.length === 0) return;
  const res = await act("prop:addMany", { storeyId, items: list.map(({ id: _, above: _a, blocks: _b, ...rest }) => rest) });
  if (!res.ok || !res.ids) return;
  for (let i = 0; i < list.length; i++) {
    const id = res.ids[i];
    renamed("props", list[i].id, id);
    for (const s of steps) if (s.scope === "props" && s.kind === "addedMany") s.ids = s.ids.map((x) => (x === list[i].id ? id : x));
    const { above, blocks } = list[i];
    if (above !== PROP_DEFAULTS[list[i].kind].above || blocks !== PROP_DEFAULTS[list[i].kind].blocks) await act("prop:update", { id, above, blocks });
  }
}

// ---------- Pincel de efeitos ----------

const key = (c: number, r: number) => `${c},${r}`;
function cellKeys(flat: number[]): string[] {
  const out: string[] = [];
  for (let i = 0; i + 1 < flat.length; i += 2) out.push(key(flat[i], flat[i + 1]));
  return out;
}
const unkey = (keys: string[]) => keys.flatMap((k) => k.split(",").map(Number));

/** Pinta casas (junta na pintura ligada do mesmo tipo e cor). Desfazer tira só as casas que eram novas. */
export async function paintCells(preset: EffectPreset, color: string, cells: number[], custom: boolean): Promise<ActionResult> {
  const before = useApp.getState().state?.battle.effects.find((e) => e.cells && e.active && e.preset === preset && e.color === color);
  const had = new Set(before ? cellKeys(before.cells!) : []);
  const fresh = cellKeys(cells).filter((k) => !had.has(k));
  const res = await act("effect:paint", { preset, cells, ...(custom && { color }) });
  if (res.ok && fresh.length > 0) push({ scope: "paint", kind: "painted", preset, color, cells: unkey(fresh) });
  return res;
}

/** Apaga casas de todas as pinturas. Desfazer pinta de volta, cada uma no seu tipo. */
export async function erasePaint(cells: number[]): Promise<ActionResult> {
  const out = new Set(cellKeys(cells));
  const groups: PaintGroup[] = [];
  for (const e of useApp.getState().state?.battle.effects ?? []) {
    if (!e.cells) continue;
    const hit = cellKeys(e.cells).filter((k) => out.has(k));
    if (hit.length > 0) groups.push({ preset: e.preset, color: e.color, cells: unkey(hit) });
  }
  const res = await act("effect:paint", { erase: true, cells });
  if (res.ok && groups.length > 0) push({ scope: "paint", kind: "erased", groups });
  return res;
}

// ---------- Piso ----------

/**
 * Uma passada de piso (cômodo, retângulo, ou o pincel do apertar ao soltar, em envios de até 2000 pontos), como o
 * relevo: o passo do desfazer guarda os pedaços de antes e de depois (a mesma conta do servidor, só com os envios
 * aceitos), e desfazer só repõe o que ainda está como a passada deixou.
 */
/**
 * Pinceladas (terreno, relevo, piso) vão ao servidor uma de cada vez: numa conexão lenta, a segunda só parte depois
 * da primeira, já com o resultado dela (senão o "antes" e o "depois" do desfazer saem errados e ele não faz nada).
 */
let strokeQueue: Promise<unknown> = Promise.resolve();
function queued<T>(work: () => Promise<T>): Promise<T> {
  const next = strokeQueue.then(work, work);
  strokeQueue = next.catch(() => undefined);
  return next;
}

export function paintFloorStroke(stroke: FloorStroke): Promise<ActionResult> {
  return queued(async () => {
    const storeyId = seenStorey();
    const { result, change } = await sendFloor(stroke);
    if (change) push({ scope: "floor", kind: "painted", ...change }, storeyId);
    return result;
  });
}

/** Uma passada só de calçamento, pela ferramenta Terreno: o desfazer dela é o do terreno. */
export function paintStreetStroke(stroke: FloorStroke): Promise<ActionResult> {
  return queued(async () => {
    const storeyId = seenStorey();
    const { result, change } = await sendFloor(stroke);
    if (change) push({ scope: "terrain", kind: "paved", ...change }, storeyId);
    return result;
  });
}

/** Manda a passada de piso e devolve o que ela mudou (`null` = nada). */
async function sendFloor(stroke: FloorStroke): Promise<{ result: ActionResult; change: FloorChange | null }> {
  const app = useApp.getState();
  const base = app.floors;
  const walls = app.state?.battle.walls ?? [];
  const sceneStyle = app.state?.battle.map.wallStyle ?? "stone";
  const applied: FloorChunks = { ...base };
  const touched = new Set<string>();
  const slices: FloorStroke[] = [];
  if (stroke.shape.kind === "brush") {
    const { points, radius } = stroke.shape;
    for (let start = 0; start < points.length; start += LIMITS.terrainStrokePoints * 2)
      slices.push({ ...stroke, shape: { kind: "brush", radius, points: points.slice(start, start + LIMITS.terrainStrokePoints * 2) } });
  } else slices.push(stroke);
  let result: ActionResult = { ok: true };
  for (const slice of slices) {
    result = await act("floor:paint", slice);
    if (!result.ok) break;
    for (const key of paintFloor(applied, slice, walls, sceneStyle, sceneFrame(), useApp.getState().terrain) ?? []) touched.add(key);
  }
  if (touched.size === 0) return { result, change: null };
  const change: FloorChange = { before: {}, after: {} };
  for (const key of touched) {
    change.before[key] = base[key] ?? null;
    change.after[key] = applied[key] ?? null;
  }
  return { result, change };
}

/** Repõe os pedaços de piso que ainda estão como a passada deixou (quem confere é o servidor). */
const restoreFloors = ({ before, after }: FloorChange, { storeyId, act }: Undoing) => act("floor:restore", { storeyId, chunks: before, after });

// ---------- Terreno ----------

/**
 * Uma passada do pincel de relevo (do apertar ao soltar), em envios de até 2000 pontos, como o terreno: o passo do
 * desfazer guarda os pedaços de antes e de depois, e desfazer só repõe o que ainda está como a passada deixou.
 */
export function paintReliefStroke(stroke: ReliefStroke): Promise<ActionResult> {
  return queued(() => paintReliefNow(stroke));
}

async function paintReliefNow(stroke: ReliefStroke): Promise<ActionResult> {
  const storeyId = seenStorey();
  const base = useApp.getState().relief;
  const applied: ReliefChunks = { ...base };
  const touched = new Set<string>();
  let result: ActionResult = { ok: true };
  for (let start = 0; start < stroke.points.length; start += LIMITS.terrainStrokePoints * 2) {
    const slice: ReliefStroke = { ...stroke, points: stroke.points.slice(start, start + LIMITS.terrainStrokePoints * 2) };
    result = await act("relief:paint", slice);
    if (!result.ok) break;
    for (const key of paintRelief(applied, slice, sceneFrame())) touched.add(key);
  }
  if (touched.size > 0) {
    const before: Record<string, string | null> = {};
    const after: Record<string, string | null> = {};
    for (const key of touched) {
      before[key] = base[key] ?? null;
      after[key] = applied[key] ?? null;
    }
    push({ scope: "relief", kind: "painted", before, after }, storeyId);
  }
  return result;
}

/**
 * Uma passada do pincel de terreno (do apertar ao soltar), em envios de até 2000 pontos. O passo do desfazer guarda
 * os pedaços de antes e os de depois (a mesma conta do servidor, só com os envios aceitos): desfazer só repõe o
 * pedaço que ainda está como a passada deixou (depois de *Limpar campo* ou de *Apagar todo o terreno*, não volta nada).
 */
export function paintTerrainStroke(stroke: TerrainStroke): Promise<ActionResult> {
  return queued(() => paintTerrainNow(stroke));
}

async function paintTerrainNow(stroke: TerrainStroke): Promise<ActionResult> {
  const storeyId = seenStorey();
  const base = useApp.getState().terrain;
  const applied: TerrainChunks = { ...base };
  const touched = new Set<string>();
  let result: ActionResult = { ok: true };
  // O retângulo vai de uma vez (sem pontos); o pincel, em fatias do tamanho que o servidor aceita.
  const slices: TerrainStroke[] = [];
  if (stroke.rect) slices.push(stroke);
  else
    for (let start = 0; start < stroke.points.length; start += LIMITS.terrainStrokePoints * 2)
      slices.push({ ...stroke, points: stroke.points.slice(start, start + LIMITS.terrainStrokePoints * 2) });
  for (const slice of slices) {
    result = await act("terrain:paint", slice);
    if (!result.ok) break;
    for (const key of paintTerrain(applied, slice, undefined, sceneFrame())) touched.add(key);
  }
  if (touched.size > 0) {
    const before: Record<string, TerrainChunk | null> = {};
    const after: Record<string, TerrainChunk | null> = {};
    for (const key of touched) {
      before[key] = base[key] ?? null;
      after[key] = applied[key] ?? null;
    }
    // A água apaga as plantas (docs/design/ajustes-rapidos.md): as que ficaram com o pé na água somem, no mesmo passo.
    let plants: MapProp[] = [];
    if (isWaterTerrain(stroke.terrain)) {
      const drowned = drownedPlants(useApp.getState().state?.battle.props ?? [], base, applied);
      if (drowned.length > 0 && (await act("prop:remove", { ids: drowned.map((plant) => plant.id) })).ok) plants = structuredClone(drowned);
    }
    // O calçamento fica por cima do terreno: sem tirar as pedras, o chão novo não apareceria.
    let streets: FloorChange | null = null;
    if (result.ok && hasFloorPart(useApp.getState().floors, "street")) {
      const shape = stroke.rect ? { kind: "rect" as const, ...stroke.rect } : { kind: "brush" as const, radius: stroke.radius, points: stroke.points };
      const sent = await sendFloor({ material: "erase", vertical: false, shape, only: "street" });
      streets = sent.change;
      result = sent.result;
    }
    push({ scope: "terrain", kind: "painted", before, after, ...(plants.length > 0 && { plants }), ...(streets && { streets }) }, storeyId);
  }
  return result;
}

/** Linha de correnteza riscada (água animada): desfazer apaga. */
export async function addCurrent(points: number[]): Promise<ActionResult> {
  const result = await act("current:add", { points });
  const id = result.ok ? result.ids?.[0] : undefined;
  if (id) push({ scope: "terrain", kind: "currentAdded", id });
  return result;
}

/** Linha de correnteza continuada pela ponta: desfazer volta aos pontos de antes. */
export async function updateCurrent(current: WaterCurrent, points: number[]): Promise<ActionResult> {
  const result = await act("current:update", { id: current.id, points });
  if (result.ok) push({ scope: "terrain", kind: "currentChanged", id: current.id, before: current.points });
  return result;
}

/** Linhas de correnteza apagadas pela borracha: desfazer risca de novo (com id novo). */
export async function removeCurrents(currents: WaterCurrent[]): Promise<ActionResult> {
  const result = await act("current:remove", { ids: currents.map((current) => current.id) });
  if (result.ok && currents.length > 0) push({ scope: "terrain", kind: "currentsRemoved", currents });
  return result;
}

// ---------- Desfazer ----------

/** Desfaz o último passo da ferramenta (ou o último de qualquer uma, sem `scope`). */
export async function undo(scope?: UndoScope) {
  let i = steps.length - 1;
  while (i >= 0 && scope && steps[i].scope !== scope) i--;
  if (i < 0) {
    // Ctrl+Z sem nada para voltar ficava mudo (B-84): a lista é da ferramenta aberta e recomeça em cada cena.
    toast({ kind: "info", text: t(scope && steps.length > 0 ? "undo.nothingHere" : "undo.nothing") });
    return;
  }
  const [step] = steps.splice(i, 1);
  sync();
  const { storeyId } = step;
  const state = useApp.getState().state;
  const battle = state?.battle;
  const away = battle?.storeyId !== storeyId;
  // O que já não está no mapa (apagado depois, por outra passada ou por outra pessoa) fica como está. As peças de outro
  // andar não estão na tela: quem sabe se ainda existem é o servidor.
  const has = (list: Pieces, id: string) => away || !!list?.some((x) => x.id === id);
  let undone = false;
  const undoing: Undoing = {
    storeyId,
    act: async (name, payload) => {
      const result = await act(name, payload);
      undone ||= result.ok;
      return result;
    },
  };
  await undoStep(step, undoing, battle, has);
  const storeyName = state?.storeys?.list.find(({ id }) => id === storeyId)?.name;
  // Longe da vista, nada na tela mostraria que voltou.
  if (away && undone && storeyName) toast({ kind: "info", text: t("undo.elsewhere", { storey: storeyName }), mark: "undo.elsewhere" });
}

type Pieces = { id: string }[] | undefined;

async function undoStep(step: Step, undoing: Undoing, battle: ClientState["battle"] | undefined, has: (list: Pieces, id: string) => boolean) {
  const { storeyId, act } = undoing;

  if (step.scope === "walls") {
    if (step.kind === "added") {
      if (has(battle?.walls, step.id)) await act("wall:remove", { id: step.id });
    } else if (step.kind === "removed") {
      await restoreWall(step.wall, undoing);
      for (const sconce of step.sconces) await restoreTorch(sconce, undoing);
    } else if (step.kind === "restyled") {
      // Agrupa por desenho de antes (um envio por desenho), só as paredes que ainda existem.
      const groups = new Map<WallStyle | null, string[]>();
      for (const b of step.before) if (has(battle?.walls, b.id)) groups.set(b.style ?? null, [...(groups.get(b.style ?? null) ?? []), b.id]);
      for (const [style, ids] of groups) await act("wall:style", { ids, style });
    } else {
      for (const id of step.added) if (has(battle?.walls, id)) await act("wall:remove", { id });
      for (const w of step.removed) await restoreWall(w, undoing);
      // as arandelas depois das paredes (precisam delas)
      for (const sconce of step.sconces) await restoreTorch(sconce, undoing);
    }
  } else if (step.scope === "drawings") {
    if (step.kind === "added") {
      if (has(battle?.drawings, step.id)) await act("draw:remove", { id: step.id });
    } else {
      for (const id of step.added) if (has(battle?.drawings, id)) await act("draw:remove", { id });
      for (const d of step.removed) await restoreDrawing(d, undoing);
    }
  } else if (step.scope === "props") {
    if (step.kind === "added") {
      if (has(battle?.props, step.id)) await act("prop:remove", { ids: [step.id] });
    } else if (step.kind === "addedMany") {
      const ids = step.ids.filter((id) => has(battle?.props, id));
      if (ids.length) await act("prop:remove", { ids });
    } else if (step.kind === "changed") {
      if (has(battle?.props, step.id)) await act("prop:update", { id: step.id, ...step.before });
    } else await restoreProps(step.props, undoing);
  } else if (step.scope === "bridge") {
    if (step.kind === "added") {
      if (has(battle?.bridges, step.id)) await act("bridge:remove", { ids: [step.id] });
    } else if (step.kind === "changed") {
      if (has(battle?.bridges, step.id)) await act("bridge:update", { id: step.id, ...step.before });
    } else {
      // volta com id novo: os passos mais antigos que falam dela passam a usá-lo (desfazer em cadeia)
      for (const { id: oldId, ...bridge } of step.bridges) {
        const res = await act("bridge:add", { ...bridge, storeyId });
        if (res.ok && res.ids?.[0]) renamed("bridge", oldId, res.ids[0]);
      }
    }
  } else if (step.scope === "ship") {
    if (step.kind === "added") {
      if (has(battle?.ships, step.id)) await act("ship:remove", { ids: [step.id] });
    } else if (step.kind === "changed") {
      if (has(battle?.ships, step.id)) await act("ship:update", { id: step.id, ...step.before });
    } else {
      for (const { id: oldId, ...ship } of step.ships) {
        const result = await act("ship:add", { ...ship, storeyId });
        if (result.ok && result.ids?.[0]) renamed("ship", oldId, result.ids[0]);
      }
    }
  } else if (step.scope === "house") {
    if (step.kind === "added") {
      if (has(battle?.houses, step.id)) await act("house:remove", { ids: [step.id] });
    } else if (step.kind === "changed") {
      if (has(battle?.houses, step.id)) await act("house:update", { id: step.id, ...step.before });
    } else {
      for (const { id: oldId, ...house } of step.houses) {
        const result = await act("house:add", { ...house, storeyId });
        if (result.ok && result.ids?.[0]) renamed("house", oldId, result.ids[0]);
      }
    }
  } else if (step.scope === "stair") {
    if (step.kind === "added") {
      if (has(battle?.stairs, step.id)) await act("stair:remove", { ids: [step.id] });
    } else if (step.kind === "changed") {
      if (has(battle?.stairs, step.id)) await act("stair:update", { id: step.id, ...step.before });
    } else {
      for (const { id: oldId, ...stair } of step.stairs) {
        const res = await act("stair:add", { ...stair, storeyId });
        if (res.ok && res.ids?.[0]) renamed("stair", oldId, res.ids[0]);
      }
    }
  } else if (step.scope === "terrain" && step.kind === "currentAdded") {
    if (has(battle?.currents, step.id)) await act("current:remove", { ids: [step.id] });
  } else if (step.scope === "terrain" && step.kind === "currentChanged") {
    if (has(battle?.currents, step.id)) await act("current:update", { id: step.id, points: step.before });
  } else if (step.scope === "terrain" && step.kind === "currentsRemoved") {
    for (const current of step.currents) {
      const res = await act("current:add", { storeyId, points: current.points });
      if (res.ok && res.ids?.[0]) renamed("terrain", current.id, res.ids[0]);
    }
  } else if (step.scope === "floor") {
    await restoreFloors(step, undoing);
  } else if (step.scope === "terrain" && step.kind === "paved") {
    await restoreFloors(step, undoing);
  } else if (step.scope === "relief") {
    await act("relief:restore", { storeyId, chunks: step.before, after: step.after });
  } else if (step.scope === "terrain") {
    await act("terrain:restore", { storeyId, chunks: step.before, after: step.after });
    if (step.kind === "painted" && step.streets) await restoreFloors(step.streets, undoing);
    // as plantas que a água apagou voltam (só as que não existem mais)
    if (step.kind === "painted" && step.plants)
      await restoreProps(
        step.plants.filter((plant) => !battle?.props.some(({ id }) => id === plant.id)),
        undoing,
      );
  } else if (step.scope === "paint") {
    if (step.kind === "painted") await act("effect:paint", { storeyId, erase: true, preset: step.preset, color: step.color, cells: step.cells });
    else for (const g of step.groups) await act("effect:paint", { storeyId, preset: g.preset, color: g.color, cells: g.cells });
  } else if (step.scope === "kits") {
    await act("kit:undo", { placementId: step.placementId });
  } else if (step.scope === "markers") {
    if (step.kind === "added") {
      if (has(battle?.markers, step.id)) await act("marker:remove", { id: step.id });
    } else if (step.kind === "edited") {
      if (has(battle?.markers, step.before.id)) await act("marker:put", { ...step.before, storeyId });
    } else await act("marker:put", { ...step.marker, storeyId });
  } else if (step.scope === "zones") {
    if (step.kind === "added") {
      if (has(battle?.zones, step.id)) await act("zone:remove", { id: step.id });
    } else if (step.kind === "edited") {
      if (has(battle?.zones, step.before.id)) await act("zone:put", { ...zoneDraft(step.before), storeyId });
    } else await act("zone:put", { ...zoneDraft(step.zone), storeyId });
  } else if (step.scope === "chests") {
    if (step.kind === "added") {
      if (has(battle?.chests, step.id)) await act("chest:remove", { id: step.id });
    } else if (step.kind === "moved") {
      if (has(battle?.chests, step.id)) await act("chest:move", { id: step.id, col: step.col, row: step.row });
    } else {
      await restoreChest(step.chest, undoing);
    }
  } else if (step.kind === "added") {
    if (has(battle?.torches, step.id)) await act("maptorch:remove", { id: step.id });
  } else if (step.kind === "moved") {
    if (has(battle?.torches, step.id))
      await act("maptorch:move", { id: step.id, col: step.col, row: step.row, ...(step.facing !== undefined && { facing: step.facing }) });
  } else {
    for (const t of step.removed) await restoreTorch(t, undoing);
  }
}
