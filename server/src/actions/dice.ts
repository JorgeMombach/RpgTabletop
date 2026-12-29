import { randomUUID } from "node:crypto";
import {
  ABILITIES,
  LIMITS,
  combatantInEffect,
  groupName,
  isAttackElement,
  isAttackForm,
  type ActionPayloads,
  type Ability,
  type Area,
  type AttackFx,
  type Combatant,
  type LogEntry,
  type OutsideRolls,
  type RollKind,
  type RollMode,
  type RollResult,
  type RollShare,
  naturalD20,
  type LogPart,
} from "@rpg/shared";
import { allCombatants, byId, currentGroup } from "../combat";
import { roll } from "../dice";
import { noteNatural } from "../moments";
import type { ServerPlayer, Store } from "../store";
import { fail, requireString, fillMessage, validArea, type ErrorParams } from "../validate";
import { seenByPlayers } from "../view";
import { applyRollHp, editable, requireGm, undoRollHp } from "./combatants";
import type { HandlerMap } from "./types";
import { onStorey, pieceStorey, storeyOf, storeyWith } from "../storey";

/** Aviso à mesa quando o mestre muda as rolagens fora de combate, como nas outras regras. */
const OUTSIDE_NOTICE: Record<OutsideRolls, string> = {
  free: "Rolagens fora de combate: livres.",
  request: "Rolagens fora de combate: só com pedido do mestre.",
  locked: "Rolagens fora de combate: travadas.",
};
const MODES: RollMode[] = ["normal", "adv", "dis"];
const KINDS: RollKind[] = ["attack", "damage", "heal"];
/** Siglas dos atributos no log (o log ainda é escrito em português pelo servidor). */
const CHECK_LABEL: Record<Ability, string> = { str: "FOR", dex: "DES", con: "CON", int: "INT", wis: "SAB", cha: "CAR" };

/**
 * Acrescenta ao log compartilhado (mantém só as últimas entradas). Com combate ativo,
 * marca o turno em que aconteceu, para o log agrupar ("Round 2 · Goblin 2").
 */
function pushLog(store: Store, entry: Omit<LogEntry, "id" | "ts">): string {
  const { log, battle } = store.game;
  const { combat } = battle;
  const group = currentGroup(store);
  const name = groupName(group.map((c) => c.name));
  // Guardado na hora: quem saiu da batalha ou apareceu depois não muda o que os jogadores sabiam.
  const seenName = groupName(group.filter((c) => seenByPlayers(store, c)).map((c) => c.name));
  const id = randomUUID();
  log.push({
    id,
    ts: Date.now(),
    ...entry,
    turn: group.length > 0 ? { seq: combat.turn, round: combat.round, name, ...(seenName !== name && { seenName }) } : undefined,
  });
  if (log.length > LIMITS.logSize) log.splice(0, log.length - LIMITS.logSize);
  return id;
}

/** Registra uma rolagem no log compartilhado. */
export function logRoll(
  store: Store,
  player: ServerPlayer,
  result: RollResult,
  opts: Pick<LogEntry, "hidden" | "as" | "kind" | "crit" | "color" | "subjectId" | "secret" | "byId" | "targetIds" | "targetEffectId" | "fx" | "unseen"> & {
    label?: LogPart[];
  } = {},
): string {
  const parts = opts.label?.length ? opts.label : undefined;
  const label = parts?.map((p) => fillMessage(p.key, p.params)).join(" · ");
  return pushLog(store, {
    authorId: player.id,
    // Padrão do log (E26): "Personagem (jogador)"; do lado do mestre, "Goblin 2 (Mestre)".
    author: player.role === "gm" ? "Mestre" : player.name,
    ...(player.role === "gm" && { gm: true }),
    text: `${label ? `${label}: ` : ""}${result.expr} = ${result.total}`,
    hidden: opts.hidden || undefined,
    label,
    labelParts: parts,
    as: opts.as,
    color: opts.color,
    kind: opts.kind,
    crit: opts.crit || undefined,
    roll: result,
    ...(opts.subjectId && { subjectId: opts.subjectId }),
    ...(opts.secret && { secret: true }),
    ...(opts.unseen && { unseen: true }),
    ...(opts.byId && { byId: opts.byId }),
    ...(opts.targetIds && { targetIds: opts.targetIds }),
    ...(opts.targetEffectId && { targetEffectId: opts.targetEffectId }),
    ...(opts.fx && { fx: opts.fx }),
  });
}

