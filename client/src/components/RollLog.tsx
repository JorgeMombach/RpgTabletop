import { ActionIcon, Badge, Box, Button, Code, Group, Loader, Paper, Stack, Text, Tooltip } from "@mantine/core";
import { naturalD20, type AttackOutcome, type LogEntry, type RollShare, type RollTerm } from "@rpg/shared";
import { allCombatants, rollerName } from "../format";
import { logLabel, logText, t as tr, useLang, useT } from "../i18n";
import { EmptyState } from "./EmptyState";
import { IconArrowBackUp, IconCheck, IconCrosshair, IconDice5, IconEyeOff, IconHeartPlus, IconLock, IconRefresh } from "@tabler/icons-react";
import { act } from "../actions";
import { useApp } from "../store";
import { memo, useState } from "react";

/** Ouro do 20 natural (L6), o mesmo do resultado no mapa. */
export const GOLD = "var(--gold)";
/** Alvos à vista numa linha do log; numa área cheia (até 30), o resto abre num botão. */
const SHOWN_TARGETS = 8;

interface TurnGroup {
  key: string;
  /** "Round 2 · Goblin 2"; ausente = fora de combate. */
  title?: string;
  entries: LogEntry[];
}

/** Agrupa entradas seguidas do mesmo turno (mais recentes primeiro). */
function groupByTurn(log: LogEntry[]): TurnGroup[] {
  const groups: TurnGroup[] = [];
  for (const e of [...log].reverse()) {
    const last = groups.at(-1);
    if (last && e.turn && last.key === `t${e.turn.seq}`) last.entries.push(e);
    else
      groups.push({
        key: e.turn ? `t${e.turn.seq}` : e.id,
        title: e.turn ? [tr("top.round", { round: e.turn.round }), e.turn.name].filter(Boolean).join(" · ") : undefined,
        entries: [e],
      });
  }
  return groups;
}

const NO_LOG: LogEntry[] = [];

/**
 * O log do estado, assinado aqui (B-38): o painel que o mostra não precisa redesenhar a cada chat ou rolagem, só
 * este pedaço.
 */
export function LiveRollLog({ selfId }: { selfId: string }) {
  const log = useApp((s) => s.state?.log) ?? NO_LOG;
  return <RollLog log={log} selfId={selfId} />;
}

export function RollLog({ log, selfId }: { log: LogEntry[]; selfId: string }) {
  useT();
  const rolling = useApp((s) => s.rolling);
  if (log.length === 0) return <EmptyState icon={IconDice5} text={tr("log.empty")} compact />;

  return (
    <Stack component="ol" gap={6} className="roll-log">
      {groupByTurn(log).map((g) => (
        <li key={g.key}>
          <Stack gap={4}>
            {g.title && (
              <Text size="xs" fw={600} c="dimmed" tt="uppercase" truncate title={g.title} style={{ letterSpacing: "0.04em" }}>
                {g.title}
              </Text>
            )}
            {g.entries.map((e) => (
              <Entry key={e.id} e={e} selfId={selfId} rolling={rolling.includes(e.id)} />
            ))}
          </Stack>
        </li>
      ))}
    </Stack>
  );
}

/**
 * Uma entrada do log. Memorizada: o `shareEqual` mantém as entradas antigas como o mesmo objeto, então um envio
 * que não mexe no log (mover um token) não redesenha as rolagens já mostradas.
 */
