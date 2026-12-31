import {
  ActionIcon,
  Badge,
  Button,
  Divider,
  Group,
  NumberInput,
  Paper,
  SegmentedControl,
  Select,
  SimpleGrid,
  Stack,
  Text,
  TextInput,
  Tooltip,
  UnstyledButton,
} from "@mantine/core";
import { IconBackpack, IconEye, IconFlask, IconHeartPlus, IconMinus, IconPencil, IconPlus, IconSword, IconX } from "@tabler/icons-react";
import {
  COINS,
  LIMITS,
  elementFor,
  isHealingItem,
  type ActionPayloads,
  type Coin,
  type AttackElement,
  type Combatant,
  type InventoryItem,
  type ItemSecret,
  type Recharge,
  type Resource,
  type SavedAttack,
  type SavedRoll,
} from "@rpg/shared";
import { useContext, useEffect, useState, type FormEvent } from "react";
import { act } from "../actions";
import { confirmAction } from "../confirm";
import { allCombatants } from "../format";
import { detailText } from "../itemFacts";
import {
  attackFieldsOf,
  itemFieldsOf,
  resourceFieldsOf,
  rollFieldsOf,
  settleEdit,
  type AskConflicts,
  type AttackFields,
  type ItemFields,
  type ResourceFields,
  type RollFields,
} from "../editMerge";
import { useLang, useT, type MessageKey } from "../i18n";
import { useRollLock } from "../rollLock";
import { attacksOf, itemWithQty, stowedWeapons } from "../weapons";
import { mainDie } from "../dieShapes";
import { doubleDice } from "./DicePanel";
import { askAttackConflicts, askItemConflicts, askResourceConflicts, askRollConflicts, combatantNow } from "./EditConflict";
import { DamageRollButton } from "./DamageRollButton";
import { DieIcon } from "./DieIcon";
import { AimButton } from "./AimButton";
import { AttackRollButton } from "./AttackRollButton";
import { ElementSelect } from "./ElementSelect";
import { aimFields, healAimFields, type AimSource } from "../aim";
import { toast } from "../notify";
import { useApp, type SheetTab } from "../store";
import { createUnsavedForms } from "../unsavedForms";
import { leaveForms, UnsavedFormsContext, useUnsaved } from "../useUnsaved";
import { RestButton } from "./RestButton";
import { EmptyState } from "./EmptyState";
import { openItemCatalog } from "./ItemCatalogWindow";
import { MagicSection } from "./MagicSection";

/** Aba em que cada ficha ficou (B-84): a do guerreiro abria sempre em *Magia*. Vale até recarregar a página. */
const lastTabs = new Map<string, SheetTab>();

/**
 * Ficha pessoal em abas, no painel Selecionado: magia (aliados), recursos com descanso, ataques salvos
 * e inventário com moedas. Mob e NPC (só o mestre vê) têm recursos e ataques.
 */
/** Abas da ficha. `wide`: ficha completa no modal (magias agrupadas por círculo). */
export function SheetTabs({ c, editable, gm, wide = false }: { c: Combatant; editable: boolean; gm: boolean; wide?: boolean }) {
  const t = useT();
  const ally = c.type === "ally";
  const tabs: { value: SheetTab; label: MessageKey }[] = [
    ...(ally ? [{ value: "magic" as const, label: "sheet.tab.magic" as const }] : []),
    { value: "resources", label: "sheet.tab.resources" },
    { value: "attacks", label: "sheet.tab.attacks" },
    ...(ally ? [{ value: "items" as const, label: "sheet.tab.items" as const }] : []),
  ];
  // Aba pedida por quem abriu a ficha (a busca Ctrl+K leva à do item ou da magia), também com ela já aberta.
  const requested = useApp((s) => (s.sheetTab?.id === c.id ? s.sheetTab : null));
  const [tab, setTab] = useState<SheetTab>(requested?.tab ?? lastTabs.get(c.id) ?? (ally ? "magic" : "attacks"));
  const current = tabs.some((x) => x.value === tab) ? tab : tabs[0].value;
  // Só os formulários da aba aberta: é o que se perde ao trocar (o das condições, ao lado, continua).
  const windowForms = useContext(UnsavedFormsContext);
  const [tabForms] = useState(() => createUnsavedForms(windowForms));
  /** Trocar de aba fecha o formulário aberto nela: com algo não salvo, pergunta antes. */
  const goToTab = async (next: SheetTab) => {
    if (next !== current && (await leaveForms(tabForms))) {
      setTab(next);
      lastTabs.set(c.id, next);
    }
  };
  useEffect(() => {
    if (requested) void goToTab(requested.tab);
  }, [requested]);

  return (
    <Stack gap="sm">
      <SegmentedControl
        fullWidth
        size="xs"
        data={tabs.map((x) => ({ value: x.value, label: t(x.label) }))}
        value={current}
        onChange={(v) => void goToTab(v as SheetTab)}
        aria-label={t("sheet.tabs")}
      />
      <UnsavedFormsContext.Provider value={tabForms}>
        {current === "magic" && <MagicSection c={c} editable={editable} wide={wide} />}
        {current === "resources" && <ResourcesSection c={c} editable={editable} />}
        {current === "attacks" && <AttacksSection c={c} editable={editable} gm={gm} />}
        {current === "items" && <ItemsSection c={c} editable={editable} />}
      </UnsavedFormsContext.Provider>
    </Stack>
  );
}