/** Rolagem numa tabela aleatória (Passo 13): o texto da linha sorteada, com o dado e o valor em `table`. */
export function pushTableLog(store: Store, player: ServerPlayer, entry: Required<Pick<LogEntry, "table" | "text">> & { hidden: boolean }): string {
  return pushLog(store, {
    authorId: player.id,
    author: "Mestre",
    gm: true,
    text: entry.text,
    table: entry.table,
    hidden: entry.hidden || undefined,
  });
}

/**
 * Aviso da mesa no log (ex.: condição que acabou); o cliente também mostra como toast. `hidden` = só o mestre.
 * Escrito como modelo, igual às recusas: `logSystem(store, "{who} passou a vez.", { who })`; a tradução
 * fica em client/src/i18n/serverText.ts.
 */
export function logSystem(store: Store, template: string, params?: ErrorParams, hidden = false) {
  pushLog(store, {
    authorId: "system",
    author: "Mesa",
    text: fillMessage(template, params),
    ...(params && { textKey: template, textParams: params }),
    system: true,
    hidden: hidden || undefined,
  });
}

/**
 * Aviso particular (B-92): o mestre lê `template`, com o nome de quem recebeu em `{who}`; cada escolhido lê
 * `templateForThem`, sem os outros nomes; o resto da mesa não recebe a linha (`view.ts`).
 */
export function logOnlyFor(store: Store, players: ServerPlayer[], template: string, templateForThem: string, params: ErrorParams = {}) {
  const textParams = { ...params, who: players.map((player) => player.name).join(", ") };
  pushLog(store, {
    authorId: "system",
    author: "Mesa",
    text: fillMessage(template, textParams),
    textKey: template,
    textParams,
    system: true,
    onlyFor: { playerIds: players.map((player) => player.id), textKey: templateForThem },
  });
}

/**
 * Personagem que o jogador está usando: o combatente dele que está na vez (pode ser um conjurado);
 * fora disso, o personagem dele. Dá o nome do log (E26), a cor dos dados (E22) e a do ping (B-61).
 */
export function playerCharacter(store: Store, player: ServerPlayer): Combatant | undefined {
  const { combat } = store.game.battle;
  const current = combat.active ? byId(store, combat.order[combat.turnIndex]) : undefined;
  if (current?.ownerId === player.id) return current;
  return store.game.allies.find((a) => a.ownerId === player.id && !a.summonerId);
}

/** Nome de quem fez algo, no padrão da mesa (E26): "Thorin (Jorge)", "Jorge" sem personagem, "Mestre". */
export function whoIs(store: Store, player: ServerPlayer): string {
  if (player.role === "gm") return "Mestre";
  const c = playerCharacter(store, player);
  return c && c.name !== player.name ? `${c.name} (${player.name})` : player.name;
}

/** Reação aberta = usada neste turno (fecha sozinha quando o turno muda). */
function reactionOpen(store: Store, playerId: string): boolean {
  const { combat, rolls } = store.game.battle;
  return rolls.reactions.some((r) => r.playerId === playerId && r.turn === combat.turn);
}

/** Usa o pedido do mestre, se houver um para este jogador; devolve o rótulo ("Resistência DES"). */
function takeRequest(store: Store, player: ServerPlayer): string | undefined {
  const { rolls } = store.game.battle;
  const req = rolls.request;
  if (!req || !req.playerIds.includes(player.id) || req.done.includes(player.id)) return undefined;
  req.done.push(player.id);
  // Todos rolaram: o pedido acaba.
  if (req.done.length >= req.playerIds.length) rolls.request = null;
  return req.label;
}

