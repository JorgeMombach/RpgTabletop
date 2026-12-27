import { Anchor, Badge, Group, Progress, Stack, Text, Tooltip, UnstyledButton } from "@mantine/core";
import { IconCheck, IconChevronRight } from "@tabler/icons-react";
import type { ClientState } from "@rpg/shared";
import { useT, type MessageKey } from "../i18n";
import { openGmPanel } from "./gmMode";
import { startTrail } from "../tour/runTrail";
import { Panel } from "./Panel";
import { chooseGridOnly, skipSetup, useSetupFlags } from "./setupFlags";

interface Step {
  id: "map" | "mobs" | "players";
  title: MessageKey;
  hint: MessageKey;
  done: boolean;
  anchor: string;
}

/**
 * Cartão "Preparar a mesa" (L8), só do mestre, no topo da aba Combate: Mapa → Monstros → Convidar jogadores.
 * Cada passo leva à aba e ao painel certos; os passos se marcam sozinhos pelo estado da mesa (convidar
 * conta feito se algum jogador entrou ou já existe personagem, de uma sessão carregada). Some quando os
 * três estão feitos ou com "Pular".
 */
export function SetupCard({ state }: { state: ClientState }) {
  const t = useT();
  const flags = useSetupFlags();

  const steps: Step[] = [
    { id: "map", title: "setup.map", hint: "setup.mapHint", done: state.battle.map.hasImage || !!state.battle.map.frame || !!flags.gridOnly, anchor: "map" },
    {
      id: "mobs",
      title: "setup.mobs",
      hint: "setup.mobsHint",
      done: state.battle.mobs.length > 0 || state.templates.length > 0,
      anchor: "bestiary",
    },
    {
      id: "players",
      title: "setup.players",
      hint: "setup.playersHint",
      done: state.players.some((p) => p.role === "player") || state.allies.length > 0,
      anchor: "invite",
    },
  ];
  const doneCount = steps.filter((s) => s.done).length;
  if (flags.skipped || doneCount === steps.length || state.self.role !== "gm") return null;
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
          <UnstyledButton key={s.id} className={`setup-step${s.done ? " done" : ""}${s.id === next ? " next" : ""}`} onClick={() => openGmPanel(s.anchor)}>
            <span className="setup-num" aria-hidden>
              {s.done ? <IconCheck size={15} stroke={3} /> : i + 1}
            </span>
            <span style={{ flex: 1, minWidth: 0 }}>
              <Text size="sm" fw={700} td={s.done ? "line-through" : undefined} c={s.done ? "dimmed" : undefined}>
                {t(s.title)}
              </Text>
              <Text size="xs" c="dimmed" lh={1.3}>
                {t(s.hint)}
                {s.id === "map" && !s.done && (
                  <>
                    {" "}
                    <Anchor
                      component="span"
                      size="xs"
                      c="bronze.4"
                      onClick={(e) => {
                        e.stopPropagation();
                        chooseGridOnly();
                      }}
                    >
                      {t("setup.gridOnly")}
                    </Anchor>
                  </>
                )}
              </Text>
            </span>
            <IconChevronRight size={14} className="setup-go" aria-hidden />
          </UnstyledButton>
        ))}
      </Stack>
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
