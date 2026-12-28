// Peso, preço e o resumo de um item, do catálogo ou da ficha, como texto (B-100). O `t` vem de fora: o i18n do client depende do navegador.
import type { CatalogLang, InventoryItem, ItemEntry, ItemPrice } from "@rpg/shared";
import type { MessageKey } from "./i18n/pt-BR";

type Translate = (key: MessageKey) => string;

/** Em lb nos três idiomas, como as distâncias em ft; três casas, porque um virote pesa 0,075. */
export const weightText = (weight: number, lang: CatalogLang): string => `${new Intl.NumberFormat(lang, { maximumFractionDigits: 3 }).format(weight)} lb`;

export const priceText = ({ amount, coin }: ItemPrice, lang: CatalogLang, t: Translate): string =>
  `${new Intl.NumberFormat(lang).format(amount)} ${t(`coin.${coin}`)}`;

/** O que a linha da lista mostra à direita: dano e tipo, CA ou, sem os dois, o preço. */
export function itemStat(entry: ItemEntry, lang: CatalogLang, t: Translate): string {
  if (entry.damage) return [entry.damage, entry.element && t(`element.${entry.element}`)].filter(Boolean).join(" · ");
  if (entry.ac) return `${t("form.ac")} ${entry.ac[lang]}`;
  return entry.price ? priceText(entry.price, lang, t) : "";
}

/** CA, peso e preço numa linha: "CA +2 · 6 lb · 10 PO". Só o que o item tem; sem nada, vazio. */
export const infoText = ({ ac, weight, price }: Pick<InventoryItem, "ac" | "weight" | "price">, lang: CatalogLang, t: Translate): string =>
  [ac && `${t("form.ac")} ${ac}`, weight !== undefined && weightText(weight, lang), price && priceText(price, lang, t)].filter(Boolean).join(" · ");

/** Ataque na comparação de fichas: "Machado +5 (1d8+3)". */
export function attackLabel({ name, bonus, damage }: Pick<InventoryItem, "name" | "bonus" | "damage">): string {
  const signed = bonus === undefined ? "" : bonus >= 0 ? `+${bonus}` : String(bonus);
  return [name, signed, damage && `(${damage})`].filter(Boolean).join(" ");
}

/** Item na comparação de fichas: "Escudo (CA +2)", "Poção de cura ×2". */
export const itemLabel = (item: Omit<InventoryItem, "id">, t: Translate): string =>
  [attackLabel(item), item.ac && `(${t("form.ac")} ${item.ac})`, item.qty !== 1 && `×${item.qty}`].filter(Boolean).join(" ");