/**
 * Quando o jogador pode rolar. Com combate ativo: na própria vez, num pedido do mestre ou na reação (SPEC E16).
 * Fora de combate, conforme o mestre escolheu (E26): livre, só com pedido ou travado.
 * Devolve o rótulo da rolagem ("Resistência DES", "Reação"); consome o pedido. Na própria vez, só um teste
 * (`answers`) responde ao pedido: atacar não o gasta.
 */
function outOfTurn(store: Store, player: ServerPlayer, answers: boolean): LogPart | undefined {
  const { combat, rolls } = store.game.battle;
  if (player.role === "gm") return undefined;
  if (!combat.active) {
    // Livre: um pedido aberto ainda dá o rótulo à rolagem.
    const label = takeRequest(store, player);
    if (label || rolls.outside === "free") return label ? { key: label } : undefined;
    fail(rolls.outside === "locked" ? "O mestre travou as rolagens por enquanto." : "Fora de combate, só quando o mestre pedir uma rolagem.");
  }
  const current = byId(store, combat.order[combat.turnIndex]);
  const myTurn = current?.ownerId === player.id;
  const label = myTurn && !answers ? undefined : takeRequest(store, player);
  if (label) return { key: label };
  if (myTurn) return undefined;
  if (reactionOpen(store, player.id)) return { key: "Reação" };
  fail("Não é a sua vez. Fora da vez, só com pedido do mestre (resistência) ou usando a Reação.");
}

/**
 * Alvos de um ataque ou dano (B-30), conferidos antes de rolar: combatentes da cena, sem repetir, até o limite;
 * a área precisa existir. Sem alvo, a rolagem fica como sempre (sem efeito no mapa, e o `fx` é ignorado).
 */
function attackTargets(
  store: Store,
  player: ServerPlayer,
  payload: ActionPayloads["dice:roll"],
  kind: RollKind | undefined,
): Pick<LogEntry, "targetIds" | "targetEffectId" | "fx"> & { area?: Area } {
  const rawIds = payload?.targetIds;
  const rawEffect = payload?.targetEffectId;
  const hasIds = rawIds !== undefined && rawIds !== null && !(Array.isArray(rawIds) && rawIds.length === 0);
  const hasEffect = rawEffect !== undefined && rawEffect !== null;
  const rawArea = payload?.targetArea;
  const area = kind === "damage" && rawArea !== undefined && rawArea !== null ? (validArea(rawArea) ?? fail("Área inválida.")) : undefined;
  if (!hasIds && !hasEffect && !area) return {};
  if (!kind) fail("Alvo só em ataque, dano ou cura.");
  let targetIds: string[] | undefined;
  if (hasIds) {
    if (!Array.isArray(rawIds)) fail("{label} inválido.", { label: "Combatente" });
    if (rawIds.length > LIMITS.attackTargets) fail("No máximo {n} alvos.", { n: LIMITS.attackTargets });
    targetIds = rawIds.map((id) => requireString(id, "Combatente"));
    if (new Set(targetIds).size !== targetIds.length) fail("Alvo repetido.");
    for (const id of targetIds) if (!byId(store, id)) fail("Combatente não encontrado.");
  }
  let targetEffectId: string | undefined;
  if (hasEffect) {
    targetEffectId = requireString(rawEffect, "Efeito");
    const effectId = targetEffectId;
    if (!pieceStorey(store, player, "effects", effectId).effects.some((e) => e.id === effectId)) fail("Efeito não encontrado.");
  }
  let fx: AttackFx | undefined;
  if (payload.fx !== undefined && payload.fx !== null) {
    const raw: unknown = payload.fx;
    const element = typeof raw === "object" && raw !== null && "element" in raw ? raw.element : undefined;
    const form = typeof raw === "object" && raw !== null && "form" in raw ? raw.form : undefined;
    if (!isAttackElement(element) || !isAttackForm(form)) fail("Efeito do ataque inválido.");
    fx = { element, form };
  }
  return { ...(targetIds && { targetIds }), ...(targetEffectId && { targetEffectId }), ...(area && { area }), ...(fx && { fx }) };
}

