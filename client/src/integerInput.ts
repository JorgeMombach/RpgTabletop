/**
 * Campo numérico do app (todos são de inteiros, menos os marcados com `data-decimal`): o Mantine joga fora a
 * vírgula e junta os dígitos ("7,5" virava 75, B-84). Aqui, o que vem depois da vírgula ou do ponto é que é ignorado, como na conta de meio dano (7,5 → 7).
 */

/** O que foi ignorado depois da vírgula, até a pessoa sair do campo, apagar ou enviar. */
export type Fraction = string;

/** `block`: não deixa o campo receber; `insert`: o que entra no lugar (texto colado). */
export interface IntegerInput {
  fraction: Fraction;
  block: boolean;
  insert?: string;
}

/** O número que o campo mostra, sem a unidade ("45 s", "15 ft"); vazio não é número. `decimal`: a vírgula ou o ponto separa a fração. */
export function fieldNumber(shown: string, decimal = false): number {
  const digits = decimal ? shown.replace(",", ".").replace(/[^\d.-]/g, "") : shown.replace(/[^\d-]/g, "");
  return digits === "" ? NaN : Number(digits);
}

export function integerInput(fraction: Fraction, inputType: string, data: string | null): IntegerInput {
  if (inputType === "deleteContentBackward" && fraction) return { fraction: fraction.slice(0, -1), block: true };
  if (!data || !inputType.startsWith("insert")) return { fraction: "", block: false };
  if (fraction) return { fraction: fraction + data, block: true };
  const at = data.search(/[.,]/);
  if (at < 0) return { fraction: "", block: false };
  const whole = data.slice(0, at);
  return { fraction: data.slice(at), block: true, ...(whole && { insert: whole }) };
}
