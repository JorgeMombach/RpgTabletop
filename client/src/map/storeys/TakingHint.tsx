import { Button, Group, Paper, Text, Tooltip } from "@mantine/core";
import { useT } from "../../i18n";
import { cancelTaking, finishTaking, type StoreyTaking } from "./storeyTaking";

/** O que fazer com o clique enquanto o mestre leva alguém a outro andar (B-104): clicar onde chega, ou manter a casa. */
export function TakingHint({ taking, compact }: { taking: StoreyTaking; compact: boolean }) {
  const t = useT();
  const who = { name: taking.leader, n: taking.ids.length - 1 };
  const many = taking.ids.length > 1;
  return (
    <Paper className="map-hint top" px="md" py="sm" shadow="md">
      <Text size="sm" c="bronze.4" ta="center">
        {t(many ? "storeys.takeWhereMany" : "storeys.takeWhere", who)} {t(compact ? "storeys.takeTap" : "storeys.takeEsc")}
      </Text>
      <Group justify="center" mt={6} gap="xs">
        <Tooltip label={t("storeys.takeSameTip")} multiline w={240}>
          <Button size="compact-sm" variant="default" onClick={() => void finishTaking(null)}>
            {t("storeys.takeSame")}
          </Button>
        </Tooltip>
        <Button size="compact-sm" variant="default" onClick={() => void cancelTaking()}>
          {t("place.cancel")}
        </Button>
      </Group>
    </Paper>
  );
}