/**
 * Dano mirando uma área, fixada (B-87) ou só marcada (`marked`, B-97): a lista de alvos com todos os que estão dentro
 * dela, aliados e escondidos também (o jogador só recebe os que vê, `view.ts`), depois dos que já estavam na mira. O app
 * só lista quem está lá: quem não deve levar recebe *Nada* (ADR-06). `left` = quantos passaram de `LIMITS.areaTargets`
 * e ficaram de fora.
 */
function withAreaTargets(
  store: Store,
  player: ServerPlayer,
  targets: Pick<LogEntry, "targetIds" | "targetEffectId">,
  marked: Area | undefined,
): { targetIds?: string[]; left: number } {
  const aimed = targets.targetIds ?? [];
  // Cada área alcança só quem está no andar dela.
  const home = targets.targetEffectId ? storeyWith(store, "effects", targets.targetEffectId) : undefined;
  const fixed = home?.effects.find((effect) => effect.id === targets.targetEffectId && effect.active);
  const areas = [...(home && fixed ? [{ storey: home, area: fixed }] : []), ...(marked ? [{ storey: storeyOf(store, player), area: { area: marked } }] : [])];
  if (areas.length === 0) return { targetIds: targets.targetIds, left: 0 };
  const reached = ({ storey, area }: (typeof areas)[number]) =>
    onStorey(storey, allCombatants(store)).filter((combatant) => combatantInEffect(area, combatant, storey.map));
  const reachedIds = new Set(areas.flatMap(reached).map(({ id }) => id));
  const inside = allCombatants(store).filter(({ id }) => reachedIds.has(id) && !aimed.includes(id));
  const found = [...aimed, ...inside.map((combatant) => combatant.id)];
  const targetIds = found.slice(0, LIMITS.areaTargets);
  return { ...(targetIds.length > 0 && { targetIds }), left: found.length - targetIds.length };
}

/**
 * Dano rolado no mesmo alvo do ataque (B-30): marca "acertou" no ataque mais recente de quem rolou, se ninguém
 * marcou ainda e se for do mesmo turno (fora de combate, também fora de combate). Só o ataque mais recente conta.
 */
function markHitByDamage(store: Store, attackerId: string, targetIds: string[]) {
  const seq = currentGroup(store).length > 0 ? store.game.battle.combat.turn : undefined;
  const { log } = store.game;
  for (let i = log.length - 1; i >= 0; i--) {
    const entry = log[i];
    if (entry.kind !== "attack" || entry.byId !== attackerId) continue;
    if (entry.turn?.seq !== seq || entry.outcome !== undefined) return;
    if (entry.targetIds?.some((id) => targetIds.includes(id))) entry.outcome = "hit";
    return;
  }
}

/** Quanto uma parte da rolagem soma ou tira da vida. */
function amountOf(rolled: number, share: RollShare): number {
  const total = Math.max(0, rolled);
  return share === "none" ? 0 : share === "half" ? Math.floor(total / 2) : total;
}

