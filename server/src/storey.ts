import { randomUUID } from "node:crypto";
import {
  emptyFog,
  FIRST_STOREY_NAME,
  isOnStair,
  lightBand,
  type Combatant,
  type GameState,
  type GridPos,
  type SceneContent,
  type SceneWeather,
  type Stair,
  type Storey,
  type StoreyContent,
  type StoreyPos,
  type WeatherState,
} from "@rpg/shared";
import type { GroundMarks, ServerPlayer, Store } from "./store";
import { fail } from "./validate";

/**
 * O andar que esta pessoa vê (B-88): é nele que vale o que ela cria. O mestre escolhe qualquer um; o jogador, os que têm
 * personagem dele. Sem escolha, o do personagem; sem ninguém no mapa, o de entrada.
 * O caminho até mapa, peças e névoa passa sempre por este arquivo (`server/test/storey-path.test.ts` cobra).
 */
export function storeyOf(store: Store, viewer: ServerPlayer): Storey {
  const { battle, allies } = store.game;
  const open = openStoreys(store, viewer);
  const chosen = open.find(({ id }) => id === viewer.storeyId);
  if (chosen || viewer.role === "gm") return chosen ?? entryStorey(battle);
  const character = allies.find((ally) => ally.ownerId === viewer.id && !ally.summonerId && ally.storeyId);
  return open.find(({ id }) => id === character?.storeyId) ?? open[0];
}

/**
 * Os andares que a pessoa pode ver: o mestre, todos; o jogador, os que têm personagem dele (ou o de entrada, sem nenhum); o
 * telão, o que `screenStorey.ts` escolheu.
 */
export function openStoreys(store: Store, viewer: ServerPlayer): Storey[] {
  const { battle, allies } = store.game;
  if (viewer.role === "gm") return battle.storeys;
  if (store.screens.has(viewer.id)) return [storeyById(store, store.screenStoreyId) ?? entryStorey(battle)];
  const homes = new Set(allies.flatMap(({ ownerId, storeyId }) => (ownerId === viewer.id && storeyId ? [storeyId] : [])));
  const own = battle.storeys.filter(({ id }) => homes.has(id));
  return own.length > 0 ? own : [entryStorey(battle)];
}

/** A mesma pessoa vendo o andar que a ação pediu, sem trocar o dela. A recusa é a mesma para o que não existe e o que ela não pode ver. */
export function viewingFrom(store: Store, player: ServerPlayer, storeyId: string): ServerPlayer {
  if (!openStoreys(store, player).some(({ id }) => id === storeyId)) fail("Andar não encontrado.");
  return { ...player, storeyId };
}

/** Algum jogador ou telão vê este andar agora? Quem caiu da mesa conta: lê o log quando voltar. */
export function isWatched(store: Store, storey: Storey): boolean {
  const viewers = [...store.players.values(), ...store.screens.values()].filter(({ role }) => role === "player");
  return viewers.length > 0 ? viewers.some((viewer) => storeyOf(store, viewer) === storey) : storey === entryStorey(store.game.battle);
}

/** A próxima versão da imagem do mapa: nunca a de outro andar, senão a tela não saberia que a dela é outra. */
export function nextImageVersion(store: Store): number {
  return Math.max(...store.game.battle.storeys.map(({ map }) => map.imageVersion)) + 1;
}

/** O andar está abaixo da entrada do grupo: porão, subsolo. */
export function isUnderground(content: Pick<SceneContent, "storeys">, storey: Storey): boolean {
  return content.storeys.indexOf(storey) < content.storeys.indexOf(entryStorey(content));
}

/**
 * O andar que serve de molde para alinhar este: o vizinho do lado da entrada do grupo (no porão e no andar de cima, o
 * térreo). Na própria entrada, o de baixo; sem ele, o de cima. `undefined` = a cena tem um andar só.
 */
export function storeyToAlign(content: Pick<SceneContent, "storeys">, storey: Storey): Storey | undefined {
  const { storeys } = content;
  const place = storeys.indexOf(storey);
  const [below, above] = [storeys[place - 1], storeys[place + 1]];
  return isUnderground(content, storey) ? above : (below ?? above);
}

/** A escada de volta: está onde esta chega e leva até ela. */
export function stairBack(store: Store, storey: Storey, stair: Stair): Stair | undefined {
  const { link } = stair;
  const target = link && storeyById(store, link.storeyId);
  if (!target) return undefined;
  return target.stairs.find(
    (other) =>
      other.link?.storeyId === storey.id &&
      isOnStair(stair, other.link.pos, undefined, storey.map.grid) &&
      isOnStair(other, link.pos, undefined, target.map.grid),
  );
}

/** O andar de entrada de uma cena, aberta ou guardada: o marcado, ou o primeiro. */
export function entryStorey(scene: Pick<SceneContent, "storeys">): Storey {
  return scene.storeys.find(({ entry }) => entry) ?? scene.storeys[0];
}

