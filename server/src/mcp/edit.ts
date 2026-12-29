import { createHash } from "node:crypto";
import type { Scene } from "@rpg/shared";
import { markFloors } from "../actions/floor";
import { markRelief } from "../actions/relief";
import { followWeatherSound } from "../actions/sound";
import { markTerrain } from "../actions/terrain";
import type { Store } from "../store";
import { entryScene, entryStorey, sceneWeather, setIndoor, type StoreyScene } from "../storey";
import { editDraft, type SceneDraft } from "./draft";
import { refuse } from "./refuse";
import { contentOf, requireAiScene, wholeScene } from "./scenes";

/**
 * Mudar uma cena da IA (B-69), guardada ou aberta na mesa: roda no rascunho e leva de volta só as camadas do mapa que
 * mudaram. Cada chamada é um passo de desfazer, só em memória.
 */

/**
 * O que a IA pode mudar: o mapa. Criaturas, névoa e anotações são da mesa. Camada que faltar aqui perde a mudança da
 * IA sem aviso. Baús e efeitos só têm porta de entrada para pôr baú vazio e pintar o chão (`pieces.ts`, `paint.ts`).
 */
const LAYERS = [
  "terrain",
  "relief",
  "floors",
  "walls",
  "torches",
  "props",
  "bridges",
  "ships",
  "houses",
  "stairs",
  "currents",
  "chests",
  "effects",
  "weather",
] as const;
type Layer = (typeof LAYERS)[number];
type MapLayers = Partial<Pick<StoreyScene, Layer>>;

/** Passos que dá para desfazer, por cena. */
export const UNDO_STEPS = 20;

/** Um passo: as camadas que ele mudou, como eram antes e a marca de como ficaram. */
interface UndoStep {
  before: MapLayers;
  layers: Layer[];
  after: string;
}
/** Por cena; carregar uma sessão troca os objetos, e o histórico vai embora junto. */
const history = new WeakMap<Scene, UndoStep[]>();

/** O texto de uma camada, para comparar: a ordem dos pedaços e a hora (que é da mesa, não da cena) não contam. */
function layerText(content: MapLayers, layer: Layer): string {
  if (layer === "weather") {
    const { weather } = content;
    return weather ? JSON.stringify([weather.kind, weather.intensity, weather.wind, weather.moon, weather.indoor ?? false]) : "";
  }
  const value = content[layer];
  if (value === undefined) return "";
  return JSON.stringify(Array.isArray(value) ? value : Object.entries(value).sort(([first], [second]) => (first < second ? -1 : 1)));
}

function fingerprint(content: MapLayers, layers: readonly Layer[]): string {
  const hash = createHash("sha1");
  for (const layer of layers) hash.update(`${layer}:${layerText(content, layer)}\n`);
  return hash.digest("hex");
}

function copyLayer<Key extends Layer>(target: MapLayers, source: MapLayers, layer: Key) {
  if (source[layer] === undefined) delete target[layer];
  else target[layer] = source[layer];
}

/** Os pedaços (terreno, relevo ou piso) que são diferentes entre um e outro. */
function changedChunks(before: Record<string, unknown> = {}, after: Record<string, unknown> = {}): string[] {
  const keys = new Set([...Object.keys(before), ...Object.keys(after)]);
  return [...keys].filter((key) => JSON.stringify(before[key]) !== JSON.stringify(after[key]));
}

/** Põe as camadas na cena; na que está aberta, marca o que mandar aos jogadores. */
function putLayers(store: Store, scene: Scene, source: MapLayers, layers: readonly Layer[]) {
  const place = scene.stored ?? store.game.battle;
  const target = entryStorey(place);
  const onTable = scene.stored === undefined;
  for (const layer of layers) {
    if (layer === "weather") {
      if (!source.weather) continue;
      if (onTable) followWeatherSound(store, place.weather.kind, source.weather.kind);
      // a hora é do relógio da mesa: fica a que está
      place.weather = { ...sceneWeather(source.weather), minutes: place.weather.minutes };
      setIndoor(target, source.weather.indoor);
      continue;
    }
    if (onTable && layer === "terrain") markTerrain(store, target, changedChunks(target.terrain, source.terrain));
    if (onTable && layer === "relief") markRelief(store, target, changedChunks(target.relief, source.relief));
    if (onTable && layer === "floors") markFloors(store, target, changedChunks(target.floors, source.floors));
    copyLayer(target, source, layer);
  }
  store.revision++;
}

/** A cena, se a IA pode mudá-la agora. */
function requireEditable(store: Store, sceneId: string): Scene {
  const scene = requireAiScene(store, sceneId);
  if (scene.id === store.game.sceneId && store.game.battle.combat.active) {
    refuse("Esta cena está aberta na mesa e em combate: espere o combate acabar, ou trabalhe numa cópia (create_scene com copyOf).");
  }
  return scene;
}

/** Roda `edit` na cena, tudo ou nada. `changed` é falso quando o resultado ficou igual. */
export function editScene(store: Store, sceneId: string, edit: (draft: SceneDraft) => void): { scene: Scene; changed: boolean } {
  const scene = requireEditable(store, sceneId);
  const content = contentOf(store, scene);
  const next = entryScene(editDraft(wholeScene(store, scene), edit));
  const layers = LAYERS.filter((layer) => layerText(content, layer) !== layerText(next, layer));
  if (layers.length === 0) return { scene, changed: false };
  const before: MapLayers = {};
  for (const layer of layers) copyLayer(before, content, layer);
  // cópia: na cena aberta, o mestre mexe nestes mesmos objetos
  const step: UndoStep = { before: structuredClone(before), layers, after: fingerprint(next, layers) };
  history.set(scene, [...(history.get(scene) ?? []), step].slice(-UNDO_STEPS));
  putLayers(store, scene, next, layers);
  return { scene, changed: true };
}

/** Desfaz até `steps` passos da IA. Para no primeiro em que o mestre mexeu depois; se for logo o último, recusa. */
export function undoScene(store: Store, sceneId: string, steps: number): { scene: Scene; undone: number; left: number; blocked: boolean } {
  const scene = requireEditable(store, sceneId);
  const past = history.get(scene) ?? [];
  if (past.length === 0) refuse("Não há nada para desfazer nesta cena.");
  let undone = 0;
  let blocked = false;
  while (undone < steps && past.length > 0) {
    const step = past[past.length - 1];
    blocked = fingerprint(contentOf(store, scene), step.layers) !== step.after;
    if (blocked) break;
    putLayers(store, scene, step.before, step.layers);
    past.pop();
    undone++;
  }
  if (undone === 0) refuse("O mestre mudou esta cena depois do seu último passo: desfazer apagaria o trabalho dele. Corrija com as outras ferramentas.");
  return { scene, undone, left: past.length, blocked };
}