const Entry = memo(function Entry({ e, selfId, rolling }: { e: LogEntry; selfId: string; rolling: boolean }) {
  const lang = useLang((st) => st.lang);
  const reduceFx = useApp((s) => s.reduceFx);
  // 20 ou 1 natural (L6): filete na cor; o reflexo dourado do crítico passa uma vez, só na rolagem que acabou de sair.
  const tone = !rolling && e.roll ? natTone(naturalD20(e.roll.terms)) : null;
  const shine = tone === "crit" && !reduceFx && Date.now() - e.ts < SHINE_MS;
  // "Personagem (jogador)"; do lado do mestre, "Goblin 2 (Mestre)" (E26).
  const author = rollerName(e);
  // Rolagem secreta na tela de quem rolou: só a expressão, às cegas (Passo 6).
  const blind = !!e.secret && !!e.roll && e.roll.terms.length === 0;
  return (
    <Paper
      p="xs"
      bg="dark.7"
      className={tone ? `roll-entry roll-${tone}${shine ? " shine" : ""}` : e.whisper ? "log-whisper" : undefined}
      style={{
        ...((e.hidden || e.secret) && { borderStyle: "dashed" }),
        // mensagem com palavra comprida (um link) quebra dentro da caixa
        ...(!e.roll && { overflowWrap: "anywhere" }),
      }}
    >
      <Group gap={6} wrap="nowrap" mb={4}>
        <Text size="xs" fw={600} c={e.system ? "dimmed" : e.authorId === selfId ? "bronze.4" : undefined} truncate title={author}>
          {author}
        </Text>
        {e.hidden && (
          <Badge size="xs" variant="default">
            {tr("log.hidden")}
          </Badge>
        )}
        {e.unseen && (
          <Badge size="xs" variant="default" leftSection={<IconEyeOff size={10} />} tt="none" style={{ flex: "none" }}>
            {tr("log.unseen")}
          </Badge>
        )}
        {e.secret && (
          <Badge size="xs" variant="default" leftSection={<IconEyeOff size={10} />} tt="none" style={{ flex: "none" }}>
            {tr("log.secret")}
          </Badge>
        )}
        {e.whisper && (
          <Badge size="xs" variant="light" color="player" leftSection={<IconLock size={10} />} tt="none" style={{ minWidth: 0 }}>
            {whisperLabel(e, selfId)}
          </Badge>
        )}
        <Text size="xs" c="dimmed" ml="auto" style={{ flex: "none" }}>
          {new Date(e.ts).toLocaleTimeString(lang, { hour: "2-digit", minute: "2-digit", second: "2-digit" })}
        </Text>
      </Group>
      {rolling ? (
        // Os dados ainda estão caindo na tela: o resultado aparece junto com eles (E26).
        <Group gap={6} wrap="nowrap">
          <Loader size={12} color="bronze" />
          <Text size="sm" c="dimmed">
            {e.label ? tr("log.rollingLabel", { label: logLabel(e) ?? "" }) : tr("log.rolling")}
          </Text>
        </Group>
      ) : blind ? (
        <Group gap="sm" wrap="nowrap">
          <Stack gap={2} style={{ flex: 1, minWidth: 0 }}>
            {e.label && (
              <Text size="xs" fw={600} truncate title={logLabel(e)}>
                {logLabel(e)}
              </Text>
            )}
            <Text size="sm" c="dimmed">
              {tr("log.blindBefore")} <Code>{e.roll!.expr}</Code> {tr("log.blindAfter")}
            </Text>
          </Stack>
          <Text fz={22} fw={700} c="dimmed">
            ?
          </Text>
        </Group>
      ) : e.roll ? (
        <>
          <RollBody entry={e} />
          {e.targetIds && (e.kind === "heal" || e.kind === "damage" ? <ApplyTargets e={e} /> : <AttackTargets e={e} mine={e.authorId === selfId} />)}
        </>
      ) : e.table ? (
        <TableBody e={e} mine={e.authorId === selfId} />
      ) : (
        <Text size="sm">{logText(e)}</Text>
      )}
    </Paper>
  );
});

/**
 * Alvos de um ataque (B-30): "→ Goblin 2, Lia", acertou e errou. Quem rolou e o mestre marcam
 * (clicar de novo desmarca); os outros só veem o que foi marcado. O app não compara com a CA (ADR-06).
 */
function AttackTargets({ e, mine }: { e: LogEntry; mine: boolean }) {
  const t = useT();
  const gm = useApp((s) => s.state?.self.role === "gm");
  // Nomes em texto, para só renderizar de novo quando mudam (quem saiu da mesa fica de fora).
  const names = useApp((s) => {
    const present = s.state ? allCombatants(s.state) : [];
    return (e.targetIds ?? [])
      .map((id) => present.find((c) => c.id === id)?.name ?? "")
      .filter(Boolean)
      .join(", ");
  });
  const canMark = e.kind === "attack" && (gm || mine);
  const mark = (result: AttackOutcome) => void act("roll:outcome", { logId: e.id, outcome: e.outcome === result ? null : result });
  if (!names && !(e.kind === "attack" && e.outcome)) return null;
  return (
    <Group gap={6} wrap="nowrap" mt={4}>
      {names && (
        <Text size="xs" c="dimmed" truncate title={names} style={{ flex: 1, minWidth: 0 }}>
          <IconCrosshair size={12} style={{ verticalAlign: "-2px" }} /> {names}
        </Text>
      )}
      {canMark ? (
        <Tooltip label={t("log.markTip")}>
          <Group gap={4} wrap="nowrap" ml="auto" style={{ flex: "none" }}>
            <Button
              size="compact-xs"
              color="copper"
              variant={e.outcome === "hit" ? "filled" : "default"}
              aria-pressed={e.outcome === "hit"}
              onClick={() => mark("hit")}
            >
              {t("log.hit")}
            </Button>
            <Button
              size="compact-xs"
              color="red"
              variant={e.outcome === "miss" ? "filled" : "default"}
              aria-pressed={e.outcome === "miss"}
              onClick={() => mark("miss")}
            >
              {t("log.miss")}
            </Button>
          </Group>
        </Tooltip>
      ) : (
        e.kind === "attack" &&
        e.outcome && (
          <Badge size="xs" variant="light" color={e.outcome === "hit" ? "copper" : "red"} ml="auto" style={{ flex: "none" }}>
            {t(e.outcome === "hit" ? "log.hit" : "log.miss")}
          </Badge>
        )
      )}
    </Group>
  );
}

