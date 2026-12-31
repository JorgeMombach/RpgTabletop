import { Button, Tooltip, type ButtonProps } from "@mantine/core";
import type { ReactNode } from "react";

/**
 * Botão da barra do topo: ícone e nome. Sem largura para os nomes (e no celular), fica só o ícone; quem decide é o CSS
 * (`.top-btn`, pela largura da própria barra), e o nome completo continua na dica e no `aria-label`.
 */
export function TopButton({
  tip,
  text,
  icon,
  className = "",
  onClick,
  ...rest
}: { tip: string; text: ReactNode; icon: ReactNode; onClick: () => void; "data-tour"?: string } & Pick<ButtonProps, "className" | "loading">) {
  return (
    <Tooltip label={tip}>
      <Button variant="subtle" color="gray" className={`top-btn ${className}`} aria-label={tip} onClick={onClick} {...rest}>
        {icon}
        <span className="top-btn-text">{text}</span>
      </Button>
    </Tooltip>
  );
}
