import {
  ActionIcon,
  Button,
  Checkbox,
  Modal,
  NumberInput,
  Radio,
  SegmentedControl,
  Select,
  SimpleGrid,
  Slider,
  Stack,
  Switch,
  Text,
  Tooltip,
} from "@mantine/core";
import { IconGauge, IconSettings } from "@tabler/icons-react";
import { LIMITS, MAP_QUALITIES, parseMapQuality, type ClientState, type MapQuality, type OutsideRolls, type TableRules } from "@rpg/shared";
import type { ReactNode } from "react";
import { act } from "../actions";
import { LANGS, setLang, useLang, useT, type Lang, type MessageKey } from "../i18n";
import { setDicePrefs, setVolume, useApp, useVolume } from "../store";
import { useMobileLayout } from "../layout";
import { SCREEN_LAYOUTS, SCREEN_LAYOUT_HINT, SCREEN_LAYOUT_LABEL, parseScreenLayout } from "../screenLayout";
import { THEME_HINT, THEME_IDS, THEME_LABEL, parseTheme } from "../themes/themes";
import { AiSettings } from "./AiSettings";
import { runPerformanceTest } from "./PerformanceTest";
import { useShallow } from "zustand/react/shallow";
import { create } from "zustand";
import { OUTSIDE_LABEL, QUALITY_LABEL, RULE_LABEL, type SettingsTab } from "../optionLabels";

/** Segundos digitados no campo ("45 s"), até o máximo: ao sair, o campo ainda mostra o que foi digitado, sem o ajuste. */
function secondsIn(shown: string, max: number): number {
  return Math.min(max, Number(shown.replace(/\D/g, "")));
}

const TURN_RULES: (keyof TableRules)[] = ["moveOnTurn", "summonOnTurn", "effectOnTurn"];
const SEEN_RULES: (keyof TableRules)[] = ["hideFoeHits", "hideFoeInitiative", "darkReminder"];

const OUTSIDE: readonly OutsideRolls[] = ["free", "request", "locked"];

/**
 * Configurações (depois da 2.11): a engrenagem no topo junta as opções que estavam espalhadas. "Mesa" (só o
 * mestre) vale para todos e vai no arquivo de sessão; "Este dispositivo" vale só para quem mexe, neste navegador.
 * Os atalhos de sempre (idioma e volume no topo, efeitos na barra do mapa, animação no log) continuam onde estão.
 */

/** Janela de Configurações aberta, fora do componente para a busca Ctrl+K abrir (B-32). */
export const useSettingsOpen = create<{ open: boolean; tab: SettingsTab | null }>(() => ({ open: false, tab: null }));
/** `tab`: em qual parte abrir; sem ela, a primeira de quem pede. */
export const openSettings = (tab: SettingsTab | null = null) => useSettingsOpen.setState({ open: true, tab });
const closeSettings = () => useSettingsOpen.setState({ open: false });

export function SettingsButton({ state, size = "lg" }: { state: ClientState; size?: "md" | "lg" }) {
  const t = useT();
  const open = useSettingsOpen((s) => s.open);
  return (
    <>
      <Tooltip label={t(state.self.role === "gm" ? "settings.tip" : "settings.tipPlayer")}>
        <ActionIcon variant="subtle" color="gray" size={size} aria-label={t("settings.title")} onClick={() => openSettings()}>
          <IconSettings size={18} />
        </ActionIcon>
      </Tooltip>
      <Modal opened={open} onClose={closeSettings} title={t("settings.title")} size="md">
        <SettingsBody state={state} onClose={closeSettings} />
      </Modal>
    </>
  );
}

function SettingsBody({ state, onClose }: { state: ClientState; onClose: () => void }) {
  const t = useT();
  const gm = state.self.role === "gm";
  const asked = useSettingsOpen((s) => s.tab);
  // A parte escolhida fica na store: trocar a disposição da tela monta a janela de novo, e ela tem que voltar no mesmo lugar.
  const tab: SettingsTab = gm ? (asked ?? "table") : "device";
  return (
    <Stack gap="md">
      {gm && (
        <SegmentedControl
          fullWidth
          data={[
            { value: "table", label: t("settings.table") },
            { value: "device", label: t("settings.device") },
            { value: "ai", label: t("settings.ai") },
          ]}
          value={tab}
          onChange={(v) => useSettingsOpen.setState({ tab: v as SettingsTab })}
          aria-label={t("settings.title")}
        />
      )}
      {gm && tab === "table" && <TableSettings state={state} />}
      {gm && tab === "ai" && <AiSettings />}
      {(!gm || tab === "device") && <DeviceSettings gm={gm} onClose={onClose} />}
    </Stack>
  );
}

