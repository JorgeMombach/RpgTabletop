// Duplicar cena e cena em arquivo (B-89, docs/design/biblioteca-de-cenas.md).
import { sheetFileName, type ActionResult } from "@rpg/shared";
import { act } from "./actions";
import { tellCreatedScene } from "./components/openCreatedScene";
import { localizeError, t } from "./i18n";
import { toast } from "./notify";
import { saveJson } from "./sessionFile";
import { socket } from "./socket";
import { useApp } from "./store";

/** Avisa que a cena nova está pronta, com o nome que o servidor deu e o atalho para abrir. */
function tellNewScene(result: ActionResult) {
  const id = result.ok ? result.ids?.[0] : undefined;
  const created = useApp.getState().state?.scenes?.find((scene) => scene.id === id);
  if (created) tellCreatedScene(created);
}

export async function duplicateScene(id: string) {
  tellNewScene(await act("scene:duplicate", { id }));
}

/** Baixa a cena, aberta ou guardada, com as notas do mestre. */
export async function downloadScene(scene: { id: string; name: string }) {
  let answer;
  try {
    answer = await socket.timeout(30_000).emitWithAck("scene:export", scene.id);
  } catch {
    toast({ kind: "error", text: t("common.noServer") });
    return;
  }
  if (!answer.ok) toast({ kind: "error", text: localizeError(answer) });
  else await saveJson(sheetFileName(scene.name), JSON.stringify(answer.file));
}

/** O conteúdo do arquivo escolhido; se não for JSON, avisa. */
export async function readJsonFile(chosen: File | null): Promise<{ file: unknown } | null> {
  if (!chosen) return null;
  try {
    return { file: JSON.parse(await chosen.text()) };
  } catch {
    toast({ kind: "error", text: t("sheetFile.notJson") });
    return null;
  }
}

/** Abre o arquivo como cena nova; quem confere é o servidor. */
export async function openSceneFile(chosen: File | null) {
  const read = await readJsonFile(chosen);
  if (read) tellNewScene(await act("scene:import", { file: read.file }));
}
