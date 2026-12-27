// Diário da campanha (Passo 14, docs/design/diario.md): janela única — o mestre edita, o jogador lê o que foi liberado.
import {
  ActionIcon,
  Alert,
  Badge,
  Box,
  Button,
  Checkbox,
  Group,
  Indicator,
  Modal,
  NumberInput,
  Paper,
  SegmentedControl,
  Select,
  Stack,
  Text,
  Textarea,
  TextInput,
  Title,
  Tooltip,
  UnstyledButton,
} from "@mantine/core";
import {
  IconBook,
  IconChevronLeft,
  IconCircleCheck,
  IconEye,
  IconEyeOff,
  IconFlag,
  IconLock,
  IconMapPin,
  IconNotes,
  IconPlus,
  IconCalendar,
  IconClipboardList,
  IconSearch,
  IconTrash,
  IconUser,
  type Icon,
} from "@tabler/icons-react";
import { JOURNAL_TAGS, LIMITS, shareEqual, type ClientState, type JournalEntry, type JournalTag } from "@rpg/shared";
import { useEffect, useMemo, useRef, useState } from "react";
import { create } from "zustand";
import { act } from "../actions";
import { confirmAction, useQuestionOpen } from "../confirm";
import { followTable, journalDraftOf, journalFieldsOf, journalPayloadOf, mergeEdit, settleEdit, type JournalFields, type JournalForm } from "../editMerge";
import { readDraft, restoreFields, writeDraft } from "../formDraft";
import { localizeError, t, useT, type MessageKey } from "../i18n";
import { hasNews, markJournalRead, useJournalSeen } from "../journal";
import { toast } from "../notify";
import { nextSessionNumber, recapDraft } from "../recap";
import { socket } from "../socket";
import { useApp } from "../store";
import { askJournalConflicts } from "./EditConflict";

export const TAG_ICON: Record<JournalTag, Icon> = { session: IconCalendar, quest: IconFlag, npc: IconUser, place: IconMapPin, other: IconNotes };
const TAG_LABEL: Record<JournalTag, MessageKey> = {
  session: "journal.tag.session",
  quest: "journal.tag.quest",
  npc: "journal.tag.npc",
  place: "journal.tag.place",
  other: "journal.tag.other",
};
const GROUP_LABEL: Record<JournalTag, MessageKey> = {
  session: "journal.group.session",
  quest: "journal.group.quest",
  npc: "journal.group.npc",
  place: "journal.group.place",
  other: "journal.group.other",
};

/**
 * Janela aberta e qual entrada está escolhida (`"new"` = entrada nova do mestre). `seq` sobe a cada escolha:
 * o editor é refeito só aí (salvar uma entrada nova troca o id sem refazer o rascunho). `dirty`: há rascunho não salvo.
 * `recap`: a entrada nova começa preenchida com o resumo da sessão (B-95).
 */
export const useJournalWindow = create<{ open: boolean; entryId: string | null; seq: number; dirty: boolean; recap: SessionRecap | null }>(() => ({
  open: false,
  entryId: null,
  seq: 0,
  dirty: false,
  recap: null,
}));

/** Resumo da sessão pronto para o editor; `upTo`: o último momento usado, que o salvar tira da lista. */
interface SessionRecap {
  title: string;
  text: string;
  note: string;
  upTo: string;
}

const setDirty = (dirty: boolean) => useJournalWindow.setState({ dirty });
const choose = (entryId: string | null) => useJournalWindow.setState((s) => ({ entryId, seq: s.seq + 1, recap: null }));

const askDiscard = () =>
  confirmAction({
    title: t("journal.discardTitle"),
    message: t("journal.discardMessage"),
    confirmLabel: t("journal.discard"),
    danger: true,
  });

/** Antes de sair da entrada: com rascunho, pergunta se descarta. `false` = a pessoa quis ficar. */
async function leaveDraft(): Promise<boolean> {
  if (!useJournalWindow.getState().dirty) return true;
  const ok = await askDiscard();
  if (ok) setDirty(false);
  return ok;
}