/**
 * Alvos de uma cura (B-67) ou de um dano (B-84). Quem pode editar o alvo (o mestre, todos; o jogador, os próprios
 * aliados) resolve cada um: a cura com *Aplicar N*; o dano com inteiro, metade ou nada (B-87; a mesa decide quem passou
 * no teste, ADR-06). Com dois ou mais faltando, a mesma escolha vai a todos numa ação só. Resolvido vira selo para
 * todos. A vida muda no servidor (`roll:apply`), sem passar do máximo; rolagem secreta só o mestre aplica (quem rolou
 * não sabe o total). Quem pode aplicar também desfaz, ao lado do selo (`roll:reopen`, B-98).
 */
function ApplyTargets({ e }: { e: LogEntry }) {
  const t = useT();
  const [showAll, setShowAll] = useState(false);
  // Em texto (id, nome e se pode aplicar), para só renderizar de novo quando muda.
  const key = useApp((s) => {
    if (!s.state) return "";
    const self = s.state.self;
    const gm = self.role === "gm";
    const present = allCombatants(s.state);
    return (e.targetIds ?? [])
      .map((id) => present.find((c) => c.id === id))
      .filter((c) => c !== undefined)
      .map((c) => [c.id, c.name, gm || (!e.secret && c.type === "ally" && c.ownerId === self.id) ? "1" : ""].join("\t"))
      .join("\n");
  });
  const total = e.roll?.total;
  if (!key || total === undefined) return null;
  const targets = key.split("\n").map((line) => {
    const [id, name, can] = line.split("\t");
    const resolved = e.applied?.includes(id) ?? false;
    return { id, name, can: can === "1", resolved, pending: !resolved && can === "1" };
  });
  // Área cheia (B-87): os que a pessoa pode aplicar vêm primeiro, e a lista só abre inteira se ela pedir.
  const ordered = [...targets.filter((target) => target.can), ...targets.filter((target) => !target.can)];
  const shown = showAll ? ordered : ordered.slice(0, SHOWN_TARGETS);
  const names = targets.map((target) => target.name).join(", ");
  const several = targets.length > 1;
  const pendingIds = targets.filter((target) => target.pending).map((target) => target.id);
  const damage = e.kind === "damage";
  const actionable = targets.some((target) => target.pending || target.resolved);
  const nameList = (
    <Text size="xs" c="dimmed" truncate title={names}>
      <IconCrosshair size={12} style={{ verticalAlign: "-2px" }} /> {names}
    </Text>
  );
  // Sem nada a resolver nem resolvido (quem só assiste), fica a linha com os nomes.
  if (!actionable) return <Box mt={4}>{nameList}</Box>;

  const sealOf = ({ id, name, can }: (typeof targets)[number]) => {
    const share = e.shares?.[id];
    const seal = (
      <Badge size="sm" variant="light" color={share === "none" ? "gray" : "copper"} leftSection={<IconCheck size={10} />} style={{ flex: "none" }}>
        {t(share === "half" ? "log.appliedHalf" : share === "none" ? "log.appliedNone" : "log.applied")}
      </Badge>
    );
    if (!can) return seal;
    return (
      <Group gap={2} wrap="nowrap" style={{ flex: "none" }}>
        {seal}
        <Tooltip label={t("log.reopen", { name })}>
          <ActionIcon
            size="sm"
            variant="subtle"
            color="gray"
            aria-label={t("log.reopen", { name })}
            onClick={() => void act("roll:reopen", { logId: e.id, targetId: id })}
          >
            <IconArrowBackUp size={14} />
          </ActionIcon>
        </Tooltip>
      </Group>
    );
  };
  return (
    <Stack gap={4} mt={4}>
      {!several && nameList}
      {shown.map((target) => {
        const choices = target.pending && <ApplyButtons logId={e.id} targetIds={[target.id]} total={total} damage={damage} name={target.name} />;
        if (!several) return <Group key={target.id}>{target.resolved ? sealOf(target) : choices}</Group>;
        const nameLine = (
          <Text size="xs" truncate title={target.name} style={{ flex: 1, minWidth: 0 }}>
            {target.name}
          </Text>
        );
        // No dano os três botões não cabem ao lado do nome na coluna estreita: vão na linha de baixo.
        return damage && target.pending ? (
          <Stack key={target.id} gap={2}>
            {nameLine}
            {choices}
          </Stack>
        ) : (
          <Group key={target.id} gap={6} wrap="nowrap">
            {nameLine}
            {target.resolved ? sealOf(target) : choices}
          </Group>
        );
      })}
      {ordered.length > SHOWN_TARGETS && (
        <Button size="compact-xs" variant="subtle" color="gray" style={{ alignSelf: "flex-start" }} onClick={() => setShowAll(!showAll)}>
          {showAll ? t("log.fewerTargets") : t("log.moreTargets", { n: ordered.length - SHOWN_TARGETS })}
        </Button>
      )}
      {pendingIds.length > 1 && (
        <Stack gap={2} mt={4}>
          {damage && (
            <Text size="xs" fw={600} truncate>
              {t("log.allLeft")}
            </Text>
          )}
          <ApplyButtons logId={e.id} targetIds={pendingIds} total={total} damage={damage} />
        </Stack>
      )}
    </Stack>
  );
}

