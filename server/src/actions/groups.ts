import {
  cellsAlong,
  cellsInsideFrame,
  freeSpotThisSide,
  geometryOf,
  LIMITS,
  occupiedCells,
  sharesCell,
  translatedCell,
  type Combatant,
  type GridPos,
  type Storey,
} from "@rpg/shared";
import { allCombatants, byId } from "../combat";
import type { ServerPlayer, Store } from "../store";
import { fail } from "../validate";
import { changeHpTogether, editable, hpDeltaOf, removeManyForUndo, requireGm, restoreManyRemoved, turnHolderLast, undoHpTogether } from "./combatants";
import { conditionNameOf, conditionRoundsOf, putCondition, removeConditions, requireConditionRoom, sameConditionName } from "./conditions";
import { areasCarriedBy, moveFollowers } from "./effects";
import { changeStorey } from "./storeyMoves";
import { findStorey } from "./storeys";
import { noteZoneEntries, type ZoneWalk } from "../zones";
import { warnOnCarried, warnOnEnter } from "./hazards";
import { hiddenOf, requireHideable, setHidden } from "./initiative";
import { addWalked, gridPosOf, occupantsSeenBy, requireNotPaused } from "./map";
import { requireTurnFor } from "./rules";
import type { HandlerMap } from "./types";
import { onStorey, putAt, requireHere, storeyOf, takeOff } from "../storey";

/**
 * Ações em lote (B-86, docs/design/selecao-multipla.md): uma ação recebe a lista, confere todos e só então aplica
 * (tudo ou nada), numa alteração só.
 */

/** A lista de ids de uma ação em lote: não vazia, sem repetidos e até o limite. */
function idsOf(raw: unknown): string[] {
  if (!Array.isArray(raw) || raw.length === 0) fail("Lista de combatentes inválida.");
  if (raw.length > LIMITS.batchTargets) fail("Até {n} combatentes de uma vez.", { n: LIMITS.batchTargets });
  const ids = raw.filter((id): id is string => typeof id === "string");
  if (ids.length !== raw.length || new Set(ids).size !== ids.length) fail("Lista de combatentes inválida.");
  return ids;
}

/** Os combatentes da lista, com a permissão conferida em cada um (mestre tudo; jogador só os próprios aliados). */
function targetsOf(store: Store, player: ServerPlayer, raw: unknown): Combatant[] {
  return idsOf(raw).map((id) => editable(store, player, id));
}

/** Quem procura lugar: `placed` tem um lugar próprio na formação; os outros escolhem depois, perto de `pos`. */
interface SpotSeeker {
  member: Combatant;
  pos: GridPos;
  placed: boolean;
}

/**
 * Um lugar para cada um, na ordem da lista: primeiro quem cabe no próprio; depois o resto (ocupado, fora da moldura ou
 * fora do mapa) na casa livre mais perto dele, do mesmo lado das paredes. `others` são os que ocupam casa no andar.
 */
