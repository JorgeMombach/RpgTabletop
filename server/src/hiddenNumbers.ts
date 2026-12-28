import { NAME_MAX_LENGTH, type Combatant } from "@rpg/shared";
import type { Store } from "./store";

/** "Bandido 2" → a base, a família (a base sem diferenciar maiúsculas) e o número; nome sem número no fim: nada. */
function numbered(combatant: Combatant) {
  const match = /^(.*\S)\s+(\d+)$/.exec(combatant.name);
  return match ? { combatant, base: match[1], family: match[1].toLocaleLowerCase("pt-BR"), number: Number(match[2]) } : undefined;
}

/**
 * Ocultos no fim da numeração (B-97): com Bandido 1 e 3 à vista, o salto entregava o 2. Entre os mobs e NPCs da cena de
 * mesmo nome, troca os números que já existem: primeiro `movable` (os visíveis que podem mudar), depois os ocultos. Os
 * outros visíveis não mudam, nem o oculto que os jogadores já conheciam (`keepNumber`).
 */
export function putHiddenLast(store: Store, movable: readonly Combatant[]) {
  const { mobs, npcs } = store.game.battle;
  const creatures = [...mobs, ...npcs].flatMap((combatant) => numbered(combatant) ?? []);
  const movableIds = new Set(movable.map(({ id }) => id));
  for (const family of new Set(movable.map((combatant) => numbered(combatant)?.family))) {
    const members = creatures.filter((creature) => creature.family === family).sort((first, second) => first.number - second.number);
    const shown = members.filter(({ combatant }) => !combatant.hidden && movableIds.has(combatant.id));
    const hidden = members.filter(({ combatant }) => combatant.hidden && !combatant.keepNumber);
    const numbers = [...shown, ...hidden].map(({ number }) => number).sort((first, second) => first - second);
    [...shown, ...hidden].forEach(({ combatant, base }, index) => {
      const suffix = ` ${numbers[index]}`;
      combatant.name = base.slice(0, NAME_MAX_LENGTH - suffix.length).trimEnd() + suffix;
    });
  }
}
