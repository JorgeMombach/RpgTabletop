/** Busca de ações (Ctrl+K, B-32): como um texto digitado casa com um comando. Puro, testado no servidor. */

/** Sem acento e em minúscula: "câmera" acha "camera". */
export const fold = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/**
 * Nota de um resultado para a busca: o nome igual ao que foi digitado vem primeiro ("fogo" antes de "Fogo-fátuo"), depois o que começa com ele, depois uma palavra do nome
 * que começa com ele, depois o nome ou o grupo que contém. Cada palavra digitada tem que aparecer. -1 = não serve.
 */
export function matchScore(query: string, label: string, group: string): number {
  const words = fold(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return 0;
  const name = fold(label);
  const all = `${name} ${fold(group)}`;
  if (!words.every((word) => all.includes(word))) return -1;
  const first = words[0];
  if (name === words.join(" ")) return 4;
  if (name.startsWith(first)) return 3;
  if (name.split(/[^\p{L}\p{N}]+/u).some((part) => part.startsWith(first))) return 2;
  return name.includes(first) ? 1 : 0;
}

/** Quantas linhas a busca mostra. */
export const RESULT_LIMIT = 60;
/** Linhas guardadas para os nomes do jogo quando os comandos sozinhos encheriam a lista. */
const NAMES_RESERVED = 20;

interface Searchable {
  label: string;
  /** Texto pequeno ao lado do nome (de quem é o item): também casa com a busca. */
  detail?: string;
  /** Outras palavras que também acham o comando ("sussurro" no chat): valem menos que o nome. */
  words?: string;
  /** Nem com o nome igual passa na frente do que só começa com ele: o item *Tocha* do catálogo e a ferramenta *Tochas* (B-100). */
  yields?: boolean;
}

/** O outro nome inteiro ("fireball" para *Bola de fogo*) vale quase como o próprio. */
function itemScore(query: string, { label, detail = "", words = "", yields }: Searchable, group: string): number {
  const nameScore = matchScore(query, label, `${detail} ${words} ${group}`);
  const score = yields ? Math.min(nameScore, 3) : nameScore;
  return words && fold(words) === fold(query.trim()) ? Math.max(score, 3) : score;
}

/**
 * Resultados em ordem: nota da busca e, na mesma nota, comandos antes dos nomes do jogo (B-72). O corte tira nomes
 * antes de comandos: há muito mais objetos, itens e sons do que comandos, e uma letra só os enterraria.
 */
export function rankResults<Item extends Searchable>(
  query: string,
  commands: readonly Item[],
  names: readonly Item[],
  groupOf: (item: Item) => string,
): Item[] {
  const scored = (items: readonly Item[]) =>
    items
      .map((item) => ({ item, score: itemScore(query, item, groupOf(item)) }))
      .filter((result) => result.score >= 0)
      .sort((first, second) => second.score - first.score);
  const foundCommands = scored(commands);
  const foundNames = scored(names);
  const commandRows = foundCommands.slice(0, RESULT_LIMIT - Math.min(NAMES_RESERVED, foundNames.length));
  const nameRows = foundNames.slice(0, RESULT_LIMIT - commandRows.length);
  // `sort` é estável: na mesma nota fica a ordem daqui, comandos primeiro.
  return [...commandRows, ...nameRows].sort((first, second) => second.score - first.score).map((result) => result.item);
}
