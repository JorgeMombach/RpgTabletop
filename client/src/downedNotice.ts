import type { ClientState } from "@rpg/shared";
import { flashPanel } from "./components/Panel";
import { showMobileTab } from "./components/mobileTab";
import { downedNews } from "./downedNews";
import { t } from "./i18n";
import { isMobileLayoutNow } from "./layout";
import { toast } from "./notify";
import { select } from "./store";

const NOTICE_MS = 20_000;

/** Escolhe o personagem e mostra as marcas do teste, no painel dele (no celular, na aba da ficha). */
function goToDeathSaves(id: string) {
  select(id);
  if (isMobileLayoutNow(false)) showMobileTab("sheet");
  window.setTimeout(() => flashPanel("selected"));
}

/** O jogador lê que o personagem dele caiu, e de novo quando a vez dele começa, com o caminho até o teste (B-102). */
export function noticeDowned(previous: ClientState, state: ClientState) {
  for (const { id, name, when } of downedNews(previous, state))
    toast(
      {
        kind: "info",
        text: t(when === "fell" ? "death.fell" : "death.turn", { name }),
        action: { label: t("death.see"), onward: true, run: () => goToDeathSaves(id) },
        mark: `downed-${id}`,
      },
      NOTICE_MS,
    );
}
