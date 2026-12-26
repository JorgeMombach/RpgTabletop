// Formulários abertos numa janela (ficha, baú) com algo digitado e não salvo (B-84). Quem marca é o `useUnsaved`.

export interface UnsavedForms {
  /** Marca um formulário como mudado; devolve como desmarcar (salvou, cancelou ou voltou ao que era). */
  add(): () => void;
  /** Há algo que se perde se a janela fechar agora? */
  any(): boolean;
}

/** Com `parent`, o que é marcado aqui conta lá também: a aba da ficha dentro da ficha. */
export function createUnsavedForms(parent?: UnsavedForms | null): UnsavedForms {
  const changed = new Set<symbol>();
  return {
    add() {
      const form = Symbol("formulário");
      changed.add(form);
      const removeFromParent = parent?.add();
      return () => {
        changed.delete(form);
        removeFromParent?.();
      };
    },
    any: () => changed.size > 0,
  };
}

/** Os campos em texto, para comparar com os de quando o formulário abriu. O campo de número ora devolve número, ora texto. */
export const formSnapshot = (fields: unknown): string => JSON.stringify(fields, (_key, value: unknown) => (typeof value === "number" ? String(value) : value));

/** Os da ficha completa e os do editor de baú. */
export const sheetForms = createUnsavedForms();
export const chestForms = createUnsavedForms();
