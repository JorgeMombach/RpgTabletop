import { emptyFog, LIGHT_PRESETS, lightBand, type HostInfo, type PhotoRequest, type Scene, type Storey, type WeatherState } from "@rpg/shared";
import { Store } from "../store";
import { sceneWeather, setIndoor } from "../storey";
import { viewFor } from "../view";
import { aiPlayer } from "./draft";
import { sceneArea, type CellArea } from "./ground";
import { contentOf } from "./scenes";

/**
 * Foto da cena para a conversa com a IA (B-69, fase 5): o servidor não tem placa de vídeo, então pede o desenho à
 * página do mestre, que o faz sem mostrar nada nem mexer na mesa. Sem foto, a planta continua valendo.
 */

/** Manda o pedido a uma página do mestre e devolve o que ela respondeu, sem conferir. Rejeita se ela não responde. */
export type AskPhoto = (request: PhotoRequest) => Promise<unknown>;
/** Quem pode fotografar agora; `null` = nenhuma página do mestre aberta. */
export type FindCamera = () => AskPhoto | null;

export type PhotoResult = { jpeg: Buffer } | { reason: string };

/**
 * Quanto se espera pela página: a primeira foto num computador compila o desenho na placa (28 s na placa integrada); as
 * seguintes levam uns 3 s. Abaixo dos 60 s em que os programas de IA costumam desistir da ferramenta.
 */
export const PHOTO_WAIT_MS = 45_000;
/** Teto da resposta, em caracteres de base64 (a foto de verdade tem uns 300 mil). */
const PHOTO_MAX_CHARS = 6_000_000;
const JPEG_START = Buffer.from([0xff, 0xd8, 0xff]);
/** O estado do mestre leva os endereços e a chave dele: a foto não precisa. */
const NO_HOST: HostInfo = { port: 0, addresses: [], gmKey: "" };

/** Luz da foto; sem escolha, dia ao ar livre e, em cena fechada, o escuro do jogo. */
export const PHOTO_LIGHTS = ["day", "night"] as const;
export type PhotoLight = (typeof PHOTO_LIGHTS)[number];

export interface PhotoOptions {
  area?: CellArea;
  light?: PhotoLight;
}

/** A hora da mesa não conta: de noite, a prévia de uma cena clara sairia quase preta. */
function photoWeather({ indoor, ...weather }: WeatherState, light: PhotoLight | undefined): WeatherState {
  if (indoor && light !== "day") return { ...weather, indoor };
  const { minutes } = LIGHT_PRESETS[light ?? "day"];
  return { ...weather, minutes, light: lightBand(minutes, weather.moon) };
}

/** A área da foto: a pedida ou a cena inteira, com uma casa em volta para a moldura aparecer. */
function photoArea(whole: CellArea, framed: boolean, wanted: CellArea | undefined): CellArea {
  if (wanted) return wanted;
  return framed ? { col: whole.col - 1, row: whole.row - 1, cols: whole.cols + 2, rows: whole.rows + 2 } : whole;
}

/** O que a página precisa para desenhar a cena: só o mapa, sem criaturas, anotações, névoa nem o que há nos baús. */
export function photoRequest(store: Store, scene: Scene, { area, light }: PhotoOptions = {}): PhotoRequest {
  const content = contentOf(store, scene);
  // uma mesa só com esta cena: nada da mesa de verdade (jogadores, log, mundo) entra no estado
  const alone = new Store(0);
  const { weather, ...storey } = content;
  const seenAs = photoWeather(weather, light);
  const drawn: Storey = {
    ...storey,
    drawings: [],
    fog: emptyFog(),
    effects: content.effects.filter((effect) => effect.cells).map((effect) => ({ ...effect, name: "" })),
    chests: content.chests.map((chest) => ({ ...chest, name: "", loot: [] })),
  };
  setIndoor(drawn, seenAs.indoor);
  Object.assign(alone.game.battle, { storeys: [drawn], weather: sceneWeather(seenAs) });
  const { host: _host, ...state } = viewFor(alone, aiPlayer(), NO_HOST);
  return {
    state,
    image: content.map.image,
    terrain: content.terrain ?? {},
    relief: content.relief ?? {},
    floors: content.floors ?? {},
    area: photoArea(sceneArea(content), content.map.frame !== undefined, area),
  };
}

/** A foto que a página mandou, se for mesmo um JPEG de tamanho razoável: ela segue para a IA e para o navegador. */
export function readPhoto(answer: unknown): Buffer | null {
  if (typeof answer !== "object" || answer === null || !("jpeg" in answer)) return null;
  const { jpeg } = answer;
  if (typeof jpeg !== "string" || jpeg.length > PHOTO_MAX_CHARS) return null;
  const bytes = Buffer.from(jpeg, "base64");
  return bytes.subarray(0, JPEG_START.length).equals(JPEG_START) ? bytes : null;
}

/** Tira as fotos, uma por vez: duas juntas disputariam a placa de vídeo do mestre. */
export class PhotoStudio {
  private last: Promise<unknown> = Promise.resolve();

  constructor(
    private readonly store: Store,
    private readonly findCamera: FindCamera = () => null,
  ) {}

  take(scene: Scene, options?: PhotoOptions): Promise<PhotoResult> {
    const turn = this.last.then(() => this.shoot(scene, options));
    this.last = turn;
    return turn;
  }

  private async shoot(scene: Scene, options?: PhotoOptions): Promise<PhotoResult> {
    // desenhar pesa na placa do mestre: no meio do combate, não
    if (this.store.game.battle.combat.active) return { reason: "há um combate na mesa, e a foto pesaria na tela do mestre." };
    const ask = this.findCamera();
    if (!ask) return { reason: "a mesa do mestre não está aberta neste computador. Com ela aberta, view_scene traz a foto." };
    try {
      const jpeg = readPhoto(await ask(photoRequest(this.store, scene, options)));
      return jpeg ? { jpeg } : { reason: "a página do mestre não conseguiu desenhar a cena." };
    } catch {
      return { reason: "a página do mestre demorou demais. Vale chamar view_scene de novo: a segunda foto é mais rápida." };
    }
  }
}
