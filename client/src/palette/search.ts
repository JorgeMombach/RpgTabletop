/** Busca de ações (Ctrl+K, B-32): como um texto digitado casa com um comando. Puro, testado no servidor. */

/** Sem acento e em minúscula: "câmera" acha "camera". */
export const fold = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/**
 * Nota de um resultado para a busca: o nome que começa com o que foi digitado vem primeiro, depois uma palavra do nome
 * que começa com ele, depois o nome ou o grupo que contém. Cada palavra digitada tem que aparecer. -1 = não serve.
 */
export function matchScore(query: string, label: string, group: string): number {
  const words = fold(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return 0;
  const name = fold(label);
  const all = `${name} ${fold(group)}`;
  if (!words.every((word) => all.includes(word))) return -1;
  const first = words[0];
  if (name.startsWith(first)) return 3;
  if (name.split(/[^\p{L}\p{N}]+/u).some((part) => part.startsWith(first))) return 2;
  return name.includes(first) ? 1 : 0;
}