/**
 * Salvar um formulário da ficha sem apagar o que outra pessoa salvou enquanto ele estava aberto (B-84): `entry` é o que se
 * edita (sem ele, é um novo e grava direto), e `current` acha o mesmo item na mesa agora. `save` devolve se gravou.
 */
function useMergedSave<Entry, Fields extends object>(
  entry: Entry | undefined,
  {
    fieldsOf,
    current,
    ask,
    send,
  }: {
    fieldsOf: (entry: Entry) => Fields;
    current: () => Entry | undefined;
    ask: AskConflicts<Fields>;
    send: (fields: Fields) => ReturnType<typeof act>;
  },
) {
  // Como estava quando o formulário abriu.
  const [opened] = useState(() => (entry ? fieldsOf(entry) : null));
  const [busy, setBusy] = useState(false);

  async function save(draft: Fields): Promise<boolean> {
    setBusy(true);
    const latest = () => {
      const now = current();
      return now ? fieldsOf(now) : null;
    };
    const merged = opened ? await settleEdit({ opened, draft, latest, ask }) : draft;
    const saved = merged !== null && (await send(merged)).ok;
    setBusy(false);
    return saved;
  }

  return { busy, save };
}

/* ---------- recursos ---------- */

/** Cartão de combate: só o contador de cada recurso (gastar e recuperar); o resto fica na ficha completa. */
export function ResourceCounters({ c, editable }: { c: Combatant; editable: boolean }) {
  const t = useT();
  return (
    <Stack gap={4}>
      {(c.resources ?? []).map((r) => (
        <Group key={r.id} gap="xs" wrap="nowrap">
          <Text size="sm" truncate title={r.name} style={{ flex: 1, minWidth: 0 }}>
            {r.name}
          </Text>
          {editable && (
            <ActionIcon
              variant="default"
              onClick={() => act("resource:use", { id: c.id, resourceId: r.id, delta: 1 })}
              disabled={r.used >= r.max}
              aria-label={t("sheet.resources.use")}
            >
              <IconMinus size={14} />
            </ActionIcon>
          )}
          <Text fw={700} w={44} ta="center">
            {r.max - r.used}/{r.max}
          </Text>
          {editable && (
            <ActionIcon
              variant="default"
              onClick={() => act("resource:use", { id: c.id, resourceId: r.id, delta: -1 })}
              disabled={r.used === 0}
              aria-label={t("sheet.resources.recover")}
            >
              <IconPlus size={14} />
            </ActionIcon>
          )}
        </Group>
      ))}
    </Stack>
  );
}

const RECHARGE_LABEL: Record<Recharge, MessageKey> = {
  short: "sheet.recharge.short",
  long: "sheet.recharge.long",
  none: "sheet.recharge.none",
  turn: "sheet.recharge.turn",
  dice: "sheet.recharge.dice",
};
/** Versão curta, embaixo do nome na lista. */
const RECHARGE_TAG: Record<Recharge, MessageKey> = {
  short: "sheet.rechargeTag.short",
  long: "sheet.rechargeTag.long",
  none: "sheet.rechargeTag.none",
  turn: "sheet.rechargeTag.turn",
  dice: "sheet.rechargeTag.dice",
};

function ResourcesSection({ c, editable }: { c: Combatant; editable: boolean }) {
  const t = useT();
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<Resource | null>(null);
  const resources = c.resources ?? [];

  return (
    <Stack gap="xs">
      {resources.length === 0 && !adding && (
        <EmptyState icon={IconFlask} text={t(c.type === "ally" ? "sheet.resources.empty" : "sheet.resources.emptyMob")} compact />
      )}
      {resources.map((r) => (
        // Nome numa linha (com o remover) e, embaixo, quando volta e o contador: o nome não corta na coluna estreita.
        <Stack key={r.id} gap={2}>
          <Group gap={6} wrap="nowrap">
            <Text size="sm" fw={600} truncate title={r.name} style={{ flex: 1, minWidth: 0 }}>
              {r.name}
            </Text>
            {r.damage && <DamageRollButton c={c} name={r.name} expr={r.damage} disabled={!editable} />}
            {editable && !adding && !editing && (
              <Tooltip label={t("sheet.resources.edit")}>
                <ActionIcon variant="subtle" color="gray" size="sm" onClick={() => setEditing(r)} aria-label={t("sheet.resources.edit")}>
                  <IconPencil size={14} />
                </ActionIcon>
              </Tooltip>
            )}
            {editable && (
              <Tooltip label={t("common.remove")}>
                <ActionIcon
                  variant="subtle"
                  color="red"
                  size="sm"
                  onClick={() => act("resource:remove", { id: c.id, resourceId: r.id })}
                  aria-label={t("common.remove")}
                >
                  <IconX size={14} />
                </ActionIcon>
              </Tooltip>
            )}
          </Group>
          <Group gap="xs" wrap="nowrap">
            <Text size="xs" c="dimmed" style={{ flex: 1, minWidth: 0 }} truncate>
              {t(RECHARGE_TAG[r.recharge], { from: r.rechargeOn ?? 6 })}
            </Text>
            {editable && (
              <ActionIcon
                variant="default"
                onClick={() => act("resource:use", { id: c.id, resourceId: r.id, delta: 1 })}
                disabled={r.used >= r.max}
                aria-label={t("sheet.resources.use")}
              >
                <IconMinus size={14} />
              </ActionIcon>
            )}
            <Text fw={700} w={44} ta="center">
              {r.max - r.used}/{r.max}
            </Text>
            {editable && (
              <ActionIcon
                variant="default"
                onClick={() => act("resource:use", { id: c.id, resourceId: r.id, delta: -1 })}
                disabled={r.used === 0}
                aria-label={t("sheet.resources.recover")}
              >
                <IconPlus size={14} />
              </ActionIcon>
            )}
          </Group>
        </Stack>
      ))}
      {editing && !adding && <ResourceForm key={editing.id} c={c} resource={editing} onDone={() => setEditing(null)} />}
      {adding && <ResourceForm c={c} onDone={() => setAdding(false)} />}
      {editable && (
        <Group gap="xs" wrap="wrap">
          {!adding && !editing && (
            <Button variant="default" onClick={() => setAdding(true)}>
              {t("sheet.resources.add")}
            </Button>
          )}
          <RestButton who={c} kind="short" ml="auto" />
          <RestButton who={c} kind="long" />
        </Group>
      )}
    </Stack>
  );
}