/**
 * Os botões de um alvo (`name`) ou de todos os que faltam (sem `name`): cada clique é um `roll:apply` só, com a
 * lista inteira.
 */
function ApplyButtons({ logId, targetIds, total, damage, name }: { logId: string; targetIds: string[]; total: number; damage: boolean; name?: string }) {
  const t = useT();
  const count = targetIds.length;
  const apply = (share: RollShare) => void act("roll:apply", { logId, targetIds, share });
  const button = (share: RollShare, label: string, tip: string) => (
    <Tooltip label={tip}>
      <Button
        size="compact-xs"
        color={share === "none" ? undefined : damage ? "red" : "copper"}
        variant={share === "none" ? "default" : "light"}
        leftSection={damage ? undefined : <IconHeartPlus size={12} />}
        aria-label={`${label}: ${name ?? t("log.allLeft")}`}
        style={{ flex: "none" }}
        onClick={() => apply(share)}
      >
        {label}
      </Button>
    </Tooltip>
  );
  if (!damage) {
    return name === undefined ? (
      <Group>{button("full", t("log.applyAll"), t("log.applyAllTip", { n: total, count }))}</Group>
    ) : (
      button("full", t("log.apply", { n: total }), t("log.applyTip", { n: total, name }))
    );
  }
  const half = Math.floor(total / 2);
  const damageTip = (amount: number) => (name === undefined ? t("log.damageAllTip", { n: amount, count }) : t("log.applyDamageTip", { n: amount, name }));
  return (
    <Group gap={4}>
      {button("full", t("log.full", { n: total }), damageTip(total))}
      {button("half", t("log.half", { n: half }), damageTip(half))}
      {button("none", t("log.none"), name === undefined ? t("log.noneAllTip", { count }) : t("log.noneTip", { name }))}
    </Group>
  );
}

/** Rolagem numa tabela aleatória (Passo 13): "Tabela · Encontro", "d8: 5 → 6 goblins (2d4)"; o mestre rola de novo dali. */
function TableBody({ e, mine }: { e: LogEntry; mine: boolean }) {
  const tb = e.table!;
  // Rolar de novo só serve na rolagem da própria tabela (o loot que foi para um baú não se repete daqui).
  const again = mine && !tb.die.startsWith("×");
  return (
    <Group gap="xs" wrap="nowrap" align="flex-start">
      <Stack gap={2} style={{ flex: 1, minWidth: 0 }}>
        <Text size="xs" fw={600} truncate title={tb.name}>
          {tr("tables.logLabel", { name: tb.name })}
        </Text>
        <Text size="sm">
          <Text span size="xs" c="dimmed">
            {tb.die.startsWith("×") ? tb.die : `${tb.die}: ${tb.value}`} →{" "}
          </Text>
          {e.text}
        </Text>
      </Stack>
      {again && (
        <Tooltip label={tr("tables.rollAgain")}>
          <ActionIcon
            size="sm"
            variant="subtle"
            color="gray"
            aria-label={tr("tables.rollAgain")}
            onClick={() => void act("table:roll", { id: tb.id, public: !e.hidden })}
          >
            <IconRefresh size={14} />
          </ActionIcon>
        </Tooltip>
      )}
    </Group>
  );
}

