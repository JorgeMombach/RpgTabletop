import { t } from "./i18n";
import { fieldNumber, integerInput, type Fraction } from "./integerInput";
import { toast } from "./notify";

/** Campo que aceita fração (o peso do item, B-100): `data-decimal` no `NumberInput`. */
const isDecimal = (input: HTMLInputElement) => input.dataset.decimal !== undefined;

/** Liga a regra em todos os campos numéricos da página, inclusive os que ainda vão abrir. */
export function installIntegerFields() {
  let field: HTMLInputElement | null = null;
  let fraction: Fraction = "";
  const forget = () => {
    fraction = "";
  };
  document.addEventListener(
    "beforeinput",
    (event) => {
      const target = event.target;
      if (!(target instanceof HTMLInputElement) || !target.classList.contains("mantine-NumberInput-input")) return;
      if (target !== field) forget();
      field = target;
      if (isDecimal(target)) return;
      const result = integerInput(fraction, event.inputType, event.data ?? event.dataTransfer?.getData("text/plain") ?? null);
      if (!fraction && result.fraction) toast({ kind: "info", text: t("common.integerOnly") });
      fraction = result.fraction;
      if (!result.block) return;
      event.preventDefault();
      // Passa de novo por aqui, já sem vírgula: `insertText` é o único jeito de o campo tratar como digitação.
      if (result.insert) {
        const rest = fraction;
        forget();
        document.execCommand("insertText", false, result.insert);
        fraction = rest;
      }
    },
    true,
  );
  // Ao sair do campo, o valor fora do limite é trocado pelo limite: diz isso, em vez de trocar em silêncio (B-84).
  document.addEventListener(
    "focusout",
    (event) => {
      const left = event.target;
      if (!(left instanceof HTMLInputElement) || !left.classList.contains("mantine-NumberInput-input")) return;
      const typed = left.value;
      if (typed.trim() === "") return;
      window.setTimeout(() => {
        if (left.isConnected && left.value !== "" && fieldNumber(left.value, isDecimal(left)) !== fieldNumber(typed, isDecimal(left)))
          toast({ kind: "info", text: t("common.valueAdjusted", { value: left.value }) });
      });
    },
    true,
  );
  for (const type of ["focusout", "pointerdown"]) document.addEventListener(type, forget, true);
  document.addEventListener("keydown", (event) => /^(Arrow|Home|End|Enter|Escape|Tab)/.test(event.key) && forget(), true);
}
