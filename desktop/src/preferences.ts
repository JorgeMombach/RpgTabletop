// Configurações do mestre no app (B-03, fase 2). A mesa guarda as dela no localStorage, que o Chromium separa por
// endereço: com a porta 3000 ocupada, o app abre na 3001 e tudo aparecia zerado. Aqui fica o que vai também para um
// arquivo do app. Sem `fs` nem Electron: este arquivo vai junto no preload, que roda isolado.

/** Escolhas da pessoa: valem em qualquer mesa. */
export const PREFERENCE_KEYS = [
  "rpg.attack",
  "rpg.collapsedPanels",
  "rpg.columnCollapsed",
  "rpg.columnWidths",
  "rpg.dicePrefs",
  "rpg.gmMode",
  "rpg.gmTabs",
  "rpg.inviteAddress",
  "rpg.lang",
  "rpg.layout",
  "rpg.logWindow",
  "rpg.name",
  "rpg.propCatalog",
  "rpg.tourDone",
  "rpg.tourOffered",
  "rpg.versionDismissed",
  "rpg.volume",
  "world.labelSeenBy",
  "world.pinSeenBy",
  "world.placeSeenBy",
] as const;

/** De uma mesa só (identidade, chave de mestre, o que estava aberto): nunca vai para o arquivo. */
export const TABLE_KEYS = [
  "journal.seenAt",
  "rpg.draft.",
  "rpg.gmKey",
  "rpg.handoutDismissed",
  "rpg.mobileTab",
  "rpg.savedAt",
  "rpg.screenToken",
  "rpg.selection",
  "rpg.sessionToken",
  "rpg.setup",
  "rpg.tourOpen",
] as const;

/** `null`: a pessoa apagou (ex.: o nome, ao sair da mesa). Chave ausente: nunca foi guardada. */
export type Preferences = Partial<Record<(typeof PREFERENCE_KEYS)[number], string | null>>;

/** Maior que qualquer configuração de verdade; passou disso, não é configuração. */
const MAX_VALUE_LENGTH = 100_000;

/** Lê o que veio do arquivo ou da página, só com as chaves conhecidas e valores de texto. */
export function parsePreferences(data: unknown): Preferences {
  const preferences: Preferences = {};
  if (typeof data !== "object" || data === null) return preferences;
  const values = new Map<string, unknown>(Object.entries(data));
  for (const key of PREFERENCE_KEYS) {
    const value = values.get(key);
    if (value === null || (typeof value === "string" && value.length <= MAX_VALUE_LENGTH)) preferences[key] = value;
  }
  return preferences;
}

type PageStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

/** Antes de a mesa abrir: o arquivo vale mais que o guardado neste endereço. O que o arquivo não conhece fica como está. */
export function restorePreferences(saved: Preferences, storage: PageStorage): void {
  for (const key of PREFERENCE_KEYS) {
    const value = saved[key];
    if (typeof value === "string") storage.setItem(key, value);
    else if (value === null) storage.removeItem(key);
  }
}

/** As configurações de agora. O que sumiu da página só vira `null` se já esteve guardado. */
export function collectPreferences(saved: Preferences, storage: PageStorage): Preferences {
  const current: Preferences = {};
  for (const key of PREFERENCE_KEYS) {
    const value = storage.getItem(key);
    if (value !== null) current[key] = value;
    else if (key in saved) current[key] = null;
  }
  return current;
}