const rollHandlers: HandlerMap = {
  // B-30: acertou ou errou num ataque do log. Quem rolou ou o mestre; o app não compara com a CA (ADR-06).
  "roll:outcome": (store, player, payload) => {
    const logId = requireString(payload?.logId, "Log");
    const outcome = payload?.outcome;
    if (outcome !== null && outcome !== "hit" && outcome !== "miss") fail("Resultado inválido.");
    const entry = store.game.log.find((e) => e.id === logId) ?? fail("Rolagem não encontrada.");
    if (entry.kind !== "attack") fail("Só dá para marcar acerto ou erro num ataque.");
    if (player.role !== "gm" && entry.authorId !== player.id) fail("Só quem rolou ou o mestre marca o resultado.");
    if (outcome === null) delete entry.outcome;
    else entry.outcome = outcome;
  },

  // B-67: soma a cura rolada na vida dos alvos da linha (e tira o dano, B-84), inteiro, metade ou nada (B-87). Só quem
  // edita o alvo (dono ou mestre), uma vez por alvo; a vida trava no máximo (`changeHp`). Rolagem secreta: só o mestre,
  // que é quem sabe o total. A lista é conferida inteira antes de mexer em qualquer vida.
  "roll:apply": (store, player, payload) => {
    const logId = requireString(payload?.logId, "Log");
    const share = payload?.share === undefined ? "full" : payload.share;
    if (share !== "full" && share !== "half" && share !== "none") fail("Escolha inteiro, metade ou nada.");
    const rawIds: unknown = payload?.targetIds;
    if (!Array.isArray(rawIds) || rawIds.length === 0) fail("Escolha pelo menos um alvo.");
    if (rawIds.length > LIMITS.areaTargets) fail("No máximo {n} alvos.", { n: LIMITS.areaTargets });
    const targetIds = rawIds.map((rawId: unknown) => requireString(rawId, "Combatente"));
    if (new Set(targetIds).size !== targetIds.length) fail("Alvo repetido.");
    const entry = store.game.log.find((e) => e.id === logId) ?? fail("Rolagem não encontrada.");
    if ((entry.kind !== "heal" && entry.kind !== "damage") || !entry.roll) fail("Só dá para aplicar cura ou dano.");
    if (entry.kind === "heal" && share !== "full") fail("Cura só se aplica inteira.");
    if (entry.secret && player.role !== "gm") fail("Rolagem secreta: só o mestre aplica.");
    const targets = targetIds.map((targetId) => {
      if (!entry.targetIds?.includes(targetId)) fail("Esse combatente não foi alvo dessa rolagem.");
      if (entry.applied?.includes(targetId)) fail("{name} já recebeu essa rolagem.", { name: byId(store, targetId)?.name ?? "?" });
      return editable(store, player, targetId);
    });
    const amount = amountOf(entry.roll.total, share);
    // Sem nada para somar, a vida não é tocada: nem teste de Concentração, nem o que o `hp:undo` lembra.
    if (amount > 0) applyRollHp(store, entry.id, targets, entry.kind === "damage" ? -amount : amount);
    for (const target of targets) {
      (entry.applied ??= []).push(target.id);
      if (share !== "full") (entry.shares ??= {})[target.id] = share;
    }
  },

  // B-98: o desfazer do selo. Quem aplica é quem desfaz; é o único caminho de volta para o *Nada*, que não mexe na vida.
  "roll:reopen": (store, player, payload) => {
    const logId = requireString(payload?.logId, "Log");
    const targetId = requireString(payload?.targetId, "Combatente");
    const entry = store.game.log.find((e) => e.id === logId) ?? fail("Rolagem não encontrada.");
    if (entry.secret && player.role !== "gm") fail("Rolagem secreta: só o mestre desfaz.");
    if (!entry.roll || !entry.applied?.includes(targetId)) fail("Esse combatente ainda não recebeu essa rolagem.");
    const untouched = amountOf(entry.roll.total, entry.shares?.[targetId] ?? "full") === 0;
    undoRollHp(store, logId, editable(store, player, targetId), untouched);
  },

  // Rolagem no servidor: um resultado único para todos (ADR-07).
  "dice:roll": (store, player, payload) => rollDice(store, player, payload),
};

/**
 * Rola e registra no log (`dice:roll`; também o `item:use` do B-67). `character`: quem rola, quando a ação já sabe
 * (o dono do item); sem ele, o "Rolar como" do mestre ou o personagem do jogador.
 */