function ResourceForm({ c, resource, onDone }: { c: Combatant; resource?: Resource; onDone: () => void }) {
  const t = useT();
  const [name, setName] = useState(resource?.name ?? "");
  const [max, setMax] = useState<string | number>(resource?.max ?? 1);
  const [recharge, setRecharge] = useState<Recharge>(resource?.recharge ?? (c.type === "ally" ? "long" : "turn"));
  const [rechargeOn, setRechargeOn] = useState<string | number>(resource?.rechargeOn ?? 5);
  const [damage, setDamage] = useState(resource?.damage ?? "");
  useUnsaved({ name, max, recharge, rechargeOn, damage });
  const { busy, save } = useMergedSave<Resource, ResourceFields>(resource, {
    fieldsOf: resourceFieldsOf,
    current: () => combatantNow(c.id)?.resources?.find((candidate) => candidate.id === resource?.id),
    ask: askResourceConflicts,
    send: (fields) =>
      act("resource:upsert", {
        id: c.id,
        ...(resource && { resourceId: resource.id }),
        name: fields.name,
        max: fields.max,
        recharge: fields.recharge,
        rechargeOn: fields.recharge === "dice" ? (fields.rechargeOn ?? undefined) : undefined,
        damage: fields.damage.trim() || undefined,
      }),
  });

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (await save({ name, max: Number(max), recharge, rechargeOn: recharge === "dice" ? Number(rechargeOn) : null, damage: damage.trim() })) onDone();
  }

  return (
    <Paper component="form" onSubmit={submit} p="sm" bg="dark.7">
      <Stack gap="xs">
        <TextInput
          label={t("sheet.resources.name")}
          placeholder={t("sheet.resources.namePlaceholder")}
          autoFocus
          required
          maxLength={LIMITS.spellName}
          value={name}
          onChange={(e) => setName(e.currentTarget.value)}
        />
        <Group grow gap="xs" align="flex-start">
          <NumberInput
            label={t("sheet.resources.max")}
            required
            min={1}
            max={LIMITS.resourceMax}
            allowDecimal={false}
            allowNegative={false}
            value={max}
            onChange={setMax}
          />
          <Select
            label={t("sheet.resources.recharge")}
            data={(Object.keys(RECHARGE_LABEL) as Recharge[]).map((v) => ({
              value: v,
              label: t(RECHARGE_LABEL[v]),
            }))}
            value={recharge}
            onChange={(v) => v && setRecharge(v as Recharge)}
            allowDeselect={false}
            comboboxProps={{ withinPortal: true }}
          />
        </Group>
        {recharge === "dice" && (
          <NumberInput
            label={t("sheet.resources.rechargeOn")}
            description={t("sheet.resources.rechargeOnHint")}
            min={2}
            max={6}
            allowDecimal={false}
            allowNegative={false}
            value={rechargeOn}
            onChange={setRechargeOn}
          />
        )}
        <TextInput
          label={t("sheet.damageOptional")}
          description={t("sheet.resources.damageHint")}
          placeholder="6d6"
          maxLength={LIMITS.dice.exprLength}
          value={damage}
          onChange={(e) => setDamage(e.currentTarget.value)}
        />
        <Group justify="flex-end" gap="xs">
          <Button variant="default" onClick={onDone}>
            {t("common.cancel")}
          </Button>
          <Button type="submit" loading={busy}>
            {t(resource ? "common.save" : "common.add")}
          </Button>
        </Group>
      </Stack>
    </Paper>
  );
}

/* ---------- ataques salvos ---------- */

