import type { ClientState } from "@rpg/shared";
import { act } from "./actions";
import { darkNews } from "./darkNews";
import { t } from "./i18n";
import { toast } from "./notify";

/** Lugar fechado e sem luz: diz por que a tela escureceu e oferece acender a tocha (B-105). Acender é escolha de quem joga (ADR-06). */
export function noticeDark(previous: ClientState, state: ClientState) {
  const inTheDark = darkNews(previous, state);
  if (!inTheDark) return;
  const { id, name } = inTheDark;
  toast(
    {
      kind: "info",
      text: t("dark.arrived", { name }),
      action: { label: t("menu.torchOn"), onward: true, run: () => void act("torch:set", { id, lit: true }) },
      mark: "dark",
    },
    15_000,
  );
}
