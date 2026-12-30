import type { ClientState, CombatantView } from "@rpg/shared";

const isDark = ({ battle }: ClientState) => !!battle.weather.indoor;

/**
 * O personagem do jogador que acabou de ficar num lugar fechado sem luz nenhuma (B-105): sem tocha, visão no escuro,
 * tocha acesa no mapa ou na mão de um colega no andar. A tela fica quase preta, e nada dizia por quê. Um por vez.
 */
export function darkNews(previous: ClientState, state: ClientState): CombatantView | undefined {
  if (state.self.role !== "player" || !isDark(state) || isDark(previous)) return undefined;
  if (state.battle.torches.some(({ out }) => !out)) return undefined;
  const mine = state.allies.filter(({ ownerId, pos }) => ownerId === state.self.id && pos);
  // Já se enxerga alguma coisa: a tela não está preta.
  if (mine.some(({ darkvision }) => darkvision) || state.allies.some(({ torch, pos }) => torch && pos)) return undefined;
  return mine.find(({ summonerId }) => !summonerId) ?? mine[0];
}
