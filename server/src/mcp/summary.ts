import {
  FLOOR_MATERIALS,
  houseCorners,
  isWaterTerrain,
  LIMITS,
  propClearance,
  shipAt,
  shipEnds,
  TERRAIN_FINE,
  TERRAINS,
  touchesWall,
  type PropKind,
  type Scene,
  type Waterfall,
} from "@rpg/shared";
import type { StoreyScene } from "../storey";
import { fallsIn, sampleGround, sceneArea, type CellArea, type GroundSample } from "./ground";
import { propsUnder } from "./pieces";

/**
 * Resumo em texto da cena para a IA (B-69): o que a planta não conta. Só camadas do mapa: nada de criaturas,
 * jogadores, anotações ou loot, porque o que sai daqui vai para a empresa da IA do mestre.
 */

/** Objetos que ficam bem na água: os outros viram aviso. */
const FLOATS: ReadonlySet<PropKind> = new Set<PropKind>(["rowboat", "sailboat", "wreckage", "boulder", "stones", "planks", "tallGrass"]);
/** Quantos lugares cada aviso cita. */
const EXAMPLES = 5;

const cent = (value: number) => Math.round(value * 100) / 100;
const place = (col: number, row: number) => `(${cent(col)}, ${cent(row)})`;

/** Quanto da área é de cada índice e o retângulo que ele ocupa, em casas. */
function shares(values: Uint8Array | Int8Array, ground: GroundSample, area: CellArea) {
  const found = new Map<number, { count: number; left: number; top: number; right: number; bottom: number }>();
  values.forEach((value, point) => {
    if (value === 0) return;
    const x = point % ground.width;
    const y = Math.floor(point / ground.width);
    const share = found.get(value);
    if (!share) {
      found.set(value, { count: 1, left: x, top: y, right: x, bottom: y });
      return;
    }
    share.count++;
    share.left = Math.min(share.left, x);
    share.right = Math.max(share.right, x);
    share.bottom = y;
  });
  return [...found]
    .sort(([, first], [, second]) => second.count - first.count)
    .map(([value, share]) => {
      const percent = (share.count / values.length) * 100;
      const cells = (fine: number, start: number) => Math.round(start + fine / TERRAIN_FINE);
      const box = `${place(cells(share.left, area.col), cells(share.top, area.row))} a ${place(cells(share.right + 1, area.col), cells(share.bottom + 1, area.row))}`;
      return { value, percent: percent < 1 ? "menos de 1%" : `${Math.round(percent)}%`, box };
    });
}

function countBy<Item>(items: readonly Item[], keyOf: (item: Item) => string): string {
  const counts = new Map<string, number>();
  for (const item of items) counts.set(keyOf(item), (counts.get(keyOf(item)) ?? 0) + 1);
  return [...counts]
    .sort(([, first], [, second]) => second - first)
    .map(([key, count]) => `${key} ${count}`)
    .join(", ");
}

/** Os oito lados, no sentido do relógio a partir do leste (norte é em cima). */
const COMPASS = ["leste", "sudeste", "sul", "sudoeste", "oeste", "noroeste", "norte", "nordeste"];

/** Uma cachoeira em palavras: largura, lugar e para onde a água cai. */
function describeFall({ lip, width, drop, col, row }: Waterfall): string {
  const flowX = lip.reduce((sum, point) => sum + point.dx, 0);
  const flowY = lip.reduce((sum, point) => sum + point.dy, 0);
  const side = COMPASS[(Math.round(Math.atan2(flowY, flowX) / (Math.PI / 4)) + COMPASS.length) % COMPASS.length];
  return `${cent(width)} casas de largura em ${place(col, row)}, caindo ${drop} ${drop === 1 ? "nível" : "níveis"} para o ${side}`;
}

/** O que merece ser olhado: objeto dentro d'água, por exemplo. */
function warnings(content: StoreyScene, ground: GroundSample, area: CellArea): string[] {
  const found: string[] = [];
  /** O ponto da amostra nesse lugar, ou -1 fora dela. */
  const pointAt = (col: number, row: number) => {
    if (col < area.col || row < area.row || col > area.col + area.cols || row > area.row + area.rows) return -1;
    // o ponto fino mais perto, como em `scatter`; na borda de baixo e da direita, o último da amostra
    const x = Math.min(ground.width - 1, Math.round((col - area.col) * TERRAIN_FINE));
    const y = Math.min(ground.height - 1, Math.round((row - area.row) * TERRAIN_FINE));
    return y * ground.width + x;
  };
  // piso sobre a água é píer: ali pode
  const isWet = (point: number) => point >= 0 && ground.main[point] > 0 && isWaterTerrain(TERRAINS[ground.main[point] - 1]) && ground.floor[point] === 0;
  const onDeck = (col: number, row: number) => shipAt(content.ships, { x: col, y: row }) !== null;
  const inWater = content.props.filter((prop) => !FLOATS.has(prop.kind) && isWet(pointAt(prop.col, prop.row)) && !onDeck(prop.col, prop.row));
  if (inWater.length > 0) {
    const examples = inWater.slice(0, EXAMPLES).map((prop) => `${prop.kind} em ${place(prop.col, prop.row)}`);
    found.push(`${inWater.length} objeto(s) dentro d'água: ${examples.join("; ")}${inWater.length > EXAMPLES ? "; ..." : ""}`);
  }
  const onWall = content.props.filter((prop) => touchesWall({ x: prop.col, y: prop.row }, propClearance(prop.kind, prop.size), content.walls));
  if (onWall.length > 0) {
    const examples = onWall.slice(0, EXAMPLES).map((prop) => `${prop.kind} em ${place(prop.col, prop.row)}`);
    found.push(`${onWall.length} objeto(s) em cima de parede: ${examples.join("; ")}${onWall.length > EXAMPLES ? "; ..." : ""}`);
  }
  for (const ship of content.ships) {
    const hull = [{ x: ship.col, y: ship.row }, ...shipEnds(ship)].map(({ x, y }) => pointAt(x, y)).filter((point) => point >= 0);
    if (!hull.every(isWet)) found.push(`navio ${ship.id} em ${place(ship.col, ship.row)} não está todo na água.`);
  }
  for (const chest of content.chests) {
    const [col, row] = [chest.col + 0.5, chest.row + 0.5];
    if (isWet(pointAt(col, row)) && !onDeck(col, row)) found.push(`baú ${chest.id} na casa ${place(chest.col, chest.row)} está dentro d'água.`);
  }
  for (const house of content.houses) {
    const label = `casa ${house.id} em ${place(house.col, house.row)}`;
    // os cantos um pouco para dentro: encostada na margem não conta
    const points = [house, ...houseCorners(house).map(({ x, y }) => ({ col: house.col + (x - house.col) * 0.9, row: house.row + (y - house.row) * 0.9 }))]
      .map(({ col, row }) => pointAt(col, row))
      .filter((point) => point >= 0);
    if (points.some(isWet)) found.push(`${label} pega água.`);
    if (new Set(points.map((point) => ground.level[point])).size > 1) found.push(`${label} está em cima de um degrau do relevo.`);
    const under = propsUnder(house, content.props).filter((prop) => prop.above);
    if (under.length > 0) found.push(`${label} tem ${under.length} árvore(s) no telhado.`);
  }
  if (content.map.image) found.push("Esta cena tem uma imagem de mapa como fundo, que não aparece na planta.");
  if (content.map.grid) found.push("O grid desta cena é hexagonal; as coordenadas daqui são as do quadrado.");
  return found;
}

