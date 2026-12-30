import { Text, Tooltip, UnstyledButton } from "@mantine/core";
import { IconStairs } from "@tabler/icons-react";
import type { CombatantView } from "@rpg/shared";
import { useStoreyToVisit, visitCombatant } from "../map/storeys/storeyActions";
import { storeyAway } from "../map/storeys/storeyList";
import { useT } from "../i18n";
import { useApp } from "../store";

interface Props {
  c: CombatantView;
  indent?: number;
  /** Dentro de uma linha que já leva ao andar: só o nome, sem botão. */
  plain?: boolean;
}

/**
 * O andar de quem não está no que a pessoa vê (B-88). Quem está aqui, ou fora do mapa, não tem etiqueta. Onde a pessoa pode
 * ir, clicar leva até lá (B-103); o resto da linha continua só escolhendo, para mexer na vida sem sair do andar.
 */
export function StoreyTag({ c, indent = 0, plain = false }: Props) {
  const t = useT();
  const storey = useApp(({ state }) => state && storeyAway(state, c));
  const target = useStoreyToVisit(c);
  if (!storey) return null;
  const content = (
    <>
      <IconStairs size={12} style={{ verticalAlign: -2, marginRight: 4 }} aria-hidden />
      {storey}
    </>
  );
  if (plain || !target)
    return (
      <Text size="xs" c="dimmed" truncate pl={indent} title={t("row.storey", { storey })}>
        {content}
      </Text>
    );
  const label = t("row.goToStorey", { name: c.name, storey });
  return (
    <Tooltip label={label}>
      <UnstyledButton
        className="storey-tag"
        ml={indent}
        aria-label={label}
        onClick={(event) => {
          event.stopPropagation();
          void visitCombatant(c.id, target.id);
        }}
        onDoubleClick={(event) => event.stopPropagation()}
      >
        <Text span size="xs" truncate display="block">
          {content}
        </Text>
      </UnstyledButton>
    </Tooltip>
  );
}
