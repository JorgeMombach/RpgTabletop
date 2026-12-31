import { ActionIcon, Group, Indicator, SegmentedControl, Text, Tooltip, UnstyledButton } from "@mantine/core";
import { IconMessage, IconSwords, IconUsers, IconX } from "@tabler/icons-react";
import type { ClientState, Combatant } from "@rpg/shared";
import { useRef, type ReactNode } from "react";
import { allCombatants } from "../../format";
import { useT, type MessageKey } from "../../i18n";
import { useApp } from "../../store";
import { AlliesPanel } from "../AlliesPanel";
import { CombatantRow } from "../CombatantRow";
import { LogPanel } from "../DicePanel";
import { EffectsPanel } from "../EffectsPanel";
import { GM_TABS } from "../gmLayout";
import { showGm, useGmView } from "../gmMode";
import { GmCast, GmTabContent, TAB_INFO, useTurnDot } from "../GmTabs";
import { InitiativePanel } from "../InitiativePanel";
import { HideToggle } from "../MobsPanel";
import { Panel } from "../Panel";
import { PlayersPanel } from "../PlayersPanel";
import { SetupCard } from "../SetupCard";
import type { Drawer } from "./drawers";
import { isGmTab, setDrawer, useOpenView } from "./openView";

const DRAWER_INFO: Record<Drawer, { label: MessageKey; icon: typeof IconSwords }> = {
  ...TAB_INFO,
  party: { label: "open.party", icon: IconUsers },
  chat: { label: "dice.goToLog", icon: IconMessage },
};
const GM_DRAWERS: readonly Drawer[] = [...GM_TABS, "chat"];
const PLAYER_DRAWERS: readonly Drawer[] = ["combat", "party", "chat"];

/** Abre a gaveta; a aberta fecha. *Combate* e *Cena* são do jogo: voltam ao *Jogar*. */
function toggleDrawer(id: Drawer) {
  if (useOpenView.getState().drawer === id) return setDrawer(null);
  if (id === "combat" || id === "scene") showGm("play", id);
  setDrawer(id);
}

/** As abas do mapa aberto, na barra do topo: cada uma abre e fecha uma gaveta. */
export function OpenNav({ gm }: { gm: boolean }) {
  const t = useT();
  const drawer = useOpenView((view) => view.drawer);
  const turnDot = useGmView((view) => view.turnDot);
  const newest = useApp((s) => s.state?.log.at(-1)?.id);
  // Ponto na conversa quando chega algo com ela fechada.
  const seen = useRef(newest);
  if (drawer === "chat") seen.current = newest;
  const news = newest !== undefined && newest !== seen.current;
  return (
    <nav className="open-nav" aria-label={t("open.nav")}>
      {(gm ? GM_DRAWERS : PLAYER_DRAWERS).map((id) => {
        const { label, icon: Icon } = DRAWER_INFO[id];
        const dot = (id === "chat" && news) || (id === "combat" && gm && turnDot);
        return (
          <Tooltip key={id} label={t(label)}>
            <UnstyledButton className="open-tab" aria-label={t(label)} aria-expanded={drawer === id} data-drawer={id} onClick={() => toggleDrawer(id)}>
              <Indicator disabled={!dot} size={7} offset={2} color="bronze">
                <Icon size={18} />
              </Indicator>
              <span>{t(label)}</span>
            </UnstyledButton>
          </Tooltip>
        );
      })}
    </nav>
  );
}

/**
 * Gaveta à esquerda do mapa aberto. Os painéis são os das colunas; as já abertas ficam montadas, para trocar de uma para
 * outra não perder o que foi digitado.
 */
export function OpenDrawer({ state }: { state: ClientState }) {
  const t = useT();
  const drawer = useOpenView((view) => view.drawer);
  const gm = state.self.role === "gm";
  useTurnDot(state, () => useGmView.getState().mode === "play");
  const opened = useRef(new Set<Drawer>());
  if (drawer) opened.current.add(drawer);
  if (opened.current.size === 0) return null;
  return (
    <aside className="col open-drawer" hidden={!drawer} aria-label={drawer ? t(DRAWER_INFO[drawer].label) : undefined}>
      <Group justify="space-between" wrap="nowrap" className="open-drawer-head">
        <Text ff="heading" className="open-drawer-title" c="bronze.4">
          {drawer && t(DRAWER_INFO[drawer].label)}
        </Text>
        <Tooltip label={t("open.closeDrawer")}>
          <ActionIcon onClick={() => setDrawer(null)} aria-label={t("open.closeDrawer")}>
            <IconX size={18} />
          </ActionIcon>
        </Tooltip>
      </Group>
      {[...opened.current].map((id) => (
        <div key={id} className="open-drawer-body" hidden={id !== drawer}>
          <DrawerContent id={id} state={state} gm={gm} shown={id === drawer} />
        </div>
      ))}
    </aside>
  );
}

function DrawerContent({ id, state, gm, shown }: { id: Drawer; state: ClientState; gm: boolean; shown: boolean }): ReactNode {
  if (id === "chat") return <LogPanel selfId={state.self.id} shown={shown} />;
  if (gm && id === "combat") return <GmCombat state={state} />;
  if (gm && isGmTab(id)) return <GmTabContent tab={id} state={state} />;
  if (id === "party")
    return (
      <>
        <AlliesPanel state={state} />
        <PlayersPanel state={state} />
      </>
    );
  return (
    <>
      <InitiativePanel state={state} inDrawer />
      <EffectsPanel state={state} />
    </>
  );
}

/** Combate do mestre: uma lista só com quem luta e quem está escondido; *Elenco* cria e cuida das criaturas. */
function GmCombat({ state }: { state: ClientState }) {
  const t = useT();
  const view = useOpenView((open) => open.combatView);
  const hidden = allCombatants(state).filter((c) => c.hidden) as Combatant[];
  const selectedId = useApp((s) => s.selectedId);
  return (
    <>
      <SegmentedControl
        style={{ flex: "none" }}
        fullWidth
        value={view}
        onChange={(value) => useOpenView.setState({ combatView: value === "cast" ? "cast" : "fight" })}
        data={[
          { value: "fight", label: t("open.fight") },
          { value: "cast", label: t("open.cast") },
        ]}
        aria-label={t("open.show")}
      />
      {view === "cast" ? (
        <GmCast state={state} />
      ) : (
        <>
          <SetupCard state={state} />
          <InitiativePanel state={state} inDrawer />
          {hidden.length > 0 && (
            <Panel title={t("open.outside")}>
              <Text size="xs" c="dimmed">
                {t("open.outsideHint")}
              </Text>
              <ul className="list">
                {hidden.map((c) => (
                  <CombatantRow key={c.id} c={c} selected={c.id === selectedId} draggable trailing={<HideToggle c={c} />} />
                ))}
              </ul>
            </Panel>
          )}
          <EffectsPanel state={state} />
        </>
      )}
    </>
  );
}