function AttacksSection({ c, editable, gm }: { c: Combatant; editable: boolean; gm: boolean }) {
  const t = useT();
  const [adding, setAdding] = useState(false);
  // Ataque em edição (B-42): o formulário aparece no lugar da linha dele.
  const [editing, setEditing] = useState<string | null>(null);
  const attacks = attacksOf(c);
  const stowed = editable ? stowedWeapons(c) : [];
  // Mestre rola por mob/NPC: assina com ele e oculta (como no painel Dados).
  const as = gm ? { asId: c.id, hidden: c.type !== "ally" } : {};
  // Mesma trava do painel Dados: fora da vez ou com o mestre travando, o botão fica apagado e a dica diz o porquê.
  const lock = useRollLock();
  const tip = (label: string) => (lock.reason ? t(lock.reason) : label);
  // Ataque e dano levam os alvos da mira (B-30), com o efeito da arma.
  const roll = (payload: ActionPayloads["dice:roll"], source?: AimSource) => () => {
    if (lock.blocked) return;
    const state = useApp.getState().state;
    const aim = state && source ? aimFields(state, c, source) : {};
    void act("dice:roll", { ...payload, ...aim, ...as });
  };

  return (
    <Stack gap="xs">
      {editable && attacks.length > 0 && <AimButton />}
      {attacks.length === 0 && stowed.length === 0 && !adding && <EmptyState icon={IconSword} text={t("sheet.attacks.empty")} compact />}
      {attacks.map((a) =>
        editing === a.id && !a.fromItem ? (
          <AttackForm key={a.id} c={c} attack={a} onDone={() => setEditing(null)} />
        ) : (
          // Nome numa linha e os botões de rolar embaixo: cabe na coluna estreita sem cortar o nome.
          <Stack key={a.id} gap={6} className="attack-card">
            <Group gap={6} wrap="nowrap">
              <IconSword size={16} aria-hidden />
              <Text size="sm" fw={700} truncate title={a.name} style={{ flex: 1, minWidth: 0 }}>
                {a.name}
              </Text>
              {/* Arma empunhada do inventário: guarda-se (ou apaga) pela aba Itens. */}
              {a.fromItem && (
                <Badge variant="default" size="xs" style={{ flex: "none" }}>
                  {t("sheet.items.wieldedTag")}
                </Badge>
              )}
              {editable && !a.fromItem && (
                <Tooltip label={t("selected.edit")}>
                  <ActionIcon variant="subtle" size="sm" onClick={() => setEditing(a.id)} aria-label={t("sheet.attacks.editOf", { name: a.name })}>
                    <IconPencil size={14} />
                  </ActionIcon>
                </Tooltip>
              )}
              {editable && !a.fromItem && (
                <Tooltip label={t("common.remove")}>
                  <ActionIcon
                    variant="subtle"
                    color="red"
                    size="sm"
                    onClick={() => act("attack:remove", { id: c.id, attackId: a.id })}
                    aria-label={t("common.remove")}
                  >
                    <IconX size={14} />
                  </ActionIcon>
                </Tooltip>
              )}
            </Group>
            <Group gap={6}>
              {a.bonus !== undefined && <AttackRollButton c={c} name={a.name} bonus={a.bonus} disabled={!editable} element={a.element} labelled />}
              {a.damage && (
                <>
                  <Tooltip label={tip(t("sheet.attacks.rollDamage"))}>
                    <Button
                      size="compact-sm"
                      variant="default"
                      disabled={!editable}
                      data-disabled={lock.blocked || undefined}
                      leftSection={<DieIcon faces={mainDie(a.damage) ?? 6} size={16} />}
                      onClick={roll({ expr: a.damage, kind: "damage", name: a.name }, { name: a.name, element: a.element, spell: false })}
                    >
                      {t("magic.damage")} {a.damage}
                    </Button>
                  </Tooltip>
                  <Tooltip label={tip(t("sheet.attacks.rollCrit", { expr: doubleDice(a.damage) }))}>
                    <Button
                      size="compact-sm"
                      variant="default"
                      color="red"
                      disabled={!editable}
                      data-disabled={lock.blocked || undefined}
                      onClick={roll(
                        { expr: doubleDice(a.damage), kind: "damage", crit: true, name: a.name },
                        { name: a.name, element: a.element, spell: false },
                      )}
                    >
                      {t("sheet.attacks.crit")}
                    </Button>
                  </Tooltip>
                </>
              )}
            </Group>
          </Stack>
        ),
      )}
      {/* Arma na bolsa (B-102): a do baú sumia daqui sem dizer que falta empunhar. */}
      {stowed.map((item) => (
        <Group key={item.id} gap={6} wrap="nowrap">
          <Text size="sm" c="dimmed" truncate title={item.name} style={{ flex: 1, minWidth: 0 }}>
            {item.name}
          </Text>
          <Badge variant="outline" color="gray" size="xs" style={{ flex: "none" }}>
            {t("sheet.items.stowedTag")}
          </Badge>
          <Tooltip label={t("sheet.items.wieldTip")}>
            <Button
              size="compact-xs"
              variant="default"
              leftSection={<IconSword size={12} />}
              onClick={() => void act("item:wield", { id: c.id, itemId: item.id, wielded: true })}
              style={{ flex: "none" }}
            >
              {t("sheet.items.wield")}
            </Button>
          </Tooltip>
        </Group>
      ))}
      {adding && <AttackForm c={c} onDone={() => setAdding(false)} />}
      {editable && !adding && (
        <Button variant="default" style={{ alignSelf: "flex-start" }} onClick={() => setAdding(true)}>
          {t("sheet.attacks.add")}
        </Button>
      )}
      <SavedRolls c={c} editable={editable} roll={roll} tip={tip} blocked={lock.blocked} />
    </Stack>
  );
}

/* ---------- rolagens salvas (Passo 8) ---------- */

/**
 * Rolagens salvas: botões com o nome e a fórmula ("Furtividade · 1d20+7"); um clique rola com o nome no log.
 * Editar mostra o × de cada uma e deixa trocar nome e fórmula. Ficam embaixo dos ataques (uma 5ª aba não cabe).
 */