export function rollDice(store: Store, player: ServerPlayer, payload: ActionPayloads["dice:roll"], character?: Combatant): string[] {
  const gm = player.role === "gm";
  const mode = MODES.includes(payload?.mode as RollMode) ? (payload.mode as RollMode) : "normal";
  const kind = KINDS.includes(payload?.kind as RollKind) ? (payload.kind as RollKind) : undefined;
  const crit = kind === "damage" && payload.crit === true;
  // Teste de atributo pela ficha: "Teste de SAB".
  const check = ABILITIES.includes(payload?.check as Ability) ? (payload.check as Ability) : undefined;
  // "Rolar como": o mestre assina a rolagem com o nome de um combatente (o selecionado ou o da vez, no cliente).
  // O jogador assina com o personagem que está usando.
  const by =
    character ??
    (gm
      ? payload?.asId
        ? (byId(store, requireString(payload.asId, "Combatente")) ?? fail("Combatente não encontrado."))
        : undefined
      : playerCharacter(store, player));
  const as = by && by.name !== player.name ? by.name : undefined;
  const color = by?.color;
  // Antispam (E26): o jogador espera um pouco entre uma rolagem e outra.
  const now = Date.now();
  if (!gm && player.lastRollAt !== undefined && now - player.lastRollAt < store.rollCooldownMs) {
    fail("Calma: espere os dados pararem antes de rolar de novo.");
  }
  const result = roll(payload?.expr, mode);
  // Alvos (B-30): conferidos junto com a expressão, antes de mexer em qualquer coisa.
  const { area: markedArea, ...targets } = attackTargets(store, player, payload, kind);
  // Só depois de validar a expressão: rolagem inválida não gasta o pedido do mestre.
  const context = outOfTurn(store, player, !kind && payload?.death !== true);
  const kindLabel = kind === "attack" ? "Ataque" : kind === "damage" ? (crit ? "Dano (crítico)" : "Dano") : kind === "heal" ? "Cura" : undefined;
  const death = payload?.death === true ? "Teste contra a morte" : undefined;
  // O que rolou (arma, magia, habilidade): vai na frente, como o jogador escreveu.
  const what = typeof payload?.name === "string" ? payload.name.replace(/\s+/g, " ").trim().slice(0, LIMITS.spellName) : "";
  // Mestre rolando oculto como o personagem de um jogador (ex.: Percepção sem ele saber): marca "Secreto".
  const secret = gm && payload.hidden === true && by?.type === "ally" ? "Secreto" : undefined;
  // Cada pedaço traduzível à parte; o pedido do mestre ("Resistência DES") fica como ele escreveu.
  const label: LogPart[] = [
    ...(context ? [context] : []),
    ...(what ? [{ key: what }] : []),
    ...[kindLabel, check && `Teste de ${CHECK_LABEL[check]}`, death, secret].filter((s): s is string => !!s).map((key) => ({ key })),
  ];
  if (!gm) player.lastRollAt = now;
  // Jogador rolando às cegas (Passo 6): só o mestre vê o resultado (view.ts tira os dados de quem rolou).
  const blind = !gm && payload.secret === true;
  // Só quem foi mirado um a um: estar na área não diz que o ataque de antes acertou.
  if (kind === "damage" && by && targets.targetIds) markHitByDamage(store, by.id, targets.targetIds);
  const { targetIds, left } = kind === "damage" ? withAreaTargets(store, player, targets, markedArea) : { targetIds: targets.targetIds, left: 0 };
  const logId = logRoll(store, player, result, {
    hidden: gm && payload.hidden === true,
    secret: blind || undefined,
    ...(gm && by && payload.hidden !== true && !seenByPlayers(store, by) && { unseen: true }),
    label,
    as,
    kind,
    crit,
    color,
    // Com área marcada, sempre: se dependesse de haver alguém dentro, a linha entregaria ao jogador um mob escondido nela.
    ...(by && (targets.targetIds || targets.targetEffectId || markedArea) && { byId: by.id }),
    ...targets,
    targetIds,
  });
  const natural = naturalD20(result.terms);
  const rolled = kind === "attack" ? "attack" : kind ? undefined : death ? "death" : check || context ? "check" : undefined;
  const who = by?.name ?? (gm ? undefined : player.name);
  if (who && rolled && (natural === 20 || natural === 1)) {
    const unseen = blind || (gm && payload.hidden === true) || (by && !seenByPlayers(store, by));
    noteNatural(store, { name: who, value: natural, roll: rolled, ...(what && { what }), ...(unseen && { secret: true as const }) });
  }
  // Só o mestre: a conta inclui quem os jogadores não veem.
  if (left > 0) logSystem(store, "{n} na área ficaram fora dos alvos (limite de {max}).", { n: left, max: LIMITS.areaTargets }, true);
  return [logId];
}