/**
 * Abre o diário; com `entryId`, já nessa entrada (ou numa nova, com `"new"`). Com a janela já aberta (a busca Ctrl+K
 * funciona por cima dela), não refaz a entrada que já está lá nem joga fora o rascunho sem perguntar.
 */
export async function openJournal(entryId: string | null = null) {
  const current = useJournalWindow.getState();
  if (current.open && (entryId === null || entryId === current.entryId)) return;
  if (current.open && !(await leaveDraft())) return;
  useJournalWindow.setState((s) => ({ open: true, entryId, seq: s.seq + 1, recap: null }));
}

/**
 * Resumir a sessão (B-95): pede ao servidor o que houve desde o último resumo e abre uma entrada nova já escrita, no
 * idioma do mestre. Nada é gravado até ele salvar.
 */
export async function openSessionRecap() {
  let answer;
  try {
    answer = await socket.timeout(10_000).emitWithAck("journal:recap");
  } catch {
    toast({ kind: "error", text: t("common.noServer") });
    return;
  }
  if (!answer.ok) {
    toast({ kind: "error", text: localizeError(answer) });
    return;
  }
  const { text, note, cut } = recapDraft(answer.moments, t);
  const upTo = answer.moments.at(-1)?.id;
  if (!upTo || (!text && !note)) {
    toast({ kind: "info", text: t("recap.nothing") });
    return;
  }
  // Só depois de saber que há o que resumir: sem nada, o texto que está sendo escrito fica como estava.
  // Rascunho de antes de recarregar a página, que o editor ainda não abriu: também se pergunta.
  const waiting = !useJournalWindow.getState().dirty && readDraft(DRAFT_KEY) !== null;
  if (!(waiting ? await askDiscard() : await leaveDraft())) return;
  const sessions = useApp.getState().journal.filter((entry) => entry.tag === "session");
  const title = t("recap.title", { n: nextSessionNumber(sessions.map((entry) => entry.title)) });
  useJournalWindow.setState((s) => ({ open: true, entryId: "new", seq: s.seq + 1, recap: { title, text, note, upTo } }));
  if (cut) toast({ kind: "info", text: t("recap.cut") });
}

/** Ícone de *Resumir a sessão*, igual no painel e na janela. */
export const RecapIcon = IconClipboardList;

/** Mesma busca para título e texto, sem diferenciar maiúsculas nem acentos. */
const fold = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** Entradas filtradas e agrupadas por etiqueta, na ordem das etiquetas; dentro do grupo, a mais recente primeiro. */
export function groupEntries(entries: JournalEntry[], query: string, tag: JournalTag | "all"): { tag: JournalTag; entries: JournalEntry[] }[] {
  const q = fold(query.trim());
  const shown = entries.filter((e) => (tag === "all" || e.tag === tag) && (!q || fold(`${e.title} ${e.text}`).includes(q)));
  return JOURNAL_TAGS.map((tg) => ({ tag: tg, entries: shown.filter((e) => e.tag === tg).sort((a, b) => b.updatedAt - a.updatedAt) })).filter(
    (g) => g.entries.length > 0,
  );
}

/** Botão do livro (topo): o mestre sempre; o jogador só com alguma entrada liberada, com bolinha se há novidade. */
export function JournalButton({ size = "lg" }: { size?: "md" | "lg" }) {
  const t = useT();
  const gm = useApp((s) => s.state?.self.role === "gm");
  const journal = useApp((s) => s.journal);
  const seenAt = useJournalSeen((s) => s.seenAt);
  if (!gm && journal.length === 0) return null;
  const news = !gm && hasNews(journal, seenAt);
  return (
    <Tooltip label={t("journal.title")}>
      <Indicator disabled={!news} color="bronze" size={8} offset={3} processing>
        <ActionIcon variant="default" size={size} aria-label={news ? t("journal.openNews") : t("journal.title")} onClick={() => void openJournal()}>
          <IconBook size={18} />
        </ActionIcon>
      </Indicator>
    </Tooltip>
  );
}

