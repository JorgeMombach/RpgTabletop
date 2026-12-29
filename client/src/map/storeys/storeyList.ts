import { isOnStair, type ClientState, type CombatantView, type StairExit, type StairWay, type WeatherState } from "@rpg/shared";
import { allCombatants, currentGroup } from "../../combatants";

/** Um andar na lista do mestre (B-88), com quem está nele. */
export interface StoreyRow {
  id: string;
  name: string;
  seen: boolean;
  entry: boolean;
  indoor: boolean;
  /** Personagens, sem os invocados. */
  characters: CombatantView[];
  /** Todas as criaturas: com alguém dentro, o andar não se apaga. */
  inside: number;
  /** A vez é de alguém daqui. */
  acting: boolean;
}

/** Os andares do mais alto ao mais baixo, como num prédio. Com um andar só, a lista vem vazia. */
export function storeyRows(state: ClientState): StoreyRow[] {
  const { storeys } = state;
  if (!storeys) return [];
  // Quem está no andar à vista chega com a posição; os de outro, só com o nome do andar.
  const isIn = ({ pos, storeyId }: CombatantView, id: string) => (pos ? storeys.seen : storeyId) === id;
  const everyone = allCombatants(state);
  const acting = state.battle.combat.active ? currentGroup(state) : [];
  return storeys.list
    .map(({ id, name, entry, indoor }) => {
      const inside = everyone.filter((combatant) => isIn(combatant, id));
      return {
        id,
        name,
        seen: id === storeys.seen,
        entry: !!entry,
        indoor: !!indoor,
        characters: inside.filter(({ type, summonerId }) => type === "ally" && !summonerId),
        inside: inside.length,
        acting: acting.some((combatant) => isIn(combatant, id)),
      };
    })
    .reverse();
}

/** O andar de cima (`1`) ou de baixo (`-1`) do que está à vista. */
export function storeyBeside(state: ClientState, step: 1 | -1): string | undefined {
  const { list = [], seen } = state.storeys ?? {};
  return list[list.findIndex(({ id }) => id === seen) + step]?.id;
}

/** Os andares a que dá para levar estes, do mais alto ao mais baixo: vazio se algum está fora do mapa ou se não há outro andar. */
export function storeysToGo(state: ClientState, ids: readonly string[]): { id: string; name: string }[] {
  const { storeys } = state;
  const chosen = allCombatants(state).filter(({ id }) => ids.includes(id));
  if (!storeys || chosen.length === 0) return [];
  const homes = chosen.map(({ pos, storeyId }) => (pos ? storeys.seen : storeyId));
  if (homes.includes(undefined)) return [];
  return storeys.list.filter(({ id }) => homes.some((home) => home !== id)).reverse();
}

/** O nome do andar de quem está em outro que não o à vista; `undefined` para quem está aqui ou fora do mapa. */
export function storeyAway({ storeys }: ClientState, { pos, storeyId }: CombatantView): string | undefined {
  return pos ? undefined : storeys?.list.find(({ id }) => id === storeyId)?.name;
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

/** O desenho da escada acompanha o destino: a que leva para baixo desce. Encostar num piso alto já é subir. */
export function exitToward(exit: StairExit, up: boolean): StairExit {
  if (up) return exit === "down" ? "up" : exit;
  return "down";
}

/** O clima que o mapa desenha: num andar fechado, a chuva fica lá fora. Com um andar só, vale o que o mestre escolheu, como sempre. */
export function weatherInside({ storeys, battle }: ClientState): WeatherState {
  return storeys && battle.weather.indoor && battle.weather.kind ? { ...battle.weather, kind: null } : battle.weather;
}
