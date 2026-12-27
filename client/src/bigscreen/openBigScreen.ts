import { t } from "../i18n";
import { toast } from "../notify";
import { desktop } from "../sessionFile";
import { BIG_SCREEN_QUERY, SAME_COMPUTER_QUERY } from "./bigScreenMode";

/** O nome da janela: com ela já aberta (a mesa recarregou), o navegador reaproveita a mesma em vez de abrir outra. */
const NAME = "jamals-tabletop-telao";
let opened: Window | null = null;

/** Abre o telão numa janela deste computador, para arrastar até a TV. Já aberto, só o traz para a frente. */
export function openBigScreen() {
  if (opened && !opened.closed) return desktop ? desktop.focusBigScreen() : opened.focus();
  // Mudo: o som já sai da mesa, no mesmo computador.
  opened = window.open(`${location.origin}${location.pathname}${BIG_SCREEN_QUERY}${SAME_COMPUTER_QUERY}`, NAME, "popup,width=1280,height=720");
  if (!opened) toast({ kind: "error", text: t("bigScreen.blocked") });
}