/** Até quanto tempo depois da rolagem o crítico ainda brilha no log (reabrir o painel não repete). */
const SHINE_MS = 8000;

/**
 * Etiqueta do sussurro, do ponto de vista de quem lê ("sussurro para Ana", "sussurro do mestre"…). O mestre vê
 * também o sussurro entre jogadores (B-66): com o autor na linha, fica "Bruno · sussurro para Ana".
 */
function whisperLabel(e: LogEntry, selfId: string): string {
  const w = e.whisper!;
  if (e.authorId === selfId) return w.to === "gm" ? tr("log.whisperToGm") : tr("log.whisperTo", { name: w.toName });
  if (w.to === selfId) return e.gm ? tr("log.whisperFromGm") : tr("log.whisperToYou");
  if (w.to === "gm") return tr("log.whisperToYou");
  return tr("log.whisperTo", { name: w.toName });
}

/** Como o dado aparece no log: Fate vira +, − ou espaço em branco (0). */
function faceText(t: Extract<RollTerm, { kind: "dice" }>, v: number): string {
  if (!t.fate) return String(v);
  return v > 0 ? "+" : v < 0 ? "−" : "0";
}

/** Tom do d20 natural (L6): 20 = crítico (ouro), 1 = falha (sangue). */
export function natTone(nat: number | null): "crit" | "fumble" | null {
  return nat === 20 ? "crit" : nat === 1 ? "fumble" : null;
}

function RollBody({ entry }: { entry: LogEntry }) {
  const r = entry.roll!;
  const nat = naturalD20(r.terms);
  const critHit = entry.kind === "attack" && nat === 20;
  const totalColor = nat === 20 ? GOLD : nat === 1 ? "red.4" : entry.crit ? "bronze.4" : undefined;

  return (
    <Group gap="sm" wrap="nowrap" align="center">
      <Stack gap={4} style={{ flex: 1, minWidth: 0 }}>
        {entry.label && (
          <Text size="xs" fw={600} truncate title={logLabel(entry)}>
            {logLabel(entry)}
          </Text>
        )}
        <Group gap={6}>
          <Code>{r.expr}</Code>
          {r.mode !== "normal" && (
            <Text size="xs" c="dimmed">
              {r.mode === "adv" ? tr("log.adv") : tr("log.dis")}
            </Text>
          )}
        </Group>
        <Group gap={4}>
          {r.terms.map((t, i) =>
            t.kind === "dice" ? (
              <Group key={i} gap={3}>
                {t.sign < 0 && <Text size="xs">−</Text>}
                {t.rolls.map((v, j) => {
                  const dropped = (t.keptIndex !== undefined && t.keptIndex !== j) || !!t.dropped?.includes(j);
                  // Dado que explodiu (tirou o máximo e rolou de novo): borda em bronze e "!" na dica.
                  const exploded = !!t.explode && v === t.faces;
                  // O d20 que valeu, pintado (L6); o descartado fica apagado.
                  const color = dropped || t.faces !== 20 || t.fate ? "gray" : v === 20 ? GOLD : v === 1 ? "red.6" : "gray";
                  const name = t.fate ? "dF" : `d${t.faces}`;
                  return (
                    <Tooltip key={j} label={`${name}${exploded ? ` ${tr("log.exploded")}` : ""}${dropped ? ` ${tr("log.dropped")}` : ""}`}>
                      <Badge
                        size="sm"
                        radius="sm"
                        variant={color === "gray" ? (exploded ? "outline" : "default") : "filled"}
                        color={exploded && color === "gray" ? "bronze" : color}
                        autoContrast
                        miw={24}
                        style={dropped ? { opacity: 0.4, textDecoration: "line-through" } : undefined}
                      >
                        {faceText(t, v)}
                        {exploded && "!"}
                      </Badge>
                    </Tooltip>
                  );
                })}
              </Group>
            ) : (
              <Text key={i} size="xs" c="dimmed">
                {t.sign < 0 ? "−" : "+"}
                {t.value}
              </Text>
            ),
          )}
        </Group>
      </Stack>
      <Stack gap={0} align="flex-end">
        <Text fz={22} fw={700} lh={1.1} c={totalColor}>
          {r.total}
        </Text>
        {critHit ? (
          <Text size="xs" fw={700} c={GOLD}>
            {tr("log.crit")}
          </Text>
        ) : nat === 20 ? (
          <Text size="xs" c={GOLD}>
            {tr("log.nat20")}
          </Text>
        ) : null}
        {nat === 1 && (
          <Text size="xs" c="red.4">
            {tr("log.nat1")}
          </Text>
        )}
      </Stack>
    </Group>
  );
}
