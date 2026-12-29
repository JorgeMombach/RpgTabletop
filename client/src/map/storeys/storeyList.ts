import type { ClientState, CombatantView, WeatherState } from "@rpg/shared";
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

/** O clima que o mapa desenha: num andar fechado, a chuva fica lá fora. Com um andar só, vale o que o mestre escolheu, como sempre. */
export function weatherInside({ storeys, battle }: ClientState): WeatherState {
  return storeys && battle.weather.indoor && battle.weather.kind ? { ...battle.weather, kind: null } : battle.weather;
}
