// Gera, em server/src/catalog/, a lista e os textos dos itens (B-100): srd51-items.ts e srd51-item-details.ts (comuns),
// srd51-magic-items.ts e srd51-magic-item-details.ts (mágicos).
//
// Uso: node scripts/srd51/items.mjs <pasta com items.json e srd-magic-items.json> [--rascunho]
// Fontes (SRD 5.1 sob CC BY 4.0):
// - items.json: https://api.open5e.com/v2/items/?document__key=srd-2014&limit=1000
// - srd-magic-items.json: "10 magic items.json" de https://github.com/BTMorton/dnd-5e-srd (pasta json)
//
// Comuns: nomes em item-names.mjs, correções em item-source.mjs, textos em items/lote-*.mjs. Mágicos: magic-names.mjs,
// magic-source.mjs e items/magic-*.mjs. Sai com erro se faltar nome, texto ou vocabulário (nada vai em inglês sem
// querer); com --rascunho, só avisa os mágicos que ainda não têm texto, e eles saem sem.
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { ITEM_NAMES } from "./item-names.mjs";
import { MAGIC_NAMES } from "./magic-names.mjs";
import { magicItems } from "./magic-source.mjs";
import { DROPPED, englishItemText, EXTRA_ITEMS, FIXED_ITEMS, GROUP_OF, ITEM_DAMAGE, KEY_FIXES, NAME_ONLY, PRICE_FIXES, WEIGHT_FIXES } from "./item-source.mjs";

const [dir, option] = process.argv.slice(2);
const isDraft = option === "--rascunho";
if (!dir) {
  console.error("Uso: node scripts/srd51/items.mjs <pasta com items.json e srd-magic-items.json> [--rascunho]");
  process.exit(1);
}
const source = JSON.parse(readFileSync(join(dir, "items.json"), "utf8")).results;

const textsDir = new URL("./items/", import.meta.url);
const texts = {};
const magicTexts = {};
for (const file of readdirSync(textsDir)
  .filter((name) => name.endsWith(".mjs"))
  .sort()) {
  Object.assign(file.startsWith("magic-") ? magicTexts : texts, (await import(new URL(file, textsDir).href)).default);
}

const KINDS = {
  weapon: "weapon",
  armor: "armor",
  shield: "armor",
  tools: "tool",
  poison: "poison",
  "land-vehicle": "vehicle",
  "waterborne-vehicle": "vehicle",
  "trade-good": "trade",
  "adventuring-gear": "gear",
  ammunition: "gear",
  ring: "gear",
  rod: "gear",
  staff: "gear",
  wand: "gear",
};
const DAMAGE_TYPES = { slashing: "corte", piercing: "perfuracao", bludgeoning: "impacto" };
const PROPERTIES = {
  Ammunition: "ammunition",
  Finesse: "finesse",
  Heavy: "heavy",
  Light: "light",
  Loading: "loading",
  Reach: "reach",
  Special: "special",
  Thrown: "thrown",
  "Two-Handed": "twoHanded",
  Versatile: "versatile",
};

const tr = (pt, en, es) => ({ "pt-BR": pt, en, es });
const missing = [];
const need = (value, what) => {
  if (value === undefined) missing.push(what);
  return value;
};

/** Preço na maior moeda que dá número inteiro (5 cp, 2 sp, 50 gp). */
function priceOf(copper) {
  if (copper % 100 === 0) return { amount: copper / 100, coin: "gp" };
  if (copper % 10 === 0) return { amount: copper / 10, coin: "sp" };
  return { amount: copper, coin: "cp" };
}

function weaponOf(key, { is_martial, properties }) {
  const names = properties.map(({ property }) => need(PROPERTIES[property.name.replace(/ \(.*\)$/, "")], `propriedade ${property.name}`));
  const detailOf = (name) => properties.find(({ property }) => property.name === name)?.detail;
  const [, near, far] = /(\d+)\/(\d+)/.exec(detailOf("Ammunition") ?? detailOf("Thrown") ?? "") ?? [];
  if ((names.includes("ammunition") || names.includes("thrown")) && !near) missing.push(`alcance ${key}`);
  return {
    ...(is_martial && { martial: true }),
    properties: names.sort(),
    ...(near && { range: [Number(near), Number(far)] }),
    ...(names.includes("versatile") && { versatile: need(detailOf("Versatile"), `duas mãos ${key}`) }),
  };
}

