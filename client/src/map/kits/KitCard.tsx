import { Button, Checkbox, CloseButton, Group, Paper, Stack, Text, TextInput } from "@mantine/core";
import { LIMITS, type ClientState } from "@rpg/shared";
import { useMemo, useState } from "react";
import { act } from "../../actions";
import { freeName } from "../../freeName";
import { useT } from "../../i18n";
import { effectLabel } from "../../labels";
import { toast } from "../../notify";
import { kitRows, type KitRow } from "./kitRows";
import { closeKit, kitChoice, setKitPieces, startKitArea, useKitTool, type KitStep } from "./kitTool";

/** Cartão no canto do mapa com o que há na área marcada: o mestre desmarca o que não entra, dá um nome e guarda. */
export function KitCard({ state }: { state: ClientState }) {
  const step = useKitTool((kit) => kit.step);
  return step?.kind === "review" ? <Review state={state} step={step} /> : null;
}

function Review({ state, step }: { state: ClientState; step: Extract<KitStep, { kind: "review" }> }) {
  const t = useT();
  const { battle, players, kits } = state;
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);
  const rows = useMemo(() => {
    const { found, chosen } = kitChoice({ battle, players }, step);
    return kitRows(found, chosen, step.without, effectLabel);
  }, [battle, players, step]);
  const labelOf = ({ label }: KitRow) => ("name" in label ? label.name : t(label.message));
  const suggested = freeName(
    kits.map((kit) => kit.name),
    kits.length + 1,
    (n) => t("kits.defaultName", { n }),
  );

  async function save() {
    setSaving(true);
    const saved = name.trim() || suggested;
    const result = await act("kit:save", { name: saved, area: step.area, without: [...step.without] });
    setSaving(false);
    if (!result.ok) return;
    closeKit();
    toast({ kind: "success", text: t("kits.saved", { name: saved }) });
  }

  return (
    <Paper p="sm" shadow="lg" radius="md" withBorder component="section" aria-label={t("kits.newTitle")} className="marker-card kit-card">
      <Stack
        gap="sm"
        component="form"
        onSubmit={(event) => {
          event.preventDefault();
          void save();
        }}
      >
        <Group justify="space-between" wrap="nowrap">
          <Text fw={600}>{t("kits.newTitle")}</Text>
          <CloseButton aria-label={t("common.close")} onClick={closeKit} />
        </Group>
        {rows.length === 0 ? (
          <Text size="sm" c="dimmed">
            {t("kits.nothingHere")}
          </Text>
        ) : (
          <>
            <TextInput
              autoFocus
              label={t("kits.name")}
              placeholder={suggested}
              maxLength={LIMITS.kitName}
              value={name}
              onChange={(event) => setName(event.currentTarget.value)}
            />
            <Stack gap={6} className="kit-rows" role="group" aria-label={t("kits.contents")}>
              {rows.map((row) => (
                <Checkbox
                  key={row.key}
                  checked={row.state === "in"}
                  disabled={row.state === "follows"}
                  onChange={(event) => setKitPieces(row.ids, event.currentTarget.checked)}
                  label={row.ids.length > 1 ? `${labelOf(row)} × ${row.ids.length}` : labelOf(row)}
                  description={row.state === "follows" ? t("kits.follows") : undefined}
                />
              ))}
            </Stack>
            <Text size="xs" c="dimmed">
              {t("kits.fresh")}
            </Text>
          </>
        )}
        <Group gap="xs" grow>
          <Button variant="default" onClick={startKitArea}>
            {t("kits.again")}
          </Button>
          {rows.length > 0 && (
            <Button type="submit" loading={saving} disabled={!rows.some((row) => row.state === "in")}>
              {t("kits.save")}
            </Button>
          )}
        </Group>
      </Stack>
    </Paper>
  );
}
