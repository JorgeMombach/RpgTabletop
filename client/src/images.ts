import { t } from "./i18n";
import { LIMITS, pictureWorldSize, type WorldPicture } from "@rpg/shared";

const ACCEPTED = ["image/png", "image/jpeg", "image/webp"];

function readAsDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result as string);
    r.onerror = () => reject(r.error);
    r.readAsDataURL(file);
  });
}

export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(t("image.openFailed")));
    img.src = src;
  });
}

function canvasToDataUrl(canvas: HTMLCanvasElement, quality: number) {
  // WebP é bem menor; navegadores sem suporte caem para PNG, então usamos JPEG como reserva.
  const webp = canvas.toDataURL("image/webp", quality);
  return webp.startsWith("data:image/webp") ? webp : canvas.toDataURL("image/jpeg", quality);
}

function assertImage(file: File) {
  if (!ACCEPTED.includes(file.type)) throw new Error(t("image.badType"));
}

/**
 * Prepara a imagem do mapa: mantém o arquivo original se já for leve;
 * senão reduz para no máximo 4096 px e recomprime.
 */
export async function mapImageFromFile(file: File): Promise<string> {
  assertImage(file);
  return (await mapImageFromDataUrl(await readAsDataUrl(file))).image;
}

/** O mapa do mestre para um mapa do mundo, com o tamanho que o mundo vai ter. */
export async function worldPictureFromFile(file: File): Promise<WorldPicture> {
  const image = await mapImageFromFile(file);
  const { width, height } = await loadImage(image);
  return { image, ...pictureWorldSize(width, height) };
}

/**
 * O mesmo, a partir de uma imagem já em dataURL (a que vem dentro do mapa do Dungeondraft, Passo 9).
 * Devolve também a largura final, para o grid casar com a imagem reduzida.
 */
export async function mapImageFromDataUrl(original: string): Promise<{ image: string; width: number }> {
  const img = await loadImage(original);
  const side = LIMITS.mapImageSide;
  const fits = img.width <= side && img.height <= side;
  if (fits && original.length <= LIMITS.mapImageChars * 0.6) return { image: original, width: img.width };

  return shrunk(img, side, LIMITS.mapImageChars);
}

/** Reduz para caber no lado e no tamanho dados. */
function shrunk(img: HTMLImageElement, side: number, maxChars: number): { image: string; width: number } {
  const scale = Math.min(1, side / Math.max(img.width, img.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(img.width * scale);
  canvas.height = Math.round(img.height * scale);
  canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);

  for (const quality of [0.85, 0.7, 0.55]) {
    const out = canvasToDataUrl(canvas, quality);
    if (out.length <= maxChars) return { image: out, width: canvas.width };
  }
  throw new Error(t("image.tooBig"));
}

/** Lado da imagem de uma zona com gatilho (px): enche a tela de um jogador, e várias cabem no arquivo de sessão. */
const ZONE_IMAGE_SIDE = 1600;

export async function zoneImageFromFile(file: File): Promise<string> {
  assertImage(file);
  const original = await readAsDataUrl(file);
  const img = await loadImage(original);
  const fits = img.width <= ZONE_IMAGE_SIDE && img.height <= ZONE_IMAGE_SIDE && original.length <= LIMITS.zoneImageChars;
  return fits ? original : shrunk(img, ZONE_IMAGE_SIDE, LIMITS.zoneImageChars).image;
}

/** Avatar: recorte quadrado central, reduzido para 128 px. */
export const avatarFromFile = (file: File) => squareFromFile(file, LIMITS.avatarSide);
/** Marcador do mundo: o mesmo recorte, ainda menor (vai no estado, a cada envio). */
export const pinImageFromFile = (file: File) => squareFromFile(file, LIMITS.worldPinSide);

async function squareFromFile(file: File, size: number): Promise<string> {
  assertImage(file);
  const img = await loadImage(await readAsDataUrl(file));
  const crop = Math.min(img.width, img.height);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  canvas.getContext("2d")!.drawImage(img, (img.width - crop) / 2, (img.height - crop) / 2, crop, crop, 0, 0, size, size);
  return canvasToDataUrl(canvas, 0.85);
}