function acOf({ ac_base, ac_add_dexmod, ac_cap_dexmod }) {
  if (!ac_add_dexmod) return tr(`${ac_base}`, `${ac_base}`, `${ac_base}`);
  const limit = (word) => (ac_cap_dexmod === null ? "" : ` (${word} ${ac_cap_dexmod})`);
  return tr(`${ac_base} + DES${limit("máx.")}`, `${ac_base} + Dex${limit("max")}`, `${ac_base} + DES${limit("máx.")}`);
}

/** O que o tipo do item acrescenta: dano da arma, CA da armadura, dano dos frascos. */
function numbersOf(key, { category, weapon, armor }) {
  if (category.key === "shield") return { ac: tr("+2", "+2", "+2"), armor: { category: "shield" } };
  if (category.key === "armor") {
    const { strength_score_required: strength, grants_stealth_disadvantage: stealth } = armor;
    return { ac: acOf(armor), armor: { category: armor.category, ...(strength && { strength }), ...(stealth && { stealth: true }) } };
  }
  // O cajado (foco arcano) vem na fonte com os números do bordão: só a categoria manda.
  if (category.key === "weapon") {
    // Só dado se rola: a zarabatana (1) e a rede (0) ficam sem.
    const rolled = /d/.test(weapon.damage_dice);
    const element = need(DAMAGE_TYPES[weapon.damage_type.key], `tipo de dano ${key}`);
    return { ...(rolled && { damage: weapon.damage_dice, element }), weapon: weaponOf(key, weapon) };
  }
  const [damage, element] = ITEM_DAMAGE[key] ?? [];
  return damage ? { damage, element } : {};
}

const fromSource = source
  .map((item) => ({ ...item, key: item.key.replace(/^srd_/, "") }))
  .filter(({ key }) => !DROPPED.includes(key))
  .map((item) => {
    const key = KEY_FIXES[item.key] ?? item.key;
    const weight = key in WEIGHT_FIXES ? WEIGHT_FIXES[key] : Number(item.weight);
    return {
      key,
      sourceName: item.name,
      kind: need(KINDS[item.category.key], `categoria ${item.category.key}`),
      copper: PRICE_FIXES[key] ?? Math.round(Number(item.cost) * 100),
      weight,
      numbers: numbersOf(key, item),
      raw: item.desc,
    };
  });
const extra = EXTRA_ITEMS.map(({ key, copper, weight }) => ({ key, kind: "gear", copper, weight, numbers: {}, raw: "" }));

/** Tradução do texto: a do grupo, ou a do item; no veneno, a dele e a do modo de uso ("@ingested"). */
function translationOf(key, english) {
  const group = GROUP_OF[key];
  if (group) return need(texts[group], `texto ${group}`);
  const own = need(texts[key], `texto ${key}`);
  const [, use] = /\n\n\*\*(Ingested|Inhaled|Contact|Injury)\.\*\*/.exec(english) ?? [];
  if (!own || !use) return own;
  const shared = need(texts[`@${use.toLowerCase()}`], `texto @${use.toLowerCase()}`);
  return shared && own.map((text, index) => `${text}\n\n${shared[index]}`);
}

const entries = [];
const details = {};
const keys = new Set();
for (const { key, sourceName, kind, copper, weight, numbers, raw } of [...fromSource, ...extra]) {
  if (keys.has(key)) missing.push(`item repetido ${key}`);
  keys.add(key);
  const [pt, es, en = sourceName] = need(ITEM_NAMES[key], `nome ${key}`) ?? [];
  need(en, `nome em inglês ${key}`);
  entries.push({ id: `srd:${key}`, name: tr(pt, en, es), kind, ...numbers, ...(weight && { weight }), price: priceOf(copper) });
  if (NAME_ONLY.has(key)) {
    if (texts[key]) missing.push(`texto sobrando ${key}`);
    continue;
  }
  const english = englishItemText(key, raw);
  if (!english) missing.push(`texto em inglês ${key}`);
  const [textPt, textEs] = translationOf(key, english) ?? [];
  details[`srd:${key}`] = { text: tr(textPt, english, textEs) };
}
const known = [...Object.keys(ITEM_NAMES), ...Object.keys(texts).filter((key) => !key.startsWith("@")), ...FIXED_ITEMS];
for (const key of known) if (!keys.has(key)) missing.push(`item que a fonte não tem: ${key}`);

