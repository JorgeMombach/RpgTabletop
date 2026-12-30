import { Indicator, Stack, Tabs, Text } from "@mantine/core";
import { IconMessage, IconUser } from "@tabler/icons-react";
import { useEffect, useRef, type ReactNode } from "react";
import { useT } from "../i18n";
import { useApp } from "../store";
import { LogPanel } from "./DicePanel";
import { showRightTab, useRightTab } from "./rightTab";

/**
 * Coluna da direita em duas abas (B-106): o que se usa na vez (o selecionado e os dados) e a conversa (chat e log). Antes
 * o log ficava no fim da coluna, fora da tela. As duas ficam montadas: trocar de aba não perde o que foi digitado.
 */
export function RightTabs({ selfId, children }: { selfId: string; children: ReactNode }) {
  const t = useT();
  const tab = useRightTab((s) => s.tab);
  const selectedId = useApp((s) => s.selectedId);
  const picks = useApp((s) => s.picks);
  const newest = useApp((s) => s.state?.log.at(-1)?.id);

  // Escolheu alguém no mapa: mostra ele.
  useEffect(() => {
    if (selectedId) showRightTab("sheet");
  }, [selectedId, picks]);

  // Ponto na aba do log quando chega algo com ela fechada.
  const seen = useRef(newest);
  if (tab === "log") seen.current = newest;
  const news = tab !== "log" && newest !== undefined && newest !== seen.current;

  return (
    <Tabs value={tab} onChange={(value) => showRightTab(value === "log" ? "log" : "sheet")} className="gm-tabs">
      <Tabs.List grow className="gm-tabs-list" style={{ flexWrap: "nowrap" }}>
        <Tabs.Tab value="sheet" px={2} py={6}>
          <Stack gap={2} align="center">
            <IconUser size={18} />
            <Text size="xs" lh={1.1}>
              {t("right.sheet")}
            </Text>
          </Stack>
        </Tabs.Tab>
        <Tabs.Tab value="log" px={2} py={6}>
          <Indicator disabled={!news} size={7} offset={2} color="bronze">
            <Stack gap={2} align="center">
              <IconMessage size={18} />
              <Text size="xs" lh={1.1}>
                {t("dice.goToLog")}
              </Text>
            </Stack>
          </Indicator>
        </Tabs.Tab>
      </Tabs.List>
      <Tabs.Panel value="sheet" className="gm-tabs-panel">
        {children}
      </Tabs.Panel>
      <Tabs.Panel value="log" className="gm-tabs-panel">
        <LogPanel selfId={selfId} shown={tab === "log"} />
      </Tabs.Panel>
    </Tabs>
  );
}
