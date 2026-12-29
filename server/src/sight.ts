import {
  cellsToRects,
  geometryOf,
  inRows,
  isHex,
  isRevealed,
  paintRows,
  sightVolumes,
  sizeOfSpan,
  sizeSpan,
  sightCells,
  TORCH_FEET,
  visionFeet,
  type Combatant,
  type GridPos,
  type Storey,
} from "@rpg/shared";
import { allCombatants } from "./combat";
import { disguiseSecretDoors } from "./secretDoors";
import type { Store } from "./store";
import { onStorey, weatherAt } from "./storey";

type Rows = Record<string, number[]>;

const cache = new WeakMap<Storey, { key: string; rows: Rows }>();

/** O que muda a visão: aliados (lugar, tamanho, visão no escuro), paredes e portas (e o desenho), objetos e casas de telhado que tapam, luz e escala. */
function keyOf(store: Store, storey: Storey): string {
  const { battle, allies } = store.game;
  return JSON.stringify([
    weatherAt(battle.weather, storey).light,
    storey.fog.range,
    storey.map.feetPerCell,
    onStorey(storey, allies).map((a) => [a.pos!.col, a.pos!.row, a.size ?? "", a.darkvision ? 1 : 0]),
    lightsOf(store, storey).map((c) => [c.pos!.col, c.pos!.row, c.size ?? ""]),
    storey.torches.filter((t) => !t.out).map((t) => [t.col, t.row]),
    storey.walls.map((w) => [
      w.from.col,
      w.from.row,
      w.to.col,
      w.to.row,
      w.door ? (w.door.open && !w.door.secret ? 1 : 2) : 0,
      w.window ? (w.window.closed ? 2 : 1) : 0,
      w.style ?? "",
    ]),
    storey.props.filter((p) => p.blocks).map((p) => [p.kind, p.col, p.row, p.size]),
    storey.houses.filter((house) => house.blocks).map((house) => [house.model, house.col, house.row, house.rotation]),
  ]);
}

/** Quem ilumina o andar: tocha acesa, nele e à vista (mob oculto não se entrega pela luz). */
function lightsOf(store: Store, storey: Storey): Combatant[] {
  return onStorey(storey, allCombatants(store)).filter((c) => c.torch && !c.hidden);
}

/**
 * Visão dos personagens (névoa, parte 3): casas que os aliados no andar veem agora. Chamado antes de cada
 * envio do estado; quando muda, o que eles veem passa a ficar explorado (lembrado) na névoa dele.
 */
export function updateSight(store: Store, storey: Storey): Rows {
  const { battle, allies } = store.game;
  const { fog } = storey;
  const { light } = weatherAt(battle.weather, storey);
  if (!fog.enabled || !fog.vision) {
    cache.delete(storey);
    return {};
  }
  const key = keyOf(store, storey);
  const hit = cache.get(storey);
  if (hit && hit.key === key) return hit.rows;
  const hex = isHex(storey.map);
  const geometry = geometryOf(storey.map.grid);
  // Alcance da cena: o mesmo para todos, sem luz, visão no escuro nem tocha.
  const feetOf = (a: Combatant) => fog.range ?? visionFeet(light, !!a.darkvision, !!a.torch);
  const viewers = onStorey(storey, allies).flatMap((a) => (a.pos ? [{ pos: a.pos, span: sizeSpan(a.size), feet: feetOf(a), size: a.size }] : []));
  // De dia (ou com alcance da cena) a luz da tocha não muda nada.
  const lights =
    light === "day" || fog.range !== null
      ? []
      : [
          ...lightsOf(store, storey).map((c) => ({ pos: c.pos!, span: sizeSpan(c.size), feet: TORCH_FEET, size: c.size })),
          // Tocha fixa: o centro da "casa" de luz cai no ponto exato dela (no hex, o ponto vai em `point`).
          ...storey.torches
            .filter((t) => !t.out)
            .map((t) => ({
              pos: hex ? geometry.cellAt({ x: t.col, y: t.row }) : { col: t.col - 0.5, row: t.row - 0.5 },
              span: 1,
              feet: TORCH_FEET,
              ...(hex && { point: { x: t.col, y: t.row } }),
            })),
        ];
  const rows: Rows = {};
  // A porta secreta segura a visão como a parede que ela parece, mesmo aberta, até o mestre revelar.
  const walls = disguiseSecretDoors(storey.walls);
  for (const r of cellsToRects(
    sightCells(viewers, walls, storey.map.feetPerCell, lights, undefined, storey.map.grid, sightVolumes(storey.houses, storey.props)),
  )) {
    paintRows(rows, r, true);
    paintRows(fog.explored, r, true);
  }
  cache.set(storey, { key, rows });
  return rows;
}

