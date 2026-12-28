import {
  ActionIcon,
  Badge,
  Box,
  Button,
  Checkbox,
  Group as MGroup,
  Modal,
  NumberInput,
  Paper,
  SegmentedControl,
  Select,
  Stack,
  Text,
  TextInput,
  Tooltip,
} from "@mantine/core";
import { IconArrowBackUp, IconBackpack, IconDice5, IconPlus, IconTrash, IconX } from "@tabler/icons-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Layer, Shape } from "react-konva";
import { CHEST_STYLES, COINS, LIMITS, type ChestStyle, type LootInput, type MapChest, type MapConfig } from "@rpg/shared";
import { act } from "../actions";
import { ChestCatalog } from "../components/ChestCatalog";
import { localizeError, useLang, useT } from "../i18n";
import { infoText } from "../itemFacts";
import { useQuestionOpen } from "../confirm";
import { emptyRow, fromRows, isHealingRow, lacksAppearance, mergeLoot, toRows, weaponsOf, type LootRow } from "../lootRows";
import { isDown } from "../format";
import { useApp } from "../store";
import { chestForms } from "../unsavedForms";
import { leaveForms, UnsavedFormsContext, useUnsaved } from "../useUnsaved";
import { socket } from "../socket";
import { toast } from "../notify";
import { drawChest, type ChestState } from "./chestArt";
import { cellAt, cellCenter } from "./geometry";
import { discardNewChest, moveChest, removeChest, undo, useMapUndo } from "./mapHistory";
import { CHEST_LABEL } from "../optionLabels";

/** Como o baú aparece: invisível (só o mestre), aberto com ou sem loot, trancado ou fechado. */
export function chestState(c: MapChest): ChestState {
  if (c.hidden) return "hidden";
  if (c.opened) return c.loot.length > 0 ? "open" : "empty";
  return c.locked ? "locked" : "closed";
}

/** Um baú no mapa, na base da casa. Com a ferramenta Baús, o mestre arrasta para outra casa ou clica para editar. */
/** Abrir o baú (clique fora da ferramenta Baús): na primeira vez abre para todos; depois só mostra a janela. */
export async function openChest(c: MapChest) {
  if (!c.opened) {
    const res = await act("chest:open", { id: c.id });
    if (!res.ok) return;
  }
  useApp.setState({ lootChestId: c.id });
}

function ChestShape({ c, grid, editing, clickable }: { c: MapChest; grid: MapConfig; editing: boolean; clickable: boolean }) {
  const s = grid.cellPx;
  // A base do desenho fica um pouco abaixo do centro da casa (quadrado ou hex).
  const center = cellCenter({ col: c.col, row: c.row }, grid);
  const x = center.x;
  const y = center.y + s * 0.42;
  // O Konva solta um clique no fim do arrasto: esse não abre o editor.
  const dragged = useRef(false);
  const edit = () => {
    if (dragged.current) return;
    if (editing) useApp.setState({ editingChestId: c.id });
    else void openChest(c);
  };
  return (
    <Shape
      name="map-chest"
      id={c.id}
      x={x}
      y={y}
      fill="#000"
      draggable={editing}
      listening={editing || clickable}
      onMouseEnter={(e) => {
        const stage = e.target.getStage();
        // Construindo: arrasta (mãozinha); fora disso, só abre (dedo).
        if (stage) stage.container().style.cursor = editing ? "grab" : "pointer";
      }}
      onMouseLeave={(e) => {
        const stage = e.target.getStage();
        if (stage) stage.container().style.cursor = "";
      }}
      // Só o botão esquerdo: o direito abre o menu do mapa (o Konva manda "click" para qualquer botão).
      onClick={(e) => e.evt.button === 0 && edit()}
      onTap={edit}
      onDragStart={() => {
        dragged.current = true;
      }}
      onDragEnd={(e) => {
        // Só o clique deste mesmo soltar é ignorado (quando o Konva manda um).
        window.setTimeout(() => (dragged.current = false), 0);
        const node = e.target;
        // Encaixa na casa onde soltou (a base do desenho fica embaixo da casa).
        const cell = cellAt({ x: node.x(), y: node.y() - s * 0.42 }, grid);
        node.position({ x, y });
        if (cell.col !== c.col || cell.row !== c.row) void moveChest(c, cell.col, cell.row);
      }}
      hitFunc={(k, shape) => {
        k.beginPath();
        k.rect(-s * 0.45, -s * 0.85, s * 0.9, s * 0.9);
        k.closePath();
        k.fillStrokeShape(shape);
      }}
      sceneFunc={(k) => drawChest(k._context as CanvasRenderingContext2D, c.style, 0, 0, s, chestState(c))}
    />
  );
}

