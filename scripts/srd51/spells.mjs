// Gera server/src/catalog/srd51-spells.ts (a lista) e srd51-spell-details.ts (o que se lê ao abrir uma magia), B-90.
//
// Uso: node scripts/srd51/spells.mjs <pasta com Spell.json>
// Mesma fonte dos monstros (build.mjs): Open5e, SRD 5.1 sob CC BY 4.0.
//
// Nomes em spell-names.mjs, classes em spell-classes.mjs, textos traduzidos em spells/lote-*.mjs, correções do inglês em
// spell-source.mjs. Sai com erro se faltar nome, classe, vocabulário ou texto (nada vai em inglês sem querer).
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { CLASS_SPELLS } from "./spell-classes.mjs";
import { SPELL_NAMES } from "./spell-names.mjs";
import { englishText, FIXED_SPELLS, MATERIAL_FIXES } from "./spell-source.mjs";

const dir = process.argv[2];
if (!dir) {
  console.error("Uso: node scripts/srd51/spells.mjs <pasta com Spell.json>");
  process.exit(1);
}
const source = JSON.parse(readFileSync(join(dir, "Spell.json"), "utf8"));

const textsDir = new URL("./spells/", import.meta.url);
const texts = {};
for (const file of readdirSync(textsDir)
  .filter((name) => name.endsWith(".mjs"))
  .sort()) {
  Object.assign(texts, (await import(new URL(file, textsDir).href)).default);
}

/** Área que se mira no mapa, em pés. Corrige a fonte (só tem 51, e em algumas o número é o da luz ou da altura); `null` tira. */
const AREAS = {
  "antilife-shell": ["sphere", 10],
  "black-tentacles": ["cube", 20],
  "blade-barrier": ["line", 100],
  "call-lightning": ["sphere", 5],
  creation: null,
  druidcraft: null,
  earthquake: ["sphere", 100],
  entangle: ["cube", 20],
  fabricate: null,
  "flame-strike": ["cylinder", 10],
  "flaming-sphere": ["sphere", 5],
  "globe-of-invulnerability": ["sphere", 10],
  "glyph-of-warding": ["sphere", 20],
  grease: ["cube", 10],
  "gust-of-wind": ["line", 60],
  "holy-aura": ["sphere", 30],
  "ice-storm": ["cylinder", 20],
  "lightning-bolt": ["line", 100],
  "magic-circle": ["cylinder", 10],
  moonbeam: ["cylinder", 5],
  "pass-without-trace": ["sphere", 30],
  "plant-growth": ["sphere", 100],
  "prismatic-wall": ["line", 90],
  "reverse-gravity": ["cylinder", 50],
  shatter: ["sphere", 10],
  sleep: ["sphere", 20],
  "spike-growth": ["sphere", 20],
  "spirit-guardians": ["sphere", 15],
  sunbeam: ["line", 60],
  sunburst: ["sphere", 60],
  teleport: null,
  "tiny-hut": ["sphere", 10],
  "wall-of-fire": ["line", 60],
  "wall-of-thorns": ["line", 60],
  "wind-wall": ["line", 50],
};

/** Dano (ou cura) que a fonte erra: só metade, falta, ou é de um acidente e não da magia (`null` tira). */
const DAMAGE = {
  "contact-other-plane": null,
  "control-water": null,
  "dimension-door": null,
  "flame-strike": "8d6",
  "guardian-of-faith": null,
  "hunters-mark": "1d6",
  "ice-storm": "2d8+4d6",
  "meld-into-stone": null,
  "meteor-swarm": "40d6",
  regenerate: "4d8+15",
  teleport: null,
};
const HEALING = new Set(["cure-wounds", "healing-word", "mass-cure-wounds", "mass-healing-word", "prayer-of-healing", "regenerate"]);
/** Pedem ataque com magia, e a fonte esquece. */
const ATTACKS = new Set(["inflict-wounds", "faithful-hound"]);

const ELEMENTS = {
  fire: "fogo",
  cold: "frio",
  lightning: "relampago",
  acid: "acido",
  poison: "veneno",
  necrotic: "necrotico",
  radiant: "radiante",
  force: "forca",
  thunder: "trovao",
  psychic: "psiquico",
};

