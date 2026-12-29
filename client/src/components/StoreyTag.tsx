import { Text } from "@mantine/core";
import { IconStairs } from "@tabler/icons-react";
import type { CombatantView } from "@rpg/shared";
import { storeyAway } from "../map/storeys/storeyList";
import { useT } from "../i18n";
import { useApp } from "../store";

/** O andar de quem não está no que a pessoa vê (B-88). Quem está aqui, ou fora do mapa, não tem etiqueta. */
export function StoreyTag({ c, indent = 0 }: { c: CombatantView; indent?: number }) {
  const t = useT();
  const storey = useApp(({ state }) => state && storeyAway(state, c));
  if (!storey) return null;
  return (
    <Text size="xs" c="dimmed" truncate pl={indent} title={t("row.storey", { storey })}>
      <IconStairs size={12} style={{ verticalAlign: -2, marginRight: 4 }} aria-hidden />
      {storey}
    </Text>
  );
}
