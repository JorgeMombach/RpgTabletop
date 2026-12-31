import { Button, Group, Text } from "@mantine/core";
import { notifications } from "@mantine/notifications";
import { IconAlertTriangle, IconArrowBackUp, IconCheck, IconFeather } from "@tabler/icons-react";
import type { CSSProperties } from "react";

interface ToastAction {
  label: string;
  run: () => void;
  onward?: boolean;
}

export interface ToastInput {
  /** Aviso (bronze), confirmação de algo que deu certo (verde-cobre) ou erro/recusa (sangue). */
  kind: "info" | "success" | "error";
  text: string;
  /** Botão na própria notificação: "Desfazer", com a seta de volta, ou outro passo (`onward`), sem ícone. */
  action?: ToastAction;
  /** Outro passo possível, ao lado do primeiro: com dois, os botões descem para a linha de baixo. */
  other?: ToastAction;
  /** O aviso novo toma o lugar do anterior com a mesma marca: o que se repete a cada tecla não empilha. */
  mark?: string;
}

const ICON = { info: IconFeather, success: IconCheck, error: IconAlertTriangle };

let seq = 0;
const lastOf = new Map<string, string>();

/**
 * Aviso rápido no rodapé (notificações do Mantine), em placa de couro com medalhão (L7): entra subindo, o erro
 * treme uma vez, e um fio embaixo mostra o tempo que falta (o Mantine pausa com o mouse em cima; o fio também).
 * Devolve como tirá-lo da tela antes da hora.
 */
export function toast({ kind, text, action, other, mark }: ToastInput, ttlMs = 6000): () => void {
  const id = `toast-${++seq}`;
  if (mark) {
    const last = lastOf.get(mark);
    if (last) notifications.hide(last);
    lastOf.set(mark, id);
  }
  const Icon = ICON[kind];
  const button = ({ label, run, onward }: ToastAction) => (
    <Button
      size="compact-xs"
      variant="default"
      style={{ flexShrink: 0 }}
      leftSection={onward ? undefined : <IconArrowBackUp size={12} />}
      onClick={() => {
        run();
        notifications.hide(id);
      }}
    >
      {label}
    </Button>
  );
  notifications.show({
    id,
    color: kind === "error" ? "red" : kind === "success" ? "copper" : "bronze",
    className: `game-toast ${kind}`,
    style: { "--toast-ttl": `${ttlMs}ms` } as CSSProperties,
    icon: <Icon size={16} />,
    autoClose: ttlMs,
    withBorder: true,
    message: (
      <>
        {action ? (
          <Group justify="space-between" wrap={other ? "wrap" : "nowrap"} gap={other ? 6 : "sm"}>
            <Text size="sm">{text}</Text>
            {other ? (
              <Group gap={6}>
                {button(action)}
                {button(other)}
              </Group>
            ) : (
              button(action)
            )}
          </Group>
        ) : (
          text
        )}
        <span className="toast-timer" aria-hidden />
      </>
    ),
  });
  return () => notifications.hide(id);
}