const tr = (pt, en, es) => ({ "pt-BR": pt, en, es });
const count = (number, [pt, en, es]) => {
  const plural = number === 1 ? "" : "s";
  return tr(`${number} ${pt}${plural}`, `${number} ${en}${plural}`, `${number} ${es}${plural}`);
};
const UNITS = { round: ["rodada", "round", "asalto"], minute: ["minuto", "minute", "minuto"], hour: ["hora", "hour", "hora"], day: ["dia", "day", "día"] };
const timeOf = (raw) => {
  const [, number, unit] = /^(\d+) ?(round|minute|hour|day)s?$/.exec(raw) ?? [];
  return number ? count(Number(number), UNITS[unit]) : undefined;
};
const mapTr = (one, change) => tr(change["pt-BR"](one["pt-BR"]), change.en(one.en), change.es(one.es));

const CASTING = {
  action: tr("1 ação", "1 action", "1 acción"),
  "bonus-action": tr("1 ação bônus", "1 bonus action", "1 acción adicional"),
};
/** Quando a reação cabe. */
const REACTIONS = {
  counterspell: [
    "quando você vê uma criatura a até 60 ft conjurando uma magia",
    "when you see a creature within 60 ft of you casting a spell",
    "cuando ves a una criatura a 60 ft o menos lanzando un conjuro",
  ],
  "feather-fall": [
    "quando você ou uma criatura a até 60 ft cai",
    "when you or a creature within 60 ft of you falls",
    "cuando tú o una criatura a 60 ft o menos cae",
  ],
  "hellish-rebuke": [
    "quando você sofre dano de uma criatura que possa ver a até 60 ft",
    "when you are damaged by a creature within 60 ft of you that you can see",
    "cuando sufres daño de una criatura que puedas ver a 60 ft o menos",
  ],
  shield: [
    "quando você é atingido por um ataque ou é alvo de Mísseis Mágicos",
    "when you are hit by an attack or targeted by Magic Missile",
    "cuando te impacta un ataque o eres objetivo de Proyectil mágico",
  ],
};
const DURATIONS = {
  instantaneous: tr("Instantânea", "Instantaneous", "Instantáneo"),
  special: tr("Especial", "Special", "Especial"),
  "until dispelled": tr("Até ser dissipada", "Until dispelled", "Hasta que se disipe"),
  "until dispelled or triggered": tr("Até ser dissipada ou disparada", "Until dispelled or triggered", "Hasta que se disipe o se active"),
};
const RANGES = {
  Self: tr("Pessoal", "Self", "Personal"),
  Touch: tr("Toque", "Touch", "Toque"),
  Sight: tr("Visão", "Sight", "Vista"),
  Special: tr("Especial", "Special", "Especial"),
  Unlimited: tr("Ilimitado", "Unlimited", "Ilimitado"),
};
const SHAPES = {
  cone: ["cone de", "cone", "cono de"],
  cube: ["cubo de", "cube", "cubo de"],
  line: ["linha de", "line", "línea de"],
  sphere: ["raio de", "radius", "radio de"],
  cylinder: ["raio de", "radius", "radio de"],
};

const missing = [];
const need = (value, what) => {
  if (value === undefined) missing.push(what);
  return value;
};

function castingOf(key, fields) {
  if (fields.casting_time !== "reaction") return need(CASTING[fields.casting_time] ?? timeOf(fields.casting_time), `tempo ${fields.casting_time}`);
  const [pt, en, es] = need(REACTIONS[key], `reação ${key}`) ?? [];
  return tr(`1 reação, ${pt}`, `1 reaction, ${en}`, `1 reacción, ${es}`);
}

function durationOf({ duration, concentration }) {
  const plain = need(DURATIONS[duration] ?? timeOf(duration), `duração ${duration}`);
  if (!plain || !concentration) return plain;
  return mapTr(plain, {
    "pt-BR": (text) => `Concentração, até ${text}`,
    en: (text) => `Concentration, up to ${text}`,
    es: (text) => `Concentración, hasta ${text}`,
  });
}

function rangeOf(raw, area) {
  const [, number, unit] = /^(\d+) (feet|miles?)$/.exec(raw) ?? [];
  if (unit === "feet") return tr(`${number} ft`, `${number} ft`, `${number} ft`);
  if (unit) return count(Number(number), ["milha", "mile", "milla"]);
  const word = need(RANGES[raw], `alcance ${raw}`);
  if (raw !== "Self" || !area) return word;
  const [pt, en, es] = SHAPES[area.kind];
  return tr(`${word["pt-BR"]} (${pt} ${area.feet} ft)`, `${word.en} (${area.feet}-ft ${en})`, `${word.es} (${es} ${area.feet} ft)`);
}

