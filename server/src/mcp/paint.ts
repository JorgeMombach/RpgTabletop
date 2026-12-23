import {
  chunkKey,
  decodeLayer,
  decodeReliefPoint,
  EFFECT_PRESETS,
  encodeFloorPoint,
  encodeLayer,
  encodeReliefPoint,
  fineInsideFrame,
  fineWaterTest,
  FLOOR_MATERIALS,
  FLOOR_ON_WATER,
  isWaterTerrain,
  LIMITS,
  pointInsideFrame,
  RELIEF_DUNE,
  RELIEF_GROUND,
  RELIEF_LEVELS,
  TERRAIN_CHUNK_SIDE,
  TERRAIN_FINE,
  terrainPainter,
  TERRAINS,
  type EffectPreset,
  type FloorMaterial,
  type FrameClip,
  type TerrainId,
} from "@rpg/shared";
import { ActionError } from "../validate";
import type { SceneDraft } from "./draft";
import { refuse } from "./refuse";
import { cellsInShape, eachInside, insideShape, shapeField, SOFT_EDGE, type ShapeField, type ShapeInput } from "./shapes";

/**
 * Pintura da IA (B-69): a forma vira pedaços prontos, entregues às ações `…:restore` do app, que conferem os bytes e os
 * limites. O pincel do app não serve direto: ele só carimba os pontos recebidos, e quem liga um ao outro é o mouse.
 */

export const PAINT_LAYERS = ["terrain", "floor", "relief", "dunes", "effect"] as const;
/** Efeitos que se pintam no chão; `custom` é só uma cor, sem desenho próprio. */
export const PAINT_EFFECTS = Object.keys(EFFECT_PRESETS).filter((id): id is EffectPreset => id in EFFECT_PRESETS && id !== "custom");
export const PAINT_MATERIALS = [...new Set([...TERRAINS, ...FLOOR_MATERIALS, ...PAINT_EFFECTS, "erase"] as const)];

export interface PaintStroke {
  layer: (typeof PAINT_LAYERS)[number];
  shape: ShapeInput;
  material?: TerrainId | FloorMaterial | EffectPreset | "erase";
  /** Nível do relevo ou altura das dunas. */
  level?: number;
  soft?: boolean;
  slope?: number;
  vertical?: boolean;
  flows?: boolean;
  clearProps?: boolean;
}

/** O que muda nos pedaços de uma camada; `null` apaga o pedaço. */
type ChunkPatch<Chunk> = Record<string, Chunk | null>;

/** Troca o byte de cada ponto coberto (piso e relevo têm um byte por ponto, borda dura). Devolve também quantos pontos trocou. */
function paintBytes(
  chunks: Record<string, string> = {},
  field: ShapeField,
  clip: FrameClip | undefined,
  empty: number,
  change: (byte: number, i: number, j: number, signed: number) => number,
): { patch: ChunkPatch<string>; painted: number } {
  const working = new Map<string, Uint8Array>();
  let painted = 0;
  eachInside(field, 0, (i, j, signed) => {
    if (!fineInsideFrame(clip, i, j, TERRAIN_FINE)) return;
    const [chunkCol, chunkRow] = [Math.floor(i / TERRAIN_CHUNK_SIDE), Math.floor(j / TERRAIN_CHUNK_SIDE)];
    const key = chunkKey(chunkCol, chunkRow);
    let bytes = working.get(key);
    if (!bytes) {
      bytes = (chunks[key] ? decodeLayer(chunks[key]) : null) ?? new Uint8Array(TERRAIN_CHUNK_SIDE * TERRAIN_CHUNK_SIDE).fill(empty);
      working.set(key, bytes);
    }
    const index = (j - chunkRow * TERRAIN_CHUNK_SIDE) * TERRAIN_CHUNK_SIDE + (i - chunkCol * TERRAIN_CHUNK_SIDE);
    const next = change(bytes[index], i, j, signed);
    if (next === bytes[index]) return;
    bytes[index] = next;
    painted++;
  });
  const patch: ChunkPatch<string> = {};
  for (const [key, bytes] of working) patch[key] = bytes.every((byte) => byte === empty) ? null : encodeLayer(bytes);
  return { patch, painted };
}

function paintTerrainShape(draft: SceneDraft, terrain: TerrainId | "erase", field: ShapeField) {
  const { map, terrain: painted } = draft.battle;
  const chunks = { ...painted };
  const { touch, finish } = terrainPainter(chunks, terrain, map.frame);
  eachInside(field, field.sharp ? 0 : SOFT_EDGE / 2, (i, j, signed) => {
    const cover = field.sharp ? 1 : Math.min(1, Math.max(0, signed / SOFT_EDGE + 0.5));
    const amount = Math.round(255 * cover * cover * (3 - 2 * cover));
    if (amount > 0) touch(i, j, amount);
  });
  draft.act("terrain:restore", { chunks: Object.fromEntries(finish().map((key) => [key, chunks[key] ?? null])) });
}

/** Correnteza pelo meio do caminho, no sentido em que ele foi desenhado; só os trechos dentro da moldura. */
function addCurrents(draft: SceneDraft, line: readonly { x: number; y: number }[]): number {
  const { frame } = draft.battle.map;
  const runs: { x: number; y: number }[][] = [[]];
  for (const point of line) {
    if (pointInsideFrame(frame, point.x, point.y)) runs[runs.length - 1].push(point);
    else if (runs[runs.length - 1].length > 0) runs.push([]);
  }
  const lines = runs
    .filter((run) => run.length >= 2)
    .map((run) => {
      // no máximo os pontos que uma linha aceita, sempre com as duas pontas
      const step = Math.ceil(run.length / (LIMITS.currentNumbers / 2 - 1));
      return run.filter((_, index) => index % step === 0 || index === run.length - 1).flatMap(({ x, y }) => [x, y]);
    });
  for (const points of lines) draft.act("current:add", { points });
  return lines.length;
}