/** A janela do diário, montada uma vez no Shell (e no MobileShell). */
export function JournalWindow({ fullScreen = false }: { fullScreen?: boolean }) {
  const t = useT();
  const { open, entryId, seq } = useJournalWindow();
  const gm = useApp((s) => s.state?.self.role === "gm");
  const journal = useApp((s) => s.journal);
  const [query, setQuery] = useState("");
  // Com uma pergunta por cima (descartar, apagar, conflito), o Esc é dela.
  const questionOpen = useQuestionOpen();
  const [tag, setTag] = useState<JournalTag | "all">("all");
  // Até onde o jogador tinha lido quando abriu: as bolinhas da lista continuam até ele fechar.
  const [seenAtOpen, setSeenAtOpen] = useState(0);

  // Abrir conta como ler (a bolinha do botão some); o que chegar com a janela aberta também.
  useEffect(() => {
    if (!open || gm) return;
    setSeenAtOpen((was) => was || useJournalSeen.getState().seenAt || 1);
    markJournalRead(journal);
  }, [open, gm, journal]);

  const groups = useMemo(() => groupEntries(journal, query, tag), [journal, query, tag]);
  const selected = entryId === "new" ? null : (journal.find((e) => e.id === entryId) ?? null);

  // Abrindo sem escolher: a mais recente (o mestre, com o diário vazio, já numa nova). No celular, o jogador começa pela lista.
  useEffect(() => {
    if (!open || entryId !== null || (!gm && fullScreen)) return;
    const first = [...journal].sort((a, b) => b.updatedAt - a.updatedAt)[0];
    if (first || gm) choose(first ? first.id : "new");
  }, [open, gm, fullScreen, entryId, journal]);

  // Jogador com uma entrada aberta que foi recolhida ou apagada: volta para a lista (ou para a mais recente).
  useEffect(() => {
    if (open && !gm && entryId !== null && !journal.some((e) => e.id === entryId)) choose(null);
  }, [open, gm, entryId, journal]);

  async function pick(id: string) {
    if (id === entryId || !(await leaveDraft())) return;
    choose(id);
  }
  async function close() {
    if (!(await leaveDraft())) return;
    useJournalWindow.setState({ open: false, entryId: null });
    setSeenAtOpen(0);
  }
  // Celular: lista ou entrada, uma de cada vez.
  const showing = fullScreen && entryId !== null ? "entry" : "list";

  return (
    <Modal
      opened={open}
      onClose={() => void close()}
      closeOnEscape={!questionOpen}
      size={1000}
      fullScreen={fullScreen}
      padding={0}
      title={
        <Group gap={8} wrap="nowrap">
          <IconBook size={18} />
          <Text ff="heading" fw={700} c="bronze.4" fz={18}>
            {t("journal.title")}
          </Text>
        </Group>
      }
      classNames={{ header: "journal-head", body: "journal-body" }}
    >
      <div className={`journal-split${fullScreen ? ` single ${showing}` : ""}`}>
        <aside className="journal-list">
          <Stack gap={8} p="sm" className="journal-tools">
            {gm && (
              <Button leftSection={<IconPlus size={14} />} disabled={journal.length >= LIMITS.journal} onClick={() => void pick("new")}>
                {t("journal.new")}
              </Button>
            )}
            {gm && (
              <Tooltip label={t("recap.buttonTip")} multiline w={260}>
                <Button
                  variant="default"
                  leftSection={<RecapIcon size={14} />}
                  disabled={journal.length >= LIMITS.journal}
                  onClick={() => void openSessionRecap()}
                >
                  {t("recap.button")}
                </Button>
              </Tooltip>
            )}
            <TextInput
              leftSection={<IconSearch size={14} />}
              placeholder={t("journal.search")}
              aria-label={t("journal.search")}
              value={query}
              onChange={(e) => setQuery(e.currentTarget.value)}
            />
            <TagFilter value={tag} onChange={setTag} />
          </Stack>
          <JournalList
            groups={groups}
            empty={journal.length === 0}
            selectedId={selected?.id ?? null}
            gm={gm}
            seenAt={seenAtOpen}
            onPick={(id) => void pick(id)}
          />
        </aside>
        <section className="journal-main">
          {fullScreen && (
            <Button variant="subtle" color="gray" leftSection={<IconChevronLeft size={16} />} m="xs" onClick={() => choose(null)}>
              {t("journal.back")}
            </Button>
          )}
          {gm ? (
            <EntryEditor key={seq} entryId={entryId} onDirty={setDirty} />
          ) : selected ? (
            <EntryReader entry={selected} />
          ) : (
            <Text c="dimmed" p="lg">
              {t("journal.pick")}
            </Text>
          )}
        </section>
      </div>
    </Modal>
  );
}

