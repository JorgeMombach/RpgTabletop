// O que a Open5e traz errado, repetido ou pela metade nos itens comuns (B-100), corrigido pelo SRD 5.1.

/** Fora do catálogo: o ácido repetido (fica o frasco) e as moedas, que a ficha já tem. */
export const DROPPED = ["acid", "copper-piece", "silver-piece", "electrum-piece", "gold-piece", "platinum-piece"];

/** Chave com erro de digitação na fonte. */
export const KEY_FIXES = { "essense-of-ether": "essence-of-ether" };

/** Peso certo, em lb; `null` = o SRD não dá peso (animais e tecido por metro). Balas de funda: o saco de 20. */
export const WEIGHT_FIXES = {
  rod: 2,
  "sling-bullets": 1.5,
  chicken: null,
  cow: null,
  goat: null,
  ox: null,
  pig: null,
  sheep: null,
  canvas: null,
  "cotton-cloth": null,
  linen: null,
  silk: null,
};

/** Preço certo, em cobre: 20 balas de funda por 4 cp (uma só custaria menos que a menor moeda). */
export const PRICE_FIXES = { "sling-bullets": 4 };

/** Dano que se rola fora das armas (na fonte, só no texto). Veneno fica no texto: depende do teste de resistência. */
export const ITEM_DAMAGE = {
  "acid-vial": ["2d6", "acido"],
  "alchemists-fire-flask": ["1d4", "fogo"],
  "holy-water-flask": ["2d6", "radiante"],
  "hunting-trap": ["1d4", "perfuracao"],
};

/** Itens do SRD que a Open5e não tem: preço em cobre, peso em lb. */
export const EXTRA_ITEMS = [
  ["burglars-pack", 1600],
  ["diplomats-pack", 3900],
  ["dungeoneers-pack", 1200],
  ["entertainers-pack", 4000],
  ["explorers-pack", 1000],
  ["priests-pack", 1900],
  ["scholars-pack", 4000],
  ["bit-and-bridle", 200, 1],
  ["animal-feed-1-day", 5, 10],
  ["saddle-exotic", 6000, 50],
  ["saddle-military", 2000, 30],
  ["saddle-pack", 500, 15],
  ["saddle-riding", 1000, 25],
  ["saddlebags", 400, 8],
].map(([key, copper, weight]) => ({ key, copper, weight }));

const words = (text) => text.trim().split(/\s+/);

/** Sem texto: a fonte só repete o nome ("A dagger.") ou diz o óbvio ("For cleaning."). */
export const NAME_ONLY = new Set(
  words(`
    abacus arrow-bow bedroll bell blanket blowgun-needles chalk-1-piece clothes-common clothes-costume clothes-fine clothes-travelers
    crossbow-bolt grappling-hook hammer hammer-sledge hourglass ink-1-ounce-bottle ink-pen ladder-10-foot mirror-steel
    paper-one-sheet parchment-one-sheet perfume-vial pick-miners piton pole-10-foot robes sealing-wax shovel signal-whistle signet-ring
    soap spike-iron whetstone
    battleaxe club crossbow-hand crossbow-heavy crossbow-light dagger dart flail glaive greataxe greatclub greatsword halberd handaxe
    javelin light-hammer longbow longsword mace maul morningstar pike quarterstaff rapier scimitar shortbow shortsword sickle sling spear
    trident war-pick warhammer whip
    chicken cow goat ox pig sheep
    bit-and-bridle animal-feed-1-day saddle-pack saddle-riding saddlebags
  `),
);

/** Texto igual para vários itens: traduzido uma vez só, com o nome do grupo. */
const GROUPS = {
  "@artisan": `alchemists-supplies brewers-supplies calligraphers-supplies carpenters-tools cartographers-tools cobblers-tools cooks-utensils
    glassblowers-tools jewelers-tools leatherworkers-tools masons-tools painters-supplies potters-tools smiths-tools tinkers-tools
    weavers-tools woodcarvers-tools`,
  "@instrument": "bagpipes drum dulcimer flute horn lute lyre pan-flute shawm viol",
  "@gaming": "dice-set playing-card-set",
  "@holy": "amulet emblem reliquary",
  "@arcane": "crystal orb rod staff wand",
  "@druidic": "sprig-of-mistletoe totem wooden-staff yew-wand",
  "@pound": "cinnamon cloves copper flour ginger gold iron pepper platinum saffron salt silver wheat",
  "@yard": "canvas cotton-cloth linen silk",
  "@drawn": "carriage cart chariot sled wagon",
  "@rope": "rope-hempen-50-feet rope-silk-50-feet",
};
export const GROUP_OF = Object.fromEntries(Object.entries(GROUPS).flatMap(([group, keys]) => words(keys).map((key) => [key, group])));

