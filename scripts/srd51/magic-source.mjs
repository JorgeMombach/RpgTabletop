// Itens mágicos do SRD 5.1 (B-100, fase 4), um por título do livro: tipo, raridade, armas e armaduras de base, versões e
// texto em inglês. A Open5e não serve aqui: faltam itens (Armadura +N, Escudo +N, Munição +N…), há bases erradas e textos
// cortados. A fonte é uma transcrição do próprio documento; o pouco que ela perdeu está corrigido neste arquivo.

/** Chave dos títulos que não viram slug direto. */
const KEYS = {
  "Weapon, +1, +2, or +3": "weapon-plus",
  "Armor, +1, +2, or +3": "armor-plus",
  "Shield, +1, +2, or +3": "shield-plus",
  "Ammunition, +1, +2, or +3": "ammunition-plus",
  "Wand of the War Mage, +1, +2, or +3": "wand-of-the-war-mage",
  "Stone of Good Luck (Luckstone)": "stone-of-good-luck",
};
const keyOf = (title) =>
  KEYS[title] ??
  title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

const TYPES = {
  Weapon: "weapon",
  Armor: "armor",
  Potion: "potion",
  Ring: "ring",
  Rod: "rod",
  Scroll: "scroll",
  Staff: "staff",
  Wand: "wand",
  "Wondrous item": "wondrous",
};
const RARITIES = { common: "common", uncommon: "uncommon", rare: "rare", "very rare": "veryRare", legendary: "legendary", artifact: "artifact" };

const ids = (keys) => keys.trim().split(/\s+/);
const LIGHT_ARMOR = "padded-armor leather-armor studded-leather-armor";
const MEDIUM_ARMOR = "chain-shirt scale-mail breastplate half-plate";
const HEAVY_ARMOR = "ring-mail chain-mail splint-armor plate-armor";
/** O que vem entre parênteses depois de "Weapon" e "Armor". `null` = todas as armas, que o gerador lista. */
const BASES = {
  any: null,
  "any sword": ids("greatsword longsword rapier scimitar shortsword"),
  "any sword that deals slashing damage": ids("greatsword longsword scimitar"),
  "any axe": ids("battleaxe greataxe handaxe"),
  "any axe or sword": ids("battleaxe greataxe handaxe greatsword longsword rapier scimitar shortsword"),
  "any ammunition": ids("arrow-bow crossbow-bolt sling-bullets blowgun-needles"),
  arrow: ["arrow-bow"],
  dagger: ["dagger"],
  javelin: ["javelin"],
  longbow: ["longbow"],
  longsword: ["longsword"],
  mace: ["mace"],
  maul: ["maul"],
  scimitar: ["scimitar"],
  trident: ["trident"],
  warhammer: ["warhammer"],
  "light, medium, or heavy": ids(`${LIGHT_ARMOR} hide-armor ${MEDIUM_ARMOR} ${HEAVY_ARMOR}`),
  "medium or heavy, but not hide": ids(`${MEDIUM_ARMOR} ${HEAVY_ARMOR}`),
  "chain shirt": ["chain-shirt"],
  plate: ["plate-armor"],
  "scale mail": ["scale-mail"],
  shield: ["shield"],
  "studded leather": ["studded-leather-armor"],
};

/** Quem pode se sintonizar, quando não é qualquer um: [português, espanhol]. */
const ATTUNEMENT = {
  "by a dwarf": ["por um anão", "por un enano"],
  "by a paladin": ["por um paladino", "por un paladín"],
  "by a druid": ["por um druida", "por un druida"],
  "by a spellcaster": ["por um conjurador", "por un lanzador de conjuros"],
  "by a cleric, druid, or paladin": ["por um clérigo, druida ou paladino", "por un clérigo, druida o paladín"],
  "by a cleric, druid, or warlock": ["por um clérigo, druida ou bruxo", "por un clérigo, druida o brujo"],
  "by a bard, cleric, or druid": ["por um bardo, clérigo ou druida", "por un bardo, clérigo o druida"],
  "by a sorcerer, warlock, or wizard": ["por um feiticeiro, bruxo ou mago", "por un hechicero, brujo o mago"],
  "by a druid, sorcerer, warlock, or wizard": ["por um druida, feiticeiro, bruxo ou mago", "por un druida, hechicero, brujo o mago"],
  "by a bard, cleric, druid, sorcerer, warlock, or wizard": [
    "por um bardo, clérigo, druida, feiticeiro, bruxo ou mago",
    "por un bardo, clérigo, druida, hechicero, brujo o mago",
  ],
  "by a creature of good alignment": ["por uma criatura de tendência boa", "por una criatura de alineamiento bueno"],
  "by a creature of evil alignment": ["por uma criatura de tendência má", "por una criatura de alineamiento malvado"],
  "outdoors at night": ["ao ar livre, à noite", "al aire libre, de noche"],
};