/** Baús da cena: abaixo da névoa (coberto, o jogador nem recebe). Com Mover, clicar abre o baú (janela de loot). */
export function MapChestLayer({ chests, grid, editing, clickable }: { chests: MapChest[]; grid: MapConfig; editing: boolean; clickable: boolean }) {
  if (chests.length === 0) return null;
  return (
    <Layer listening={editing || clickable}>
      {chests.map((c) => (
        <ChestShape key={c.id} c={c} grid={grid} editing={editing} clickable={clickable} />
      ))}
    </Layer>
  );
}

/** O desenho do baú no seletor. */
export function ChestIcon({ style, state = "closed", size = 36 }: { style: ChestStyle; state?: ChestState; size?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = ref.current?.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(2, 0, 0, 2, 0, 0);
    ctx.clearRect(0, 0, size, size);
    drawChest(ctx, style, size / 2, size * 0.9, size * 0.95, state);
  }, [style, state, size]);
  return <canvas ref={ref} width={size * 2} height={size * 2} style={{ width: size, height: size, display: "block" }} aria-hidden />;
}

/** Opções da ferramenta Baús (mestre): o desenho do próximo baú e desfazer. */
export function MapChestOptions() {
  const t = useT();
  const chestStyle = useApp((s) => s.chestStyle);
  const undoCount = useMapUndo((s) => s.chests);
  return (
    <Box>
      <MGroup gap="xs" wrap="wrap" align="center" justify="space-between">
        <MGroup gap={4} wrap="nowrap" role="radiogroup" aria-label={t("chests.pick")}>
          {CHEST_STYLES.map((style) => (
            <Tooltip key={style} label={t(CHEST_LABEL[style])}>
              <ActionIcon
                size={44}
                variant={chestStyle === style ? "light" : "subtle"}
                color={chestStyle === style ? undefined : "gray"}
                role="radio"
                aria-checked={chestStyle === style}
                aria-label={t(CHEST_LABEL[style])}
                onClick={() => useApp.setState({ chestStyle: style })}
              >
                <ChestIcon style={style} />
              </ActionIcon>
            </Tooltip>
          ))}
        </MGroup>
        <Tooltip label={t("chests.undoTip")}>
          <Button
            size="compact-xs"
            variant="default"
            disabled={undoCount === 0}
            leftSection={<IconArrowBackUp size={12} />}
            onClick={() => void undo("chests")}
          >
            {t("walls.undo")}
          </Button>
        </Tooltip>
      </MGroup>
      <Text size="xs" c="dimmed" mt={4}>
        {t("chests.hint")}
      </Text>
    </Box>
  );
}

/**
 * Editor do baú (mestre): nome, desenho, trancado, invisível e o loot (moedas, itens e armas).
 * Aberto pela ferramenta Baús, ao pôr um baú novo ou clicar num que já existe.
 */
export function ChestEditor({ chests }: { chests: MapChest[] }) {
  const t = useT();
  const id = useApp((s) => s.editingChestId);
  const chest = chests.find((c) => c.id === id);
  const questionOpen = useQuestionOpen();
  // Aqui e não no formulário: com o catálogo por cima, o Esc é dele.
  const [catalogOpen, setCatalogOpen] = useState(false);
  // Fechar sem salvar um baú que acabou de ser posto (Cancelar, X, Esc) tira ele do mapa, junto com o passo do Desfazer.
  const close = (saved = false) => {
    const { newChestId } = useApp.getState();
    useApp.setState({ editingChestId: null, newChestId: null });
    if (!saved && chest && newChestId === chest.id) void discardNewChest(chest.id);
  };
  /** X, Esc e clique fora: com algo não salvo, pergunta antes. *Cancelar* descarta direto, como nos outros formulários. */
  const leave = async () => {
    if (await leaveForms(chestForms)) close();
  };
  return (
    <Modal opened={!!chest} onClose={() => void leave()} closeOnEscape={!questionOpen && !catalogOpen} title={t("chests.editTitle")} size="lg">
      <UnsavedFormsContext.Provider value={chestForms}>
        {chest && <ChestForm key={chest.id} chest={chest} onDone={close} catalogOpen={catalogOpen} onCatalog={setCatalogOpen} />}
      </UnsavedFormsContext.Provider>
    </Modal>
  );
}

