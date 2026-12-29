// Conferência dos textos traduzidos dos catálogos (magias, B-90; itens, B-100).

/** Números e dados de um texto, sem o separador de milhar, para comparar os idiomas. */
export const numbersOf = (text: string) =>
  (
    text
      .toLowerCase()
      .replace(/(\d)[.,](\d{3})(?!\d)/g, "$1$2")
      .match(/\d+(d\d+)?/g) ?? []
  ).sort();

/** Quantas vezes o padrão aparece. */
export const countOf = (text: string, pattern: RegExp) => (text.match(pattern) ?? []).length;
