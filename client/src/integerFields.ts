import { t } from "./i18n";
import { integerInput, type Fraction } from "./integerInput";
import { toast } from "./notify";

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
  for (const type of ["focusout", "pointerdown"]) document.addEventListener(type, forget, true);
  document.addEventListener("keydown", (event) => /^(Arrow|Home|End|Enter|Escape|Tab)/.test(event.key) && forget(), true);
}
