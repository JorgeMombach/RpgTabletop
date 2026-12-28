import type { ClientState, LogEntry } from "@rpg/shared";
import { act } from "./actions";
import { allCombatants } from "./format";
import { t } from "./i18n";
import { toast } from "./notify";
import { useApp } from "./store";

const NOTICE_MS = 20_000;

/** Espera os dados da rolagem pararem na tela: o aviso mostra o total. */
function whenSettled(logId: string, run: () => void) {
  if (!useApp.getState().rolling.includes(logId)) return run();
  const stop = useApp.subscribe((app) => {
    if (app.rolling.includes(logId)) return;
    stop();
    run();
  });
}

/**
 * Cura rolada (B-84): a vida só sobe com o *Aplicar*, que fica no log, muitas vezes fora da tela. Quem pode aplicar
 * recebe o botão no aviso; quem curou um personagem de outra pessoa fica sabendo quem falta clicar.
 */
export function noticeHeal(state: ClientState, entry: LogEntry) {
  const total = entry.roll?.total;
  if (entry.kind !== "heal" || total === undefined || !entry.targetIds?.length) return;
  const gm = state.self.role === "gm";
  const mine = entry.authorId === state.self.id;
  const targets = allCombatants(state).filter((combatant) => entry.targetIds?.includes(combatant.id));
  const canApply = (target: (typeof targets)[number]) => gm || (!entry.secret && target.type === "ally" && target.ownerId === state.self.id);
  // Um passo do tempo antes: a animação dos dados marca a rolagem logo depois de o estado chegar.
  window.setTimeout(() =>
    whenSettled(entry.id, () => {
      for (const target of targets) {
        // O mestre recebe só o que ele mesmo rolou ou o que não tem dono na mesa: o resto é de quem joga com o alvo.
        if (canApply(target) && (mine || !gm || target.type !== "ally" || target.ownerId === state.self.id))
          toast(
            {
              kind: "info",
              text: t("heal.pending", { n: total, name: target.name }),
              action: { label: t("log.apply", { n: total }), onward: true, run: () => void act("roll:apply", { logId: entry.id, targetIds: [target.id] }) },
            },
            NOTICE_MS,
          );
        else if (mine) toast({ kind: "info", text: t("heal.waiting", { name: target.name }) }, NOTICE_MS / 2);
      }
    }),
  );
}
