import type { SavedAttack } from "@rpg/shared";

/** O ataque (ou a magia) que os campos do painel *Dados* mostram: o nome e o efeito dele vão junto na rolagem. */
export interface PickedAttack {
  name: string;
  bonus?: number;
  damage: string;
  element?: SavedAttack["element"];
  spell: boolean;
}

type SheetAttack = Pick<SavedAttack, "name" | "bonus" | "damage" | "element">;

const pickedOf = ({ name, bonus, damage, element }: SheetAttack): PickedAttack => ({ name, bonus, damage: damage ?? "", element, spell: false });

/**
 * O ataque que *Rolar ataque* usa (B-71): o botão grande ficava em +0 ao lado de um ataque +4 na ficha. Com os campos em
 * branco, o primeiro com acerto; com o bônus de um deles, esse. O já escolhido acompanha a ficha se ela mudar. O que a
 * pessoa digitou fica como está: `null`.
 */
export function attackAtHand(attacks: SheetAttack[], fields: { bonus: number; damage: string; picked: PickedAttack | null }): PickedAttack | null {
  const { bonus, damage, picked } = fields;
  const rollable = attacks.filter((attack) => attack.bonus !== undefined);
  if (picked) {
    if (picked.spell || picked.bonus !== bonus) return picked;
    const same = rollable.find(({ name }) => name === picked.name);
    if (!same) return rollable.length > 0 ? pickedOf(rollable[0]) : null;
    const unchanged = same.bonus === picked.bonus && (same.damage ?? "") === picked.damage && same.element === picked.element;
    return unchanged ? picked : pickedOf(same);
  }
  const typed = damage.trim();
  const match = rollable.find((attack) => attack.bonus === bonus && (typed === "" || typed === attack.damage));
  const first = match ?? (bonus === 0 && typed === "" ? rollable[0] : undefined);
  return first ? pickedOf(first) : null;
}

export interface AttackFields {
  attackMod: string | number;
  damage: string;
  quickName: PickedAttack | null;
}

/** Os campos de ataque de quem rola, com a ficha de agora. Nada a mudar: os mesmos. O dano só troca se era o do ataque. */
export function fieldsAtHand(attacks: SheetAttack[], fields: AttackFields): AttackFields {
  const { attackMod, damage, quickName } = fields;
  const picked = attackAtHand(attacks, { bonus: Number(attackMod) || 0, damage, picked: quickName });
  if (picked === quickName) return fields;
  const ownDamage = damage !== "" && damage === quickName?.damage;
  return { attackMod: picked?.bonus ?? 0, damage: ownDamage ? (picked?.damage ?? "") : damage, quickName: picked };
}
