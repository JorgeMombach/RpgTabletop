// O texto em inglês das magias (B-90): o que a Open5e traz errado ou pela metade, corrigido pelo SRD 5.1, e a
// formatação que a janela sabe mostrar (parágrafo, "* " para lista e ** para negrito; tabela vira lista).

/** Material que a fonte erra ou esquece. */
export const MATERIAL_FIXES = {
  enlargereduce: "A pinch of powdered iron",
  "legend-lore": "Incense worth at least 250 gp, which the spell consumes, and four ivory strips worth at least 50 gp each",
  simulacrum:
    "Snow or ice in quantities sufficient to make a life-size copy of the duplicated creature; some hair, fingernail clippings, or other piece of that creature's body placed inside the snow or ice; and powdered ruby worth 1,500 gp, sprinkled over the duplicate and consumed by the spell",
  "spike-growth": "Seven sharp thorns or seven small twigs, each sharpened to a point",
  "water-walk": "A piece of cork",
};

/** Trocas no texto: [trecho da fonte, trecho certo]. */
const TEXT_FIXES = {
  "animal-friendship": [["the spells ends", "the spell ends"]],
  augury: [["good or bad The spell", "good or bad\n\nThe spell"]],
  "bestow-curse": [["damage to the target. A remove curse", "damage to the target.\n\nA remove curse"]],
  "color-spray": [["can effect", "can affect"]],
  "commune-with-nature": [["buildings For example", "buildings\n\nFor example"]],
  "conjure-animals": [["- Each beast is also", "\nEach beast is also"]],
  "conjure-minor-elementals": [["or lower. An elemental", "or lower\n\nAn elemental"]],
  "conjure-woodland-beings": [["or lower A summoned", "or lower\n\nA summoned"]],
  entangle: [["starting form", "starting from"]],
  "floating-disk": [["If can move", "It can move"]],
  hallow: [["under the effect a hallow", "under the effect of a hallow"]],
  "hideous-laughter": [["target had advantage", "target has advantage"]],
  "magic-jar": [["a humanoids body", "a humanoid's body"]],
  prestidigitation: [["'range'", "range"]],
  "see-invisibility": [["see through Ethereal", "see into the Ethereal Plane"]],
  "resilient-sphere": [["Nothing-not", "Nothing, not"]],
  "spike-growth": [
    ["The development of land is camouflaged", "The transformation of the ground is camouflaged"],
    ["when the spell is spell casts", "when the spell is cast"],
  ],
  "animate-objects": [
    [
      /\| Size \|[\s\S]*\| 18 \| 6 \|/,
      `* **Tiny:** HP 20, AC 18, +8 to hit, 1d4 + 4 damage, Str 4, Dex 18
* **Small:** HP 25, AC 16, +6 to hit, 1d8 + 2 damage, Str 6, Dex 14
* **Medium:** HP 40, AC 13, +5 to hit, 2d6 + 1 damage, Str 10, Dex 12
* **Large:** HP 50, AC 10, +6 to hit, 2d10 + 2 damage, Str 14, Dex 10
* **Huge:** HP 80, AC 10, +8 to hit, 2d12 + 4 damage, Str 18, Dex 6`,
    ],
  ],
  confusion: [
    [/\| d10 \| Behavior \|\n\|---\|---\|\n/, ""],
    [/^\| ([\d-]+) \| (.+) \|$/gm, "* **$1:** $2"],
  ],
  "control-water": [["dry land. instead create", "dry land. If you choose an area in a large body of water, you instead create"]],
  "control-weather": [
    [
      "you can change its direction.",
      `you can change its direction.

**Precipitation**
* **1:** Clear
* **2:** Light clouds
* **3:** Overcast or ground fog
* **4:** Rain, hail, or snow
* **5:** Torrential rain, driving hail, or blizzard

**Temperature**
* **1:** Unbearable heat
* **2:** Hot
* **3:** Warm
* **4:** Cool
* **5:** Cold
* **6:** Arctic cold

**Wind**
* **1:** Calm
* **2:** Moderate wind
* **3:** Strong wind
* **4:** Gale
* **5:** Storm`,
    ],
  ],
  creation: [
    ["within 'range'", "within range"],
    ["use the shortest duration\n", "use the shortest duration.\n"],
    [
      /\*\*Vegetable matter\*\*[\s\S]*1 minute Using/,
      `* **Vegetable matter:** 1 day
* **Stone or crystal:** 12 hours
* **Precious metals:** 1 hour
* **Gems:** 10 minutes
* **Adamantine or mithral:** 1 minute

Using`,
    ],
  ],
  "disguise-self": [["apperance", "appearance"]],
  "divine-word": [
    ["50hp", "50 hp"],
    ["deafened and dazed", "deafened, and stunned"],
    ["killed instantly. Regardless", "killed instantly\n\nRegardless"],
  ],
  "guards-and-wards": [["suggestion mentally. The whole", "suggestion mentally.\n\nThe whole"]],
  "mirror-image": [
    ["illusionary", "illusory"],
    ["to determine  roll a d20 to determine", "to determine"],
  ],
  reincarnate: [
    ["a d 100", "a d100"],
    [/ ?\*\*(\d\d-\d\d)\*\* ([^*\n]+?)(?= \*\*| ?\n)/g, "\n* **$1:** $2"],
  ],
  scrying: [
    [
      /\*\*Knowledge & Save[\s\S]*the like -10/,
      `**Knowledge and save modifier**
* Secondhand (you have heard of the target): +5
* Firsthand (you have met the target): +0
* Familiar (you know the target well): -5

**Connection and save modifier**
* Likeness or picture: -2
* Possession or garment: -4
* Body part, lock of hair, bit of nail, or the like: -10
`,
    ],
  ],
  symbol: [["10d 10", "10d10"]],
  teleport: [
    [
      "consults the table.",
      `consults the table.

* **Permanent circle:** on target 01-100
* **Associated object:** on target 01-100
* **Very familiar:** mishap 01-05, similar area 06-13, off target 14-24, on target 25-100
* **Seen casually:** mishap 01-33, similar area 34-43, off target 44-53, on target 54-100
* **Viewed once:** mishap 01-43, similar area 44-53, off target 54-73, on target 74-100
* **Description:** mishap 01-43, similar area 44-53, off target 54-73, on target 74-100
* **False destination:** mishap 01-50, similar area 51-100`,
    ],
  ],
  "unseen-servant": [["pouring wind", "pouring wine"]],
};

/** Texto em inglês pronto para mostrar. Sai com erro se um trecho a corrigir não está mais na fonte. */
export function englishText(key, raw) {
  let text = raw.trim();
  for (const [wrong, right] of TEXT_FIXES[key] ?? []) {
    const fixed = text.replace(wrong, right);
    if (fixed === text) throw new Error(`Correção sem trecho na fonte: ${key} ${wrong}`);
    text = fixed;
  }
  return text
    .split("\n")
    .map((line) =>
      line
        .trim()
        .replace(/^- /, "* ")
        .replace(/^#+ (.+)$/, "**$1**"),
    )
    .join("\n")
    .replace(/\bDM\b/g, "GM")
    .replace(/(\d)gp\b/g, "$1 gp")
    .replace(/\b(strength|dexterity|constitution|intelligence|wisdom|charisma) saving/g, (found) => found[0].toUpperCase() + found.slice(1));
}

export const FIXED_SPELLS = [...Object.keys(TEXT_FIXES), ...Object.keys(MATERIAL_FIXES)];