/** Texto em inglês escrito aqui, no lugar do da fonte. */
const ENGLISH = {
  "@artisan": `These special tools include the items needed to pursue a craft or trade.

Proficiency with a set of artisan's tools lets you add your proficiency bonus to any ability checks you make using the tools in your craft. Each type of artisan's tools requires a separate proficiency.`,
  "@instrument":
    "If you have proficiency with a given musical instrument, you can add your proficiency bonus to any ability checks you make to play music with the instrument. A bard can use a musical instrument as a spellcasting focus. Each type of musical instrument requires a separate proficiency.",
  "@gaming":
    "If you are proficient with a gaming set, you can add your proficiency bonus to ability checks you make to play a game with that set. Each type of gaming set requires a separate proficiency.",
  "@holy": "Can be used as a holy symbol.",
  "@arcane": "Can be used as an arcane focus.",
  "@druidic": "Can be used as a druidic focus.",
  "@pound": "Price for 1 pound.",
  "@yard": "Price for 1 square yard.",
  "@drawn": "Drawn vehicle.",
  blowgun: "Deals 1 piercing damage on a hit, without rolling dice.",
  "sling-bullets": "Price and weight for a bag of 20.",
  waterskin: "Capacity: 4 pints of liquid. The weight is for a full waterskin.",
  quiver: "A quiver can hold up to 20 arrows.",
  tent: "A simple and portable canvas shelter, a tent sleeps two.",
  galley: "Speed: 4 mph.",
  keelboat: "Speed: 1 mph.",
  longship: "Speed: 3 mph.",
  rowboat: "Speed: 1.5 mph.",
  "sailing-ship": "Speed: 2 mph.",
  warship: "Speed: 2.5 mph.",
  "saddle-exotic": "Required for riding any aquatic or flying mount.",
  "saddle-military": "Braces the rider, granting advantage on any check made to remain mounted.",
  "burglars-pack": `* 1 backpack
* 1 bag of 1,000 ball bearings
* 10 feet of string
* 1 bell
* 5 candles
* 1 crowbar
* 1 hammer
* 10 pitons
* 1 hooded lantern
* 2 flasks of oil
* 5 days of rations
* 1 tinderbox
* 1 waterskin
* 50 feet of hempen rope`,
  "diplomats-pack": `* 1 chest
* 2 cases for maps and scrolls
* 1 set of fine clothes
* 1 bottle of ink
* 1 ink pen
* 1 lamp
* 2 flasks of oil
* 5 sheets of paper
* 1 vial of perfume
* Sealing wax
* Soap`,
  "dungeoneers-pack": `* 1 backpack
* 1 crowbar
* 1 hammer
* 10 pitons
* 10 torches
* 1 tinderbox
* 10 days of rations
* 1 waterskin
* 50 feet of hempen rope`,
  "entertainers-pack": `* 1 backpack
* 1 bedroll
* 2 costumes
* 5 candles
* 5 days of rations
* 1 waterskin
* 1 disguise kit`,
  "explorers-pack": `* 1 backpack
* 1 bedroll
* 1 mess kit
* 1 tinderbox
* 10 torches
* 10 days of rations
* 1 waterskin
* 50 feet of hempen rope`,
  "priests-pack": `* 1 backpack
* 1 blanket
* 10 candles
* 1 tinderbox
* 1 alms box
* 2 blocks of incense
* 1 censer
* Vestments
* 2 days of rations
* 1 waterskin`,
  "scholars-pack": `* 1 backpack
* 1 book of lore
* 1 bottle of ink
* 1 ink pen
* 10 sheets of parchment
* 1 little bag of sand
* 1 small knife`,
};

/** Trocas no texto da fonte: [trecho, trecho certo]. */
const TEXT_FIXES = {
  book: [["A book of spells is a spellbook (described later in this section).", "A book of spells is a spellbook."]],
  pouch: [[" (described earlier in this section).\nCapacity", ".\n\nCapacity"]],
  "holy-water-flask": [["impact.In", "impact. In"]],
  lance: [["A lance.\n\n", ""]],
  net: [["A net.\n\n", ""]],
  "assassins-blood": [["You may decide", "The GM may decide"]],
  "midnight-tears": [["You may decide", "The GM may decide"]],
  "pale-tincture": [["You may decide", "The GM may decide"]],
  torpor: [["You may decide", "The GM may decide"]],
  "truth-serum": [["You may decide", "The GM may decide"]],
};

/** Texto em inglês pronto para mostrar. Sai com erro se um trecho a corrigir não está mais na fonte. */
export function englishItemText(key, raw) {
  const written = ENGLISH[GROUP_OF[key]] ?? ENGLISH[key];
  if (written) return written;
  let text = raw.replace(/\r/g, "").trim();
  for (const [wrong, right] of TEXT_FIXES[key] ?? []) {
    if (!text.includes(wrong)) throw new Error(`Correção sem trecho na fonte: ${key} ${wrong}`);
    text = text.replace(wrong, right);
  }
  return text
    .replace(/’/g, "'")
    .replace(/\*\*_(.+?)_\*\*/g, "**$1**")
    .replace(/^An? [a-z ]+\. (?=Capacity:)/, "")
    .split("\n")
    .map((line) => line.trim())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n");
}

/** Toda chave citada aqui, para o gerador acusar a que não existe. */
export const FIXED_ITEMS = [
  ...Object.keys(WEIGHT_FIXES),
  ...Object.keys(PRICE_FIXES),
  ...Object.keys(ITEM_DAMAGE),
  ...NAME_ONLY,
  ...Object.keys(GROUP_OF),
  ...Object.keys(ENGLISH).filter((key) => !key.startsWith("@")),
  ...Object.keys(TEXT_FIXES),
];
