/**
 * Detalhe de foto dos objetos (B-28, docs/design/objetos.md, *Padrão de desenho*): cinco fotos de material da ambientCG
 * (CC0, `public/objetos/`, licença em `LICENCA.txt`), cada uma com a cor e o relevo, juntadas numa imagem só por
 * material. A cor do objeto continua a da paleta; a foto só dá veio, poros, ferrugem e fibras.
 *
 * Canais da imagem juntada: RG = relevo (normal xy), B = claro/escuro em volta da média da foto (128 = a média),
 * A = quanto o vermelho passa do azul (a ferrugem do ferro).
 */

/** Na ordem das unidades de textura do desenho (`uWoodLight` … `uStrawTex`). */
export const PROP_DETAIL_NAMES = ["madeira_gasta", "madeira_escura", "ferro", "barro", "palha"] as const;

export interface PropDetailImage {
  size: number;
  pixels: Uint8Array;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(src));
    image.src = src;
  });
}

/** Junta a cor e o relevo de um material numa imagem só (canais no topo do arquivo). */
function packDetail(color: HTMLImageElement, relief: HTMLImageElement): PropDetailImage {
  const size = color.naturalWidth;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) throw new Error("canvas 2D");
  context.drawImage(color, 0, 0, size, size);
  const colorPixels = context.getImageData(0, 0, size, size).data;
  context.drawImage(relief, 0, 0, size, size);
  const reliefPixels = context.getImageData(0, 0, size, size).data;
  const luminance = new Float32Array(size * size);
  let total = 0;
  for (let pixel = 0; pixel < luminance.length; pixel++) {
    luminance[pixel] = colorPixels[pixel * 4] * 0.3 + colorPixels[pixel * 4 + 1] * 0.59 + colorPixels[pixel * 4 + 2] * 0.11;
    total += luminance[pixel];
  }
  const average = Math.max(1, total / luminance.length);
  const pixels = new Uint8Array(size * size * 4);
  for (let pixel = 0; pixel < luminance.length; pixel++) {
    pixels[pixel * 4] = reliefPixels[pixel * 4];
    pixels[pixel * 4 + 1] = reliefPixels[pixel * 4 + 1];
    pixels[pixel * 4 + 2] = Math.max(0, Math.min(255, Math.round((128 * luminance[pixel]) / average)));
    pixels[pixel * 4 + 3] = Math.max(0, Math.min(255, 128 + colorPixels[pixel * 4] - colorPixels[pixel * 4 + 2]));
  }
  return { size, pixels };
}

let loading: Promise<PropDetailImage[]> | null = null;

/** As cinco fotos, carregadas e juntadas uma vez (o servidor serve `objetos/` junto com o app). */
export function loadPropDetails(): Promise<PropDetailImage[]> {
  loading ??= Promise.all(
    PROP_DETAIL_NAMES.map((name) =>
      Promise.all([loadImage(`objetos/${name}_cor.jpg`), loadImage(`objetos/${name}_relevo.jpg`)]).then(([color, relief]) => packDetail(color, relief)),
    ),
  ).catch((error: unknown) => {
    // falhou (rede, servidor reiniciando): a próxima chamada tenta de novo; até lá os objetos saem sem a foto
    loading = null;
    throw error;
  });
  return loading;
}