/** Escudo Caçador de Flechas: o +2 na CA vale só contra ataques à distância, então fica no texto. */
const CONDITIONAL_AC = ["arrow-catching-shield"];
/** Tipo de dano diferente do da arma de base. */
const ELEMENTS = { "sun-blade": "radiante" };
/** Peso dito no texto, em lb. O de quem tem base vem dela. */
const WEIGHTS = {
  "apparatus-of-the-crab": 500,
  "bag-of-holding": 15,
  "bag-of-tricks": 0.5,
  "bowl-of-commanding-water-elementals": 3,
  "brazier-of-commanding-fire-elementals": 5,
  "broom-of-flying": 3,
  "censer-of-controlling-air-elementals": 1,
  "chime-of-opening": 1,
  "decanter-of-endless-water": 2,
  "efficient-quiver": 2,
  "efreeti-bottle": 1,
  "eversmoking-bottle": 1,
  "folding-boat": 4,
  "handy-haversack": 5,
  "iron-bands-of-binding": 1,
  "marvelous-pigments": 1,
  "mirror-of-life-trapping": 50,
  "restorative-ointment": 0.5,
  "rope-of-climbing": 3,
  "rope-of-entanglement": 3,
  "stone-of-controlling-earth-elementals": 5,
};

/** Os +1, +2 e +3 da varinha, que não tem item comum de base: o nome vai inteiro. */
const WHOLE_NAMES = { "wand-of-the-war-mage": ["Varinha do Mago de Guerra", "Wand of the War Mage", "Varita del mago de guerra"] };

/** Nomes das versões, montados com o molde de cada item: "Pedra Ioun de {}". */
const variantsNamed = ([pt, en, es], rows) =>
  rows.map(([key, rarity, namePt, nameEn, nameEs, numbers]) => ({
    key,
    name: { "pt-BR": pt.replace("{}", namePt), en: en.replace("{}", nameEn), es: es.replace("{}", nameEs) },
    rarity,
    ...numbers,
  }));
const giants = (template, rarities) =>
  variantsNamed(
    template,
    [
      ["hill", "da Colina", "Hill", "de las colinas"],
      ["stone", "da Pedra", "Stone", "de piedra"],
      ["frost", "do Gelo", "Frost", "de escarcha"],
      ["fire", "do Fogo", "Fire", "de fuego"],
      ["cloud", "das Nuvens", "Cloud", "de las nubes"],
      ["storm", "da Tempestade", "Storm", "de las tormentas"],
    ].map(([key, ...names]) => [key, rarities[key], ...names]),
  );
const SCROLL_RARITIES = ["common", "common", "uncommon", "uncommon", "rare", "rare", "veryRare", "veryRare", "veryRare", "legendary"];
const ordinalOf = (level) => ["1st", "2nd", "3rd"][level - 1] ?? `${level}th`;

