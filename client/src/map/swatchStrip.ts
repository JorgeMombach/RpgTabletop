import type { GroundSample } from "./ground/GroundRenderer";
import type { useGroundOutputs } from "./ground/groundOutputs";
import { cachedOrMake, type IconImage } from "./iconCache";

/** A função de amostra do motor do chão (só existe com o motor de pé). */
type SwatchMaker = NonNullable<ReturnType<typeof useGroundOutputs.getState>["swatch"]>;

/** Casas que cabem na altura da amostra (o mesmo para todas: a escala do desenho fica comparável entre elas). */
const CELLS_TALL = 1.25;
/** Pontos da imagem por ponto da tela (nítida em tela de alta densidade). */
export const SWATCH_DENSITY = 2;
/**
 * Largura da faixa desenhada, em pontos da tela (B-23): maior que a amostra mais larga (duas por linha na coluna de
 * 520 px). A amostra mostra o meio dela; assim a imagem não depende da largura da coluna e pode ser feita (e guardada)
 * antes de o painel abrir. O chão se repete e a ponte e a escada atravessam a faixa: o recorte não muda o desenho.
 */
export const SWATCH_STRIP_WIDTH = 256;
/** Alturas das amostras nos painéis (em pontos da tela): Moldura e Terreno são mais altas; Piso, Ponte e Escada, 28. */
export const SWATCH_HEIGHT = { frame: 56, terrain: 38, other: 28 } as const;

/** A altura da amostra de cada tipo. */
export function swatchHeightOf(sample: GroundSample): number {
  return sample.kind === "terrain" || sample.kind === "frame" ? SWATCH_HEIGHT[sample.kind] : SWATCH_HEIGHT.other;
}

/** A chave da amostra entre as imagens guardadas. */
export const swatchKey = (sample: GroundSample) => `swatch|${sample.kind}|${sample.id}`;

/**
 * A faixa de uma amostra: a guardada (`iconCache`) ou a feita agora pelo motor (`swatch` nulo = motor ainda não
 * nasceu). `null` enquanto as aquarelas ou o programa não estão prontos: quem pede tenta de novo.
 */
export function swatchStrip(swatch: SwatchMaker | null, sample: GroundSample): IconImage | null {
  const pixelHeight = swatchHeightOf(sample) * SWATCH_DENSITY;
  const make = swatch && (() => swatch(sample, SWATCH_STRIP_WIDTH * SWATCH_DENSITY, pixelHeight, pixelHeight / CELLS_TALL));
  return cachedOrMake(swatchKey(sample), make);
}
