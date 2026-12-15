import type { SavedAttack } from "@rpg/shared";

/** "1d20+5", "2d6-1", "1d20": quantidade, faces e o modificador (zero some). */
export function buildExpr(count: number, faces: number, mod: number): string {
  const m = mod === 0 ? "" : mod > 0 ? `+${mod}` : `${mod}`;
  return `${count}d${faces}${m}`;
}

/** O que escolher um ataque ou magia salvos rola de cara no painel Dados. */
export type QuickRoll = { kind: "attack"; expr: string } | { kind: "damage"; expr: string };

/**
 * Com acerto, o d20 com o bônus (o dano fica pronto embaixo). Sem acerto (B-42: magia de salvaguarda, truque
 * só com dano), o dano direto. Sem nenhum dos dois, nada.
 */
export function quickRollOf(item: Pick<SavedAttack, "bonus" | "damage">): QuickRoll | null {
  if (item.bonus !== undefined) return { kind: "attack", expr: buildExpr(1, 20, item.bonus) };
  const damage = item.damage?.trim();
  return damage ? { kind: "damage", expr: damage } : null;
}