/** Versões com nome próprio. As de +1 a +3 saem da linha do tipo ("uncommon (+1), rare (+2)…"). */
const VARIANTS = {
  "belt-of-giant-strength": giants(["Cinturão de Força do Gigante {}", "Belt of {} Giant Strength", "Cinturón de fuerza de gigante {}"], {
    hill: "rare",
    stone: "veryRare",
    frost: "veryRare",
    fire: "veryRare",
    cloud: "legendary",
    storm: "legendary",
  }),
  "potion-of-giant-strength": giants(["Poção de Força do Gigante {}", "Potion of {} Giant Strength", "Poción de fuerza de gigante {}"], {
    hill: "uncommon",
    stone: "rare",
    frost: "rare",
    fire: "rare",
    cloud: "veryRare",
    storm: "legendary",
  }),
  "potion-of-healing": variantsNamed(
    ["Poção de Cura{}", "Potion of {}Healing", "Poción de curación{}"],
    [
      ["common", "common", "", "", "", { damage: "2d4+2", weight: 0.5, price: { amount: 50, coin: "gp" } }],
      ["greater", "uncommon", " Maior", "Greater ", " mayor", { damage: "4d4+4" }],
      ["superior", "rare", " Superior", "Superior ", " superior", { damage: "8d4+8" }],
      ["supreme", "veryRare", " Suprema", "Supreme ", " suprema", { damage: "10d4+20" }],
    ],
  ),
  "spell-scroll": variantsNamed(
    ["Pergaminho de Magia ({})", "Spell Scroll ({})", "Pergamino de conjuro ({})"],
    SCROLL_RARITIES.map((rarity, level) =>
      level === 0
        ? ["cantrip", rarity, "Truque", "Cantrip", "Truco"]
        : [`${level}`, rarity, `${level}º círculo`, `${ordinalOf(level)} Level`, `nivel ${level}`],
    ),
  ),
  "horn-of-valhalla": variantsNamed(
    ["Trompa de Valhalla de {}", "{} Horn of Valhalla", "Cuerno del Valhalla de {}"],
    [
      ["silver", "rare", "Prata", "Silver", "plata"],
      ["brass", "rare", "Latão", "Brass", "latón"],
      ["bronze", "veryRare", "Bronze", "Bronze", "bronce"],
      ["iron", "legendary", "Ferro", "Iron", "hierro"],
    ],
  ),
  "crystal-ball": variantsNamed(
    ["Bola de Cristal{}", "Crystal Ball{}", "Bola de cristal{}"],
    [
      ["common", "veryRare", "", "", ""],
      ["mind-reading", "legendary", " de Leitura Mental", " of Mind Reading", " de lectura mental"],
      ["telepathy", "legendary", " de Telepatia", " of Telepathy", " de telepatía"],
      ["true-seeing", "legendary", " da Visão da Verdade", " of True Seeing", " de visión veraz"],
    ],
  ),
  "ioun-stone": variantsNamed(
    ["Pedra Ioun de {}", "Ioun Stone of {}", "Piedra ioun de {}"],
    [
      ["absorption", "veryRare", "Absorção", "Absorption", "absorción"],
      ["agility", "veryRare", "Agilidade", "Agility", "agilidad"],
      ["awareness", "rare", "Percepção", "Awareness", "alerta"],
      ["fortitude", "veryRare", "Fortitude", "Fortitude", "fortaleza"],
      ["greater-absorption", "legendary", "Absorção Maior", "Greater Absorption", "absorción mayor"],
      ["insight", "veryRare", "Intuição", "Insight", "perspicacia"],
      ["intellect", "veryRare", "Intelecto", "Intellect", "intelecto"],
      ["leadership", "veryRare", "Liderança", "Leadership", "liderazgo"],
      ["mastery", "legendary", "Maestria", "Mastery", "maestría"],
      ["protection", "rare", "Proteção", "Protection", "protección"],
      ["regeneration", "legendary", "Regeneração", "Regeneration", "regeneración"],
      ["reserve", "rare", "Reserva", "Reserve", "reserva"],
      ["strength", "veryRare", "Força", "Strength", "fuerza"],
      ["sustenance", "rare", "Sustento", "Sustenance", "sustento"],
    ],
  ),
  "figurine-of-wondrous-power": variantsNamed(
    ["Estatueta de Poder Maravilhoso ({})", "Figurine of Wondrous Power ({})", "Figurilla de poder maravilloso ({})"],
    [
      ["bronze-griffon", "rare", "Grifo de Bronze", "Bronze Griffon", "grifo de bronce"],
      ["ebony-fly", "rare", "Mosca de Ébano", "Ebony Fly", "mosca de ébano"],
      ["golden-lions", "rare", "Leões de Ouro", "Golden Lions", "leones de oro"],
      ["ivory-goats", "rare", "Bodes de Marfim", "Ivory Goats", "cabras de marfil"],
      ["marble-elephant", "rare", "Elefante de Mármore", "Marble Elephant", "elefante de mármol"],
      ["obsidian-steed", "veryRare", "Corcel de Obsidiana", "Obsidian Steed", "corcel de obsidiana"],
      ["onyx-dog", "rare", "Cão de Ônix", "Onyx Dog", "perro de ónice"],
      ["serpentine-owl", "rare", "Coruja de Serpentina", "Serpentine Owl", "búho de serpentina"],
      ["silver-raven", "uncommon", "Corvo de Prata", "Silver Raven", "cuervo de plata"],
    ],
  ),
};