const weaponKeys = entries.filter((entry) => entry.weapon).map(({ id }) => id.replace("srd:", ""));
const magicSource = magicItems(JSON.parse(readFileSync(join(dir, "srd-magic-items.json"), "utf8")), weaponKeys);
const commonIds = new Set(entries.map(({ id }) => id));
const magicEntries = [];
const magicDetails = {};
const withoutText = [];
for (const { key, sourceName, text: english, attunedBy, facts } of magicSource) {
  if (keys.has(key)) missing.push(`item repetido ${key}`);
  for (const base of facts.magic.bases ?? []) if (!commonIds.has(base)) missing.push(`base ${base} de ${key}`);
  const [pt, es] = need(MAGIC_NAMES[key], `nome ${key}`) ?? [];
  magicEntries.push({ id: `srd:${key}`, name: tr(pt, sourceName, es), kind: "magic", ...facts });
  if (/\btables?\b/.test(english)) missing.push(`texto em inglês fala de tabela: ${key}`);
  const [textPt, textEs] = magicTexts[key] ?? [];
  if (!textPt || !textEs) withoutText.push(key);
  magicDetails[`srd:${key}`] = { ...(textPt && textEs && { text: tr(textPt, english, textEs) }), ...(attunedBy && { attunement: attunedBy }) };
}
const magicKeys = new Set(magicSource.map(({ key }) => key));
for (const key of [...Object.keys(MAGIC_NAMES), ...Object.keys(magicTexts)]) if (!magicKeys.has(key)) missing.push(`item mágico que a fonte não tem: ${key}`);
if (withoutText.length > 0 && isDraft) console.warn(`${withoutText.length} itens mágicos sem texto: ${withoutText.join(" ")}`);
else missing.push(...withoutText.map((key) => `texto ${key}`));

if (missing.length) {
  console.error(`Faltam:\n${[...new Set(missing)].join("\n")}`);
  process.exit(1);
}

const header = `// GERADO por scripts/srd51/items.mjs: não edite à mão (mude os arquivos de scripts/srd51/).
// System Reference Document 5.1 (Wizards of the Coast LLC), CC BY 4.0. Dados extraídos da Open5e.
`;
const write = (name, content) => {
  writeFileSync(new URL(`../../server/src/catalog/${name}`, import.meta.url), header + content);
  console.log(`${name}: ${Math.round(content.length / 1024)} KB`);
};
write("srd51-items.ts", `import type { ItemEntry } from "@rpg/shared";\n\nexport const SRD51_ITEMS: ItemEntry[] = ${JSON.stringify(entries)};\n`);
write(
  "srd51-item-details.ts",
  `import type { ItemDetails } from "@rpg/shared";\n\nexport const SRD51_ITEM_DETAILS: Record<string, ItemDetails> = ${JSON.stringify(details)};\n`,
);
write(
  "srd51-magic-items.ts",
  `import type { ItemEntry } from "@rpg/shared";\n\nexport const SRD51_MAGIC_ITEMS: ItemEntry[] = ${JSON.stringify(magicEntries)};\n`,
);
write(
  "srd51-magic-item-details.ts",
  `import type { ItemDetails } from "@rpg/shared";\n\nexport const SRD51_MAGIC_ITEM_DETAILS: Record<string, ItemDetails> = ${JSON.stringify(magicDetails)};\n`,
);
console.log(`${magicEntries.length} itens mágicos, ${magicEntries.length - withoutText.length} com texto`);
console.log(`${entries.length} itens, ${Object.keys(details).length} com texto`);
