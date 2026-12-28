// Peso, preço e o resumo de um item do catálogo como texto (B-100). O `t` vem de fora: o i18n do client depende do navegador.
import type { CatalogLang, ItemEntry, ItemPrice } from "@rpg/shared";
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