function TagFilter({ value, onChange }: { value: JournalTag | "all"; onChange: (tag: JournalTag | "all") => void }) {
  const t = useT();
  return (
    <SegmentedControl
      fullWidth
      size="xs"
      value={value}
      onChange={(v) => onChange(v as JournalTag | "all")}
      aria-label={t("journal.filter")}
      data={[
        { value: "all", label: t("journal.all") },
        ...JOURNAL_TAGS.map((tg) => {
          const TagIcon = TAG_ICON[tg];
          return {
            value: tg,
            label: (
              <Tooltip label={t(GROUP_LABEL[tg])}>
                <Box component="span" style={{ display: "grid", placeItems: "center" }} aria-label={t(GROUP_LABEL[tg])}>
                  <TagIcon size={14} />
                </Box>
              </Tooltip>
            ),
          };
        }),
      ]}
    />
  );
}

/** Lista agrupada por etiqueta; o mestre libera/recolhe pelo olho, o jogador vê a bolinha no que é novo. */
export function JournalList({
  groups,
  empty = false,
  selectedId,
  gm,
  seenAt = Infinity,
  onPick,
}: {
  groups: { tag: JournalTag; entries: JournalEntry[] }[];
  /** Sem nenhuma entrada (e não uma busca sem resultado). */
  empty?: boolean;
  selectedId: string | null;
  gm: boolean;
  seenAt?: number;
  onPick: (id: string) => void;
}) {
  const t = useT();
  if (groups.length === 0)
    return (
      <Text size="sm" c="dimmed" p="sm">
        {t(empty ? "journal.emptyTitle" : "journal.noResults")}
      </Text>
    );
  return (
    <div className="journal-rows">
      {groups.map((g) => (
        <div key={g.tag}>
          <Text className="journal-group">{t(GROUP_LABEL[g.tag])}</Text>
          {g.entries.map((e) => (
            <JournalRow key={e.id} entry={e} active={e.id === selectedId} gm={gm} fresh={!gm && e.updatedAt > seenAt} onPick={() => onPick(e.id)} />
          ))}
        </div>
      ))}
    </div>
  );
}

function JournalRow({ entry, active, gm, fresh, onPick }: { entry: JournalEntry; active: boolean; gm: boolean; fresh: boolean; onPick: () => void }) {
  const t = useT();
  const TagIcon = TAG_ICON[entry.tag];
  return (
    <div className={`journal-row${active ? " active" : ""}${entry.done ? " done" : ""}`}>
      <UnstyledButton className="journal-row-main" onClick={onPick} aria-current={active ? "true" : undefined}>
        <TagIcon size={16} className="journal-row-icon" />
        <Text size="sm" fw={500} truncate title={entry.title} className="journal-row-title">
          {entry.title}
        </Text>
        {entry.day !== undefined && (
          <Text size="xs" c="dimmed" className="journal-row-day">
            {t("journal.day", { n: entry.day })}
          </Text>
        )}
        {fresh && <span className="journal-dot" aria-label={t("journal.fresh")} />}
      </UnstyledButton>
      {gm && <ShareToggle entry={entry} />}
    </div>
  );
}

/** Olho da lista: libera ou recolhe sem abrir a entrada. */
export function ShareToggle({ entry }: { entry: JournalEntry }) {
  const t = useT();
  const label = entry.shared ? t("journal.sharedTip") : t("journal.hiddenTip");
  return (
    <Tooltip label={label}>
      <ActionIcon
        variant="subtle"
        color={entry.shared ? "copper" : "gray"}
        aria-label={label}
        onClick={() => void act("journal:share", { id: entry.id, shared: !entry.shared })}
      >
        {entry.shared ? <IconEye size={16} /> : <IconEyeOff size={16} />}
      </ActionIcon>
    </Tooltip>
  );
}

