import {
  cellsAlong,
  cellsInsideFrame,
  freeSpotNear,
  geometryOf,
  LIMITS,
  occupiedCells,
  sharesCell,
  translatedCell,
  type Combatant,
  type GridPos,
} from "@rpg/shared";
import { allCombatants, byId } from "../combat";
import type { ServerPlayer, Store } from "../store";
import { fail } from "../validate";
import { changeHpTogether, editable, hpDeltaOf, removeManyForUndo, requireGm, restoreManyRemoved, turnHolderLast, undoHpTogether } from "./combatants";
import { conditionNameOf, conditionRoundsOf, putCondition, removeConditions, requireConditionRoom, sameConditionName } from "./conditions";
import { moveFollowers } from "./effects";
import { warnOnEnter } from "./hazards";
import { hiddenOf, requireHideable, setHidden } from "./initiative";
import { addWalked, gridPosOf, occupantsSeenBy, requireNotPaused } from "./map";
import { requireTurnFor } from "./rules";
import type { HandlerMap } from "./types";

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

/**
 * Onde cada um do grupo fica quando o líder vai para `destination`: primeiro quem cabe no próprio lugar da formação;
 * depois o resto (ocupado, fora da moldura ou fora do mapa) na casa livre mais perto dele. Só ocupa casa quem está
 * fora do grupo e conta para quem pediu.
 */
function formationSpots(store: Store, player: ServerPlayer, members: Combatant[], leader: Combatant, destination: GridPos): Map<Combatant, GridPos> {
  const { map } = store.game.battle;
  const geometry = geometryOf(map.grid);
  const limit = LIMITS.gridCoord;
  const bounds = map.frame
    ? { minCol: 0, maxCol: map.frame.cols - 1, minRow: 0, maxRow: map.frame.rows - 1 }
    : { minCol: -limit, maxCol: limit, minRow: -limit, maxRow: limit };

  const inGroup = new Set(members.map((member) => member.id));
  const counts = occupantsSeenBy(store, player);
  const occupied = occupiedCells(
    allCombatants(store).filter((other) => !inGroup.has(other.id) && counts(other)),
    map.grid,
  );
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
  /** O lugar na formação; sem posição de saída (dele ou do líder), o destino. */
  const wanted = (member: Combatant) => {
    if (member === leader) return destination;
    if (member.pos && leader.pos) return translatedCell(member.pos, leader.pos, destination, map.grid);
    return geometry.centeredOn(destination, member.size);
  };

  const others = members.filter((member) => member !== leader);
  // Quem estava fora do mapa escolhe por último, para não tomar o lugar de quem já tinha um na formação.
  const queue = [leader, ...others.filter((member) => member.pos), ...others.filter((member) => !member.pos)];
  const displaced = queue.filter((member) => {
    if (member !== leader && !(member.pos && leader.pos)) return true;
    const pos = wanted(member);
    if (!fits(member, pos)) return true;
    settle(member, pos);
    return false;
  });

  const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
  for (const member of displaced) {
    const target = wanted(member);
    // A busca é em anéis e tem raio: um destino longe da moldura começa na borda dela.
    const start = { col: clamp(target.col, bounds.minCol, bounds.maxCol), row: clamp(target.row, bounds.minRow, bounds.maxRow) };
    const spot = freeSpotNear(start, occupied, member.size, map.grid, undefined, (pos) => inside(member, pos));
    if (!fits(member, spot)) fail("Não há lugar livre para o grupo.");
    settle(member, spot);
  }
  return spots;
}

/**
 * Leva cada um à casa dele, com o que o `token:move` faz: efeitos que seguem, aviso de efeito com dano e o andado.
 * `direct` (Ctrl ao soltar): como o `token:move` sem caminho, não soma nem atravessa nada.
 */
function walkGroup(store: Store, spots: Map<Combatant, GridPos>, direct: boolean) {
  const { map, effects } = store.game.battle;
  const movingIds = new Set([...spots.keys()].map((member) => member.id));
  const carried = new Map(effects.flatMap((effect) => (effect.followId && movingIds.has(effect.followId) ? [[effect.id, effect.area] as const] : [])));
  const walks = [...spots].map(([member, to]) => ({ member, from: member.pos, to }));
  // Todos andam antes dos avisos: a área que vai junto de um tem que estar no lugar novo para os outros.
  for (const { member, from, to } of walks) {
    moveFollowers(store, member, from, to);
    member.pos = to;
  }
  for (const { member, from, to } of walks) {
    if (!from) continue;
    // Linha reta da saída até a chegada dele.
    const path = direct ? [from, to] : cellsAlong(from, to, map.grid);
    warnOnEnter(store, member, path, carried);
    addWalked(store, member, direct ? 0 : path.length - 1);
  }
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
      for (const member of members) member.pos = null;
      return;
    }
    walkGroup(store, formationSpots(store, player, members, leader, destination), payload.direct === true);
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
