import { List, Stack, Text } from "@mantine/core";
import { useT } from "../i18n";
import { SCENE_LOSSES } from "../sceneLosses";

/** As linhas do que some da cena (dentro de um `List`). */
export function SceneLossItems() {
  const t = useT();
  return SCENE_LOSSES.map((loss) => <List.Item key={loss}>{t(loss)}</List.Item>);
}

/** Mensagem da confirmação de apagar uma cena. */
export function RemoveSceneMessage() {
  const t = useT();
  return (
    <Stack gap="xs">
      <Text size="sm">{t("scenes.removeMessage")}</Text>
      <List size="sm" spacing={2}>
        <SceneLossItems />
      </List>
      <Text size="sm" fw={600}>
        {t("loss.noUndo")}
      </Text>
    </Stack>
  );
}