/** A explicação da qualidade escolhida. */
const QUALITY_HINT: Record<MapQuality, MessageKey> = {
  auto: "settings.qualityAutoHint",
  sharp: "settings.qualitySharpHint",
  light: "settings.qualityLightHint",
};

function Section({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <Stack gap="xs">
      <div>
        <Text size="xs" fw={600} tt="uppercase" c="bronze.4" style={{ letterSpacing: "0.06em" }}>
          {title}
        </Text>
        {hint && (
          <Text size="xs" c="dimmed">
            {hint}
          </Text>
        )}
      </div>
      {children}
    </Stack>
  );
}

/** Mestre: o que vale para a mesa toda (regras e rolagens), com aviso no log. */
function TableSettings({ state }: { state: ClientState }) {
  const t = useT();
  const rule = (key: keyof TableRules) => (
    <Checkbox
      key={key}
      label={t(RULE_LABEL[key][0])}
      description={t(RULE_LABEL[key][1])}
      checked={state.rules[key]}
      onChange={(e) => void act("rules:set", { [key]: e.currentTarget.checked })}
    />
  );
  return (
    <Stack gap="lg">
      <Text size="xs" c="dimmed">
        {t("settings.tableHint")}
      </Text>
      <Section title={t("settings.turn")} hint={t("settings.turnHint")}>
        {TURN_RULES.map(rule)}
        <NumberInput
          key={state.turnSeconds}
          label={t("settings.turnSeconds")}
          description={t("settings.turnSecondsHint")}
          suffix=" s"
          min={LIMITS.turnSeconds.min}
          max={LIMITS.turnSeconds.max}
          step={15}
          allowDecimal={false}
          allowNegative={false}
          clampBehavior="blur"
          defaultValue={state.turnSeconds}
          onBlur={(e) => {
            const seconds = secondsIn(e.currentTarget.value, LIMITS.turnSeconds.max);
            if (seconds !== state.turnSeconds) void act("turn:seconds", { seconds });
          }}
        />
      </Section>
      <Section title={t("dice.outside")} hint={t("dice.outsideTip")}>
        <SegmentedControl
          fullWidth
          data={OUTSIDE.map((mode) => ({ value: mode, label: t(OUTSIDE_LABEL[mode]) }))}
          value={state.battle.rolls.outside}
          onChange={(v) => void act("roll:outside", { mode: v as OutsideRolls })}
          aria-label={t("dice.outside")}
        />
      </Section>
      <Section title={t("settings.seen")}>{SEEN_RULES.map(rule)}</Section>
      <Section title={t("settings.loot")} hint={t("settings.lootHint")}>
        <NumberInput
          key={state.lootSeconds}
          label={t("settings.lootSeconds")}
          suffix=" s"
          min={LIMITS.lootSeconds.min}
          max={LIMITS.lootSeconds.max}
          allowDecimal={false}
          allowNegative={false}
          clampBehavior="blur"
          defaultValue={state.lootSeconds}
          onBlur={(e) => {
            const seconds = secondsIn(e.currentTarget.value, LIMITS.lootSeconds.max);
            if (seconds !== state.lootSeconds) void act("loot:seconds", { seconds });
          }}
        />
      </Section>
    </Stack>
  );
}