/** Leitura do jogador: etiqueta, dia, título e o texto liberado (nunca a nota, que nem chega). */
function EntryReader({ entry }: { entry: JournalEntry }) {
  const t = useT();
  const TagIcon = TAG_ICON[entry.tag];
  return (
    <Stack gap={10} p="lg">
      <Group gap={6}>
        <Badge variant="default" leftSection={<TagIcon size={12} />}>
          {t(TAG_LABEL[entry.tag])}
        </Badge>
        {entry.done && (
          <Badge variant="light" color="copper" leftSection={<IconCircleCheck size={12} />}>
            {t("journal.done")}
          </Badge>
        )}
        {entry.day !== undefined && <Badge variant="default">{t("journal.day", { n: entry.day })}</Badge>}
      </Group>
      <Title order={3} c="bronze.4" fz={20} style={{ overflowWrap: "anywhere" }}>
        {entry.title}
      </Title>
      <Text className="journal-read-text" fz={16} lh={1.6}>
        {entry.text}
      </Text>
    </Stack>
  );
}

const newEntryFields = (day: number | undefined): JournalFields => ({
  title: "",
  tag: "session",
  day: day ?? null,
  text: "",
  note: "",
  shared: false,
  done: false,
});

const formOf = (fields: JournalFields): JournalForm => ({ ...fields, day: fields.day ?? "" });

/** Textos do formulário que só diferem de `fields` na escrita (espaço no fim): ficam como a pessoa digitou. */
function keepTyped(form: JournalForm, fields: JournalFields): Partial<Pick<JournalFields, "title" | "text" | "note">> {
  const typed = journalDraftOf(form);
  return {
    ...(typed.title === fields.title && { title: form.title }),
    ...(typed.text === fields.text && { text: form.text }),
    ...(typed.note === fields.note && { note: form.note }),
  };
}

/** A entrada como está na mesa agora; `null` se foi apagada. */
function entryNow(id: string | null): JournalFields | null {
  const entry = useApp.getState().journal.find((candidate) => candidate.id === id);
  return entry ? journalFieldsOf(entry) : null;
}

const DRAFT_KEY = "journal";

/** Rascunho guardado desta entrada ("new" = nova), se houver. */
function keptDraftOf(entryId: string | null): { opened: unknown; draft: unknown; recapUpTo: string | null } | null {
  const kept = readDraft(DRAFT_KEY);
  if (entryId === null || typeof kept !== "object" || kept === null || !("entryId" in kept) || kept.entryId !== entryId) return null;
  return {
    opened: "opened" in kept ? kept.opened : null,
    draft: "draft" in kept ? kept.draft : null,
    recapUpTo: "recapUpTo" in kept && typeof kept.recapUpTo === "string" ? kept.recapUpTo : null,
  };
}

/** Ao entrar de novo com um rascunho guardado, oferece continuar a escrever (só o mestre edita o diário). */
export function offerJournalDraft(state: ClientState) {
  const kept = readDraft(DRAFT_KEY);
  if (state.self.role !== "gm" || typeof kept !== "object" || kept === null || !("entryId" in kept) || typeof kept.entryId !== "string") return;
  const { entryId } = kept;
  toast({ kind: "info", text: t("journal.draftKept"), action: { label: t("journal.draftOpen"), onward: true, run: () => void openJournal(entryId) } }, 20_000);
}

/**
 * Editor do mestre: rascunho local até Salvar; Descartar volta ao que foi salvo. A entrada que ele edita é a
 * escolhida ao abrir; uma nova passa a ter id depois de salva (o diário atualizado chega depois da resposta).
 * Outra aba (ou outro mestre) pode mexer na mesma entrada (B-84): o que não foi mexido aqui acompanha a mesa, o que os
 * dois mudaram vira pergunta ao salvar, e a entrada apagada com texto pendente continua aberta, para salvar como nova.
 */