function SavedRolls({
  c,
  editable,
  roll,
  tip,
  blocked,
}: {
  c: Combatant;
  editable: boolean;
  roll: (p: ActionPayloads["dice:roll"]) => () => void;
  tip: (label: string) => string;
  blocked: boolean;
}) {
  const t = useT();
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState<SavedRoll | "new" | null>(null);
  const rolls = c.rolls ?? [];
  if (!editable && rolls.length === 0) return null;
  return (
    <Stack gap="xs">
      <Divider label={t("sheet.rolls.title")} labelPosition="left" />
      {rolls.length === 0 && !form && (
        <Text size="xs" c="dimmed">
          {t("sheet.rolls.empty")}
        </Text>
      )}
      {rolls.length > 0 && (
        <SimpleGrid cols={2} spacing={6} verticalSpacing={6}>
          {rolls.map((r) => (
            <Group key={r.id} gap={2} wrap="nowrap">
              <Tooltip label={editing ? t("sheet.rolls.editOne") : tip(t("sheet.rolls.roll", { expr: r.expr }))}>
                <Button
                  variant="default"
                  h="auto"
                  py={4}
                  px={8}
                  style={{ flex: 1, minWidth: 0 }}
                  disabled={!editable}
                  data-disabled={(!editing && blocked) || undefined}
                  onClick={editing ? () => setForm(r) : roll({ expr: r.expr, name: r.name })}
                  styles={{
                    inner: { justifyContent: "flex-start" },
                    label: { flexDirection: "column", alignItems: "flex-start", gap: 0, minWidth: 0, width: "100%" },
                  }}
                >
                  <Text size="xs" fw={700} truncate maw="100%" title={r.name}>
                    {r.name}
                  </Text>
                  <Text size="xs" c="dimmed" ff="monospace" truncate maw="100%" title={r.expr}>
                    {r.expr}
                  </Text>
                </Button>
              </Tooltip>
              {editing && (
                <Tooltip label={t("common.remove")}>
                  <ActionIcon
                    variant="subtle"
                    color="red"
                    size="sm"
                    onClick={() => act("savedRoll:remove", { id: c.id, rollId: r.id })}
                    aria-label={t("common.remove")}
                  >
                    <IconX size={14} />
                  </ActionIcon>
                </Tooltip>
              )}
            </Group>
          ))}
        </SimpleGrid>
      )}
      {/* Com `key`: clicar em outra rolagem abre a outra, em vez de gravar nela o texto desta. */}
      {form && <SavedRollForm key={form === "new" ? "new" : form.id} c={c} roll={form === "new" ? undefined : form} onDone={() => setForm(null)} />}
      {editable && !form && (
        <Group justify="space-between" gap="xs">
          <Button variant="default" onClick={() => setForm("new")}>
            {t("sheet.rolls.add")}
          </Button>
          {rolls.length > 0 && (
            <Button variant="subtle" color="gray" onClick={() => setEditing((e) => !e)}>
              {t(editing ? "sheet.rolls.done" : "sheet.rolls.edit")}
            </Button>
          )}
        </Group>
      )}
    </Stack>
  );
}

function SavedRollForm({ c, roll, onDone }: { c: Combatant; roll?: SavedRoll; onDone: () => void }) {
  const t = useT();
  const [name, setName] = useState(roll?.name ?? "");
  const [expr, setExpr] = useState(roll?.expr ?? "");
  useUnsaved({ name, expr });
  const { busy, save } = useMergedSave<SavedRoll, RollFields>(roll, {
    fieldsOf: rollFieldsOf,
    current: () => combatantNow(c.id)?.rolls?.find((candidate) => candidate.id === roll?.id),
    ask: askRollConflicts,
    send: (fields) => act("savedRoll:upsert", { id: c.id, ...(roll && { rollId: roll.id }), ...fields }),
  });

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (await save({ name, expr })) onDone();
  }

  return (
    <Paper component="form" onSubmit={submit} p="sm" bg="dark.7">
      <Stack gap="xs">
        <Group grow gap="xs" align="flex-start">
          <TextInput
            label={t("sheet.rolls.name")}
            placeholder={t("sheet.rolls.namePlaceholder")}
            autoFocus
            required
            maxLength={LIMITS.spellName}
            value={name}
            onChange={(e) => setName(e.currentTarget.value)}
          />
          <TextInput
            label={t("sheet.rolls.expr")}
            placeholder="1d20+7"
            required
            maxLength={LIMITS.dice.exprLength}
            value={expr}
            onChange={(e) => setExpr(e.currentTarget.value)}
          />
        </Group>
        <Group justify="flex-end" gap="xs">
          <Button variant="default" onClick={onDone}>
            {t("common.cancel")}
          </Button>
          <Button type="submit" loading={busy}>
            {t(roll ? "common.save" : "common.add")}
          </Button>
        </Group>
      </Stack>
    </Paper>
  );
}