export function storeyById(store: Store, id: unknown): Storey | undefined {
  return store.game.battle.storeys.find((storey) => storey.id === id);
}

/** O andar em que o combatente está; fora do mapa, nenhum. */
export function homeOf(store: Store, { pos, storeyId }: Combatant): Storey | undefined {
  return pos ? storeyById(store, storeyId) : undefined;
}

/** Quem está numa casa deste andar. */
export function onStorey(storey: Storey, combatants: Combatant[]): Combatant[] {
  return combatants.filter(({ pos, storeyId }) => pos && storeyId === storey.id);
}

/** As listas de peças de um andar. */
type PieceList = { [Key in keyof StoreyContent]-?: StoreyContent[Key] extends { id: string }[] ? Key : never }[keyof StoreyContent];

/** O andar da cena aberta que tem esta peça. */
export function storeyWith(store: Store, list: PieceList, id: unknown): Storey | undefined {
  return holding(store.game.battle.storeys, list, id);
}

/**
 * O andar da peça em que a pessoa vai mexer, mesmo que ela já veja outro; o jogador só alcança os andares dele. Peça que não
 * existe: o andar à vista, e quem procura nele recusa como sempre.
 */
export function pieceStorey(store: Store, player: ServerPlayer, list: PieceList, id: unknown): Storey {
  return holding(openStoreys(store, player), list, id) ?? storeyOf(store, player);
}

function holding(storeys: Storey[], list: PieceList, id: unknown): Storey | undefined {
  return storeys.find((storey) => storey[list].some((piece) => piece.id === id));
}

/** Mover não troca de andar: recusa quem está no mapa em outro andar que não este. */
export function requireHere(storey: Storey, members: Combatant[]) {
  const away = members.find(({ pos, storeyId }) => pos && storeyId !== storey.id);
  if (away) fail("{name} está em outro andar.", { name: away.name });
}

/** Os andares de todas as cenas, a aberta e as guardadas: para o que vale na sessão inteira (alguém que saiu da mesa). */
export function everyStorey({ game }: { game: GameState }): Storey[] {
  return [game.battle, ...game.scenes.flatMap((scene) => scene.stored ?? [])].flatMap(({ storeys }) => storeys);
}

/** Andar sem nada além do mapa. */
export function emptyStorey(map: StoreyContent["map"], name = FIRST_STOREY_NAME): Storey {
  return {
    id: randomUUID(),
    name,
    map,
    effects: [],
    drawings: [],
    walls: [],
    torches: [],
    markers: [],
    zones: [],
    chests: [],
    props: [],
    bridges: [],
    ships: [],
    houses: [],
    stairs: [],
    currents: [],
    fog: emptyFog(),
  };
}

/** Põe o combatente numa casa do andar. */
export function putAt(storey: Storey, combatant: Combatant, pos: GridPos) {
  combatant.pos = pos;
  combatant.storeyId = storey.id;
}

/** Tira do mapa: fora dele, ninguém tem andar. */
export function takeOff(combatant: Combatant) {
  combatant.pos = null;
  delete combatant.storeyId;
}

/** Devolve o aliado ao lugar em que estava quando a cena foi guardada; sem lugar, fica fora do mapa. */
export function putBack(ally: Combatant, place: StoreyPos | undefined) {
  if (place) {
    ally.pos = { col: place.col, row: place.row };
    ally.storeyId = place.storeyId;
  } else takeOff(ally);
}

/** O clima como se vê num andar: o da cena, com a luz do andar (o fechado não tem luz do dia, B-32). */
export function weatherAt(weather: SceneWeather, { indoor }: Pick<StoreyContent, "indoor">): WeatherState {
  return { ...weather, ...(indoor && { indoor }), light: lightBand(weather.minutes, weather.moon, indoor) };
}

/** O que a IA do mestre lê de uma cena (MCP): o andar de entrada, com o clima como se vê nele. */
export type StoreyScene = Storey & { weather: WeatherState };

export function entryScene(scene: SceneContent): StoreyScene {
  const storey = entryStorey(scene);
  return { ...storey, weather: weatherAt(scene.weather, storey) };
}

/** Só o que é da cena: o *lugar fechado* e a luz são do andar. */
export function sceneWeather({ indoor: _indoor, light: _light, ...weather }: WeatherState): SceneWeather {
  return weather;
}

/** Liga ou desliga o *lugar fechado* do andar. */
export function setIndoor(storey: StoreyContent, indoor: boolean | undefined) {
  if (indoor) storey.indoor = true;
  else delete storey.indoor;
}

/** Anota os pedaços do chão de um andar que mudaram, ou o chão inteiro dele (`"all"`). */
export function markGround(marks: GroundMarks, { id }: Storey, keys: Iterable<string> | "all") {
  const marked = marks.get(id);
  if (keys === "all") marks.set(id, "all");
  else if (marked !== "all") marks.set(id, new Set([...(marked ?? []), ...keys]));
}
