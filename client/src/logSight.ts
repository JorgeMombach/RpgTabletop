import { isMobileLayoutNow } from "./layout";
import { flashPanel, revealPanel } from "./components/Panel";
import { showMobileTab } from "./components/mobileTab";
import { useApp } from "./store";

/** Tempo (ms) para o painel recolhido, ou a aba do celular, terminar de abrir antes de rolar até o log. */
const OPEN_MS = 320;

const logBox = () => document.querySelector<HTMLElement>("[data-log-box]");

/** O log está à vista agora (na coluna, na janela flutuante ou fora do navegador)? */
export function logInSight(): boolean {
  const { logDetached, logOut } = useApp.getState();
  if (logDetached || logOut) return true;
  const box = logBox()?.getBoundingClientRect();
  return !!box && box.height > 0 && box.top < window.innerHeight - 60 && box.bottom > 60;
}

/** Leva ao painel *Dados* (no celular, à aba dele). */
export function goToDice() {
  if (isMobileLayoutNow(useApp.getState().state?.self.role === "gm")) showMobileTab("dice");
  window.setTimeout(() => flashPanel("dice"));
}

/** Leva ao chat e ao log: a aba deles na coluna da direita; no celular, o painel *Dados*. */
export function goToLog() {
  if (isMobileLayoutNow(useApp.getState().state?.self.role === "gm")) showMobileTab("dice");
  revealPanel(isMobileLayoutNow(useApp.getState().state?.self.role === "gm") ? "dice" : "log");
  window.setTimeout(() => logBox()?.scrollIntoView({ behavior: "smooth", block: "start" }), OPEN_MS);
}