/** Criar ou editar ataque (B-42): com `attack`, o formulário vem preenchido e salva no mesmo ataque. */
function AttackForm({ c, attack, onDone }: { c: Combatant; attack?: SavedAttack; onDone: () => void }) {
  const t = useT();
  const [name, setName] = useState(attack?.name ?? "");
  const [bonus, setBonus] = useState<string | number>(attack?.bonus ?? "");
  const [damage, setDamage] = useState(attack?.damage ?? "");
  const [element, setElement] = useState<AttackElement | null>(attack?.element ?? null);
  useUnsaved({ name, bonus, damage, element });
  const { busy, save } = useMergedSave<SavedAttack, AttackFields>(attack, {
    fieldsOf: attackFieldsOf,
    current: () => combatantNow(c.id)?.attacks?.find((candidate) => candidate.id === attack?.id),
    ask: askAttackConflicts,
    send: (fields) => act("attack:upsert", { id: c.id, ...(attack && { attackId: attack.id }), ...fields }),
  });

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (await save({ name, bonus: bonus === "" ? null : Number(bonus), damage: damage.trim(), element })) onDone();
  }

  return (
    <Paper component="form" onSubmit={submit} p="sm" bg="dark.7">
      <Stack gap="xs">
        <TextInput
          label={t("sheet.attacks.name")}
          placeholder={t("sheet.attacks.namePlaceholder")}
          autoFocus
          required
          maxLength={LIMITS.spellName}
          value={name}
          onChange={(e) => setName(e.currentTarget.value)}
        />
        <Group grow gap="xs" align="flex-start">
          <NumberInput label={t("sheet.attacks.bonus")} placeholder="+5" min={-20} max={40} allowDecimal={false} value={bonus} onChange={setBonus} />
          <TextInput
            label={t("sheet.attacks.damage")}
            placeholder="1d8+3"
            maxLength={LIMITS.dice.exprLength}
            value={damage}
            onChange={(e) => setDamage(e.currentTarget.value)}
          />
        </Group>
        <ElementSelect value={element} onChange={setElement} name={name} spell={false} />
        <Group justify="flex-end" gap="xs">
          <Button variant="default" onClick={onDone}>
            {t("common.cancel")}
          </Button>
          <Button type="submit" loading={busy}>
            {t(attack ? "common.save" : "common.add")}
          </Button>
        </Group>
      </Stack>
    </Paper>
  );
}

/* ---------- inventário e moedas ---------- */

/**
 * Usar item de cura (B-67): rola a cura nos alvos da mira (sem mira, em quem tem o item) e tira 1 na mesma ação.
 * O aviso traz *Desfazer*, que devolve o 1 (a linha do log fica; a vida só sobe pelo *Aplicar*).
 */
async function drinkHealingItem(c: Combatant, item: InventoryItem, t: ReturnType<typeof useT>) {
  const state = useApp.getState().state;
  const aim = state ? healAimFields(state, c, { name: item.name, element: item.element, spell: false }) : {};
  const result = await act("item:use", { id: c.id, itemId: item.id, ...(aim.targetIds && { targetIds: aim.targetIds }), ...(aim.fx && { fx: aim.fx }) });
  if (!result.ok) return;
  toast({
    kind: "success",
    text: t("sheet.items.usedToast", { name: item.name, n: item.qty - 1 }),
    action: {
      label: t("common.undo"),
      run: () => {
        // A quantidade de agora (pode ter mudado desde o uso), mais um.
        const fresh = useApp.getState().state;
        const owner = fresh ? allCombatants(fresh).find((combatant) => combatant.id === c.id) : undefined;
        const current = owner?.inventory?.find((entry) => entry.id === item.id);
        if (current) void act("item:upsert", itemWithQty(c, current, current.qty + 1));
      },
    },
  });
}

/** Item não identificado (B-100): só o mestre recebe `secret`, e só ele lê o que o item é e pode identificar. */
function SecretLine({ c, item, secret }: { c: Combatant; item: InventoryItem; secret: ItemSecret }) {
  const t = useT();
  const detail = detailText(secret, t);

  async function identify() {
    const confirmed = await confirmAction({
      title: t("items.identifyTitle", { item: item.name }),
      message: t("items.identifyText", { item: secret.name, name: c.name }),
      confirmLabel: t("items.identify"),
    });
    if (confirmed) void act("item:identify", { id: c.id, itemId: item.id });
  }

  return (
    <Group gap="xs" wrap="nowrap">
      <Button size="compact-xs" variant="default" leftSection={<IconEye size={12} />} onClick={() => void identify()} style={{ flex: "none" }}>
        {t("items.identify")}
      </Button>
      <Text size="xs" c="copper.4" truncate title={[secret.name, detail].filter(Boolean).join(" · ")}>
        {t("items.real", { item: secret.source ? "" : secret.name })}
        {secret.source && (
          <Tooltip label={t("items.read")}>
            <UnstyledButton className="spell-link" fz="xs" onClick={() => openItemCatalog(c.id, secret.source)}>
              {secret.name}
            </UnstyledButton>
          </Tooltip>
        )}
        {detail && ` · ${detail}`}
      </Text>
    </Group>
  );
}

