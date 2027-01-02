import { Anchor, Badge, Button, Group, Progress, Stack, Text, Tooltip, UnstyledButton } from "@mantine/core";
import { IconCheck, IconChevronRight } from "@tabler/icons-react";
import type { ClientState } from "@rpg/shared";
import { openGameMenu } from "../gameMenu";
import { useT, type MessageKey } from "../i18n";
import { openGmPanel } from "./gmMode";
import { startTrail } from "../tour/runTrail";
import { NewAllyLink } from "./NewAllyLink";
import { Panel } from "./Panel";
import { chooseGridOnly, skipSetup, useSetupFlags } from "./setupFlags";

interface Step {
  id: "map" | "mobs" | "players";
  title: MessageKey;
  hint: MessageKey;
  done: boolean;
  go: () => void;
}

/**
 * Cartão "Preparar a mesa" (L8), só do mestre, no topo da aba Combate: Mapa → Monstros → Convidar jogadores.
 * Cada passo leva à aba e ao painel certos (convidar, ao menu do jogo); os passos se marcam sozinhos pelo estado da mesa (convidar
 * conta feito se algum jogador entrou ou já existe personagem, de uma sessão carregada). Some quando os
 * três estão feitos, com "Pular" ou quando o combate começa (o topo da coluna fica para a iniciativa).
 */
export function SetupCard({ state }: { state: ClientState }) {
  const t = useT();
  const flags = useSetupFlags();

  const steps: Step[] = [
    {
      id: "map",
      title: "setup.map",
      hint: "setup.mapHint",
      done: state.battle.map.hasImage || !!state.battle.map.frame || !!flags.gridOnly,
      go: () => openGmPanel("map"),
    },
    {
      id: "mobs",
      title: "setup.mobs",
      hint: "setup.mobsHint",
      done: state.battle.mobs.length > 0 || state.templates.length > 0,
      go: () => openGmPanel("bestiary"),
    },
    {
      id: "players",
      title: "setup.players",
      hint: "setup.playersHint",
      done: state.players.some((p) => p.role === "player") || state.allies.length > 0,
      go: () => openGameMenu("invite"),
    },
  ];
  const doneCount = steps.filter((s) => s.done).length;
  if (flags.skipped || state.battle.combat.active || doneCount === steps.length || state.self.role !== "gm") return null;
  const next = steps.find((s) => !s.done)?.id;

  return (
    <Panel
      title={t("setup.title")}
      className="setup-card highlighted"
      aside={
        <Badge color="copper" variant="light" size="sm">
          {t("setup.progress", { n: doneCount })}
        </Badge>
      }
    >
      <Progress value={(doneCount / steps.length) * 100} size={4} color="bronze" mt={-6} />
      <Stack gap={4}>
        {steps.map((s, i) => (
          <UnstyledButton key={s.id} className={`setup-step${s.done ? " done" : ""}${s.id === next ? " next" : ""}`} onClick={s.go}>
            <span className="setup-num" aria-hidden>
              {s.done ? <IconCheck size={15} stroke={3} /> : i + 1}
            </span>
            <span style={{ flex: 1, minWidth: 0 }}>
              <Text size="sm" fw={700} td={s.done ? "line-through" : undefined} c={s.done ? "dimmed" : undefined}>
                {t(s.title)}
              </Text>
              <Text size="xs" c="dimmed" lh={1.3}>
                {t(s.hint)}
              </Text>
            </span>
            <IconChevronRight size={14} className="setup-go" aria-hidden />
          </UnstyledButton>
        ))}
      </Stack>
      {/* Personagem criado também completa o passo dos jogadores (B-71). Alinhado ao texto dele. */}
      {!steps[2].done && <NewAllyLink indent={47} />}
      {/* Botão próprio, fora do passo: dentro dele o teclado não alcançava. */}
      {!steps[0].done && (
        <Button variant="default" onClick={chooseGridOnly}>
          {t("setup.gridOnly")}
        </Button>
      )}
      {/* B-34: o tutorial ensina o mesmo caminho, numa cena de exemplo. */}
      <Text size="xs" c="dimmed">
        {t("tour.setupFirst")}{" "}
        <Anchor component="button" type="button" size="xs" c="bronze.4" onClick={() => void startTrail("m1")}>
          {t("tour.setupLink")}
        </Anchor>
      </Text>
      <Group justify="space-between" gap="xs" className="setup-foot">
        <Text size="xs" c="dimmed">
          {t("setup.footer")}
        </Text>
        <Tooltip label={t("setup.skipTip")}>
          <Anchor component="button" type="button" size="xs" c="dimmed" onClick={skipSetup}>
            {t("setup.skip")}
          </Anchor>
        </Tooltip>
      </Group>
    </Panel>
  );
}
