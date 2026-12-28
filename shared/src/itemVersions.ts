// Versões de um item mágico (B-100): "Arma +1, +2 ou +3" é um item só no catálogo, e a pessoa escolhe a arma e o bônus.
// A versão é calculada do item comum, aqui, para o servidor e a janela darem sempre o mesmo resultado.
import type { ItemEntry, Tr } from "./catalog";

export interface VersionChoice {
  /** `key` da variante ("2", "greater"). */
  variant?: string;
  /** Id do item comum ("srd:longsword"). */
  base?: string;
}
type FindCommon = (id: string) => ItemEntry | undefined;

/** "srd:weapon-plus/2/longsword" → "srd:weapon-plus". Item sem versão devolve o próprio id. */
export const groupIdOf = (id: string): string => id.split("/")[0];

const slugOf = (id: string): string => id.slice(id.indexOf(":") + 1);
/** Com uma base só, não há o que escolher. */
export const basesToChoose = ({ magic }: ItemEntry): string[] => (magic?.bases && magic.bases.length > 1 ? magic.bases : []);

/** O id que vai para a ficha: grupo, variante e base, só com o que se escolhe. */
export function versionId(entry: ItemEntry, { variant, base }: VersionChoice): string {
  return [entry.id, entry.magic?.variants && variant, basesToChoose(entry).length > 0 && base && slugOf(base)].filter(Boolean).join("/");
}

/** Lê o id de uma versão; escolha que falta, sobra ou não existe = `undefined`. */
export function choiceOf(entry: ItemEntry, id: string): VersionChoice | undefined {
  const [groupId, ...parts] = id.split("/");
  if (groupId !== entry.id) return undefined;
  const choice: VersionChoice = {};
  if (entry.magic?.variants) {
    const key = parts.shift();
    if (!entry.magic.variants.some((variant) => variant.key === key)) return undefined;
    choice.variant = key;
  }
  const bases = basesToChoose(entry);
  if (bases.length > 0) {
    const slug = parts.shift();
    choice.base = bases.find((base) => slugOf(base) === slug);
    if (!choice.base) return undefined;
  }
  return parts.length === 0 ? choice : undefined;
}

const mapTr = (text: Tr, change: (text: string, lang: keyof Tr) => string): Tr => ({
  "pt-BR": change(text["pt-BR"], "pt-BR"),
  en: change(text.en, "en"),
  es: change(text.es, "es"),
});

/** "1d8" → "1d8+2". */
const damagePlus = (damage: string, plus = 0): string => (plus ? `${damage}+${plus}` : damage);
/** O +N entra no primeiro número: "14 + DES (máx. 2)" → "15 + DES (máx. 2)", "+2" → "+3". */
const acPlus = (ac: Tr, plus = 0): Tr => mapTr(ac, (text) => text.replace(/\d+/, (base) => String(Number(base) + plus)));

/** O item pronto para copiar: nome, dano, CA e peso da versão escolhida. Sem escolha que valha, `undefined`. */
export function versionOf(entry: ItemEntry, choice: VersionChoice, findCommon: FindCommon): ItemEntry | undefined {
  const { magic } = entry;
  if (!magic) return entry;
  const { bases, variants, plus: ownPlus, lightArmor, ...facts } = magic;
  const variant = variants?.find(({ key }) => key === choice.variant);
  if (variants && !variant) return undefined;
  const baseId = bases?.length === 1 ? bases[0] : bases?.find((id) => id === choice.base);
  const base = baseId === undefined ? undefined : findCommon(baseId);
  if (bases && !base) return undefined;

  const plus = variant?.plus ?? ownPlus;
  const damage = variant?.damage ?? (base?.damage && damagePlus(base.damage, plus));
  const element = entry.element ?? base?.element;
  const weight = variant?.weight ?? entry.weight ?? base?.weight;
  const price = variant?.price ?? entry.price;
  const rarity = variant?.rarity ?? facts.rarity;

  let { name } = entry;
  if (variant && base) name = mapTr(base.name, (text, lang) => `${text} ${variant.name[lang]}`);
  else if (variant) ({ name } = variant);
  else if (base && basesToChoose(entry).length > 0) name = mapTr(entry.name, (text, lang) => `${text} (${base.name[lang]})`);

  return {
    id: versionId(entry, choice),
    name,
    kind: entry.kind,
    ...(damage && { damage, ...(element && { element }) }),
    ...(base?.ac && { ac: acPlus(base.ac, plus) }),
    ...(weight !== undefined && { weight }),
    ...(price && { price }),
    ...(base?.weapon && { weapon: { ...base.weapon, ...(base.weapon.versatile && { versatile: damagePlus(base.weapon.versatile, plus) }) } }),
    ...(base?.armor && { armor: lightArmor ? { category: base.armor.category } : base.armor }),
    magic: { ...facts, ...(rarity && { rarity }), ...(plus && { plus }) },
  };
}

/** Todas as versões de um item; o que não tem versão é a única. */
export function versionsOf(entry: ItemEntry, findCommon: FindCommon): ItemEntry[] {
  const variants = entry.magic?.variants?.map(({ key }) => key) ?? [undefined];
  const bases = basesToChoose(entry);
  return variants.flatMap((variant) =>
    (bases.length > 0 ? bases : [undefined]).flatMap((base) => versionOf(entry, { ...(variant && { variant }), ...(base && { base }) }, findCommon) ?? []),
  );
}
