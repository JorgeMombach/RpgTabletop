import { Indicator } from "@mantine/core";
import { IconDeviceFloppy } from "@tabler/icons-react";
import { useState } from "react";
import { saveAndTell } from "../commands";
import { useT } from "../i18n";
import { desktop, isUnsaved } from "../sessionFile";
import { useTableCopies } from "../tableCopies";
import { useApp } from "../store";
import { TopButton } from "./TopButton";

/** Salvar no topo (B-84), só do mestre: em *Jogar* nada lembrava que a mesa não está salva. O ponto marca isso. */
export function SaveButton() {
  const t = useT();
  const autosaveFailed = useTableCopies((copies) => copies.failed);
  // No app, que salva sozinho, a marca só acende se ele não conseguir.
  const unsaved = useApp((s) => isUnsaved(s.state)) && (!desktop || autosaveFailed);
  const [busy, setBusy] = useState(false);
  const label = t(unsaved ? "session.saveTipUnsaved" : "session.saveTip");

  async function save() {
    setBusy(true);
    await saveAndTell();
    setBusy(false);
  }

  return (
    <Indicator disabled={!unsaved} color="yellow" size={8} offset={4}>
      <TopButton tip={label} text={t("top.saveShort")} icon={<IconDeviceFloppy size={18} />} loading={busy} onClick={() => void save()} />
    </Indicator>
  );
}
