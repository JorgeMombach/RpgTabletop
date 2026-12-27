// O que os cartões de marcador têm em comum: o do mapa do mundo (B-36) e o da cena (B-91).
import { Box, Button, SimpleGrid, Text, Tooltip, UnstyledButton } from "@mantine/core";
import { IconBook } from "@tabler/icons-react";
import { SCENE_MARKER_ICONS, type SceneMarkerIcon, type WorldPinIcon } from "@rpg/shared";
import type { ReactNode } from "react";
import { useT } from "../i18n";
import { PIN_ICON_PATHS } from "../map/world/pinIcons";
import { useApp } from "../store";
import { openJournal } from "./JournalWindow";

/** Um quadradinho de escolher: o escolhido tem a borda de bronze. */
export function Choice({ name, chosen, onPick, children }: { name: string; chosen: boolean; onPick: () => void; children: ReactNode }) {
  return (
    <UnstyledButton
      aria-label={name}
      aria-pressed={chosen}
      onClick={onPick}
      p={3}
      style={{
        display: "block",
        width: "100%",
        borderRadius: 4,
        border: `1px solid var(--mantine-color-${chosen ? "bronze-4" : "dark-4"})`,
        background: chosen ? "var(--mantine-color-dark-5)" : undefined,
      }}
    >
      {children}
    </UnstyledButton>
  );
}

function PinIcon({ icon }: { icon: WorldPinIcon }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      style={{ display: "block", width: "100%" }}
    >
      <path d={PIN_ICON_PATHS[icon]} />
    </svg>
  );
}

/** Os ícones de marcador, sem *O grupo*. `chosen` nulo: nenhum (o marcador do mundo com imagem). */
export function PinIconGrid({ chosen, onPick }: { chosen: WorldPinIcon | null; onPick: (icon: SceneMarkerIcon) => void }) {
  const t = useT();
  return (
    <div>
      <Text size="sm" fw={500} mb={4}>
        {t("worldMap.icon")}
      </Text>
      <SimpleGrid cols={7} spacing={3} verticalSpacing={3}>
        {SCENE_MARKER_ICONS.map((icon) => (
          <Tooltip key={icon} label={t(`worldMap.icon.${icon}`)}>
            <Box>
              <Choice name={t(`worldMap.icon.${icon}`)} chosen={icon === chosen} onPick={() => onPick(icon)}>
                <PinIcon icon={icon} />
              </Choice>
            </Box>
          </Tooltip>
        ))}
      </SimpleGrid>
    </div>
  );
}

/** Abre a entrada ligada ao marcador; para o jogador ela só existe se estiver liberada. */
export function ReadJournal({ entryId }: { entryId: string | undefined }) {
  const t = useT();
  const entry = useApp((s) => s.journal.find(({ id }) => id === entryId));
  if (!entry) return null;
  return (
    <Button variant="default" leftSection={<IconBook size={14} />} onClick={() => void openJournal(entry.id)} title={entry.title}>
      {t("worldMap.readJournal")}
    </Button>
  );
}