const chatHandlers: HandlerMap = {
  // Mensagem no log (Passo 6). Sussurro só entre mestre e jogador: o jogador manda para "gm"; o mestre, para um jogador.
  "chat:send": (store, player, payload) => {
    const text = typeof payload?.text === "string" ? payload.text.replace(/\s+/g, " ").trim().slice(0, LIMITS.chatLength) : "";
    if (!text) fail("Escreva a mensagem.");
    const gm = player.role === "gm";
    let whisper: LogEntry["whisper"];
    if (payload.to !== undefined && payload.to !== null && payload.to !== "") {
      if (!gm && payload.to === "gm") {
        whisper = { to: "gm", toName: "Mestre" };
      } else {
        // Mestre → jogador e jogador → jogador (B-66). O mestre recebe todo sussurro (decisão do dono): o filtro de
        // `view.ts` só corta os jogadores que não escreveram nem recebem.
        const target = typeof payload.to === "string" ? store.players.get(payload.to) : undefined;
        if (!target || target.role !== "player") fail("Jogador não encontrado.");
        if (target.id === player.id) fail("Sussurre para outro jogador ou para o mestre.");
        whisper = { to: target.id, toName: target.name };
      }
    }
    const by = gm ? undefined : playerCharacter(store, player);
    return [
      pushLog(store, {
        authorId: player.id,
        author: gm ? "Mestre" : player.name,
        ...(gm && { gm: true }),
        ...(by && by.name !== player.name && { as: by.name }),
        color: by?.color,
        text,
        chat: true,
        ...(whisper && { whisper }),
      }),
    ];
  },

  "roll:request": (store, player, payload) => {
    requireGm(player);
    const { rolls } = store.game.battle;
    const label = typeof payload?.label === "string" ? payload.label.replace(/\s+/g, " ").trim().slice(0, LIMITS.rollLabel) : "";
    if (!label) fail("Diga o que rolar (ex.: Resistência DES).");
    const players = [...store.players.values()].filter((p) => p.role === "player");
    const wanted = Array.isArray(payload.playerIds) ? payload.playerIds : [];
    if (wanted.some((id) => !players.some((p) => p.id === id))) fail("Jogador não encontrado.");
    // A todos = quem está conectado: esperar quem saiu deixava o pedido aberto para sempre (B-84).
    const playerIds = wanted.length > 0 ? [...new Set(wanted)] : players.filter((p) => p.sockets.size > 0).map((p) => p.id);
    if (playerIds.length === 0) fail("Não há jogadores na sessão.");
    rolls.request = { id: randomUUID(), label, playerIds, done: [] };
    return [rolls.request.id];
  },

  "roll:outside": (store, player, payload) => {
    requireGm(player);
    const mode = payload?.mode;
    if (mode !== "free" && mode !== "request" && mode !== "locked") fail("Modo de rolagem inválido.");
    if (store.game.battle.rolls.outside === mode) return;
    store.game.battle.rolls.outside = mode;
    logSystem(store, OUTSIDE_NOTICE[mode]);
  },

  "roll:cancel": (store, player) => {
    requireGm(player);
    store.game.battle.rolls.request = null;
  },

  "reaction:use": (store, player) => {
    if (player.role === "gm") fail("O mestre rola sempre; reação é para os jogadores.");
    const { combat, rolls } = store.game.battle;
    if (!combat.active) fail("Fora de combate todos já rolam livremente.");
    const current = byId(store, combat.order[combat.turnIndex]);
    if (current?.ownerId === player.id) fail("Na sua vez você já pode rolar.");
    if (rolls.reactions.some((r) => r.playerId === player.id && r.round === combat.round)) {
      fail("Você já usou a reação nesta rodada.");
    }
    rolls.reactions = rolls.reactions.filter((r) => r.playerId !== player.id);
    rolls.reactions.push({ playerId: player.id, round: combat.round, turn: combat.turn });
    logSystem(store, "{who} usou a reação.", { who: whoIs(store, player) });
  },
};

export const diceHandlers: HandlerMap = { ...rollHandlers, ...chatHandlers };
