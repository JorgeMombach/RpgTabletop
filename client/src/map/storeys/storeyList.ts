import {
  geometryOf,
  inRows,
  isOnStair,
  isRevealed,
  stairAt,
  type ClientState,
  type CombatantView,
  type LightPoint,
  type StairExit,
  type StairWay,
  type WeatherState,
} from "@rpg/shared";
import { allCombatants, currentGroup } from "../../combatants";

/** Um andar na lista do mestre (B-88), com quem está nele. */
export interface StoreyRow {
  id: string;
  name: string;
  seen: boolean;
  entry: boolean;
  indoor: boolean;
  /** Personagens, e os invocados que ficaram num andar sem quem os invocou. */
  characters: CombatantView[];
  /** Todas as criaturas: com alguém dentro, o andar não se apaga. */
  inside: number;
  /** Escadas dos outros andares que levam a ele. */
  stairs: number;
  /** A vez é de alguém daqui. */
  acting: boolean;
}

/** O andar em que está: quem está no que se vê chega com a posição, e não com o andar. */
const homeId = ({ storeys }: ClientState, { pos, storeyId }: CombatantView): string | undefined => (pos ? storeys?.seen : storeyId);

/** Os andares do mais alto ao mais baixo, como num prédio. Com um andar só, a lista vem vazia. */
export function storeyRows(state: ClientState): StoreyRow[] {
  const { storeys } = state;
  if (!storeys) return [];
  // Quem está no andar à vista chega com a posição; os de outro, só com o nome do andar.
  const isIn = (combatant: CombatantView, id: string) => homeId(state, combatant) === id;
  const everyone = allCombatants(state);
  const acting = state.battle.combat.active ? currentGroup(state) : [];
  return storeys.list
    .map(({ id, name, entry, indoor, stairs = 0 }) => {
      const inside = everyone.filter((combatant) => isIn(combatant, id));
      return {
        id,
        name,
        seen: id === storeys.seen,
        entry: !!entry,
        indoor: !!indoor,
        characters: inside.filter(({ type, summonerId }) => type === "ally" && !(summonerId && inside.some((other) => other.id === summonerId))),
        inside: inside.length,
        stairs,
        acting: acting.some((combatant) => isIn(combatant, id)),
      };
    })
    .reverse();
}

/**
 * Os andares entre os que o jogador alterna, do mais alto ao mais baixo, cada um só com os aliados dele (invocados também).
 * Com todos no mesmo andar, vazio.
 */
export function ownRows(state: ClientState): StoreyRow[] {
  if (state.self.role === "gm") return [];
  const own = state.allies.filter(({ ownerId }) => ownerId === state.self.id);
  const rows = storeyRows(state).flatMap((row) => {
    const characters = own.filter((ally) => homeId(state, ally) === row.id);
    return characters.length > 0 ? [{ ...row, characters }] : [];
  });
  return rows.length > 1 ? rows : [];
}

/** O andar de cima (`1`) ou de baixo (`-1`) do que está à vista, entre os que a pessoa pode ver. */
export function storeyBeside(state: ClientState, step: 1 | -1): string | undefined {
  const rows = state.self.role === "gm" ? storeyRows(state) : ownRows(state);
  const seen = rows.findIndex((row) => row.seen);
  return seen < 0 ? undefined : rows[seen - step]?.id;
}

/** O andar criado aqui nasce abaixo da entrada do grupo (é um porão)? A conta é a mesma do servidor (`isUnderground`). */
export function bornUnderground({ storeys }: ClientState, below: boolean): boolean {
  if (!storeys) return below;
  const seen = storeys.list.findIndex(({ id }) => id === storeys.seen);
  const entry = storeys.list.findIndex((storey) => storey.entry);
  return below ? seen <= entry : seen < entry;
}

/** O andar de que vem o contorno: quem escolhe o vizinho é o servidor. */
export const alignedTo = (state: ClientState): string | undefined => state.storeys?.list.find(({ id }) => id === state.battle.under?.storeyId)?.name;

/** Os andares a que dá para levar estes, do mais alto ao mais baixo: vazio se algum está fora do mapa ou se não há outro andar. */
export function storeysToGo(state: ClientState, ids: readonly string[]): { id: string; name: string }[] {
  const { storeys } = state;
  const chosen = allCombatants(state).filter(({ id }) => ids.includes(id));
  if (!storeys || chosen.length === 0) return [];
  const homes = chosen.map((combatant) => homeId(state, combatant));
  if (homes.includes(undefined)) return [];
  return storeys.list.filter(({ id }) => homes.some((home) => home !== id)).reverse();
}