export function settleSpots({ map, walls }: Storey, others: Combatant[], seekers: SpotSeeker[]): Map<Combatant, GridPos> {
  const geometry = geometryOf(map.grid);
  const limit = LIMITS.gridCoord;
  const bounds = map.frame
    ? { minCol: 0, maxCol: map.frame.cols - 1, minRow: 0, maxRow: map.frame.rows - 1 }
    : { minCol: -limit, maxCol: limit, minRow: -limit, maxRow: limit };

  const occupied = occupiedCells(others, map.grid);
  const keyOf = (cell: GridPos) => `${cell.col},${cell.row}`;
  const taken = new Set(occupied.map(keyOf));

  const inside = (member: Combatant, pos: GridPos) => {
    const cells = geometry.footprint(pos, member.size);
    if (map.frame) return cellsInsideFrame(map.frame, cells);
    return Math.abs(pos.col) <= limit && Math.abs(pos.row) <= limit;
  };
  const fits = (member: Combatant, pos: GridPos) =>
    inside(member, pos) && (sharesCell(member.size) || geometry.footprint(pos, member.size).every((cell) => !taken.has(keyOf(cell))));

  const spots = new Map<Combatant, GridPos>();
  const settle = (member: Combatant, pos: GridPos) => {
    spots.set(member, pos);
    if (sharesCell(member.size)) return;
    for (const cell of geometry.footprint(pos, member.size)) {
      occupied.push(cell);
      taken.add(keyOf(cell));
    }
  };

  const displaced = seekers.filter(({ member, pos, placed }) => {
    if (!placed || !fits(member, pos)) return true;
    settle(member, pos);
    return false;
  });

  const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
  for (const { member, pos } of displaced) {
    // A busca é em anéis e tem raio: um destino longe da moldura começa na borda dela.
    const start = { col: clamp(pos.col, bounds.minCol, bounds.maxCol), row: clamp(pos.row, bounds.minRow, bounds.maxRow) };
    const spot = freeSpotThisSide(start, occupied, member.size, map.grid, walls, (candidate) => inside(member, candidate));
    if (!fits(member, spot)) fail("Não há lugar livre para o grupo.");
    settle(member, spot);
  }
  return spots;
}

/**
 * Onde cada um do grupo fica quando o líder vai para `destination`. Só ocupa casa quem está fora do grupo e conta para
 * quem pediu.
 */
function formationSpots(
  store: Store,
  player: ServerPlayer,
  storey: Storey,
  members: Combatant[],
  leader: Combatant,
  destination: GridPos,
): Map<Combatant, GridPos> {
  const { grid } = storey.map;
  const inGroup = new Set(members.map((member) => member.id));
  const counts = occupantsSeenBy(store, player, storey);
  const seekerOf = (member: Combatant): SpotSeeker => {
    if (member === leader) return { member, pos: destination, placed: true };
    if (member.pos && leader.pos) return { member, pos: translatedCell(member.pos, leader.pos, destination, grid), placed: true };
    // Sem posição de saída (dele ou do líder), o destino.
    return { member, pos: geometryOf(grid).centeredOn(destination, member.size), placed: false };
  };
  const others = members.filter((member) => member !== leader);
  // Quem estava fora do mapa escolhe por último, para não tomar o lugar de quem já tinha um na formação.
  const queue = [leader, ...others.filter((member) => member.pos), ...others.filter((member) => !member.pos)];
  return settleSpots(
    storey,
    onStorey(storey, allCombatants(store)).filter((other) => !inGroup.has(other.id) && counts(other)),
    queue.map(seekerOf),
  );
}

/**
 * Leva cada um à casa dele, com o que o `token:move` faz: efeitos que seguem, aviso de efeito com dano e o andado.
 * `direct` (Ctrl ao soltar): como o `token:move` sem caminho, não soma nem atravessa nada. `carried`: levados pelo
 * cartão de uma zona (B-93), não entram em outra.
 */
export function walkGroup(
  store: Store,
  storey: Storey,
  spots: Map<Combatant, GridPos>,
  { direct, carried: carriedByGm = false }: { direct: boolean; carried?: boolean },
) {
  const { map } = storey;
  const movingIds = new Set([...spots.keys()].map((member) => member.id));
  const carried = areasCarriedBy(storey, movingIds);
  const walks = [...spots].map(([member, to]) => ({ member, from: member.pos, to }));
  // Todos andam antes dos avisos: a área que vai junto de um tem que estar no lugar novo para os outros.
  for (const { member, from, to } of walks) {
    moveFollowers(store, member, from, to);
    putAt(storey, member, to);
  }
  const zoneWalks: ZoneWalk[] = [];
  for (const { member, from, to } of walks) {
    if (!from) continue;
    // Linha reta da saída até a chegada dele.
    const path = direct ? [from, to] : cellsAlong(from, to, map.grid);
    warnOnEnter(store, member, path, carried);
    addWalked(store, member, direct ? 0 : path.length - 1);
    zoneWalks.push({ combatant: member, path });
  }
  warnOnCarried(store, storey, carried, movingIds);
  if (!carriedByGm) noteZoneEntries(store, zoneWalks);
}