function areaOf(key, fields) {
  if (key in AREAS) return AREAS[key] ? { kind: AREAS[key][0], feet: AREAS[key][1] } : undefined;
  return fields.shape_type ? { kind: fields.shape_type, feet: fields.shape_size } : undefined;
}

const entries = [];
const details = {};
const keys = new Set();
for (const { pk, fields } of source) {
  const key = pk.replace(/^srd_/, "");
  keys.add(key);
  const names = need(SPELL_NAMES[key], `nome ${key}`) ?? [];
  const classes = Object.keys(CLASS_SPELLS).filter((name) => CLASS_SPELLS[name].split(" ").includes(key));
  if (classes.length === 0) missing.push(`classe ${key}`);
  const damage = key in DAMAGE ? DAMAGE[key] : fields.damage_roll.replace(/\s/g, "");
  const element = HEALING.has(key) ? "cura" : fields.damage_types.map((type) => ELEMENTS[type]).find(Boolean);
  const area = areaOf(key, fields);
  entries.push({
    id: `srd:${key}`,
    name: tr(names[0], fields.name, names[1]),
    level: fields.level,
    school: fields.school,
    classes,
    ...(fields.concentration && { concentration: true }),
    ...(fields.ritual && { ritual: true }),
    ...((fields.attack_roll || ATTACKS.has(key)) && { attack: true }),
    ...(damage && { damage }),
    ...(element && { element }),
    ...(area && { area }),
  });

  const text = texts[key] ?? {};
  if (!text.text?.[1]) missing.push(`texto ${key}`);
  if (!!fields.higher_level !== !!text.higher?.[1]) missing.push(`em círculos superiores ${key}`);
  if (!!fields.material !== !!text.material?.[1]) missing.push(`material ${key}`);
  const material = (MATERIAL_FIXES[key] ?? fields.material_specified)
    .trim()
    .replace(/\.$/, "")
    .replace(/(\d)gp\b/g, "$1 gp");
  details[`srd:${key}`] = {
    casting: castingOf(key, fields),
    range: rangeOf(fields.range_text, area),
    duration: durationOf(fields),
    components: [fields.verbal && "V", fields.somatic && "S", fields.material && "M"].filter(Boolean).join(", "),
    ...(fields.saving_throw_ability && { save: fields.saving_throw_ability.slice(0, 3) }),
    text: tr(text.text?.[0], englishText(key, fields.desc), text.text?.[1]),
    ...(text.higher && { higher: tr(text.higher[0], fields.higher_level.trim().replace("level of higher", "level or higher"), text.higher[1]) }),
    ...(text.material && { material: tr(text.material[0], material[0].toLowerCase() + material.slice(1), text.material[1]) }),
  };
}
const known = [
  ...Object.keys(SPELL_NAMES),
  ...Object.keys(texts),
  ...Object.keys(AREAS),
  ...Object.keys(DAMAGE),
  ...FIXED_SPELLS,
  ...Object.values(CLASS_SPELLS).join(" ").split(" "),
];
for (const key of known) if (!keys.has(key)) missing.push(`magia que a fonte não tem: ${key}`);
if (missing.length) {
  console.error(`Faltam:\n${[...new Set(missing)].join("\n")}`);
  process.exit(1);
}

const header = `// GERADO por scripts/srd51/spells.mjs: não edite à mão (mude os arquivos de scripts/srd51/).
// System Reference Document 5.1 (Wizards of the Coast LLC), CC BY 4.0. Dados extraídos da Open5e.
`;
const write = (name, content) => {
  writeFileSync(new URL(`../../server/src/catalog/${name}`, import.meta.url), header + content);
  console.log(`${name}: ${Math.round(content.length / 1024)} KB`);
};
write("srd51-spells.ts", `import type { SpellEntry } from "@rpg/shared";\n\nexport const SRD51_SPELLS: SpellEntry[] = ${JSON.stringify(entries)};\n`);
write(
  "srd51-spell-details.ts",
  `import type { SpellDetails } from "@rpg/shared";\n\nexport const SRD51_SPELL_DETAILS: Record<string, SpellDetails> = ${JSON.stringify(details)};\n`,
);
console.log(`${entries.length} magias`);
