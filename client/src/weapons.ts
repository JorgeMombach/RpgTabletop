import { isHealingItem, type ActionPayloads, type Combatant, type InventoryItem, type SavedAttack } from "@rpg/shared";

/** Ataque na ficha: os salvos e as armas empunhadas do inventário (estas se tiram pelo item, não pelos ataques). */
export type SheetAttack = SavedAttack & { fromItem?: true };

/** Ataques de um combatente: os salvos à mão (e os do template) e, depois, as armas empunhadas. */
export function attacksOf(c: Pick<Combatant, "attacks" | "inventory">): SheetAttack[] {
  const wielded = (c.inventory ?? [])
    .filter((i) => i.wielded && (i.bonus !== undefined || i.damage))
    .map((i): SheetAttack => ({ id: i.id, name: i.name, bonus: i.bonus, damage: i.damage, ...(i.element && { element: i.element }), fromItem: true }));
  return [...(c.attacks ?? []), ...wielded];
}

/** Armas guardadas: só entram nos ataques depois de *Empunhar*. O que cura é usado, não empunhado. */
export const stowedWeapons = ({ inventory }: Pick<Combatant, "inventory">): InventoryItem[] =>
  (inventory ?? []).filter((item) => !item.wielded && item.qty > 0 && (item.bonus !== undefined || !!item.damage) && !isHealingItem(item));

/** Item regravado com outra quantidade (+ e − da ficha): reenvia todos os campos, senão a edição apaga o que faltar (o efeito, B-30). CA, peso e preço ficam sozinhos (B-100). */
export const itemWithQty = (c: Pick<Combatant, "id">, item: InventoryItem, qty: number): ActionPayloads["item:upsert"] => ({
  id: c.id,
  itemId: item.id,
  name: item.name,
  note: item.note,
  bonus: item.bonus,
  damage: item.damage,
  element: item.element,
  qty,
});
