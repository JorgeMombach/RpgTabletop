import { Button, Tooltip } from "@mantine/core";
import { IconMapPin } from "@tabler/icons-react";
import type { ClientState, Combatant } from "@rpg/shared";
import { useT } from "../i18n";
import { toast } from "../notify";
import { placeOffer } from "../placeOffer";
import { setPlacing } from "../store";

interface Props {
  state: ClientState;
  c: Combatant;
  /** O que fechar antes (a ficha cobre o mapa); `false` = a pessoa preferiu ficar. */
  leave?: () => Promise<boolean>;
}

/** Quem está fora do mapa entra por aqui (B-71): o próximo clique no mapa diz onde. Some quando ele já está lá. */
export function PlaceButton({ state, c, leave }: Props) {
  const t = useT();
  const offer = placeOffer(state, c);
  if (!offer) return null;
  const place = async () => {
    // No toque não há dica: o motivo vem num aviso.
    if (offer === "locked") return toast({ kind: "info", text: t("rules.moveLocked") });
    if (leave && !(await leave())) return;
    setPlacing({ ids: [c.id], fromId: c.summonerId });
  };
  return (
    // `data-disabled` (e não `disabled`) para a dica explicar o porquê.
    <Tooltip label={t("rules.moveLocked")} disabled={offer === "ready"}>
      <Button
        data-tour="selected-place"
        variant="default"
        leftSection={<IconMapPin size={16} />}
        data-disabled={offer === "locked" || undefined}
        aria-disabled={offer === "locked" || undefined}
        style={{ flex: "none" }}
        onClick={() => void place()}
      >
        {t("selected.onMap")}
      </Button>
    </Tooltip>
  );
}
