import { WORLD_COLS, WORLD_ROWS, type WorldLabelKind, type WorldLabelSize } from "@rpg/shared";
import type { WorldPalette } from "./palettes";
import type { Pencil, Spot } from "./pen";
import type { PreparedWorld } from "./worldJobs";
import type { SheetView, WorldName, WorldSpot } from "./worldSheet";

// Nomes do mapa do mundo: letra por letra, acompanhando a serra ou num arco raso. O tamanho é da tela, não do mundo, e um
// nome que não cabe sem cobrir outro espera o zoom.

/** A letra da página aprovada pelo dono: Palatino no Windows e no Mac, a serifa do sistema nos outros. */
const SERIF = '"Palatino Linotype", "Book Antiqua", Palatino, Georgia, serif';
/** Nome ou lugar que só o mestre vê. */
export const HIDDEN_ALPHA = 0.62;

interface PlacedLetter {
  letter: string;
  x: number;
  y: number;
  angle: number;
}

/** As letras ao longo de uma linha (pontos na folha), no meio dela; `null` se não couberem. */
function letterAlong(context: Pencil, text: string, line: Spot[], spacing: number): PlacedLetter[] | null {
  const letters = [...text];
  const widths = letters.map((letter) => context.measureText(letter).width + spacing);
  const total = widths.reduce((sum, width) => sum + width, 0) - spacing;
  const steps = [0];
  for (let index = 1; index < line.length; index++) {
    steps.push(steps[index - 1] + Math.hypot(line[index][0] - line[index - 1][0], line[index][1] - line[index - 1][1]));
  }
  const length = steps[steps.length - 1];
  if (total > length) return null;
  const pointAt = (distance: number): Spot => {
    let index = 1;
    while (index < steps.length - 1 && steps[index] < distance) index++;
    const part = (distance - steps[index - 1]) / (steps[index] - steps[index - 1] || 1);
    const [fromX, fromY] = line[index - 1];
    const [toX, toY] = line[index];
    return [fromX + (toX - fromX) * part, fromY + (toY - fromY) * part];
  };
  let along = (length - total) / 2;
  return letters.map((letter, index) => {
    const [fromX, fromY] = pointAt(along);
    const [toX, toY] = pointAt(along + widths[index] - spacing);
    along += widths[index];
    return { letter, x: (fromX + toX) / 2, y: (fromY + toY) / 2, angle: Math.atan2(toY - fromY, toX - fromX) };
  });
}

/** A linha da serra bem lisa (média larga), para o nome não tremer com cada curva dela. */
function gentle(points: Spot[]): Spot[] {
  const reach = Math.max(3, Math.floor(points.length / 3));
  return points.map((_, index): Spot => {
    const span = Math.min(reach, index, points.length - 1 - index);
    const near = points.slice(index - span, index + span + 1);
    return [near.reduce((sum, [x]) => sum + x, 0) / near.length, near.reduce((sum, [, y]) => sum + y, 0) / near.length];
  });
}

/** Se dá para ler um nome ao longo da linha: nenhum trecho muito em pé, e curva pequena de ponta a ponta. */
function readable(line: Spot[]): boolean {
  let least = 9;
  let most = -9;
  for (let index = 4; index < line.length; index++) {
    const angle = Math.atan2(line[index][1] - line[index - 4][1], line[index][0] - line[index - 4][0]);
    least = Math.min(least, angle);
    most = Math.max(most, angle);
  }
  return least > -0.95 && most < 0.95 && most - least < 0.85;
}

/** Arco raso com o meio no ponto. */
function arc([x, y]: Spot, half: number, sag: number): Spot[] {
  return Array.from({ length: 25 }, (_, index): Spot => {
    const part = index / 12 - 1;
    return [x + half * part, y + sag * (part * part - 0.4)];
  });
}

/** Quem escolhe o lugar primeiro. */
const ORDER: Record<WorldLabelKind | "place", number> = { land: 0, sea: 1, place: 2, range: 3, region: 4, isle: 5 };
const SIZE: Record<Exclude<WorldLabelKind, "land" | "sea">, number> = { range: 15, region: 14, isle: 12.5 };
/** Mundo inteiro numa tela estreita (celular): nomes e lugares encolhem, senão cobrem as terras. */
export const crowding = ({ scale, pixelRatio }: Pick<SheetView, "scale" | "pixelRatio">) => Math.max(0.68, Math.min(1, scale / pixelRatio));

