import { ActionIcon, Indicator, Tooltip } from "@mantine/core";
import { IconDeviceFloppy } from "@tabler/icons-react";
import { useState } from "react";
import { saveAndTell } from "../commands";
import { useT } from "../i18n";
import { isUnsaved } from "../sessionFile";
import { useApp } from "../store";

/** Salvar no topo (B-84), só do mestre: em *Jogar* nada lembrava que a mesa não está salva. O ponto marca isso. */
export function SaveButton() {
  const t = useT();
  const unsaved = useApp((s) => isUnsaved(s.state));
  const [busy, setBusy] = useState(false);
  const label = t(unsaved ? "session.saveTipUnsaved" : "session.saveTip");

  async function save() {
    setBusy(true);
    await saveAndTell();
    setBusy(false);
  }

  return (
    <Tooltip label={label}>
      <Indicator disabled={!unsaved} color="yellow" size={8} offset={4}>
        <ActionIcon variant="default" size="lg" loading={busy} aria-label={label} onClick={() => void save()}>
          <IconDeviceFloppy size={18} />
        </ActionIcon>
      </Indicator>
    </Tooltip>
  );
}