function ItemsSection({ c, editable }: { c: Combatant; editable: boolean }) {
  const t = useT();
  const lock = useRollLock();
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const items = c.inventory ?? [];
  const anyHealing = items.some(isHealingItem);

  return (
    <Stack gap="xs">
      <Coins c={c} editable={editable} />
      {/* Mira para dar a poção a outro (B-67): sem ninguém na mira, quem tem o item bebe. */}
      {editable && anyHealing && <AimButton />}
      {items.length === 0 && !adding && <EmptyState icon={IconBackpack} text={t("sheet.items.empty")} compact />}
      {items.map((i) => {
        if (editing === i.id) return <ItemForm key={i.id} c={c} item={i} onDone={() => setEditing(null)} />;
        const healing = isHealingItem(i);
        const weapon = !healing && (i.bonus !== undefined || !!i.damage);
        const line = detailText(i, t);
        return (
          <Stack key={i.id} gap={4}>
            <Group gap="xs" wrap="nowrap">
              <Stack gap={0} style={{ flex: 1, minWidth: 0 }}>
                {i.source ? (
                  // Do catálogo (B-100): o nome abre o texto completo.
                  <Tooltip label={t("items.read")}>
                    <UnstyledButton className="spell-link item-link" onClick={() => openItemCatalog(c.id, i.source)}>
                      {i.name}
                    </UnstyledButton>
                  </Tooltip>
                ) : (
                  <Text size="sm" fw={600} truncate title={i.name}>
                    {i.name}
                  </Text>
                )}
                {line && (
                  <Text size="xs" c="dimmed" truncate title={line}>
                    {line}
                  </Text>
                )}
              </Stack>
              {editable && (
                <ActionIcon
                  variant="default"
                  onClick={() => act("item:upsert", itemWithQty(c, i, i.qty - 1))}
                  disabled={i.qty === 0}
                  aria-label={t("sheet.items.less")}
                >
                  <IconMinus size={14} />
                </ActionIcon>
              )}
              <Badge variant="default" miw={36}>
                ×{i.qty}
              </Badge>
              {editable && (
                <>
                  <ActionIcon variant="default" onClick={() => act("item:upsert", itemWithQty(c, i, i.qty + 1))} aria-label={t("sheet.items.more")}>
                    <IconPlus size={14} />
                  </ActionIcon>
                  <Tooltip label={t("selected.edit")}>
                    <ActionIcon variant="subtle" onClick={() => setEditing(i.id)} aria-label={t("sheet.items.editOf", { name: i.name })}>
                      <IconPencil size={14} />
                    </ActionIcon>
                  </Tooltip>
                  <Tooltip label={t("common.remove")}>
                    <ActionIcon variant="subtle" color="red" onClick={() => act("item:remove", { id: c.id, itemId: i.id })} aria-label={t("common.remove")}>
                      <IconX size={14} />
                    </ActionIcon>
                  </Tooltip>
                </>
              )}
            </Group>
            {i.secret && <SecretLine c={c} item={i} secret={i.secret} />}
            {healing && editable && (
              <Tooltip label={lock.reason ? t(lock.reason) : t("sheet.items.useTip", { expr: i.damage ?? "" })}>
                <Button
                  size="compact-xs"
                  variant="default"
                  leftSection={<IconHeartPlus size={12} />}
                  disabled={i.qty === 0}
                  data-disabled={lock.blocked || undefined}
                  onClick={() => {
                    if (!lock.blocked) void drinkHealingItem(c, i, t);
                  }}
                  style={{ alignSelf: "flex-start" }}
                >
                  {t("sheet.items.use")}
                </Button>
              </Tooltip>
            )}
            {/* Arma: empunhada, entra nos ataques (aba Ataques e painel Dados). */}
            {weapon && editable && (
              <Tooltip label={t(i.wielded ? "sheet.items.sheatheTip" : "sheet.items.wieldTip")}>
                <Button
                  size="compact-xs"
                  variant={i.wielded ? "light" : "default"}
                  leftSection={<IconSword size={12} />}
                  onClick={() => act("item:wield", { id: c.id, itemId: i.id, wielded: !i.wielded })}
                  style={{ alignSelf: "flex-start" }}
                >
                  {t(i.wielded ? "sheet.items.wielded" : "sheet.items.wield")}
                </Button>
              </Tooltip>
            )}
          </Stack>
        );
      })}
      {adding && <ItemForm c={c} onDone={() => setAdding(false)} />}
      {editable && !adding && (
        <Group gap="xs" grow>
          <Button variant="default" onClick={() => openItemCatalog(c.id)}>
            {t("items.open")}
          </Button>
          <Button variant="default" onClick={() => setAdding(true)}>
            {t("sheet.items.add")}
          </Button>
        </Group>
      )}
    </Stack>
  );
}

/** Moedas: cada campo salva ao sair dele (Enter também). */
function Coins({ c, editable }: { c: Combatant; editable: boolean }) {
  const t = useT();
  const [draft, setDraft] = useState<Partial<Record<Coin, string | number>>>({});

  function commit(k: Coin) {
    if (draft[k] === undefined) return;
    const coins = { ...(c.coins ?? {}), [k]: Number(draft[k]) || 0 };
    setDraft((d) => ({ ...d, [k]: undefined }));
    void act("coins:set", { id: c.id, coins });
  }

  return (
    <SimpleGrid cols={5} spacing={4}>
      {COINS.map((k) => (
        <Tooltip key={k} label={t(`coin.${k}.name`)}>
          <NumberInput
            size="xs"
            label={t(`coin.${k}`)}
            min={0}
            max={LIMITS.coins}
            allowDecimal={false}
            allowNegative={false}
            thousandSeparator="."
            decimalSeparator=","
            readOnly={!editable}
            value={draft[k] ?? c.coins?.[k] ?? 0}
            onChange={(v) => setDraft((d) => ({ ...d, [k]: v }))}
            onBlur={() => commit(k)}
            onKeyDown={(e) => e.key === "Enter" && commit(k)}
          />
        </Tooltip>
      ))}
    </SimpleGrid>
  );
}