export function summarize(scene: Scene, content: StoreyScene, onTable: boolean): string {
  const area = sceneArea(content);
  const ground = sampleGround(content, area);
  const lines = [
    `Cena "${scene.name}" (id ${scene.id})${onTable ? ", ABERTA NA MESA: os jogadores estão vendo" : ", fechada: os jogadores não veem"}.`,
    `Área: de ${place(area.col, area.row)} a ${place(area.col + area.cols, area.row + area.rows)}, ${area.cols} × ${area.rows} casas${content.map.frame ? "" : " (sem moldura)"}.`,
  ];
  const add = (label: string, text: string) => {
    if (text) lines.push(`${label}: ${text}.`);
  };
  add(
    "Terreno",
    shares(ground.main, ground, area)
      .map(({ value, percent, box }) => `${TERRAINS[value - 1]} ${percent} [${box}]`)
      .join("; ") || "nada pintado",
  );
  add(
    "Relevo",
    shares(ground.level, ground, area)
      .map(({ value, percent, box }) => `nível ${value} ${percent} [${box}]`)
      .join("; "),
  );
  add(
    "Dunas",
    shares(ground.dune, ground, area)
      .map(({ value, percent, box }) => `altura ${value} ${percent} [${box}]`)
      .join("; "),
  );
  add(
    "Piso",
    shares(ground.floor, ground, area)
      .map(({ value, percent, box }) => `${FLOOR_MATERIALS[value - 1]} ${percent} [${box}]`)
      .join("; "),
  );
  add("Correntezas", content.currents.length > 0 ? String(content.currents.length) : "");
  add("Cachoeiras", fallsIn(content, area).map(describeFall).join("; "));
  add("Casas de telhado", content.houses.map((house) => `${house.id} ${house.model}/${house.cover} em ${place(house.col, house.row)}`).join("; "));
  add("Navios", content.ships.map((ship) => `${ship.id} ${ship.kind}/${ship.size} em ${place(ship.col, ship.row)}`).join("; "));
  add(
    "Pontes",
    content.bridges.map((bridge) => `${bridge.id} ${bridge.kind} de ${place(bridge.from.x, bridge.from.y)} a ${place(bridge.to.x, bridge.to.y)}`).join("; "),
  );
  add("Escadas", content.stairs.map(({ id, shape, points }) => `${id} ${shape} a partir de ${place(points[0].x, points[0].y)}`).join("; "));
  const doors = content.walls.filter((wall) => wall.door).length;
  const windows = content.walls.filter((wall) => wall.window).length;
  add(
    "Paredes",
    content.walls.length > 0
      ? `${content.walls.length} trechos (${doors} portas, ${windows} janelas); desenhos: ${countBy(content.walls, (wall) => wall.style ?? "da cena")}`
      : "",
  );
  // o nome do baú e o que tem dentro são do mestre
  add("Baús", content.chests.map((chest) => `${chest.id} ${chest.style} na casa ${place(chest.col, chest.row)}`).join("; "));
  add("Efeitos pintados", content.effects.flatMap(({ id, preset, cells }) => (cells ? [`${id} ${preset} em ${cells.length / 2} casas`] : [])).join("; "));
  add(
    "Luzes",
    countBy(content.torches, (torch) => torch.style),
  );
  add(
    "Objetos",
    countBy(content.props, (prop) => prop.kind),
  );
  const { weather } = content;
  add("Clima", `${weather.kind ?? "nenhum"}${weather.indoor ? ", cena fechada (sem luz do dia)" : ""}`);
  add(
    "Limites usados",
    `objetos ${content.props.length}/${LIMITS.props}, paredes ${content.walls.length}/${LIMITS.walls}, luzes ${content.torches.length}/${LIMITS.mapTorches}`,
  );
  for (const warning of warnings(content, ground, area)) lines.push(`Aviso: ${warning}`);
  return lines.join("\n");
}