function ChestForm({
  chest,
  onDone,
  catalogOpen,
  onCatalog,
}: {
  chest: MapChest;
  onDone: (saved?: boolean) => void;
  catalogOpen: boolean;
  onCatalog: (open: boolean) => void;
}) {
  const t = useT();
  const lang = useLang((s) => s.lang);
  // Baú apagado ou trocado com o catálogo aberto: o próximo editor não abre com ele.
  useEffect(() => () => onCatalog(false), [onCatalog]);
  const [name, setName] = useState(chest.name);
  const [style, setStyle] = useState<ChestStyle>(chest.style);
  const [locked, setLocked] = useState(!!chest.locked);
  const [hidden, setHidden] = useState(!!chest.hidden);
  const [rows, setRows] = useState<LootRow[]>(() => toRows(chest.loot));
  const [busy, setBusy] = useState(false);
  const [showMissing, setShowMissing] = useState(false);
  useUnsaved({ name, style, locked, hidden, rows });
  const list = useRef<HTMLDivElement>(null);
  const count = useRef(rows.length);
  // Item novo entra embaixo: rola até ele.
  useEffect(() => {
    if (rows.length > count.current) list.current?.scrollTo({ top: list.current.scrollHeight, behavior: "smooth" });
    count.current = rows.length;
  }, [rows.length]);
  const set = (i: number, patch: Partial<LootRow>) => setRows((rs) => rs.map((r, j) => (j === i ? ({ ...r, ...patch } as LootRow) : r)));
  const hasCoins = rows.some((r) => r.kind === "coins");
  const mobs = useApp((s) => s.state?.battle.mobs);
  const fallenWeapons = useMemo(() => weaponsOf((mobs ?? []).filter(isDown)), [mobs]);

  /** Tabela sorteada ou item do catálogo: entra nas linhas, e avisa se não coube tudo. */
  function addLoot(loot: LootInput[]) {
    const merged = mergeLoot(rows, loot);
    setRows(merged.rows);
    if (merged.left) toast({ kind: "info", text: t("chests.rollFull", { n: LIMITS.loot }) });
  }

  async function save() {
    // O servidor também recusa, mas com "Informe o nome", e o nome de verdade está preenchido.
    const missing = rows.findIndex(lacksAppearance);
    if (missing >= 0) {
      setShowMissing(true);
      // O foco traz o campo para a vista: a lista é baixa, e ele fica no fim do item.
      list.current?.children[missing]?.querySelector<HTMLInputElement>("[data-appearance]")?.focus();
      return;
    }
    setBusy(true);
    const res = await act("chest:update", { id: chest.id, name, style, locked, hidden, loot: fromRows(rows) });
    setBusy(false);
    if (res.ok) onDone(true);
  }

  return (
    <Stack gap="sm">
      <TextInput label={t("chests.name")} maxLength={LIMITS.chestName} required value={name} onChange={(e) => setName(e.currentTarget.value)} />
      <SegmentedControl
        fullWidth
        data={CHEST_STYLES.map((s) => ({ value: s, label: t(CHEST_LABEL[s]) }))}
        value={style}
        onChange={(v) => setStyle(v as ChestStyle)}
        aria-label={t("chests.pick")}
      />
      <MGroup gap="lg">
        <Checkbox label={t("chests.locked")} description={t("chests.lockedHint")} checked={locked} onChange={(e) => setLocked(e.currentTarget.checked)} />
        <Checkbox label={t("chests.hidden")} description={t("chests.hiddenHint")} checked={hidden} onChange={(e) => setHidden(e.currentTarget.checked)} />
      </MGroup>

      <MGroup justify="space-between" gap="xs">
        <Text size="sm" fw={600}>
          {t("chests.loot")}
        </Text>
        <MGroup gap={4}>
          <Button
            size="compact-sm"
            variant="default"
            leftSection={<IconPlus size={14} />}
            disabled={hasCoins || rows.length >= LIMITS.loot}
            onClick={() => setRows((r) => [...r, { kind: "coins", coins: {} }])}
          >
            {t("chests.addCoins")}
          </Button>
          <Button
            size="compact-sm"
            variant="default"
            leftSection={<IconPlus size={14} />}
            disabled={rows.length >= LIMITS.loot}
            onClick={() => setRows((r) => [...r, emptyRow("item")])}
          >
            {t("chests.addItem")}
          </Button>
          <Button
            size="compact-sm"
            variant="default"
            leftSection={<IconPlus size={14} />}
            disabled={rows.length >= LIMITS.loot}
            onClick={() => setRows((r) => [...r, emptyRow("weapon")])}
          >
            {t("chests.addWeapon")}
          </Button>
          <Button size="compact-sm" variant="default" leftSection={<IconBackpack size={14} />} onClick={() => onCatalog(true)}>
            {t("chests.fromCatalog")}
          </Button>
          {fallenWeapons.length > 0 && (
            <Tooltip label={t("chests.fromFallenTip")} multiline w={260}>
              <Button
                size="compact-sm"
                variant="default"
                leftSection={<IconPlus size={14} />}
                disabled={rows.length >= LIMITS.loot}
                onClick={() => setRows((current) => [...current, ...fallenWeapons].slice(0, LIMITS.loot))}
              >
                {t("chests.fromFallen")}
              </Button>
            </Tooltip>
          )}
        </MGroup>
      </MGroup>
      {/* Altura fixa: a lista rola por dentro e os botões da janela não andam a cada item (B-84). */}
      <Stack ref={list} gap="sm" className="chest-loot">
        {rows.length === 0 && (
          <Text size="xs" c="dimmed">
            {t("chests.lootEmpty")}
          </Text>
        )}
        {rows.map((r, i) => (
          <Paper key={i} p="xs" bg="dark.7">
            <MGroup justify="space-between" gap="xs" mb={4}>
              <MGroup gap="xs">
                <Text size="xs" c="bronze.4" fw={600} tt="uppercase">
                  {t(r.kind === "coins" ? "chests.coins" : r.kind === "item" ? "chests.item" : isHealingRow(r) ? "magic.heal" : "chests.weapon")}
                </Text>
                {r.kind !== "coins" && r.appearance !== null && (
                  <Badge size="xs" variant="light" color="copper">
                    {t("chests.unidentified")}
                  </Badge>
                )}
              </MGroup>
              <Tooltip label={t("common.remove")}>
                <ActionIcon size="sm" color="red" aria-label={t("common.remove")} onClick={() => setRows((rs) => rs.filter((_, j) => j !== i))}>
                  <IconX size={14} />
                </ActionIcon>
              </Tooltip>
            </MGroup>
            {r.kind === "coins" ? (
              <MGroup gap="xs" grow wrap="nowrap">
                {COINS.map((k) => (
                  <NumberInput
                    key={k}
                    label={t(`coin.${k}`)}
                    min={0}
                    max={LIMITS.coins}
                    allowDecimal={false}
                    allowNegative={false}
                    value={r.coins[k] ?? ""}
                    onChange={(v) => set(i, { coins: { ...r.coins, [k]: v } })}
                  />
                ))}
              </MGroup>
            ) : (
              <Stack gap={4}>
                <MGroup gap="xs" wrap="nowrap" align="flex-end">
                  <TextInput
                    style={{ flex: 1 }}
                    label={t("sheet.items.name")}
                    required
                    maxLength={LIMITS.spellName}
                    value={r.name}
                    onChange={(e) => set(i, { name: e.currentTarget.value })}
                  />
                  <NumberInput
                    w={72}
                    label={t("sheet.items.qty")}
                    min={1}
                    max={LIMITS.itemQty}
                    allowDecimal={false}
                    allowNegative={false}
                    value={r.qty}
                    onChange={(v) => set(i, { qty: v })}
                  />
                </MGroup>
                {r.kind === "weapon" && (
                  <MGroup gap="xs" grow wrap="nowrap">
                    {/* Cura não ataca; se já tinha bônus, o campo fica, para dar para tirar. */}
                    {(!isHealingRow(r) || r.bonus !== "") && (
                      <NumberInput
                        label={t("sheet.attacks.bonus")}
                        min={-20}
                        max={40}
                        allowDecimal={false}
                        value={r.bonus}
                        onChange={(v) => set(i, { bonus: v })}
                      />
                    )}
                    <TextInput
                      label={t(isHealingRow(r) ? "magic.heal" : "sheet.attacks.damage")}
                      placeholder="1d8+3"
                      maxLength={LIMITS.dice.exprLength}
                      value={r.damage}
                      onChange={(e) => set(i, { damage: e.currentTarget.value })}
                    />
                  </MGroup>
                )}
                <TextInput
                  label={t("sheet.items.note")}
                  maxLength={LIMITS.spellNote}
                  value={r.note}
                  onChange={(e) => set(i, { note: e.currentTarget.value })}
                />
                {/* Só leitura (B-100): vai junto para a ficha de quem levar, e lá se edita. */}
                {infoText(r.kept, lang, t) && (
                  <Text size="xs" c="dimmed">
                    {infoText(r.kept, lang, t)}
                  </Text>
                )}
                {/* Não identificado (B-100): os campos acima são só do mestre, e o servidor manda só a aparência aos jogadores. */}
                <Checkbox
                  mt={4}
                  label={t("chests.unidentified")}
                  checked={r.appearance !== null}
                  onChange={(e) => set(i, { appearance: e.currentTarget.checked ? "" : null })}
                />
                {r.appearance !== null && (
                  <TextInput
                    label={t("chests.appearance")}
                    description={t("chests.appearanceHint")}
                    placeholder={t("chests.appearancePlaceholder")}
                    data-appearance
                    // Erro em cima do campo: embaixo, ficaria fora da vista, no fim da lista.
                    inputWrapperOrder={["label", "description", "error", "input"]}
                    autoFocus={!r.appearance}
                    required
                    maxLength={LIMITS.spellName}
                    value={r.appearance}
                    error={showMissing && lacksAppearance(r) && t("chests.appearanceMissing")}
                    onChange={(e) => set(i, { appearance: e.currentTarget.value })}
                  />
                )}
              </Stack>
            )}
          </Paper>
        ))}
      </Stack>

      <RollTableBox onLoot={addLoot} />
      <ChestCatalog opened={catalogOpen} onClose={() => onCatalog(false)} rows={rows} onAdd={(loot) => addLoot([loot])} />

      <MGroup justify="space-between" gap="xs" mt="xs">
        <Button variant="subtle" color="red" leftSection={<IconTrash size={14} />} onClick={() => void removeChest(chest).then((r) => r.ok && onDone(true))}>
          {t("chests.remove")}
        </Button>
        <MGroup gap="xs">
          <Button variant="default" onClick={() => onDone()}>
            {t("common.cancel")}
          </Button>
          <Button loading={busy} onClick={() => void save()}>
            {t("common.save")}
          </Button>
        </MGroup>
      </MGroup>
    </Stack>
  );
}