/** A visão de agora (a última calculada). */
export function currentSight(store: Store, storey: Storey): Rows {
  return updateSight(store, storey);
}

/** Casas que um combatente ocupa, pelo lado da forma (no hex, a forma da geometria para esse tamanho). */
function cellsOf({ map }: Storey, pos: GridPos, span: number): GridPos[] {
  return geometryOf(map.grid).footprint(pos, sizeOfSpan(span));
}

/** Inimigos à vista do grupo em cada andar no último envio (onde estavam), para saber quem acabou de sumir. */
const inView = new WeakMap<Storey, Map<string, { name: string; pos: GridPos; span: number }>>();

/**
 * "Visto por último aqui" (névoa com visão dos personagens): inimigo que sai da vista deixa uma marca
 * no último lugar em que foi visto. A marca some quando alguém volta a ver o lugar, quando ele reaparece,
 * sai da batalha ou do andar, ou é ocultado pelo mestre. Chamado uma vez por envio do estado, depois de `updateSight`.
 * A marca é só de mob: NPC visto entra em `foundNpcs` e continua à vista com o próprio token.
 */
export function trackLastSeen(store: Store, storey: Storey) {
  const { fog } = storey;
  const npcs = onStorey(storey, store.game.battle.npcs);
  const enemies = onStorey(storey, store.game.battle.mobs);
  if (!fog.enabled || !fog.vision) {
    inView.delete(storey);
    return;
  }
  const sight = currentSight(store, storey);
  const seenNow = (cells: GridPos[]) => cells.some((p) => isRevealed(fog, p.col, p.row) || inRows(sight, p.col, p.row));
  const found = new Set(fog.foundNpcs);
  for (const c of npcs) if (c.pos && !c.hidden && seenNow(cellsOf(storey, c.pos, sizeSpan(c.size)))) found.add(c.id);
  fog.foundNpcs = npcs.filter((c) => found.has(c.id)).map((c) => c.id);
  const now = new Map<string, { name: string; pos: GridPos; span: number }>();
  for (const c of enemies) {
    if (!c.pos || c.hidden) continue;
    const span = sizeSpan(c.size);
    if (seenNow(cellsOf(storey, c.pos, span))) now.set(c.id, { name: c.name, pos: c.pos, span });
  }
  const before = inView.get(storey);
  // Quem estava à vista e sumiu (ainda na batalha e não ocultado): marca onde foi visto.
  if (before) {
    for (const [id, last] of before) {
      if (now.has(id)) continue;
      const c = enemies.find((e) => e.id === id);
      if (!c || c.hidden) continue;
      fog.lastSeen = fog.lastSeen.filter((m) => m.id !== id);
      fog.lastSeen.push({ id, ...last });
    }
  }
  fog.lastSeen = fog.lastSeen.filter((m) => {
    const c = enemies.find((e) => e.id === m.id);
    return c && !c.hidden && !now.has(m.id) && !seenNow(cellsOf(storey, m.pos, m.span));
  });
  inView.set(storey, now);
}

/**
 * O mestre mexeu na névoa (cobriu, cobriu tudo, mudou o alcance): quem sumiu por isso não deixa marca de
 * "visto por último", e a visão é recalculada (o explorado volta a incluir o que se vê agora).
 */
export function forgetSight(storey: Storey) {
  cache.delete(storey);
  inView.delete(storey);
}
