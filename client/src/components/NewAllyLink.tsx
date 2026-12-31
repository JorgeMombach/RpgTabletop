import { Anchor } from "@mantine/core";
import { useT } from "../i18n";
import { askNewAlly } from "./newAlly";

/** Quem monta a mesa sozinho também cria personagem (B-71): no cartão *Preparar a mesa* e em *Convidar*. */
export function NewAllyLink({ indent = 0 }: { indent?: number }) {
  const t = useT();
  return (
    <Anchor component="button" type="button" size="xs" c="bronze.4" ta="left" w="fit-content" mih={24} ml={indent} onClick={askNewAlly}>
      {t("setup.newAlly")}
    </Anchor>
  );
}