function ItemForm({ c, item, onDone }: { c: Combatant; item?: InventoryItem; onDone: () => void }) {
  const t = useT();
  const [name, setName] = useState(item?.name ?? "");
  const [qty, setQty] = useState<string | number>(item?.qty ?? 1);
  const [note, setNote] = useState(item?.note ?? "");
  const [bonus, setBonus] = useState<string | number>(item?.bonus ?? "");
  const [damage, setDamage] = useState(item?.damage ?? "");
  const [element, setElement] = useState<AttackElement | null>(item?.element ?? null);
  const [ac, setAc] = useState(item?.ac ?? "");
  const [weight, setWeight] = useState<string | number>(item?.weight ?? "");
  const [price, setPrice] = useState<string | number>(item?.price?.amount ?? "");
  const [coin, setCoin] = useState<Coin>(item?.price?.coin ?? "gp");
  const decimal = useLang((s) => (s.lang === "en" ? "." : ","));
  useUnsaved({ name, qty, note, bonus, damage, element, ac, weight, price, coin });
  // Efeito cura (escolhido ou pelo nome, B-67): o dado é a cura, e o item ganha *Usar* em vez de *Empunhar*.
  const healing = elementFor({ name, element: element ?? undefined, spell: false }) === "cura";
  const { busy, save } = useMergedSave<InventoryItem, ItemFields>(item, {
    fieldsOf: itemFieldsOf,
    current: () => combatantNow(c.id)?.inventory?.find((candidate) => candidate.id === item?.id),
    ask: askItemConflicts,
    send: (fields) => act("item:upsert", { id: c.id, ...(item && { itemId: item.id }), ...fields }),
  });

  async function submit(e: FormEvent) {
    e.preventDefault();
    const draft: ItemFields = {
      name,
      qty: Number(qty) || 0,
      note,
      bonus: bonus === "" ? null : Number(bonus),
      damage: damage.trim(),
      element,
      ac: ac.trim(),
      weight: weight === "" ? null : Number(weight),
      price: price === "" ? null : { amount: Number(price), coin },
    };
    if (await save(draft)) onDone();
  }

  return (
    <Paper component="form" onSubmit={submit} p="sm" bg="dark.7">
      <Stack gap="xs">
        <Group gap="xs" wrap="nowrap" align="flex-start">
          <TextInput
            style={{ flex: 1 }}
            label={t("sheet.items.name")}
            autoFocus
            required
            maxLength={LIMITS.spellName}
            value={name}
            onChange={(e) => setName(e.currentTarget.value)}
          />
          <NumberInput
            w={72}
            label={t("sheet.items.qty")}
            min={0}
            max={LIMITS.itemQty}
            allowDecimal={false}
            allowNegative={false}
            value={qty}
            onChange={setQty}
          />
        </Group>
        <TextInput label={t("sheet.items.note")} maxLength={LIMITS.spellNote} value={note} onChange={(e) => setNote(e.currentTarget.value)} />
        {/* Arma: com bônus e/ou dano, o item pode ser empunhado. */}
        <Group grow gap="xs" align="flex-start">
          <NumberInput label={t("sheet.items.bonus")} min={-20} max={40} allowDecimal={false} value={bonus} onChange={setBonus} />
          <TextInput
            label={t(healing ? "sheet.items.heal" : "sheet.items.damage")}
            placeholder={healing ? "2d4+2" : "1d8+3"}
            maxLength={LIMITS.dice.exprLength}
            value={damage}
            onChange={(e) => setDamage(e.currentTarget.value)}
          />
        </Group>
        <ElementSelect value={element} onChange={setElement} name={name} spell={false} />
        <Text size="xs" c="dimmed">
          {t(healing ? "sheet.items.healHint" : "sheet.items.weaponHint")}
        </Text>
        {/* CA, peso e preço (B-100): no celular, a linha quebra em duas. */}
        <Group gap="xs" align="flex-start">
          <TextInput
            style={{ flex: "2 1 130px" }}
            label={t("form.ac")}
            placeholder="+2"
            maxLength={LIMITS.itemAc}
            value={ac}
            onChange={(e) => setAc(e.currentTarget.value)}
          />
          <NumberInput
            style={{ flex: "1 1 80px" }}
            label={t("sheet.items.weight")}
            min={0}
            max={LIMITS.itemWeight}
            data-decimal
            decimalScale={3}
            decimalSeparator={decimal}
            allowedDecimalSeparators={[",", "."]}
            allowNegative={false}
            value={weight}
            onChange={setWeight}
          />
          <Group gap={4} wrap="nowrap" align="flex-end" style={{ flex: "1 1 150px" }}>
            <NumberInput
              style={{ flex: 1 }}
              label={t("items.price")}
              min={0}
              max={LIMITS.coins}
              allowDecimal={false}
              allowNegative={false}
              value={price}
              onChange={setPrice}
            />
            <Select
              w={72}
              aria-label={t("sheet.items.coin")}
              data={COINS.map((value) => ({ value, label: t(`coin.${value}`) }))}
              value={coin}
              onChange={(value) => setCoin(COINS.find((one) => one === value) ?? coin)}
              allowDeselect={false}
            />
          </Group>
        </Group>
        <Text size="xs" c="dimmed">
          {t("sheet.items.infoHint")}
        </Text>
        <Group justify="flex-end" gap="xs">
          <Button variant="default" onClick={onDone}>
            {t("common.cancel")}
          </Button>
          <Button type="submit" loading={busy}>
            {t(item ? "common.save" : "common.add")}
          </Button>
        </Group>
      </Stack>
    </Paper>
  );
}
