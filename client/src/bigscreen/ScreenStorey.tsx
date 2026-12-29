import { Paper, Text } from "@mantine/core";
import { IconStairs } from "@tabler/icons-react";
import type { ClientState } from "@rpg/shared";
import { useApp } from "../store";

/**
 * O andar que o telão mostra (B-88): o nome no canto, e um véu que abre a cada troca. Sem ele, a mesa veria um andar
 * virar o outro no mesmo lugar, com o chão ainda se desenhando. Com um andar só, nada aparece.
 */
export function ScreenStorey({ storeys }: Pick<ClientState, "storeys">) {
  const reduceFx = useApp((app) => app.reduceFx);
  const name = storeys?.list.find(({ id }) => id === storeys.seen)?.name;
  if (!storeys || !name) return null;
  return (
    <>
      {!reduceFx && <div key={storeys.seen} className="big-screen-storey-veil" />}
      <Paper className="big-screen-storey" px="md" py="xs" shadow="md">
        <IconStairs size={22} aria-hidden />
        <Text ff="heading" size="xl" fw={700} truncate>
          {name}
        </Text>
      </Paper>
    </>
  );
}
