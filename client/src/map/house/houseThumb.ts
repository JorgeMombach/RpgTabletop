import { useGroundOutputs } from "../ground/groundOutputs";
import { cachedIcon, rememberIcon, type IconImage } from "../iconCache";
import { HOUSE_VARIANTS, houseLookKey, type HouseLook } from "./houseLayout";

/** Altura da miniatura no painel, em pontos da tela (a imagem tem o dobro, nítida em densidade 2). */
export const THUMB_HEIGHT = 48;
const THUMB_DENSITY = 2;
/** A miniatura usa sempre a mesma variação: *Variar* não redesenha o painel inteiro. */
export const THUMB_SEED = HOUSE_VARIANTS;

/** A chave da miniatura entre as imagens guardadas. */
export const houseThumbKey = (look: HouseLook) => `house|${houseLookKey(look)}`;

/** Uma miniatura; `complete` = com as fotos dos telhados (a sem elas serve para mostrar, não para guardar). */
export interface HouseThumb {
  image: IconImage;
  complete: boolean;
}

/**
 * A miniatura de uma casa do painel: a guardada entre aberturas (`iconCache`) ou a feita agora pela placa. `null`
 * enquanto não fica pronta: cada pedido adianta uma faixa do desenho, e quem pede tenta de novo.
 */
export function houseThumb(look: HouseLook): HouseThumb | null {
  const key = houseThumbKey(look);
  const known = cachedIcon(key);
  if (known) return { image: known, complete: true };
  const { housePicture, houseArtComplete } = useGroundOutputs.getState();
  const picture = housePicture?.(look);
  if (!picture) return null;
  const image = document.createElement("canvas");
  image.height = THUMB_HEIGHT * THUMB_DENSITY;
  image.width = Math.round((picture.width / picture.height) * image.height);
  const context = image.getContext("2d");
  if (!context) return null;
  context.imageSmoothingQuality = "high";
  context.drawImage(picture, 0, 0, image.width, image.height);
  const complete = houseArtComplete?.() ?? false;
  if (complete) rememberIcon(key, image);
  return { image, complete };
}