export const groupHandlers: HandlerMap = {
  "group:move": (store, player, payload) => {
    const members = targetsOf(store, player, payload?.ids);
    const leader = members.find((member) => member.id === payload.leaderId) ?? fail("O líder precisa estar no grupo.");
    requireNotPaused(store, player);
    requireTurnFor(store, player, "moveOnTurn", "Em combate, cada um move na sua vez.");
    if (payload.direct !== undefined && typeof payload.direct !== "boolean") fail("Valor inválido.");
    const destination = gridPosOf(payload.pos);
    if (!destination) {
      for (const member of members) takeOff(member);
      return;
    }
    const storey = storeyOf(store, player);
    requireHere(storey, members);
    walkGroup(store, storey, formationSpots(store, player, storey, members, leader, destination), { direct: payload.direct === true });
  },

  "group:storey": (store, player, payload) => {
    requireGm(player);
    const members = targetsOf(store, player, payload?.ids);
    const storey = findStorey(store, payload.storeyId);
    const leaving = members.filter((member) => member.storeyId !== storey.id);
    if (leaving.length === 0) fail("O grupo já está nesse andar.");
    const at = payload.at === undefined ? null : gridPosOf(payload.at);
    const [leader] = leaving;
    const seekers = leaving.map((member): SpotSeeker => {
      const pos = member.pos ?? fail("{name} está fora do mapa.", { name: member.name });
      if (!at) return { member, pos, placed: true };
      // De outro andar que não o do primeiro, não há formação a manter: a casa livre mais perto.
      if (!leader.pos || member.storeyId !== leader.storeyId) return { member, pos: at, placed: false };
      return { member, pos: translatedCell(pos, leader.pos, at, storey.map.grid), placed: true };
    });
    changeStorey(store, player, storey, settleSpots(storey, onStorey(storey, allCombatants(store)), seekers));
  },

  "group:hp": (store, player, payload) => {
    const targets = targetsOf(store, player, payload?.ids);
    changeHpTogether(store, targets, hpDeltaOf(payload.delta));
  },

  "group:hpUndo": (store, player, payload) => {
    undoHpTogether(store, targetsOf(store, player, payload?.ids));
  },

  "group:condition": (store, player, payload) => {
    const targets = targetsOf(store, player, payload?.ids);
    const name = conditionNameOf(payload.name);
    if (typeof payload.on !== "boolean") fail("Valor inválido.");
    if (payload.on) {
      const rounds = conditionRoundsOf(payload.rounds);
      for (const target of targets) requireConditionRoom(target, name);
      for (const target of targets) putCondition(target, name, rounds);
      return;
    }
    for (const target of targets) {
      // Perder a concentração pode dispensar um invocado que também está na lista.
      if (byId(store, target.id)) removeConditions(store, target, (condition) => sameConditionName(condition.name, name));
    }
  },

  "group:hidden": (store, player, payload) => {
    requireGm(player);
    const targets = targetsOf(store, player, payload?.ids);
    for (const target of targets) requireHideable(target);
    const hidden = hiddenOf(payload.hidden);
    for (const id of turnHolderLast(
      store,
      targets.map((target) => target.id),
    )) {
      // A vez que passou pode ter acabado a duração de um invocado da lista.
      const target = byId(store, id);
      if (target) setHidden(store, player, target, hidden);
    }
  },

  "group:remove": (store, player, payload) => {
    requireGm(player);
    removeManyForUndo(store, idsOf(payload?.ids));
  },

  "group:restore": (store, player, payload) => {
    requireGm(player);
    const ids = idsOf(payload?.ids);
    restoreManyRemoved(store, ids);
    return ids;
  },
};
