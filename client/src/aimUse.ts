import type { CombatantView } from "@rpg/shared";

/**
 * Para que cada alvo da mira já serviu (B-105). A mira vale para várias rolagens, e quem foi atacado continuava nela ao
 * trocar para a cura: o inimigo era curado junto. Sem DOM, para o teste do servidor importar.
 */
export type AimPurpose = "harm" | "heal";

type Kind = Pick<CombatantView, "id" | "type">;

/**
 * Os alvos que continuam na mira ao rolar com este fim. Sai quem só estava nela pelo contrário: o curado, no ataque; o
 * atacado, na cura, menos quem é do mesmo lado de quem rola (feriu sem querer e agora cura).
 */
export function aimKeptFor(purpose: AimPurpose, targets: Kind[], usedFor: ReadonlyMap<string, AimPurpose>, roller: Kind | undefined): string[] {
  // Sem ninguém escolhido, quem rola é o mestre: os aliados e NPCs são o lado que ele cura.
  const sameSide = ({ type }: Kind) => (roller ? type === roller.type : type !== "mob");
  return targets
    .filter((target) => {
      const used = usedFor.get(target.id);
      return used === undefined || used === purpose || (purpose === "heal" && sameSide(target));
    })
    .map(({ id }) => id);
}
