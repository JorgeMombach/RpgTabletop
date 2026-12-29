// Zonas com gatilho (B-93): perceber quem entrou. O app avisa o mestre e não faz mais nada (ADR-06).
import { randomUUID } from "node:crypto";
import { geometryOf, type Combatant, type GridPos, type TriggerZone, type Storey, type TriggerZoneView, type ZoneAlertView, type ZoneEntry } from "@rpg/shared";
import { byId } from "./combat";
import type { Store } from "./store";
import { homeOf, storeyWith } from "./storey";

/** Um token que andou: `path` são as casas, da saída à chegada (sem caminho, só as duas). */
export interface ZoneWalk {
  combatant: Combatant;
  path: GridPos[];
  /** Chegou de outro andar pela escada (B-88): estar na zona já é entrar. */
  arrived?: boolean;
}

const keyOf = (col: number, row: number) => `${col},${row}`;

/** Quem deste movimento entrou na zona. Já estar dentro na saída não conta; sair e voltar, sim. */
function entriesIn(zone: TriggerZone, walks: { walk: ZoneWalk; stepsAt: Map<string, number[]> }[]): ZoneEntry[] {
  return walks.flatMap(({ walk: { combatant, path, arrived }, stepsAt }) => {
    const inside = new Set<number>();
    for (let index = 0; index + 1 < zone.cells.length; index += 2)
      for (const step of stepsAt.get(keyOf(zone.cells[index], zone.cells[index + 1])) ?? []) inside.add(step);
    const entered = path.findIndex((_pos, step) => (step > 0 || arrived) && inside.has(step) && !inside.has(step - 1));
    if (entered < 0) return [];
    return [{ combatantId: combatant.id, entrance: path[entered], arrival: path[path.length - 1], stepsPast: path.length - 1 - entered }];
  });
}

/** Os aliados que andaram juntos: um cartão por zona em que alguém entrou, e a zona de uma vez só fica gasta. */
export function noteZoneEntries(store: Store, moves: ZoneWalk[]) {
  // Quem anda junto está no mesmo andar.
  const storey = moves.length > 0 ? homeOf(store, moves[0].combatant) : undefined;
  if (!storey) return;
  const armed = storey.zones.filter((zone) => !zone.spent);
  const allies = moves.filter(({ combatant, path, arrived }) => combatant.type === "ally" && (arrived || path.length > 1));
  if (armed.length === 0 || allies.length === 0) return;
  const geometry = geometryOf(storey.map.grid);
  // As casas que cada um ocupou em cada passo: percorrer a zona uma vez basta, por mais longo que seja o caminho.
  const walks = allies.map((walk) => {
    const stepsAt = new Map<string, number[]>();
    walk.path.forEach((pos, step) => {
      for (const { col, row } of geometry.footprint(pos, walk.combatant.size)) {
        const steps = stepsAt.get(keyOf(col, row));
        if (steps) steps.push(step);
        else stepsAt.set(keyOf(col, row), [step]);
      }
    });
    return { walk, stepsAt };
  });
  for (const zone of armed) {
    const entries = entriesIn(zone, walks);
    if (entries.length === 0) continue;
    const open = store.zoneAlerts.find((alert) => alert.zoneId === zone.id);
    if (open) {
      // Quem entrou de novo fica com a entrada mais nova.
      const again = new Set(entries.map(({ combatantId }) => combatantId));
      open.entries = [...open.entries.filter(({ combatantId }) => !again.has(combatantId)), ...entries];
    } else store.zoneAlerts.push({ id: randomUUID(), zoneId: zone.id, entries });
    if (!zone.always) zone.spent = true;
  }
}

/** Os cartões abertos, sem quem já saiu da batalha. O de outro andar leva a zona junto: ela não vem na lista do andar à vista. */
export function openZoneAlerts(store: Store, seen: Storey): ZoneAlertView[] {
  return store.zoneAlerts.flatMap((alert) => {
    const entries = alert.entries.filter(({ combatantId }) => byId(store, combatantId));
    if (entries.length === 0) return [];
    const storey = storeyWith(store, "zones", alert.zoneId);
    const zone = storey?.zones.find(({ id }) => id === alert.zoneId);
    if (!storey || !zone || storey === seen) return [{ ...alert, entries }];
    return [{ ...alert, entries, elsewhere: { storeyId: storey.id, storeyName: storey.name, zone: zoneView(zone) } }];
  });
}

export function zoneView({ show, ...zone }: TriggerZone): TriggerZoneView {
  if (!show) return zone;
  const { image, ...texts } = show;
  return { ...zone, show: { ...texts, ...(image !== undefined && { hasImage: true }) } };
}