function EntryEditor({ entryId, onDirty }: { entryId: string | null; onDirty: (dirty: boolean) => void }) {
  const t = useT();
  const clockDay = useApp((s) => s.state?.clock?.day);
  const [currentId, setCurrentId] = useState(entryId === "new" ? null : entryId);
  const entry = useApp((s) => s.journal.find((e) => e.id === currentId) ?? null);
  const isNew = currentId === null;
  // Página recarregada no meio de uma edição (B-84): volta o rascunho desta entrada.
  // O resumo da sessão (B-95) vem pronto e passa na frente dele (já se perguntou).
  const [recap] = useState(() => (entryId === "new" ? useJournalWindow.getState().recap : null));
  const [kept] = useState(() => (recap ? null : keptDraftOf(entryId)));
  const [recapUpTo, setRecapUpTo] = useState(recap?.upTo ?? kept?.recapUpTo ?? null);
  const [opened, setOpened] = useState(() => {
    const fields = entry ? journalFieldsOf(entry) : newEntryFields(clockDay);
    return kept ? restoreFields(fields, kept.opened) : fields;
  });
  const [draft, setDraft] = useState(() => {
    if (recap) return { ...formOf(opened), title: recap.title, text: recap.text, note: recap.note };
    return kept ? restoreFields(formOf(opened), kept.draft) : formOf(opened);
  });
  const [busy, setBusy] = useState(false);
  // A última entrada que já esteve na mesa: sem isto, a recém-criada (que ainda não chegou) passaria por apagada.
  const [seenId, setSeenId] = useState<string | null>(entry?.id ?? (kept ? currentId : null));
  const typed = journalDraftOf(draft);
  const dirty = shareEqual(opened, typed) !== opened;
  const gone = !isNew && !entry && seenId === currentId;
  /** Põe os campos no formulário sem trocar o que só difere na escrita (o espaço que a pessoa acabou de digitar). */
  const show = (fields: JournalFields) => setDraft((form) => formOf({ ...fields, ...keepTyped(form, fields) }));
  useEffect(() => {
    if (!entry) return;
    setSeenId(entry.id);
    const followed = followTable(opened, typed, journalFieldsOf(entry));
    setOpened(followed.opened);
    show(followed.draft);
    // Só quando a entrada muda na mesa, não a cada letra.
  }, [entry]);
  useEffect(() => onDirty(dirty), [dirty, onDirty]);
  useEffect(() => () => onDirty(false), [onDirty]);
  // Só apaga o rascunho guardado que é deste editor: abrir outra entrada não perde o de antes.
  const keeping = useRef(!!kept);
  useEffect(() => {
    if (!dirty && !keeping.current) return;
    keeping.current = dirty;
    writeDraft(DRAFT_KEY, dirty ? { entryId: currentId ?? "new", opened, draft, recapUpTo } : null);
  }, [dirty, currentId, opened, draft, recapUpTo]);
  useEffect(() => () => (keeping.current ? writeDraft(DRAFT_KEY, null) : undefined), []);
  const set = (patch: Partial<JournalForm>) => setDraft((d) => ({ ...d, ...patch }));

  if (entryId === null || (!isNew && !entry && !(gone && dirty)))
    return (
      <Text c="dimmed" p="lg">
        {t("journal.pick")}
      </Text>
    );

  async function save() {
    // Apagada enquanto se escrevia: grava como entrada nova.
    const savingId = gone ? null : currentId;
    setBusy(true);
    const settled = savingId ? await settleEdit({ opened, draft: typed, latest: () => entryNow(savingId), ask: askJournalConflicts }) : typed;
    const result = settled && (await act("journal:upsert", { ...(savingId ? { id: savingId } : recapUpTo && { recapUpTo }), ...journalPayloadOf(settled) }));
    setBusy(false);
    if (!settled || !result?.ok) return;
    const saved = { ...settled, done: settled.tag === "quest" && settled.done };
    setOpened(saved);
    // O que a pessoa digitou enquanto salvava continua no formulário.
    setDraft((form) => {
      const { merged } = mergeEdit(typed, journalDraftOf(form), saved);
      return formOf({ ...merged, ...keepTyped(form, merged) });
    });
    const id = result.ids?.[0];
    if (id && !savingId) {
      setRecapUpTo(null);
      setCurrentId(id);
      useJournalWindow.setState({ entryId: id });
    }
  }

  /** Volta ao que está na mesa. */
  function discard() {
    const table = entryNow(currentId) ?? opened;
    setOpened(table);
    setDraft(formOf(table));
    // O que se escrever agora já não é o resumo: os momentos ficam para outro.
    setRecapUpTo(null);
  }

  async function remove() {
    if (!entry) return;
    if (
      !(await confirmAction({
        title: t("journal.removeTitle", { title: entry.title }),
        message: t("journal.removeMessage"),
        confirmLabel: t("common.delete"),
        danger: true,
      }))
    )
      return;
    if ((await act("journal:remove", { id: entry.id })).ok) {
      onDirty(false);
      choose(null);
    }
  }

  return (
    <Stack gap="sm" p="md" className="journal-editor">
      {gone && (
        <Alert variant="light" color="bronze" icon={<IconTrash size={16} />} title={t("journal.goneTitle")}>
          {t("journal.goneMessage")}
        </Alert>
      )}
      <div className="journal-fields">
        <TextInput
          label={t("journal.fieldTitle")}
          required
          maxLength={LIMITS.journalTitle}
          value={draft.title}
          onChange={(e) => set({ title: e.currentTarget.value })}
          data-autofocus={isNew || undefined}
        />
        <Select
          label={t("journal.fieldTag")}
          allowDeselect={false}
          value={draft.tag}
          onChange={(v) => v && set({ tag: v as JournalTag })}
          data={JOURNAL_TAGS.map((tg) => ({ value: tg, label: t(TAG_LABEL[tg]) }))}
          leftSection={(() => {
            const TagIcon = TAG_ICON[draft.tag];
            return <TagIcon size={14} />;
          })()}
        />
        <NumberInput label={t("journal.fieldDay")} min={1} max={LIMITS.clockDay} allowDecimal={false} value={draft.day} onChange={(v) => set({ day: v })} />
      </div>
      <Textarea
        label={t("journal.fieldText")}
        description={t("journal.textHint")}
        autosize
        minRows={6}
        maxRows={16}
        maxLength={LIMITS.journalText}
        value={draft.text}
        onChange={(e) => set({ text: e.currentTarget.value })}
      />
      <Paper className="journal-secret" p="sm">
        <Group gap={6} mb={6} wrap="nowrap">
          <IconLock size={14} />
          <Text size="xs" fw={700} c="bronze.4">
            {t("journal.note")}
          </Text>
          <Text size="xs" c="dimmed" truncate>
            {t("journal.noteHint")}
          </Text>
        </Group>
        <Textarea
          aria-label={t("journal.note")}
          autosize
          minRows={2}
          maxRows={8}
          maxLength={LIMITS.journalNote}
          value={draft.note}
          onChange={(e) => set({ note: e.currentTarget.value })}
        />
      </Paper>
      <Group gap="lg">
        <Checkbox color="copper" label={t("journal.shared")} checked={draft.shared} onChange={(e) => set({ shared: e.currentTarget.checked })} />
        {draft.tag === "quest" && <Checkbox label={t("journal.done")} checked={draft.done} onChange={(e) => set({ done: e.currentTarget.checked })} />}
      </Group>
      <Group gap="xs" justify="space-between" wrap="wrap">
        {entry ? (
          <Button variant="default" color="red" c="red.3" leftSection={<IconTrash size={14} />} onClick={() => void remove()}>
            {t("common.delete")}
          </Button>
        ) : (
          <span />
        )}
        <Group gap="xs">
          {dirty && (
            <Badge variant="light" color="yellow">
              {t("journal.unsavedEdit")}
            </Badge>
          )}
          <Button variant="subtle" color="gray" disabled={!dirty} onClick={() => discard()}>
            {t("journal.discard")}
          </Button>
          <Button loading={busy} disabled={!dirty || !draft.title.trim()} onClick={() => void save()}>
            {t(gone ? "journal.saveAsNew" : "common.save")}
          </Button>
        </Group>
      </Group>
    </Stack>
  );
}