/** Tabelas que a transcrição perdeu, já como lista. */
const LOST_TABLES = {
  "apparatus-of-the-crab": `* **1:** Up: Legs and tail extend, allowing the apparatus to walk and swim. Down: Legs and tail retract, reducing the apparatus's speed to 0 and making it unable to benefit from bonuses to speed.
* **2:** Up: Forward window shutter opens. Down: Forward window shutter closes.
* **3:** Up: Side window shutters open (two per side). Down: Side window shutters close (two per side).
* **4:** Up: Two claws extend from the front sides of the apparatus. Down: The claws retract.
* **5:** Up: Each extended claw makes the following melee weapon attack: +8 to hit, reach 5 ft., one target. Hit: 7 (2d6) bludgeoning damage. Down: Each extended claw makes the following melee weapon attack: +8 to hit, reach 5 ft., one target. Hit: The target is grappled (escape DC 15).
* **6:** Up: The apparatus walks or swims forward. Down: The apparatus walks or swims backward.
* **7:** Up: The apparatus turns 90 degrees left. Down: The apparatus turns 90 degrees right.
* **8:** Up: Eyelike fixtures emit bright light in a 30-foot radius and dim light for an additional 30 feet. Down: The light turns off.
* **9:** Up: The apparatus sinks as much as 20 feet in liquid. Down: The apparatus rises up to 20 feet in liquid.
* **10:** Up: The rear hatch unseals and opens. Down: The rear hatch closes and seals.`,
  "cube-of-force": `* **1:** 1 charge. Gases, wind, and fog can't pass through the barrier.
* **2:** 2 charges. Nonliving matter can't pass through the barrier. Walls, floors, and ceilings can pass through at your discretion.
* **3:** 3 charges. Living matter can't pass through the barrier.
* **4:** 4 charges. Spell effects can't pass through the barrier.
* **5:** 5 charges. Nothing can pass through the barrier. Walls, floors, and ceilings can pass through at your discretion.
* **6:** 0 charges. The barrier deactivates.

The cube loses charges when the barrier is targeted by certain spells or comes into contact with certain spell or magic item effects, as shown below.

* **Disintegrate:** 1d12
* **Horn of blasting:** 1d10
* **Passwall:** 1d6
* **Prismatic spray:** 1d20
* **Wall of fire:** 1d4`,
};

/** Trocas no texto: [trecho, trecho certo]. O gerador acusa a que não está mais na fonte. */
const TEXT_FIXES = {
  "staff-of-the-magi": [["the followingspellsfromthestaffwithoutusingany charges", "the following spells from the staff without using any charges"]],
  "figurine-of-wondrous-power": [["whenthegoatrevertstofigurineform.Inaddition,", "when the goat reverts to figurine form. In addition,"]],
  "spell-scroll": [["copied from a the copier", "copied from a spell scroll, the copier"]],
  "bag-of-beans": [
    ["attacks. 71–80 A fruit tree", "attacks.\n* **71–80:** A fruit tree"],
    ["shriekers sprout\n", "shriekers sprout.\n"],
  ],
  "horn-of-valhalla": [
    ["from the Valhalla", "from Valhalla"],
    ["91–00", "91–100"],
  ],
  "luck-blade": [["1d4 – 1", "1d4 - 1"]],
  "robe-of-useful-items": [["(24 feet long) 45–51 A riding horse", "(24 feet long)\n* **45–51:** A riding horse"]],
  "wand-of-wonder": [
    ["You cast slow. 06–10 You cast", "You cast slow.\n* **06–10:** You cast"],
    ["just happened. 16–20 You cast", "just happened.\n* **16–20:** You cast"],
  ],
  "staff-of-the-woodlands": [["any charges. **Tree Form.**", "any charges.\n\n**Tree Form.**"]],
  "sphere-of-annihilation": [["86–00", "86–100"]],
  "periapt-of-health": [["are suppressed you while", "are suppressed while"]],
  "plate-armor-of-etherealness": [["which last for", "which lasts for"]],
  "bag-of-tricks": [["the table that corresponds", "the list that corresponds"]],
};
/** Títulos de tabela que só repetem o nome do item. */
const REPEATED_HEADINGS = ["Potions of Healing", "Spell Scroll"];

