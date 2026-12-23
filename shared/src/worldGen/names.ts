import type { Random } from "../sceneGen/random";
import type { WorldNames } from "./options";

/** O que ganha nome no mapa (fora as terras e as cidades, que levam só a palavra inventada). */
export type NamedKind = "sea" | "gulf" | "range" | "forest" | "jungle" | "desert" | "ice" | "swamp" | "isle";

const STARTS = "Al Bel Cor Dra El Fen Gal Har Is Kar Lor Mor Nar Or Pel Quen Ras Sil Tor Ul Val Vor Yl Zar Bran Cael Thal Mir".split(" ");
const MIDDLES = "a e i o an ar en or ad el im os".split(" ");
const ENDS = "dor mar ria nia th gard ven rim los ssa wen dal mor zar lia nor tis ras".split(" ");

interface NameForms {
  /** `{word}` = palavra inventada; `{male}` e `{female}` = adjetivo no gênero do lugar; `{beast}` = bicho ou figura. */
  kinds: Record<NamedKind, readonly string[]>;
  male: readonly string[];
  female: readonly string[];
  beasts: readonly string[];
}

/** As listas têm o mesmo tamanho nos três idiomas: a mesma semente dá o mesmo nome, traduzido. */
const FORMS: Record<Exclude<WorldNames, "none">, NameForms> = {
  "pt-BR": {
    kinds: {
      sea: ["Mar de {word}", "Mar {male}", "Oceano de {word}", "Mar do {beast}"],
      gulf: ["Golfo de {word}", "Baía de {word}", "Baía do {beast}"],
      range: ["Serra de {word}", "Montes {word}", "Serra {female}", "Picos de {word}"],
      forest: ["Floresta de {word}", "Mata {female}", "Bosque de {word}"],
      jungle: ["Selva de {word}", "Selva {female}"],
      desert: ["Deserto de {word}", "Areias de {word}", "Ermo de {word}"],
      ice: ["Gelos de {word}", "Geleira {female}"],
      swamp: ["Pântano de {word}", "Brejo {male}"],
      isle: ["Ilha de {word}", "Ilha do {beast}"],
    },
    male: ["Cinzento", "Partido", "Perdido", "Sereno", "Rubro", "Profundo", "Antigo"],
    female: ["Cinzenta", "Partida", "Perdida", "Velha", "Rubra", "Sombria", "Antiga"],
    beasts: ["Corvo", "Lobo", "Dragão", "Enforcado", "Gigante", "Farol"],
  },
  en: {
    kinds: {
      sea: ["Sea of {word}", "{male} Sea", "{word} Ocean", "{beast} Sea"],
      gulf: ["Gulf of {word}", "{word} Bay", "{beast} Bay"],
      range: ["{word} Range", "{word} Mountains", "{female} Range", "Peaks of {word}"],
      forest: ["{word} Forest", "{female} Woods", "{word} Grove"],
      jungle: ["{word} Jungle", "{female} Jungle"],
      desert: ["{word} Desert", "Sands of {word}", "{word} Wastes"],
      ice: ["{word} Ice", "{female} Glacier"],
      swamp: ["{word} Swamp", "{male} Marsh"],
      isle: ["Isle of {word}", "{beast} Isle"],
    },
    male: ["Grey", "Broken", "Lost", "Quiet", "Crimson", "Deep", "Ancient"],
    female: ["Grey", "Broken", "Lost", "Old", "Crimson", "Gloomy", "Ancient"],
    beasts: ["Raven", "Wolf", "Dragon", "Hangman", "Giant", "Beacon"],
  },
  es: {
    kinds: {
      sea: ["Mar de {word}", "Mar {male}", "Océano de {word}", "Mar del {beast}"],
      gulf: ["Golfo de {word}", "Bahía de {word}", "Bahía del {beast}"],
      range: ["Sierra de {word}", "Montes {word}", "Sierra {female}", "Picos de {word}"],
      forest: ["Bosque de {word}", "Arboleda {female}", "Floresta de {word}"],
      jungle: ["Selva de {word}", "Selva {female}"],
      desert: ["Desierto de {word}", "Arenas de {word}", "Yermo de {word}"],
      ice: ["Hielos de {word}", "Helera {female}"],
      swamp: ["Pantano de {word}", "Cenagal {male}"],
      isle: ["Isla de {word}", "Isla del {beast}"],
    },
    male: ["Gris", "Partido", "Perdido", "Sereno", "Rojo", "Profundo", "Antiguo"],
    female: ["Gris", "Partida", "Perdida", "Vieja", "Roja", "Sombría", "Antigua"],
    beasts: ["Cuervo", "Lobo", "Dragón", "Ahorcado", "Gigante", "Faro"],
  },
};

export interface Namer {
  /** Palavra inventada: terra ou cidade. */
  word(): string;
  /** Nome composto de um acidente do mapa. */
  of(kind: NamedKind): string;
}

/** Sorteia nomes sem repetir nenhum no mesmo mundo. */
export function createNamer(random: Random, language: Exclude<WorldNames, "none">): Namer {
  const forms = FORMS[language];
  // o que não pode repetir é o sorteio, e não o texto: assim o idioma não muda a sequência
  const used = new Set<string>();
  const fresh = (roll: () => string): string => {
    for (;;) {
      const candidate = roll();
      if (used.has(candidate)) continue;
      used.add(candidate);
      return candidate;
    }
  };
  const word = () =>
    fresh(() => {
      for (;;) {
        const candidate = random.pick(STARTS) + random.pick(MIDDLES) + random.pick(ENDS);
        if (!/(.)\1\1/.test(candidate.toLowerCase())) return candidate;
      }
    });
  const of = (kind: NamedKind) => {
    const roll = fresh(() => {
      const form = random.int(0, forms.kinds[kind].length - 1);
      const extra = /\{(\w+)\}/.exec(FORMS["pt-BR"].kinds[kind][form])?.[1];
      if (extra === "word") return `${kind}/${form}/${word()}`;
      return `${kind}/${form}/${random.int(0, (extra === "beast" ? forms.beasts : forms.male).length - 1)}`;
    });
    const [, form, detail] = roll.split("/");
    return forms.kinds[kind][Number(form)]
      .replace("{word}", detail)
      .replace("{male}", forms.male[Number(detail)])
      .replace("{female}", forms.female[Number(detail)])
      .replace("{beast}", forms.beasts[Number(detail)]);
  };
  return { word, of };
}
