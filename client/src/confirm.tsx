import { Text } from "@mantine/core";
import { modals, useModals } from "@mantine/modals";
import { useEffect, useState, type ReactNode } from "react";
import { t } from "./i18n";

interface ConfirmOptions {
  title: string;
  message: ReactNode;
  confirmLabel?: string;
  /** Ação destrutiva: botão vermelho. */
  danger?: boolean;
}

/** Confirmação no padrão do app (substitui o `confirm()` nativo do navegador). */
export function confirmAction({ title, message, confirmLabel, danger }: ConfirmOptions): Promise<boolean> {
  return new Promise((resolve) => {
    modals.openConfirmModal({
      title,
      children: typeof message === "string" ? <Text size="sm">{message}</Text> : message,
      labels: { confirm: confirmLabel ?? t("common.confirm"), cancel: t("common.cancel") },
      confirmProps: danger ? { color: "red" } : undefined,
      onConfirm: () => resolve(true),
      onCancel: () => resolve(false),
      onClose: () => resolve(false),
    });
  });
}

/**
 * Há uma pergunta aberta (confirmação, conflito de edição)? Para a janela de baixo não fechar com o Esc que é dela.
 * Continua `true` até a tecla terminar: a pergunta fecha primeiro, e a janela de baixo recebe o mesmo Esc em seguida.
 */
export function useQuestionOpen(): boolean {
  const open = useModals().modals.length > 0;
  const [covered, setCovered] = useState(open);
  useEffect(() => {
    if (open) {
      setCovered(true);
      return;
    }
    const timer = setTimeout(() => setCovered(false));
    return () => clearTimeout(timer);
  }, [open]);
  return open || covered;
}