const plainText = (text) =>
  text
    .replace(/[’‘]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/−/g, "-")
    .replace(/‒/g, "–")
    .replace(/\*{3}([^*]+)\*{3}/g, "**$1**")
    .replace(/(?<!\*)\*(?!\*)([^*]+)\*(?!\*)/g, "$1")
    .replace(/^\*\*(Curse)\*\*\. /, "**$1.** ")
    .trim();

/** Tabela vira lista ("* **01–05:** …"), porque a janela não desenha tabela. */
function tableText(table) {
  const [labels, ...columns] = Object.entries(table);
  if (labels[0] === "STR")
    return Object.entries(table)
      .map(([ability, [score]]) => `**${ability}** ${plainText(score)}`)
      .join(", ");
  return labels[1]
    .map((label, row) => {
      const cells = columns.map(([title, values]) => (columns.length > 1 ? `${title}: ${values[row]}` : values[row]));
      return `* **${plainText(label)}:** ${plainText(cells.join("; "))}`;
    })
    .join("\n");
}

const blockText = (block) =>
  typeof block === "string" ? plainText(block) : Array.isArray(block) ? block.map((line) => `* ${plainText(line)}`).join("\n") : tableText(block.table);

function englishText(key, blocks, typeLine) {
  let text = blocks.join("\n\n");
  if (LOST_TABLES[key]) text += `\n\n${LOST_TABLES[key]}`;
  for (const [wrong, right] of TEXT_FIXES[key] ?? []) {
    if (!text.includes(wrong)) throw new Error(`Correção sem trecho na fonte: ${key} ${wrong}`);
    text = text.replace(wrong, right);
  }
  text = text
    // Quebra de linha do livro que sobrou no meio da frase ("20-foot- wide", "regains 1d3¶expended").
    .replace(/(\d|\dst|foot|single)- (?=[a-z])/g, "$1-")
    .replace(/([a-z0-9,])\n\n(?=[a-z])/g, "$1 ")
    .replace(/— (?=that are)/g, "—")
    .replace(/as shown in the [A-Z][A-Za-z ]+ table/g, "as shown below")
    .replace(/\(see the table(?: below)?\)/g, "(see below)")
    .replace(/shown on the table/g, "shown in the list")
    .replace(/the following table/g, "the following list");
  // "The bonus is determined by the weapon's rarity": sem a linha do tipo, faltaria dizer qual é qual.
  const byRarity = [...typeLine.matchAll(/([a-z ]+) \(\+(\d)\)/g)].map(([, rarity, plus]) => `+${plus} is ${rarity.replace(/^ ?or /, "").trim()}`);
  if (byRarity.length === 3) text += `\n\n**Rarity:** ${byRarity[0]}, ${byRarity[1]}, and ${byRarity[2]}.`;
  return text;
}

const plusName = (key, plus) => {
  const [pt, en, es] = (WHOLE_NAMES[key] ?? ["", "", ""]).map((name) => `${name} +${plus}`.trim());
  return { "pt-BR": pt, en, es };
};

