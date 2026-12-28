import {
  geometryOf,
  PROP_DEFAULTS,
  WALL_THICKNESS,
  type GridKind,
  type GridPos,
  type MapChest,
  type MapProp,
  type MapTorch,
  type SceneMarker,
  type Wall,
} from "@rpg/shared";

/**
 * O que está embaixo do ponteiro no botão direito (B-32, menus do mapa). Conta pura, em casas, sem Konva: os objetos
 * não precisam escutar o mouse (o desenho não fica mais pesado), e dá para testar no servidor. O token não entra:
 * ele abre o menu dele sozinho, antes de chegar aqui.
 */
export type MapThing =
  | { kind: "door"; wall: Wall }
  | { kind: "window"; wall: Wall }
  | { kind: "chest"; chest: MapChest }
  | { kind: "torch"; torch: MapTorch }
  | { kind: "prop"; prop: MapProp }
  /** Tem tamanho de tela, não de casa: quem acha é o clique do Konva, não a conta daqui. */
  | { kind: "marker"; marker: SceneMarker }
  | { kind: "floor"; cell: GridPos };

export interface PickScene {
  walls: readonly Wall[];
  chests: readonly MapChest[];
  torches: readonly MapTorch[];
  props: readonly MapProp[];
  markers: readonly SceneMarker[];
}

/** Folga em volta da porta e da janela, em casas: dá para acertar sem mirar na linha. */
const OPENING_SLACK = 0.2;
/** Raio de clique da tocha, em casas. */
const TORCH_RADIUS = 0.35;
/** Raio de clique mínimo de um objeto (no tamanho 1): o pé de alguns (árvore) é fino demais para mirar. */
const PROP_MIN_RADIUS = 0.4;

/** Distância do ponto ao segmento, em casas. */
function segmentDistance(point: { x: number; y: number }, from: GridPos, to: GridPos): number {
  const dx = to.col - from.col;
  const dy = to.row - from.row;
  const lengthSq = dx * dx + dy * dy;
  const along = lengthSq === 0 ? 0 : Math.max(0, Math.min(1, ((point.x - from.col) * dx + (point.y - from.row) * dy) / lengthSq));
  return Math.hypot(point.x - (from.col + along * dx), point.y - (from.row + along * dy));
}

/**
 * Escolhe pela ordem: porta ou janela, baú, tocha, objeto e, sem nada, o chão (a casa do ponto). `point` em casas
 * (`toCellUnits`). O jogador só acha portas e baús visíveis: janela, tocha e objeto só têm ações do mestre.
 */
export function pickMapThing(scene: PickScene, point: { x: number; y: number }, gridKind: GridKind | undefined, gm: boolean): MapThing {
  let bestOpening: { wall: Wall; distance: number } | null = null;
  for (const wall of scene.walls) {
    if (!wall.door && !(gm && wall.window)) continue;
    const distance = segmentDistance(point, wall.from, wall.to);
    const reach = (wall.thickness ?? WALL_THICKNESS.default) / 2 + OPENING_SLACK;
    if (distance <= reach && (!bestOpening || distance < bestOpening.distance)) bestOpening = { wall, distance };
  }
  if (bestOpening) return bestOpening.wall.door ? { kind: "door", wall: bestOpening.wall } : { kind: "window", wall: bestOpening.wall };

  const cell = geometryOf(gridKind).cellAt(point);
  const chest = scene.chests.find((candidate) => candidate.col === cell.col && candidate.row === cell.row && (gm || !candidate.hidden));
  if (chest) return { kind: "chest", chest };
  if (!gm) return { kind: "floor", cell };

  let bestTorch: { torch: MapTorch; distance: number } | null = null;
  for (const torch of scene.torches) {
    const distance = Math.hypot(point.x - torch.col, point.y - torch.row);
    if (distance <= TORCH_RADIUS && (!bestTorch || distance < bestTorch.distance)) bestTorch = { torch, distance };
  }
  if (bestTorch) return { kind: "torch", torch: bestTorch.torch };

  // Objeto: o de pé mais "dentro" (distância / raio), para o pequeno ao lado da árvore grande ainda ser achado.
  let bestProp: { prop: MapProp; ratio: number } | null = null;
  for (const prop of scene.props) {
    const radius = Math.max(PROP_DEFAULTS[prop.kind].foot, PROP_MIN_RADIUS) * prop.size;
    const ratio = Math.hypot(point.x - prop.col, point.y - prop.row) / radius;
    if (ratio <= 1 && (!bestProp || ratio < bestProp.ratio)) bestProp = { prop, ratio };
  }
  if (bestProp) return { kind: "prop", prop: bestProp.prop };
  return { kind: "floor", cell };
}

/** A mesma coisa no estado mais novo (a porta abriu, o baú foi apagado enquanto o menu estava aberto); sumiu = null. */
export function liveMapThing(thing: MapThing, scene: PickScene): MapThing | null {
  switch (thing.kind) {
    case "door":
    case "window": {
      const wall = scene.walls.find((candidate) => candidate.id === thing.wall.id);
      return wall ? { kind: thing.kind, wall } : null;
    }
    case "chest": {
      const chest = scene.chests.find((candidate) => candidate.id === thing.chest.id);
      return chest ? { kind: "chest", chest } : null;
    }
    case "torch": {
      const torch = scene.torches.find((candidate) => candidate.id === thing.torch.id);
      return torch ? { kind: "torch", torch } : null;
    }
    case "prop": {
      const prop = scene.props.find((candidate) => candidate.id === thing.prop.id);
      return prop ? { kind: "prop", prop } : null;
    }
    case "marker": {
      const marker = scene.markers.find((candidate) => candidate.id === thing.marker.id);
      return marker ? { kind: "marker", marker } : null;
    }
    case "floor":
      return thing;
  }
}
