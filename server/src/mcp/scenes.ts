import {
  emptyFog,
  KIND_LEVELS,
  LIMITS,
  SCENE_SEED_MAX,
  type FrameStyle,
  type Level,
  type LevelKey,
  type Scene,
  type SceneKind,
  type SceneSize,
  type StoredScene,
  type TerrainId,
} from "@rpg/shared";
import { applyAction } from "../actions/apply";
import { addScene, emptyScene, requireSceneRoom, sceneName, storeActive } from "../actions/scenes";
import type { Store } from "../store";
import { refuse } from "./refuse";
import { aiPlayer, runOnDraft, type SceneStep } from "./draft";

/** Cenas que a IA do mestre cria e vê (B-69, ADR-29). Recusam com `refuse`. */

export const LEVEL_NAMES = ["low", "normal", "high"] as const;
export type LevelName = (typeof LEVEL_NAMES)[number];
const LEVEL_VALUE: Record<LevelName, Level> = { low: 0, normal: 1, high: 2 };

export interface GeneratorInput {
  kind: SceneKind;
  size: SceneSize;
  levels?: Partial<Record<LevelKey, LevelName>>;
  seed?: number;
}

export interface BlankInput {
  cols: number;
  rows: number;
  ground?: TerrainId;
  frame?: FrameStyle;
}

/** O conteúdo de uma cena, esteja ela guardada ou aberta na mesa. */
export function contentOf(store: Store, scene: Scene): StoredScene {
  return scene.stored ?? storeActive(store);
}

export function findScene(store: Store, id: string): Scene {
  return store.game.scenes.find((scene) => scene.id === id) ?? refuse("Cena não encontrada. Use list_scenes para ver os ids.");
}

/** A cena, se for da IA; as do mestre ela não abre nem muda. */
export function requireAiScene(store: Store, id: string): Scene {
  const scene = findScene(store, id);
  if (!scene.ai) refuse("Esta cena é do mestre. Para partir dela, faça uma cópia: create_scene com copyOf.");
  return scene;
}

/** Guarda a cena nova da IA e acende o "Não salvo". */
function addAiScene(store: Store, name: string, content: StoredScene): Scene {
  const scene = findScene(store, addScene(store, name, content));
  scene.ai = true;
  store.revision++;
  return scene;
}

/** Cena do gerador; sem semente, sorteia uma (e devolve, para dar para repetir). */
export function generateAiScene(store: Store, name: string, input: GeneratorInput): { scene: Scene; seed: number } {
  const keys = KIND_LEVELS[input.kind];
  const unknown = Object.keys(input.levels ?? {}).filter((key) => !keys.some((known) => known === key));
  if (unknown.length > 0) {
    refuse(`O gerador ${input.kind} não tem: ${unknown.join(", ")}. Ele aceita: ${keys.join(", ")}.`);
  }
  const seed = input.seed ?? Math.floor(Math.random() * SCENE_SEED_MAX);
  const levels = keys.map((key) => LEVEL_VALUE[input.levels?.[key] ?? "normal"]);
  const result = applyAction(store, aiPlayer(), "scene:generate", { name, kind: input.kind, size: input.size, levels, seed });
  if (!result.ok) refuse(result.error);
  const scene = findScene(store, result.ids?.[0] ?? "");
  scene.ai = true;
  return { scene, seed };
}

/** Cena em branco: a moldura e, se pedido, um terreno cobrindo tudo. */
export function blankAiScene(store: Store, name: string, input: BlankInput): Scene {
  requireSceneRoom(store);
  const { cols, rows, ground } = input;
  const steps: SceneStep[] = [{ name: "battle:grid", payload: { grid: "square", showGrid: true, frame: { cols, rows, style: input.frame ?? "wood" } } }];
  if (ground) {
    // o retângulo do pincel tem um lado máximo: cena grande vai em partes
    const side = LIMITS.terrainRectSide;
    for (let y = 0; y < rows; y += side) {
      for (let x = 0; x < cols; x += side) {
        const rect = { from: { x, y }, to: { x: Math.min(cols, x + side), y: Math.min(rows, y + side) } };
        steps.push({ name: "terrain:paint", payload: { terrain: ground, radius: LIMITS.terrainRadius.min, strength: 1, points: [], rect } });
      }
    }
  }
  const result = runOnDraft(emptyScene(store), steps);
  if (!result.ok) refuse(result.error);
  return addAiScene(store, sceneName(name), result.content);
}

/** Cópia do mapa de uma cena. Só o mapa: criaturas, baús, efeitos, anotações e névoa explorada são da mesa e ficam de fora. */
export function copyAiScene(store: Store, name: string, sourceId: string): Scene {
  requireSceneRoom(store);
  const source = contentOf(store, findScene(store, sourceId));
  if (source.world) refuse("Mapa do mundo não dá para copiar: escolha uma cena comum.");
  const content = structuredClone(source);
  const mapOnly: StoredScene = { ...content, mobs: [], npcs: [], effects: [], drawings: [], chests: [], fog: emptyFog(), allyPos: {} };
  return addAiScene(store, sceneName(name), mapOnly);
}
