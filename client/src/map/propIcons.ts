import type { PropKind } from "@rpg/shared";
import type { useGroundOutputs } from "./ground/groundOutputs";
import { cachedOrMake, type IconImage } from "./iconCache";

/** Lado do ícone no catálogo do painel Objetos, em pontos da tela (a imagem tem o dobro, nítida em densidade 2). */
export const PROP_ICON_SIZE = 34;

/** A função de ícone do motor do chão (só existe com o motor de pé). */
type PropIconMaker = NonNullable<ReturnType<typeof useGroundOutputs.getState>["propIcon"]>;

/**
 * Ícone de um tipo de objeto: o guardado entre aberturas (B-23) ou o feito agora pela placa (`maker` nulo = motor
 * ainda não nasceu). `null` enquanto não dá para fazer: quem pede tenta de novo.
 */
export function propIconImage(maker: PropIconMaker | null, kind: PropKind, side: number): IconImage | null {
  return cachedOrMake(`prop|${kind}|${side}`, maker && (() => maker(kind, side)));
}
