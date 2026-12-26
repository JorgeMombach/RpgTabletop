/** Primeiro nome livre a partir do número `from`: "Cena 3" já existe (outra foi apagada)? Vai de "Cena 4" (B-84). */
export function freeName(taken: readonly string[], from: number, nameOf: (number: number) => string): string {
  const used = new Set(taken.map((name) => name.trim().toLowerCase()));
  // um número a mais que os nomes usados já basta para achar um livre
  for (let number = from; number <= from + taken.length; number++) if (!used.has(nameOf(number).trim().toLowerCase())) return nameOf(number);
  return nameOf(from);
}
