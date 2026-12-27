// Conjunto em arquivo (B-89, docs/design/biblioteca-de-cenas.md).
import { sheetFileName, type KitSummary } from "@rpg/shared";
import { act } from "./actions";
import { t } from "./i18n";
import { fetchKit } from "./map/kits/kitTool";
import { toast } from "./notify";
import { readJsonFile } from "./sceneFiles";
import { saveJson } from "./sessionFile";
import { useApp } from "./store";

export async function downloadKit({ id }: KitSummary) {
  const file = await fetchKit(id);
  if (file) await saveJson(sheetFileName(file.name), JSON.stringify(file));
}

/** Guarda o conjunto do arquivo na sessão; quem confere é o servidor. */
export async function openKitFile(chosen: File | null) {
  const read = await readJsonFile(chosen);
  if (!read) return;
  const result = await act("kit:import", { file: read.file });
  const id = result.ok ? result.ids?.[0] : undefined;
  const opened = useApp.getState().state?.kits.find((kit) => kit.id === id);
  if (opened) toast({ kind: "success", text: t("kits.saved", { name: opened.name }) });
}