/** Cada um, só neste navegador. O mestre também roda o teste de desempenho do mapa (B-08). */
function DeviceSettings({ gm, onClose }: { gm: boolean; onClose: () => void }) {
  const t = useT();
  const lang = useLang((s) => s.lang);
  const { volume, muted } = useVolume();
  const mobile = useMobileLayout(gm);
  const { diceAnim, reduceFx, followTurn, showFps, mapQuality, theme, screenLayout } = useApp(
    useShallow((s) => ({
      diceAnim: s.diceAnim,
      reduceFx: s.reduceFx,
      followTurn: s.followTurn,
      showFps: s.showFps,
      mapQuality: s.mapQuality,
      theme: s.theme,
      screenLayout: s.screenLayout,
    })),
  );
  return (
    <Stack gap="lg">
      <Text size="xs" c="dimmed">
        {t("settings.deviceHint")}
      </Text>
      <Section title={t("settings.theme")} hint={t("settings.themeHint")}>
        <Radio.Group value={theme} onChange={(value) => setDicePrefs({ theme: parseTheme(value) })} aria-label={t("settings.theme")}>
          <SimpleGrid cols={2} spacing="sm">
            {THEME_IDS.map((id) => (
              <Radio.Card key={id} value={id} className="theme-card" data-theme-card={id}>
                <span className="theme-swatch" aria-hidden>
                  <i />
                  <i />
                  <i />
                </span>
                <span style={{ minWidth: 0 }}>
                  <Text span display="block" size="sm" fw={700}>
                    {t(THEME_LABEL[id])}
                  </Text>
                  <Text span display="block" size="xs" c="dimmed" lh={1.3}>
                    {t(THEME_HINT[id])}
                  </Text>
                </span>
              </Radio.Card>
            ))}
          </SimpleGrid>
        </Radio.Group>
      </Section>
      {/* No celular do jogador a tela é outra (abas): a escolha não vale lá. */}
      {!mobile && (
        <Section title={t("settings.layout")} hint={t("settings.layoutHint")}>
          <Radio.Group value={screenLayout} onChange={(value) => setDicePrefs({ screenLayout: parseScreenLayout(value) })} aria-label={t("settings.layout")}>
            <SimpleGrid cols={2} spacing="sm">
              {SCREEN_LAYOUTS.map((id) => (
                <Radio.Card key={id} value={id} className="theme-card" data-layout-card={id}>
                  <span className="layout-swatch" aria-hidden>
                    <i />
                    <i />
                    <i />
                  </span>
                  <span style={{ minWidth: 0 }}>
                    <Text span display="block" size="sm" fw={700}>
                      {t(SCREEN_LAYOUT_LABEL[id])}
                    </Text>
                    <Text span display="block" size="xs" c="dimmed" lh={1.3}>
                      {t(SCREEN_LAYOUT_HINT[id])}
                    </Text>
                  </span>
                </Radio.Card>
              ))}
            </SimpleGrid>
          </Radio.Group>
        </Section>
      )}
      <Select
        label={t("lang.label")}
        data={(Object.keys(LANGS) as Lang[]).map((l) => ({ value: l, label: LANGS[l] }))}
        value={lang}
        onChange={(v) => v && setLang(v as Lang)}
        allowDeselect={false}
        comboboxProps={{ withinPortal: true }}
      />
      <Section title={t("volume.overall")} hint={t("volume.hint")}>
        <Slider
          min={0}
          max={100}
          value={Math.round(volume * 100)}
          onChange={(v) => setVolume({ volume: v / 100, muted: false })}
          label={(v) => `${v}%`}
          aria-label={t("volume.overall")}
        />
        <Switch label={t("volume.mute")} checked={muted} onChange={(e) => setVolume({ muted: e.currentTarget.checked })} />
      </Section>
      <Section title={t("settings.screen")}>
        <Switch
          label={t("dice.anim")}
          description={t("settings.diceAnimHint")}
          checked={diceAnim}
          onChange={(e) => setDicePrefs({ diceAnim: e.currentTarget.checked })}
        />
        <Switch
          label={t("map.reduceFx")}
          description={t("settings.reduceFxHint")}
          checked={reduceFx}
          onChange={(e) => setDicePrefs({ reduceFx: e.currentTarget.checked })}
        />
        <Switch
          label={t("map.followTurn")}
          description={t(gm ? "settings.followTurnGmHint" : "settings.followTurnHint")}
          checked={followTurn}
          onChange={(e) => setDicePrefs({ followTurn: e.currentTarget.checked })}
        />
        <Switch
          label={t("settings.showFps")}
          description={t("settings.showFpsHint")}
          checked={showFps}
          onChange={(e) => setDicePrefs({ showFps: e.currentTarget.checked })}
        />
      </Section>
      <Section title={t("settings.mapQuality")} hint={t(QUALITY_HINT[mapQuality])}>
        <SegmentedControl
          fullWidth
          data={MAP_QUALITIES.map((quality) => ({ value: quality, label: t(QUALITY_LABEL[quality]) }))}
          value={mapQuality}
          onChange={(value) => setDicePrefs({ mapQuality: parseMapQuality(value) })}
          aria-label={t("settings.mapQuality")}
        />
      </Section>
      {gm && (
        <Section title={t("perfTest.title")} hint={t("perfTest.hint")}>
          <Button variant="default" leftSection={<IconGauge size={16} />} onClick={() => void runPerformanceTest(onClose)}>
            {t("perfTest.run")}
          </Button>
        </Section>
      )}
    </Stack>
  );
}
