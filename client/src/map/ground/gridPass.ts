import type { GridKind } from "@rpg/shared";
import { linkProgram, uniformOf, useVertices, vertexBuffer, type GroundView, type Program } from "./glKit";
import { FULLSCREEN_VERTEX } from "./terrainShader";

/**
 * Grid da cena desenhado pela placa (B-20, etapa 3b; docs/design/saidas.md): entra no bloco do chão, entre o clima no
 * chão e os efeitos, no lugar da camada Konva (`GridLines` em `BattleMap.tsx`, que fica para o caminho sem placa).
 * Mesmo desenho: linha de 1 px da tela, escura (ou a cor do mestre, meio transparente), em toda a área desenhada.
 */

/** O grid da cena; `null` = grid desligado. */
export interface GridInput {
  kind: GridKind;
  /** `#rrggbb` escolhida pelo mestre; ausente = preto. */
  color?: string;
}

/** As linhas somem com casas pequenas demais, como no Konva: mais de 800 linhas na tela (quadrado)… */
const SQUARE_MAX_LINES = 800;
/** …ou mais de 12 000 hexes na tela. */
const HEX_MAX_CELLS = 12_000;
/** Distância entre linhas de hexes vizinhas, com centros a 1 casa (`ROW_STEP` de `gridGeometry.ts`). */
const HEX_ROW_STEP = Math.sqrt(3) / 2;
/** Cor e opacidade das linhas sem cor escolhida, e a opacidade da cor do mestre (`80` em hexadecimal). */
const DEFAULT_LINE: [number, number, number, number] = [0, 0, 0, 0.45];
const CHOSEN_ALPHA = 0x80 / 255;

const KIND_INDEX: Record<GridKind, number> = { square: 0, hexRows: 1, hexCols: 2 };

/**
 * Distância (px do canvas) do pixel até a linha mais perto. Ponto em casas a partir do deslocamento do grid; no hex,
 * a casa (0, 0) tem o centro em (0,5; 1/√3) e os centros vizinhos ficam a 1 casa (as contas de `gridGeometry.ts`).
 */
const GRID_FRAGMENT = `#version 300 es
precision highp float;
uniform vec2 uSize;     // px do canvas (do aparelho)
uniform vec3 uStage;    // palco: x, y e escala
uniform vec3 uGrid;     // deslocamento do grid (px do mapa) e lado da casa (px do mapa)
uniform float uRatio;   // px do canvas por px da tela
uniform int uKind;      // 0 quadrado, 1 hex de pontas para cima, 2 hex de lado reto em cima
uniform vec4 uColor;    // cor da linha (sem pré-multiplicar)
out vec4 outColor;
const float HEX_RADIUS = 0.57735027;
void main() {
  vec2 screen = vec2(gl_FragCoord.x, uSize.y - gl_FragCoord.y) / uRatio;
  vec2 cell = ((screen - uStage.xy) / uStage.z - uGrid.xy) / uGrid.z;
  float side = uGrid.z * uStage.z * uRatio;
  float apart;
  if (uKind == 0) {
    vec2 toLine = abs(fract(cell + 0.5) - 0.5);
    apart = min(toLine.x, toLine.y);
  } else {
    vec2 point = uKind == 2 ? cell.yx : cell;
    point -= vec2(0.5, HEX_RADIUS);
    // centros em duas redes retangulares (linhas pares e ímpares): o mais perto das duas
    vec2 period = vec2(1.0, 1.7320508);
    vec2 even = mod(point + period * 0.5, period) - period * 0.5;
    vec2 odd = mod(point, period) - period * 0.5;
    vec2 local = dot(even, even) < dot(odd, odd) ? even : odd;
    float across = max(abs(local.x), max(abs(dot(local, vec2(0.5, 0.8660254))), abs(dot(local, vec2(-0.5, 0.8660254)))));
    apart = 0.5 - across;
  }
  // linha de 1 px da tela (uRatio px do canvas), centrada na divisa, com a borda suave como a do Konva
  float coverage = clamp(0.5 * uRatio + 0.5 - apart * side, 0.0, 1.0) * min(uRatio, 1.0);
  float alpha = uColor.a * coverage;
  outColor = vec4(uColor.rgb * alpha, alpha);
}`;

export class GridPass {
  private input: GridInput | null = null;
  private program: Program | null = null;
  private readonly triangle: WebGLBuffer;

  constructor(private readonly gl: WebGL2RenderingContext) {
    this.triangle = vertexBuffer(gl, [-1, -1, 3, -1, -1, 3]);
  }

  /** Há grid na cena. */
  get active(): boolean {
    return this.input !== null;
  }

  /** Troca o grid; devolve se mudou (o bloco do chão é montado de novo). */
  set(input: GridInput | null): boolean {
    const before = this.input;
    this.input = input;
    return before?.kind !== input?.kind || before?.color !== input?.color || (before === null) !== (input === null);
  }

  /** As linhas aparecem nesta visão (casas grandes o bastante). */
  visible(view: GroundView): boolean {
    const input = this.input;
    if (!input) return false;
    const cellOnScreen = view.cellPx * view.scale;
    if (input.kind === "square") return (view.width + view.height) / cellOnScreen <= SQUARE_MAX_LINES;
    const across = (input.kind === "hexRows" ? view.width : view.height) / cellOnScreen;
    const along = (input.kind === "hexRows" ? view.height : view.width) / (cellOnScreen * HEX_ROW_STEP);
    return across * along <= HEX_MAX_CELLS;
  }

  /** As linhas no alvo ligado, misturadas por cima (cor pré-multiplicada; a mistura fica como está). */
  draw(view: GroundView, width: number, height: number) {
    const { gl } = this;
    const input = this.input;
    if (!input || !this.visible(view)) return;
    const program = (this.program ??= linkProgram(gl, FULLSCREEN_VERTEX, GRID_FRAGMENT, "aPos"));
    const [red, green, blue, alpha] = input.color ? [...hexColor(input.color), CHOSEN_ALPHA] : DEFAULT_LINE;
    gl.useProgram(program.program);
    useVertices(gl, this.triangle);
    gl.uniform2f(uniformOf(gl, program, "uSize"), width, height);
    gl.uniform3f(uniformOf(gl, program, "uStage"), view.stageX, view.stageY, view.scale);
    gl.uniform3f(uniformOf(gl, program, "uGrid"), view.offsetX, view.offsetY, view.cellPx);
    gl.uniform1f(uniformOf(gl, program, "uRatio"), width / view.width);
    gl.uniform1i(uniformOf(gl, program, "uKind"), KIND_INDEX[input.kind]);
    gl.uniform4f(uniformOf(gl, program, "uColor"), red, green, blue, alpha);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  dispose() {
    const { gl } = this;
    if (this.program) gl.deleteProgram(this.program.program);
    gl.deleteBuffer(this.triangle);
  }
}

/** `#rrggbb` em 0..1. */
function hexColor(color: string): [number, number, number] {
  const value = Number.parseInt(color.slice(1, 7), 16);
  return [((value >> 16) & 255) / 255, ((value >> 8) & 255) / 255, (value & 255) / 255];
}
