import type { ClientState, CombatantView, LogEntry } from "@rpg/shared";
import { act } from "./actions";
import { allCombatants } from "./format";
import { t } from "./i18n";
import { goToLog } from "./logSight";
import { toast, type ToastInput } from "./notify";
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

/** O alvo já recebeu esta rolagem? O log é o do estado mais novo. */
const isApplied = (state: ClientState | null, logId: string, targetId: string) => !!state?.log.find(({ id }) => id === logId)?.applied?.includes(targetId);

/** Aplicada por outro caminho (no log, por outra pessoa), o aviso sai da tela: o botão dele só daria erro. */
function hideWhenApplied(logId: string, targetIds: string[], hide: () => void, ttlMs: number) {
  const stop = useApp.subscribe(({ state }, before) => {
    if (state === before.state || !targetIds.every((id) => isApplied(state, logId, id))) return;
    window.clearTimeout(timer);
    stop();
    hide();
  });
  // O Mantine pausa o tempo com o mouse em cima: espera o dobro antes de largar.
  const timer = window.setTimeout(stop, ttlMs * 2);
}

/**
 * Cura (B-84) ou dano (B-105) rolado: a vida só muda com o *Aplicar*, que fica no log, muitas vezes fora da tela. Quem
 * pode aplicar recebe o botão no aviso; quem curou um personagem de outra pessoa fica sabendo quem falta clicar.
 */
export function noticePending(state: ClientState, entry: LogEntry) {
  const total = entry.roll?.total;
  if ((entry.kind !== "heal" && entry.kind !== "damage") || total === undefined || !entry.targetIds?.length) return;
  // Um passo do tempo antes: a animação dos dados marca a rolagem logo depois de o estado chegar.
  window.setTimeout(() =>
    whenSettled(entry.id, () => {
      const now = useApp.getState().state ?? state;
      const left = allCombatants(now).filter(({ id }) => entry.targetIds?.includes(id) && !isApplied(now, entry.id, id));
      if (entry.kind === "heal") for (const target of left) noticeHeal(now, entry, target, total);
      else noticeDamage(now, entry, left, total);
    }),
  );
}

const isMine = (state: ClientState, { type, ownerId }: CombatantView) => type === "ally" && ownerId === state.self.id;
/** O mestre recebe só o que ele mesmo rolou ou o que não tem dono na mesa: o resto é de quem joga com o alvo. */
const isForMe = (state: ClientState, entry: LogEntry, target: CombatantView) =>
  state.self.role === "gm" ? entry.authorId === state.self.id || target.type !== "ally" || isMine(state, target) : !entry.secret && isMine(state, target);

function show(entry: LogEntry, targets: CombatantView[], input: ToastInput, ttlMs = NOTICE_MS) {
  hideWhenApplied(
    entry.id,
    targets.map(({ id }) => id),
    toast(input, ttlMs),
    ttlMs,
  );
}

const applyButton = (entry: LogEntry, target: CombatantView, total: number) => ({
  label: t("log.apply", { n: total }),
  onward: true,
  run: () => void act("roll:apply", { logId: entry.id, targetIds: [target.id] }),
});

function noticeHeal(state: ClientState, entry: LogEntry, target: CombatantView, total: number) {
  const { name, hp, hpMax } = target;
  if (isForMe(state, entry, target)) {
    // Vida cheia: *Aplicar* não mudaria nada, e o "falta aplicar" parecia defeito (B-105).
    if (hp !== undefined && hpMax !== undefined && hp >= hpMax)
      show(entry, [target], { kind: "info", text: t("heal.full", { n: total, name }) }, NOTICE_MS / 2);
    else show(entry, [target], { kind: "info", text: t("heal.pending", { n: total, name }), action: applyButton(entry, target, total) });
  } else if (entry.authorId === state.self.id) show(entry, [target], { kind: "info", text: t("heal.waiting", { name }) }, NOTICE_MS / 2);
}

/** Um aviso só, com os alvos juntos: numa bola de fogo, um por alvo encheria a tela. Metade e nada ficam no log. */
function noticeDamage(state: ClientState, entry: LogEntry, left: CombatantView[], total: number) {
  const mine = left.filter((target) => isForMe(state, entry, target));
  if (mine.length === 0) return;
  const [first] = mine;
  if (mine.length === 1)
    show(entry, mine, { kind: "info", text: t("damage.pending", { n: total, name: first.name }), action: applyButton(entry, first, total) });
  else
    show(entry, mine, {
      kind: "info",
      text: t("damage.pendingMany", { n: total, count: mine.length }),
      action: { label: t("chat.see"), onward: true, run: goToLog },
    });
}
