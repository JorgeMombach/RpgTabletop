// Peso, preço e o resumo de um item, do catálogo ou da ficha, como texto (B-100). O `t` vem de fora: o i18n do client depende do navegador.
import { isHealingItem, RARITIES, type CatalogLang, type InventoryItem, type ItemEntry, type ItemPrice } from "@rpg/shared";
import type { MessageKey } from "./i18n/pt-BR";

type Translate = (key: MessageKey, params?: Record<string, string | number>) => string;

/** Em lb nos três idiomas, como as distâncias em ft; três casas, porque um virote pesa 0,075. */
export const weightText = (weight: number, lang: CatalogLang): string => `${new Intl.NumberFormat(lang, { maximumFractionDigits: 3 }).format(weight)} lb`;

export const priceText = ({ amount, coin }: ItemPrice, lang: CatalogLang, t: Translate): string =>
  `${new Intl.NumberFormat(lang).format(amount)} ${t(`coin.${coin}`)}`;

/** "Raro" ou, quando depende da versão, "Incomum a muito raro". Item comum: vazio. */
export function rarityText({ magic }: ItemEntry, t: Translate): string {
  if (!magic) return "";
  if (magic.rarity) return t(`items.rarity.${magic.rarity}`);
  const found = RARITIES.filter((rarity) => magic.variants?.some((variant) => variant.rarity === rarity));
  const [lowest, highest] = [found[0], found.at(-1)];
  if (!lowest || !highest) return "";
  if (lowest === highest) return t(`items.rarity.${lowest}`);
  return t("items.rarityRange", { min: t(`items.rarity.${lowest}`), max: t(`items.rarity.${highest}`).toLowerCase() });
}

/** Nome do campo do dado: *Cura* na poção, *Dano* no resto. */
export const damageKey = (item: Pick<InventoryItem, "name" | "damage" | "element">): MessageKey => (isHealingItem(item) ? "magic.heal" : "magic.damage");

/** O que a linha da lista mostra à direita: a raridade do mágico; no comum, dano e tipo, CA ou, sem os dois, o preço. */
export function itemStat(entry: ItemEntry, lang: CatalogLang, t: Translate): string {
  if (entry.magic) return rarityText(entry, t);
  if (entry.damage) return [entry.damage, entry.element && t(`element.${entry.element}`)].filter(Boolean).join(" · ");
  if (entry.ac) return `${t("form.ac")} ${entry.ac[lang]}`;
  return entry.price ? priceText(entry.price, lang, t) : "";
}

/** CA, peso e preço numa linha: "CA +2 · 6 lb · 10 PO". Só o que o item tem; sem nada, vazio. */
export const infoText = ({ ac, weight, price }: Pick<InventoryItem, "ac" | "weight" | "price">, lang: CatalogLang, t: Translate): string =>
  [ac && `${t("form.ac")} ${ac}`, weight !== undefined && weightText(weight, lang), price && priceText(price, lang, t)].filter(Boolean).join(" · ");

const signedBonus = (bonus: number): string => (bonus >= 0 ? `+${bonus}` : String(bonus));

/** Linha de detalhe do item: "+5 · 1d8+3 · CA +2 · nota". Peso e preço ficam no formulário, para a linha não encher. */
export const detailText = ({ bonus, damage, ac, note }: Pick<InventoryItem, "bonus" | "damage" | "ac" | "note">, t: Translate): string =>
  [bonus !== undefined && signedBonus(bonus), damage, ac && `${t("form.ac")} ${ac}`, note].filter(Boolean).join(" · ");

/** Ataque na comparação de fichas: "Machado +5 (1d8+3)". */
export function attackLabel({ name, bonus, damage }: Pick<InventoryItem, "name" | "bonus" | "damage">): string {
  return [name, bonus !== undefined && signedBonus(bonus), damage && `(${damage})`].filter(Boolean).join(" ");
}

/** Item na comparação de fichas: "Escudo (CA +2)", "Poção de cura ×2"; para o mestre, o não identificado diz o que é. */
export const itemLabel = (item: Omit<InventoryItem, "id">, t: Translate): string =>
  [
    attackLabel(item),
    item.ac && `(${t("form.ac")} ${item.ac})`,
    item.qty !== 1 && `×${item.qty}`,
    item.secret && `(${t("items.realShort", { item: item.secret.name })})`,
  ]
    .filter(Boolean)
    .join(" ");