/** Efeito (fogo, gelo, teia…) pela pintura do mestre: casas inteiras, sem conjurador, dano nem duração. */
function paintEffect(draft: SceneDraft, material: PaintStroke["material"], field: ShapeField): string {
  const preset = PAINT_EFFECTS.find((id) => id === material);
  if (!preset && material !== "erase") refuse(`effect precisa de material: ${PAINT_EFFECTS.join(", ")} ou erase.`);
  const cells = cellsInShape(field);
  if (cells.length === 0) refuse("Efeito cobre casas inteiras: esta forma não chega ao meio de nenhuma.");
  if (cells.length > LIMITS.paintCells) refuse(`Efeito grande demais: até ${LIMITS.paintCells} casas.`);
  draft.act("effect:paint", { cells: cells.flat(), ...(preset ? { preset } : { erase: true }) });
  return `efeito ${preset ?? "apagado"} em ${cells.length} casa(s)`;
}

function requireLevel(level: number | undefined, min: number, max: number, layer: string): number {
  if (level === undefined || !Number.isInteger(level) || level < min || level > max) refuse(`${layer} precisa de level: inteiro de ${min} a ${max}.`);
  return level;
}

/** Uma passada; devolve o que contar à IA. */
function paintOne(draft: SceneDraft, stroke: PaintStroke): string {
  const { layer, material, shape } = stroke;
  const { battle } = draft;
  const { frame } = battle.map;
  const slope = layer === "relief" ? (stroke.slope ?? 0) : 0;
  const field = shapeField(shape, frame, 1 + slope * RELIEF_LEVELS.max);
  const notes: string[] = [];

  if (layer === "terrain") {
    const terrain = material === "erase" ? material : TERRAINS.find((id) => id === material);
    if (!terrain) refuse(`terrain precisa de material: ${TERRAINS.join(", ")} ou erase.`);
    paintTerrainShape(draft, terrain, field);
    notes.push(`terreno ${terrain}`);
    if (stroke.flows) {
      if (!field.line || !isWaterTerrain(terrain)) refuse("flows só vale num path de water, waterDark ou sea.");
      notes.push(`${addCurrents(draft, field.line)} correnteza(s)`);
    }
  } else if (layer === "floor") {
    const floor = material === "erase" ? null : FLOOR_MATERIALS.find((id) => id === material);
    if (floor === undefined) refuse(`floor precisa de material: ${FLOOR_MATERIALS.join(", ")} ou erase.`);
    const byte = encodeFloorPoint({ material: floor, vertical: stroke.vertical ?? false });
    const isWater = floor && !FLOOR_ON_WATER[floor] && battle.terrain ? fineWaterTest(battle.terrain) : null;
    let wet = 0;
    const { patch, painted } = paintBytes(battle.floors, field, frame, 0, (old, i, j) => {
      if (!isWater?.(i, j)) return byte;
      wet++;
      return old;
    });
    if (painted === 0 && wet > 0) refuse(`${floor} não vai sobre a água: use plank ou plankWide (píer) ou flagstone (cais).`);
    draft.act("floor:restore", { chunks: patch });
    notes.push(`piso ${floor ?? "apagado"}${wet > 0 ? " (pulou a parte com água)" : ""}`);
  } else if (layer === "effect") {
    notes.push(paintEffect(draft, material, field));
  } else {
    const dunes = layer === "dunes";
    const level = dunes ? requireLevel(stroke.level, 0, RELIEF_DUNE.max, "dunes") : requireLevel(stroke.level, RELIEF_LEVELS.min, RELIEF_LEVELS.max, "relief");
    const { patch } = paintBytes(battle.relief, field, frame, RELIEF_GROUND, (old, _i, _j, signed) => {
      const point = decodeReliefPoint(old);
      if (dunes) return encodeReliefPoint({ ...point, dune: level });
      // com slope, cada degrau começa essa distância para dentro do anterior
      const steps = slope > 0 ? Math.min(Math.abs(level), 1 + Math.floor(Math.max(0, signed) / slope)) : Math.abs(level);
      return encodeReliefPoint({ level: Math.sign(level) * steps, soft: stroke.soft ?? true, dune: point.dune });
    });
    draft.act("relief:restore", { chunks: patch });
    notes.push(dunes ? `dunas de altura ${level}` : `relevo nível ${level}`);
  }

  if (stroke.clearProps) {
    const ids = battle.props.filter((prop) => insideShape(field, prop.col, prop.row)).map((prop) => prop.id);
    if (ids.length > 0) draft.act("prop:remove", { ids });
    notes.push(`${ids.length} objeto(s) retirado(s)`);
  }
  return notes.join(", ");
}

/** Todas as passadas, na ordem. A mensagem de recusa diz qual foi. */
export function paint(draft: SceneDraft, strokes: readonly PaintStroke[]): string {
  const notes = strokes.map((stroke, index) => {
    try {
      return paintOne(draft, stroke);
    } catch (err) {
      if (err instanceof ActionError && strokes.length > 1) refuse(`Passada ${index + 1}: ${err.message} Nenhuma passada valeu.`);
      throw err;
    }
  });
  return `Pintado: ${notes.join("; ")}.`;
}