/** O nome do andar de quem está em outro que não o à vista; `undefined` para quem está aqui ou fora do mapa. */
export function storeyAway({ storeys }: ClientState, { pos, storeyId }: CombatantView): string | undefined {
  return pos ? undefined : storeys?.list.find(({ id }) => id === storeyId)?.name;
}

/**
 * O andar aonde o clique em alguém de outro andar leva (B-103): o mestre vai a qualquer um; o jogador, só aos que têm aliado
 * dele, como o servidor deixa. `undefined` para quem está aqui, fora do mapa ou onde a pessoa não pode ir.
 */
export function storeyToVisit(state: ClientState, combatant: CombatantView): { id: string; name: string } | undefined {
  if (combatant.pos) return undefined;
  const target = state.storeys?.list.find(({ id }) => id === combatant.storeyId);
  if (!target) return undefined;
  const { id: selfId, role } = state.self;
  const open = role === "gm" || state.allies.some(({ ownerId, storeyId }) => ownerId === selfId && storeyId === target.id);
  return open ? { id: target.id, name: target.name } : undefined;
}

/** As escadas embaixo desta criatura que ela pode usar: o jogador só recebe destino da que o mestre liberou. */
export function waysFrom({ battle }: ClientState, { pos, size }: CombatantView): (StairWay & { id: string })[] {
  if (!pos) return [];
  return battle.stairs.flatMap((stair) => (stair.way && isOnStair(stair, pos, size, battle.map.grid) ? [{ ...stair.way, id: stair.id }] : []));
}

/** De quem é o botão da escada na tela do jogador: o escolhido, se é dele; senão o personagem; senão um invocado. */
export function onStairsNow(state: ClientState, selectedId: string | null): CombatantView | undefined {
  const standing = state.allies.filter((ally) => ally.ownerId === state.self.id && waysFrom(state, ally).length > 0);
  return standing.find(({ id }) => id === selectedId) ?? standing.find(({ summonerId }) => !summonerId) ?? standing[0];
}

/**
 * A escada liberada em que o jogador clicou de longe (B-103), para dizer que é preciso pisar nela. A que não leva a lugar
 * nenhum *para ele*, a coberta pela névoa e a que já dá o botão ficam caladas: o clique não pode contar o que ele não sabe.
 */
export function farStairAt(state: ClientState, point: LightPoint): StairWay | undefined {
  const { self, allies, battle } = state;
  const stair = self.role === "player" ? stairAt(battle.stairs, point) : null;
  if (!stair?.way) return undefined;
  const { col, row } = geometryOf(battle.map.grid).cellAt(point);
  const { fog, sight } = battle;
  if (!isRevealed(fog, col, row) && !(fog.vision && (inRows(sight, col, row) || inRows(fog.explored, col, row)))) return undefined;
  const mine = allies.filter(({ ownerId, pos }) => ownerId === self.id && pos);
  if (mine.length === 0 || mine.some((ally) => waysFrom(state, ally).some(({ id }) => id === stair.id))) return undefined;
  return stair.way;
}

/** O desenho da escada acompanha o destino: a que leva para baixo desce. Encostar num piso alto já é subir. */
export function exitToward(exit: StairExit, up: boolean): StairExit {
  if (up) return exit === "down" ? "up" : exit;
  return "down";
}

/** O andar a que uma escada que sobe (ou desce) costuma levar (B-104): o vizinho do que está à vista, se existe. */
export function storeyToSuggest({ list, seen }: NonNullable<ClientState["storeys"]>, up: boolean): { id: string; name: string } | undefined {
  const here = list.findIndex(({ id }) => id === seen);
  return here < 0 ? undefined : list[here + (up ? 1 : -1)];
}

/** O clima que o mapa desenha: num andar fechado, a chuva fica lá fora. Com um andar só, vale o que o mestre escolheu, como sempre. */
export function weatherInside({ storeys, battle }: ClientState): WeatherState {
  return storeys && battle.weather.indoor && battle.weather.kind ? { ...battle.weather, kind: null } : battle.weather;
}
