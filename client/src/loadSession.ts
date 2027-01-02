// Carregar uma sessão de um arquivo (ADR-17): confere, pergunta e avisa. Usado no painel *Sessão* e no menu do jogo.
import { LIMITS, type SessionFile } from "@rpg/shared";
import { confirmAction } from "./confirm";
import { t, useLang } from "./i18n";
import { toast } from "./notify";
import { gmKey } from "./session";
import { fitsSession, loadSessionFile } from "./sessionFile";
import { openSceneInfo } from "./sessionFileInfo";

/** Resumo do arquivo para a confirmação (o servidor valida tudo de novo ao carregar). */
function summary(f: Partial<SessionFile>): string {
  const g = f.game;
  const n = (list: unknown) => (Array.isArray(list) ? list.length : 0);
  const openScene = openSceneInfo(g?.battle);
  const saved = f.savedAt ? new Date(f.savedAt).toLocaleString(useLang.getState().lang) : t("session.unknownDate");
  const parts = [
    t("session.characters", { n: n(g?.allies) }),
    t("session.mobs", { n: n(g?.battle?.mobs) }),
    t("session.npcs", { n: n(g?.battle?.npcs) }),
    t("session.templates", { n: n(g?.templates) }),
    t("session.effects", { n: openScene.effects }),
    openScene.hasImage ? t("session.withImage") : t("session.noImage"),
  ];
  return t("session.savedAt", { when: saved, parts: parts.join(", ") });
}

/** Devolve se a sessão do arquivo entrou na mesa. */
export async function loadAndTell(file: File | null): Promise<boolean> {
  if (!file) return false;
  const refuse = (text: string) => {
    toast({ kind: "error", text });
    return false;
  };
  if (!fitsSession(file)) return refuse(t("session.fileTooBig", { size: Math.ceil(file.size / 1e6), max: LIMITS.sessionFileBytes / 1e6 }));
  let parsed: Partial<SessionFile>;
  try {
    parsed = JSON.parse(await file.text());
  } catch {
    return refuse(t("session.badJson"));
  }
  const confirmed = await confirmAction({
    title: t("session.loadTitle"),
    message: `${summary(parsed)} ${t("session.loadMessage")}`,
    confirmLabel: t("session.load"),
    danger: true,
  });
  if (!confirmed) return false;
  try {
    await loadSessionFile(file, parsed.savedAt ? new Date(parsed.savedAt) : new Date(), gmKey());
    toast({ kind: "success", text: t("session.loaded") });
    return true;
  } catch (error) {
    return refuse(error instanceof Error ? error.message : t("common.noServer"));
  }
}