/** Nome de terra e de mar já nasce em dois tamanhos (`normal` e `large`). */
const WIDE_SIZE: Record<"land" | "sea", Record<WorldLabelSize, number>> = {
  land: { small: 19, normal: 25, large: 34 },
  sea: { small: 14, normal: 18, large: 23 },
};
const SIZE_GROW: Record<WorldLabelSize, number> = { small: 0.8, normal: 1, large: 1.3 };

/** Onde um nome foi escrito, em pixels da folha: esquerda, topo, direita e base. */
export interface NameBox {
  /** O nome ou o lugar; sem `id` na prévia, que não se edita. */
  id?: string;
  box: [number, number, number, number];
}

/** Escreve os nomes que couberem e devolve onde cada um ficou. */
export function drawNames(
  context: Pencil,
  names: { labels: readonly WorldName[]; places: readonly WorldSpot[] },
  { size: world, coast }: Pick<PreparedWorld, "size" | "coast">,
  view: SheetView,
  palette: WorldPalette,
): NameBox[] {
  const { pixelRatio } = view;
  const onSheet = (x: number, y: number): Spot => [(x - view.x) * view.scale, (y - view.y) * view.scale];
  const grow = Math.max(0.62, Math.min(1.5, Math.sqrt(view.scale / pixelRatio / 2.6))) * crowding(view) * pixelRatio;
  const taken: [number, number, number, number][] = [];
  const boxes: NameBox[] = [];
  let writing: string | undefined;
  context.save();
  context.setTransform(1, 0, 0, 1, 0, 0);
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.lineJoin = "round";

  /** Nome de mar só em cima da água: numa enseada estreita ele espera o zoom. */
  const overWater = (letters: PlacedLetter[]) =>
    // no mapa do mestre não se sabe onde é água
    coast.length === 0 ||
    letters.every(({ x, y }) => {
      const column = Math.floor(x / view.scale + view.x);
      const row = Math.floor(y / view.scale + view.y);
      return column < 0 || row < 0 || column >= WORLD_COLS || row >= WORLD_ROWS || coast[row * WORLD_COLS + column] < -2;
    });

  interface Lettering {
    text: string;
    /** Peso e itálico. */
    face: string;
    size: number;
    spacing: number;
    /** Escrito sobre o mar: a cor muda. */
    sea?: boolean;
    /** Cada letra precisa estar na água. */
    wet?: boolean;
    hidden?: boolean;
    /** Inclinação, em graus. */
    turn?: number;
    /** O mestre pôs ali: aparece por cima de outro nome e fora da água. */
    fixed?: boolean;
  }
  const write = ({ text, face, size, spacing, sea, wet, hidden, fixed }: Lettering, line: Spot[]): boolean => {
    context.font = `${face} ${size}px ${SERIF}`;
    const letters = letterAlong(context, text, line, spacing);
    if (!letters || (wet && !fixed && !overWater(letters))) return false;
    const xs = letters.map(({ x }) => x);
    const ys = letters.map(({ y }) => y);
    const box: (typeof taken)[number] = [
      Math.min(...xs) - size * 0.5,
      Math.min(...ys) - size * 0.55,
      Math.max(...xs) + size * 0.5,
      Math.max(...ys) + size * 0.55,
    ];
    if (!fixed && taken.some((other) => box[0] < other[2] && box[2] > other[0] && box[1] < other[3] && box[3] > other[1])) return false;
    taken.push(box);
    boxes.push({ id: writing, box });
    // fora da folha: guarda o lugar (o nome não pula ao andar com o mapa), mas não desenha
    if (box[2] < 0 || box[3] < 0 || box[0] > view.width || box[1] > view.height) return true;
    context.globalAlpha = hidden ? HIDDEN_ALPHA : 1;
    context.lineWidth = size * 0.3;
    context.strokeStyle = sea ? palette.seaHalo : palette.halo;
    context.fillStyle = sea ? palette.seaInk : palette.ink;
    for (const halo of [true, false]) {
      for (const { letter, x, y, angle } of letters) {
        context.setTransform(Math.cos(angle), Math.sin(angle), -Math.sin(angle), Math.cos(angle), x, y);
        if (halo) context.strokeText(letter, 0, 0);
        else context.fillText(letter, 0, 0);
      }
    }
    context.setTransform(1, 0, 0, 1, 0, 0);
    return true;
  };

  /** Escreve num arco raso; perto da borda, o meio anda para dentro, para o nome não sair cortado na moldura. */
  const writeArc = (lettering: Lettering, [x, y]: Spot, half: number, sag: number): boolean => {
    const { text, face, size, spacing, turn = 0 } = lettering;
    context.font = `${face} ${size}px ${SERIF}`;
    const reach = (context.measureText(text).width + spacing * text.length) / 2 + size;
    const [left] = onSheet(0, 0);
    const [right] = onSheet(world.cols, 0);
    const inside = right - left > reach * 2 ? Math.max(left + reach, Math.min(right - reach, x)) : x;
    const [cos, sin] = [Math.cos((turn * Math.PI) / 180), Math.sin((turn * Math.PI) / 180)];
    // nome comprido alarga a linha: com o comprimento fixo, ele sumia em qualquer zoom (B-84)
    const line = arc([inside, y], Math.max(half, reach), sag).map(([lineX, lineY]): Spot => [
      inside + (lineX - inside) * cos - (lineY - y) * sin,
      y + (lineX - inside) * sin + (lineY - y) * cos,
    ]);
    return write(lettering, line);
  };

  const writeLabel = ({ kind, text, x, y, size: chosen, path, hidden, turn, fixed }: WorldName) => {
    const pose = { hidden, turn, fixed };
    const spot = onSheet(x, y);
    if (kind === "land") {
      const size = Math.round(WIDE_SIZE.land[chosen] * grow);
      const lettering = { text: text.toUpperCase(), face: "700", size, spacing: size * 0.42, ...pose };
      for (const lift of [0, -26, 26, -48, 48]) if (writeArc(lettering, [spot[0], spot[1] + lift * grow], size * 9, 0)) return;
    } else if (kind === "sea") {
      const size = Math.round(WIDE_SIZE.sea[chosen] * grow);
      writeArc({ text, face: "italic 400", size, spacing: size * 0.24, sea: true, wet: true, ...pose }, spot, size * 8.4, size * 0.9);
    } else if (kind === "range") {
      const size = Math.round(SIZE.range * SIZE_GROW[chosen] * grow);
      const line = path && path.length >= 10 ? gentle(pairs(path).map(([px, py]) => onSheet(px, py))) : null;
      if (line && readable(line) && write({ text, face: "600", size, spacing: size * 0.2, ...pose }, line)) return;
      writeArc({ text, face: "600", size, spacing: size * 0.06, ...pose }, spot, size * 9, 0);
    } else {
      const size = Math.round(SIZE[kind] * SIZE_GROW[chosen] * grow);
      if (kind === "region") writeArc({ text, face: "italic 600", size, spacing: size * 0.1, ...pose }, spot, size * 9, size * 0.4);
      else writeArc({ text, face: "italic 400", size, spacing: size * 0.04, sea: true, ...pose }, spot, size * 9, 0);
    }
  };
  const writePlace = ({ symbol, text, x, y, hidden, fixed }: WorldSpot) => {
    const [spotX, spotY] = onSheet(x, y);
    const city = symbol === "city";
    const size = Math.round((city ? 16 : symbol === "village" ? 12.5 : 13.5) * grow);
    const lettering = { text, face: city ? "700" : "600", size, spacing: size * 0.03, hidden, fixed };
    // embaixo do desenho ou, sem lugar, em cima
    for (const lines of [1.15, -3.2]) if (writeArc(lettering, [spotX, spotY + lines * size], size * 6, 0)) return;
  };

  // o que o mestre pôs escolhe o lugar antes do que foi gerado
  const turnOf = (order: number, fixed?: boolean) => (fixed ? order - 10 : order);
  const all = [
    ...names.labels.map((label) => ({
      order: turnOf(ORDER[label.kind], label.fixed),
      text: label.text,
      write: () => {
        writing = label.id;
        writeLabel(label);
      },
    })),
    ...names.places.map((place) => ({
      order: turnOf(ORDER.place, place.fixed),
      text: place.text,
      write: () => {
        writing = place.id;
        writePlace(place);
      },
    })),
  ];
  for (const name of all.filter(({ text }) => text).sort((first, second) => first.order - second.order)) name.write();
  context.restore();
  context.globalAlpha = 1;
  return boxes;
}

/** Pares x, y achatados como pontos. */
function pairs(flat: readonly number[]): Spot[] {
  const points: Spot[] = [];
  for (let index = 0; index + 1 < flat.length; index += 2) points.push([flat[index], flat[index + 1]]);
  return points;
}