/** Rolar uma tabela de loot (Passo 13) para dentro do baú que está aberto: o resultado entra no formulário. */
function RollTableBox({ onLoot }: { onLoot: (loot: LootInput[]) => void }) {
  const t = useT();
  const tables = useApp((s) => s.state?.tables) ?? [];
  const lootTables = tables.filter((tb) => tb.kind === "loot");
  const [picked, setPicked] = useState<string | null>(null);
  const tableId = picked && lootTables.some((tb) => tb.id === picked) ? picked : (lootTables[0]?.id ?? null);
  const [times, setTimes] = useState<number | string>(1);
  const [busy, setBusy] = useState(false);

  async function roll() {
    if (!tableId) return;
    setBusy(true);
    const res = await socket
      .timeout(10_000)
      .emitWithAck("table:rollLoot", { tableId, times: Number(times) || 1 })
      .catch(() => null);
    setBusy(false);
    if (!res) return toast({ kind: "error", text: t("common.noServer") });
    if (!res.ok) return toast({ kind: "error", text: localizeError(res) });
    onLoot(res.loot);
  }

  return (
    <Paper p="xs" withBorder>
      <MGroup gap="xs" align="flex-end" wrap="nowrap">
        <Select
          style={{ flex: 1, minWidth: 0 }}
          label={t("chests.rollTable")}
          data={lootTables.map((tb) => ({ value: tb.id, label: tb.name }))}
          value={tableId}
          onChange={setPicked}
          allowDeselect={false}
          placeholder={lootTables.length ? undefined : t("chests.rollNone")}
          disabled={lootTables.length === 0}
        />
        <NumberInput
          w={72}
          label={t("chests.rollTimes")}
          min={1}
          max={LIMITS.tableTimes}
          allowDecimal={false}
          allowNegative={false}
          value={times}
          onChange={setTimes}
        />
        <Button variant="default" leftSection={<IconDice5 size={14} />} disabled={!tableId} loading={busy} onClick={() => void roll()}>
          {t("chests.rollButton")}
        </Button>
      </MGroup>
      <Text size="xs" c="dimmed" mt={4}>
        {t(lootTables.length ? "chests.rollHint" : "chests.rollNoneHint")}
      </Text>
    </Paper>
  );
}
