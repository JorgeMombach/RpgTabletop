// Linhas do editor de baú (docs/design/baus.md), sem tela nem rede: ler, juntar e gravar o loot.
import {
  COINS,
  isHealingItem,
  itemFromEntry,
  LIMITS,
  sameItemFields,
  type CatalogLang,
  type Coin,
  type Combatant,
  type InventoryItem,
  type ItemEntry,
  type ItemFields,
  type LootEntry,
  type LootInput,
} from "@rpg/shared";

/** Loot que é coisa, não moeda. */
export type ItemLoot = Exclude<LootInput, { kind: "coins" }>;

/** O que a linha leva sem mostrar em campo: volta igual ao salvar (B-100). */
export type KeptFields = Pick<InventoryItem, "source" | "element" | "ac" | "weight" | "price">;

/** Item ou arma no formulário: campos como digitados, sempre com o que o item é de verdade. */
export type ItemRow = {
  kind: "item" | "weapon";
  name: string;
  qty: string | number;
  note: string;
  bonus: string | number;
  damage: string;
  kept: KeptFields;
  /** Não identificado (B-100): o que os jogadores veem no lugar do nome. `null` = item comum. */
  appearance: string | null;
};
export type CoinsRow = { kind: "coins"; coins: Partial<Record<Coin, string | number>> };
export type LootRow = CoinsRow | ItemRow;

export const emptyRow = (kind: "item" | "weapon"): ItemRow => ({ kind, name: "", qty: 1, note: "", bonus: "", damage: "", kept: {}, appearance: null });

/** Poção de cura: tem dado, mas não é arma. */
export const isHealingRow = ({ kind, name, damage, kept }: ItemRow): boolean =>
  kind === "weapon" && isHealingItem({ name, damage: damage.trim(), element: kept.element });

function itemRowOf(loot: ItemLoot): ItemRow {
  if (loot.kind === "item" && loot.secret) {
    const { secret, qty, name } = loot;
    // No segredo não há tipo: arma é a que tem bônus ou dano, como na ficha.
    const isWeapon = secret.bonus !== undefined || !!secret.damage;
    return { ...itemRowOf({ kind: isWeapon ? "weapon" : "item", qty, ...secret }), appearance: name };
  }
  const { source, ac, weight, price } = loot;
  const { bonus, damage, element }: Pick<InventoryItem, "bonus" | "damage" | "element"> = loot.kind === "weapon" ? loot : {};
  return {
    kind: loot.kind,
    name: loot.name,
    qty: loot.qty,
    note: loot.note ?? "",
    bonus: bonus ?? "",
    damage: damage ?? "",
    // Só o que veio: campo indefinido faria o formulário parecer alterado.
    kept: {
      ...(source && { source }),
      ...(element && { element }),
      ...(ac && { ac }),
      ...(weight !== undefined && { weight }),
      ...(price && { price }),
    },
    appearance: null,
  };
}

export const toRows = (loot: readonly LootEntry[]): LootRow[] =>
  loot.map((entry) => (entry.kind === "coins" ? { kind: "coins", coins: { ...entry.coins } } : itemRowOf(entry)));

function realLootOf(row: ItemRow): ItemLoot {
  const { element, ...info } = row.kept;
  const note = row.note.trim();
  const common = { name: row.name.trim(), qty: Number(row.qty) || 0, ...(note && { note }), ...info };
  if (row.kind === "item") return { kind: "item", ...common };
  const damage = row.damage.trim();
  return { kind: "weapon", ...common, ...(row.bonus !== "" && { bonus: Number(row.bonus) }), ...(damage && { damage }), ...(element && { element }) };
}

function itemLootOf(row: ItemRow): ItemLoot {
  const real = realLootOf(row);
  if (row.appearance === null) return real;
  return { kind: "item", name: row.appearance.trim(), qty: real.qty, secret: fieldsOf(real) };
}

/** Não identificado, mas sem dizer o que os jogadores veem. */
export const lacksAppearance = (row: LootRow): boolean => row.kind !== "coins" && row.appearance !== null && !row.appearance.trim();

/** O que vai para o servidor (ele valida e recusa com aviso). */
export const fromRows = (rows: readonly LootRow[]): LootInput[] =>
  rows.map((row) =>
    row.kind === "coins"
      ? { kind: "coins", coins: Object.fromEntries(COINS.map((coin) => [coin, Number(row.coins[coin]) || 0] as const).filter(([, amount]) => amount > 0)) }
      : itemLootOf(row),
  );

function fieldsOf(loot: ItemLoot): ItemFields {
  const { kind: _kind, qty: _qty, ...fields } = loot;
  return fields;
}

/** A mesma regra da ficha: só soma o que é igual em tudo. */
function sameRow(row: ItemRow, loot: ItemLoot): boolean {
  const rowLoot = itemLootOf(row);
  return rowLoot.kind === loot.kind && sameItemFields(fieldsOf(rowLoot), fieldsOf(loot));
}

/**
 * Põe loot na lista (tabela sorteada, item do catálogo): moedas somam na linha de moedas, item igual em tudo soma a
 * quantidade. `left` = quantas coisas não couberam no baú.
 */
export function mergeLoot(rows: readonly LootRow[], loot: readonly LootInput[]): { rows: LootRow[]; left: number } {
  const merged = rows.map((row): LootRow => (row.kind === "coins" ? { ...row, coins: { ...row.coins } } : { ...row }));
  let left = 0;
  for (const entry of loot) {
    const isFull = merged.length >= LIMITS.loot;
    if (entry.kind === "coins") {
      let coinsRow = merged.find((row) => row.kind === "coins");
      if (!coinsRow) {
        if (isFull) {
          left++;
          continue;
        }
        coinsRow = { kind: "coins", coins: {} };
        merged.unshift(coinsRow);
      }
      for (const coin of COINS) {
        const amount = entry.coins[coin];
        if (amount) coinsRow.coins[coin] = Math.min((Number(coinsRow.coins[coin]) || 0) + amount, LIMITS.coins);
      }
      continue;
    }
    const same = merged.find((row): row is ItemRow => row.kind !== "coins" && sameRow(row, entry));
    if (same) same.qty = Math.min((Number(same.qty) || 0) + entry.qty, LIMITS.itemQty);
    else if (isFull) left++;
    else merged.push(itemRowOf(entry));
  }
  return { rows: merged, left };
}

/** Item do catálogo como loot: com dano é arma; sem dano (escudo, corda, zarabatana) é item, e o efeito sai junto. */
export function lootFromEntry(entry: ItemEntry, choice: { lang: CatalogLang; qty: number; damage: string }): ItemLoot {
  const { damage: _usual, element, ...copied } = itemFromEntry(entry, choice.lang);
  const damage = choice.damage.trim();
  if (!damage) return { kind: "item", qty: choice.qty, ...copied };
  return { kind: "weapon", qty: choice.qty, ...copied, damage, ...(element && { element }) };
}

/** Os ataques dos abatidos como armas do baú (B-84), os iguais somados numa linha só. */
export function weaponsOf(fallen: readonly Pick<Combatant, "attacks">[]): ItemRow[] {
  const weapons: ItemLoot[] = [];
  for (const { id: _id, ...attack } of fallen.flatMap((mob) => mob.attacks ?? [])) {
    const same = weapons.find((weapon) => sameItemFields(fieldsOf(weapon), attack));
    if (same) same.qty++;
    else weapons.push({ kind: "weapon", qty: 1, ...attack });
  }
  return weapons.map(itemRowOf);
}