/** "Weapon (any sword), rare (requires attunement by a paladin)" → tipo, bases, raridade e sintonização. */
function parseTypeLine(key, line) {
  const [, typeName, basePhrase, rest] = /^(Weapon|Armor|Potion|Ring|Rod|Scroll|Staff|Wand|Wondrous item)(?: \(([^)]+)\))?, (.+)$/.exec(line) ?? [];
  if (!typeName) throw new Error(`Linha do tipo que o gerador não entende: ${key} ${line}`);
  if (basePhrase && !(basePhrase in BASES)) throw new Error(`Base desconhecida: ${key} ${basePhrase}`);
  const attunementMatch = / ?\(requires attunement ?([^)]*)\)$/.exec(rest);
  const rarityText = attunementMatch ? rest.slice(0, attunementMatch.index) : rest;
  const plusVariants = [...rarityText.matchAll(/(very rare|[a-z]+) \(\+(\d)\)/g)].map(([, rarity, plus]) => ({
    key: plus,
    name: plusName(key, plus),
    rarity: RARITIES[rarity],
    plus: Number(plus),
  }));
  const variants = VARIANTS[key] ?? (plusVariants.length > 0 ? plusVariants : undefined);
  const rarity = RARITIES[rarityText];
  if (!rarity === !variants) throw new Error(`Raridade: ${key} ${rarityText}`);
  const attunedBy = attunementMatch?.[1];
  if (attunedBy && !ATTUNEMENT[attunedBy]) throw new Error(`Sintonização sem tradução: ${key} ${attunedBy}`);
  return { type: TYPES[typeName], basePhrase, rarity, variants, attunement: Boolean(attunementMatch), attunedBy };
}

/** O +N que vale sempre, dito no texto. */
function plusOf(key, type, text) {
  if (CONDITIONAL_AC.includes(key) || (type !== "weapon" && type !== "armor")) return undefined;
  const pattern = type === "weapon" ? /You gain a \+(\d) bonus to attack and damage rolls/ : /you gain a \+(\d) bonus to AC/i;
  const plus = pattern.exec(text)?.[1];
  return plus && Number(plus);
}

function collectItems(section, found = []) {
  for (const [title, value] of Object.entries(section)) {
    if (!value || typeof value !== "object" || Array.isArray(value)) continue;
    const [typeLine] = [value.content ?? []].flat();
    // A ficha da mosca e a do avatar também começam em itálico: elas ficam dentro do item delas.
    if (typeof typeLine === "string" && /^\*[^*]+\*$/.test(typeLine)) found.push({ title, typeLine: typeLine.slice(1, -1), section: value });
    else collectItems(value, found);
  }
  return found;
}

/** Os itens do documento, prontos para o gerador; `weaponKeys` são todas as armas comuns. */
export function magicItems(source, weaponKeys) {
  const items = collectItems(source).map(({ title, typeLine, section }) => {
    const key = keyOf(title);
    const { content, ...subsections } = section;
    const blocks = [content].flat().slice(1).map(blockText);
    for (const [heading, subsection] of Object.entries(subsections)) {
      const subsectionBlocks = subsection.table ? [tableText(subsection.table)] : [subsection.content].flat().map(blockText);
      blocks.push(...(REPEATED_HEADINGS.includes(heading) ? [] : [`**${heading}**`]), ...subsectionBlocks);
    }
    const { type, basePhrase, rarity, variants, attunement, attunedBy } = parseTypeLine(key, typeLine);
    const text = englishText(key, blocks, typeLine);
    if (key in WEIGHTS && !/weigh/.test(text)) throw new Error(`Peso sem trecho no texto: ${key}`);
    const plus = plusOf(key, type, text);
    const bases = basePhrase && (BASES[basePhrase] ?? weaponKeys).map((baseKey) => `srd:${baseKey}`);
    return {
      key,
      sourceName: title,
      text,
      attunedBy: attunedBy && ATTUNEMENT[attunedBy] && { "pt-BR": ATTUNEMENT[attunedBy][0], en: attunedBy, es: ATTUNEMENT[attunedBy][1] },
      facts: {
        ...(key === "potion-of-healing" && { element: "cura" }),
        ...(ELEMENTS[key] && { element: ELEMENTS[key] }),
        ...(WEIGHTS[key] && { weight: WEIGHTS[key] }),
        magic: {
          type,
          ...(rarity && { rarity }),
          ...(attunement && { attunement: true }),
          ...(plus && { plus }),
          ...(key === "mithral-armor" && { lightArmor: true }),
          ...(bases && { bases }),
          ...(variants && { variants }),
        },
      },
    };
  });
  const keys = new Set(items.map(({ key }) => key));
  for (const key of [VARIANTS, WEIGHTS, ELEMENTS, LOST_TABLES, TEXT_FIXES].flatMap(Object.keys).concat(CONDITIONAL_AC))
    if (!keys.has(key)) throw new Error(`Correção de item que a fonte não tem: ${key}`);
  return items;
}
