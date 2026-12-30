// Gavetas do mapa aberto (ADR-32): só a conta de onde mora cada painel. O que está aberto fica em `openView.ts`.
import { PANEL_HOMES, type GmTab } from "../gmLayout";

/** Gavetas: as abas do mestre, *Grupo* (só o jogador) e a conversa. */
export type Drawer = GmTab | "party" | "chat";

/** Em que gaveta mora o painel. */
export function drawerOf(anchor: string, gm: boolean, now: Drawer | null): Drawer | null {
  if (anchor === "log") return "chat";
  if (!gm) return anchor === "allies" || anchor === "players" ? "party" : anchor === "initiative" || anchor === "effects" ? "combat" : null;
  const homes = PANEL_HOMES[anchor] ?? [];
  return (homes.find((home) => home.tab === now) ?? homes[0])?.tab ?? null;
}
