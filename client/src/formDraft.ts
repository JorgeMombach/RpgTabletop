// Rascunho de formulário nesta aba do navegador (B-84): recarregar a página no meio não perde o que foi digitado.

const PREFIX = "rpg.draft.";

export function readDraft(key: string): unknown {
  try {
    return JSON.parse(sessionStorage.getItem(PREFIX + key) ?? "null");
  } catch {
    return null;
  }
}

export function writeDraft(key: string, draft: object | null) {
  try {
    if (draft) sessionStorage.setItem(PREFIX + key, JSON.stringify(draft));
    else sessionStorage.removeItem(PREFIX + key);
  } catch {
    // sem armazenamento: recarregar perde o rascunho
  }
}

/** Número digitado guarda número ou texto vazio: os dois tipos valem no lugar um do outro. */
const isInput = (value: unknown) => typeof value === "string" || typeof value === "number";

/** Junta o rascunho guardado aos valores iniciais: só entra o campo que existe no formulário e tem o mesmo tipo. */
export function restoreFields<Fields extends object>(initial: Fields, stored: unknown): Fields {
  if (typeof stored !== "object" || stored === null) return initial;
  const saved = new Map(Object.entries(stored));
  const fields = { ...initial };
  for (const field of Object.keys(initial) as (keyof Fields & string)[]) {
    const value: unknown = saved.get(field);
    const before: unknown = initial[field];
    if (value === undefined || value === null) continue;
    if (typeof before === "object" && before !== null) {
      if (typeof value === "object") Object.assign(fields, { [field]: restoreFields(before, value) });
    } else if (typeof value === typeof before || (isInput(value) && (isInput(before) || before === null))) Object.assign(fields, { [field]: value });
  }
  return fields;
}
