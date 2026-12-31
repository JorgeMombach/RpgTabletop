import { Button, Tooltip } from "@mantine/core";
import { IconMapPin } from "@tabler/icons-react";
import type { CombatantView } from "@rpg/shared";
import { useT } from "../i18n";
import { setPlacing } from "../store";

/**
 * Mobs que ficaram fora do mapa (B-106): o aviso de *Colocar no mapa* passa, e sem lugar no mapa eles não entram na
 * iniciativa. Fica à vista até o último entrar.
 */
export function PlaceMobs({ mobs }: { mobs: CombatantView[] }) {
  const t = useT();
  if (mobs.length === 0) return null;
  const hidden = mobs.filter((mob) => mob.hidden).length;
  const tip = t("mobs.placeAllTip", { names: mobs.map(({ name }) => name).join(", ") });
  return (
    <Tooltip label={hidden > 0 ? `${tip} ${t("mobs.placeHiddenTip")}` : tip} multiline maw={280}>
      <Button variant="default" leftSection={<IconMapPin size={14} />} onClick={() => setPlacing({ ids: mobs.map(({ id }) => id) })}>
        {hidden > 0 ? t("mobs.placeAllHidden", { n: mobs.length, hidden }) : t("mobs.placeAll", { n: mobs.length })}
      </Button>
    </Tooltip>
  );
}
