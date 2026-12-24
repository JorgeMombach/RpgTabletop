import { Group, Loader, Paper, Text } from "@mantine/core";
import { useEffect, useState } from "react";
import { useT } from "../i18n";
import { useApp } from "../store";
import { useGroundOutputs } from "./ground/groundOutputs";

/** Só avisa depois deste tempo faltando algo: o que sai logo (a placa já tem os programas guardados) não pisca. */
const SHOW_AFTER_MS = 500;
/** Some depois deste tempo sem faltar nada: entre um programa e o próximo há um quadro sem pedido, e o aviso piscaria. */
const HIDE_AFTER_MS = 300;

/**
 * Aviso de que ainda falta desenhar parte da cena (B-81): na primeira vez depois de instalar ou atualizar, a placa leva
 * segundos para preparar cada desenho, e o mapa pela metade parecia pronto. Some sozinho quando não falta nada e quando o
 * mapa volta ao desenho simples (`groundFailed`: ali não há o que esperar).
 */
export function SceneLoading() {
  const t = useT();
  const loading = useGroundOutputs((state) => state.sceneLoading);
  const groundFailed = useApp((state) => state.groundFailed);
  const waiting = loading && !groundFailed;
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setShown(waiting), waiting ? SHOW_AFTER_MS : HIDE_AFTER_MS);
    return () => window.clearTimeout(timer);
  }, [waiting]);

  if (!shown || groundFailed) return null;
  return (
    <Paper className="map-hint top" px="md" py="xs" shadow="md" role="status">
      <Group gap="sm" wrap="nowrap">
        <Loader size="xs" color="bronze" />
        <div>
          <Text size="sm" c="bronze.4">
            {t("map.sceneLoading")}
          </Text>
          <Text size="xs" c="dimmed">
            {t("map.sceneLoadingHint")}
          </Text>
        </div>
      </Group>
    </Paper>
  );
}
