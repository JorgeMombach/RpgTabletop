import { Button, Group, Loader, NumberInput, SegmentedControl, Select, SimpleGrid, Stack, Text, TextInput } from "@mantine/core";
import { IconBackpack, IconCircleCheck, IconSearch } from "@tabler/icons-react";
import {
  basesToChoose,
  choiceOf,
  groupIdOf,
  isHealingItem,
  ITEM_KINDS,
  LIMITS,
  RARITIES,
  versionOf,
  type CatalogLang,
  type Combatant,
  type InventoryItem,
  type ItemEntry,
  type VersionChoice,
} from "@rpg/shared";
import { Fragment, useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import { create } from "zustand";
import { act } from "../actions";
import { loadItemDetails, loadItems } from "../catalogs";
import { useLang, useT } from "../i18n";
import { damageKey, itemStat, priceText, rarityText, weightText } from "../itemFacts";
import { copyOnSheet, itemFinder, itemsByKind, ownedQty, qtyOf, searchedChoice, type ItemFilter } from "../itemSearch";
import { toast } from "../notify";
import { useApp } from "../store";
import { CatalogRow, CatalogWindow, Fact, useCatalogDetails, useCatalogList, useFreshQuery } from "./CatalogWindow";
import { Prose } from "./Prose";

/** De quem é a ficha e que item está aberto. Fora da ficha: o Esc daqui não pode fechar a ficha embaixo. */
export const useItemCatalog = create<{ allyId: string | null; itemId: string | null }>(() => ({ allyId: null, itemId: null }));

/** Abre o catálogo para uma ficha; com `itemId`, já no item (no mágico, na versão que está na ficha). */
export const openItemCatalog = (allyId: string, itemId: string | null = null) => useItemCatalog.setState({ allyId, itemId });
const pick = (itemId: string | null) => useItemCatalog.setState({ itemId });

type FindItem = ReturnType<typeof itemFinder>;

const NO_FILTER: ItemFilter = { query: "", kind: null, rarity: null };

/** O catálogo aberto pela ficha: *Adicionar à ficha*. */
export function ItemCatalogWindow({ fullScreen = false }: { fullScreen?: boolean }) {
  const t = useT();
  const { allyId, itemId } = useItemCatalog();
  const ally = useApp((s) => s.state?.allies.find((one) => one.id === allyId)) as Combatant | undefined;
  const opened = !!ally;
  const close = () => useItemCatalog.setState({ allyId: null, itemId: null });

  // Saiu da mesa ou deixou de ser desta pessoa com a janela aberta: não reabre sozinha se voltar.
  useEffect(() => {
    if (allyId && !opened) close();
  }, [allyId, opened]);

  const owned = useMemo(() => ownedQty(ally?.inventory), [ally?.inventory]);

  return (
    <ItemCatalog
      opened={opened}
      onClose={close}
      fullScreen={fullScreen}
      itemId={itemId}
      onPick={pick}
      owned={owned}
      ownedLabel={t("spells.owned")}
      action={(entry) => ally && <AddToSheet entry={entry} ally={ally} />}
    />
  );
}

/**
 * Catálogo de itens do SRD (B-100, docs/design/catalogo-itens.md): buscar e ler no próprio idioma. O que fazer com o
 * item é de quem abre: a ficha adiciona, o baú põe no loot. Mesma moldura do catálogo de magias.
 */
export function ItemCatalog({
  opened,
  onClose,
  fullScreen = false,
  itemId,
  onPick,
  owned,
  ownedLabel,
  action,
}: {
  opened: boolean;
  onClose: () => void;
  fullScreen?: boolean;
  itemId: string | null;
  /** Função que não muda: a lista só redesenha a linha escolhida. */
  onPick: (itemId: string | null) => void;
  /** Quantos de cada item já estão na ficha ou no baú. */
  owned: ReadonlyMap<string, number>;
  ownedLabel: string;
  /** O que fica embaixo do texto do item; no mágico, recebe a versão escolhida. */
  action: (entry: ItemEntry) => ReactNode;
}) {
  const t = useT();
  const lang = useLang((s) => s.lang);
  const [filter, setFilter] = useState(NO_FILTER);
  useFreshQuery(opened, setFilter);
  const items = useCatalogList(opened, loadItems, onClose);
  const findItem = useMemo(() => itemFinder(items ?? []), [items]);
  const groupId = itemId && groupIdOf(itemId);
  const entry = groupId ? findItem(groupId) : undefined;
  // Versão que não existe mais (arquivo de sessão de outra versão do app): melhor avisar que mostrar outra no lugar.
  const isKnown = entry && itemId && (itemId === entry.id || choiceOf(entry, itemId));

  return (
    <CatalogWindow
      opened={opened}
      onClose={onClose}
      fullScreen={fullScreen}
      icon={<IconBackpack size={18} />}
      title={t("items.title")}
      loading={!items}
      list={
        <>
          <Filters filter={filter} onChange={setFilter} />
          {items && <ItemList items={items} filter={filter} owned={owned} ownedLabel={ownedLabel} selectedId={groupId} onPick={onPick} />}
        </>
      }
      reading={itemId !== null}
      back={t("items.back")}
      onBack={() => onPick(null)}
    >
      {items && isKnown ? (
        <ItemReader
          key={itemId}
          group={entry}
          opensAt={choiceOf(entry, itemId) ?? searchedChoice(items, entry, filter, lang)}
          findItem={findItem}
          action={action}
        />
      ) : (
        <Text c="dimmed" p="lg">
          {t(itemId ? "items.unknown" : "items.pick")}
        </Text>
      )}
    </CatalogWindow>
  );
}

function Filters({ filter, onChange }: { filter: ItemFilter; onChange: (filter: ItemFilter) => void }) {
  const t = useT();
  return (
    <Stack gap={8} p="sm" className="journal-tools">
      <TextInput
        data-autofocus
        leftSection={<IconSearch size={14} />}
        placeholder={t("items.search")}
        aria-label={t("items.search")}
        value={filter.query}
        onChange={(event) => onChange({ ...filter, query: event.currentTarget.value })}
      />
      {/* Só os mágicos têm raridade: escolher uma solta o tipo comum, e o contrário também. */}
      <Group gap={8} grow wrap="nowrap" preventGrowOverflow={false}>
        <Select
          placeholder={t("items.anyKind")}
          aria-label={t("items.kind")}
          data={ITEM_KINDS.map((value) => ({ value, label: t(`items.kind.${value}`) }))}
          value={filter.kind}
          onChange={(value) => {
            const kind = ITEM_KINDS.find((one) => one === value) ?? null;
            onChange({ ...filter, kind, rarity: kind && kind !== "magic" ? null : filter.rarity });
          }}
          clearable
        />
        <Select
          placeholder={t("items.anyRarity")}
          aria-label={t("items.rarityField")}
          data={RARITIES.map((value) => ({ value, label: t(`items.rarity.${value}`) }))}
          value={filter.rarity}
          onChange={(value) => {
            const rarity = RARITIES.find((one) => one === value) ?? null;
            onChange({ ...filter, rarity, kind: rarity && filter.kind !== "magic" ? null : filter.kind });
          }}
          clearable
        />
      </Group>
      <Text size="xs" c="dimmed">
        {t("items.optional")}
      </Text>
    </Stack>
  );
}

function ItemList({
  items,
  filter,
  owned,
  ownedLabel,
  selectedId,
  onPick,
}: {
  items: ItemEntry[];
  filter: ItemFilter;
  owned: ReadonlyMap<string, number>;
  ownedLabel: string;
  selectedId: string | null;
  onPick: (itemId: string | null) => void;
}) {
  const t = useT();
  const lang = useLang((s) => s.lang);
  const groups = useMemo(() => itemsByKind(items, filter, lang), [items, filter, lang]);
  return (
    <div className="journal-rows">
      {groups.length === 0 && (
        <Text size="sm" c="dimmed" p="sm">
          {t("items.none")}
        </Text>
      )}
      {groups.map((group) => (
        <div key={group.kind}>
          <div className="journal-group">{t(`items.kind.${group.kind}`)}</div>
          {group.items.map((item) => (
            <CatalogRow
              key={item.id}
              id={item.id}
              name={item.name[lang]}
              side={itemStat(item, lang, t)}
              owned={owned.has(item.id) ? ownedLabel : null}
              ownedQty={owned.get(item.id)}
              active={item.id === selectedId}
              onPick={onPick}
            />
          ))}
        </div>
      ))}
    </div>
  );
}

/** "Arma marcial · Pesada, Duas mãos", "Armadura média", "Ferramenta". */
function useCategory({ kind, weapon, armor }: ItemEntry): string {
  const t = useT();
  if (armor) return armor.category === "shield" ? t("items.one.armor") : t(`items.armor.${armor.category}`);
  if (!weapon) return t(`items.one.${kind}`);
  const properties = weapon.properties.map((property) =>
    property === "versatile" && weapon.versatile ? `${t("items.property.versatile")} (${weapon.versatile})` : t(`items.property.${property}`),
  );
  return [t(weapon.martial ? "items.weapon.martial" : "items.weapon.simple"), properties.join(", ")].filter(Boolean).join(" · ");
}

/** Bases em ordem alfabética no idioma. */
const sortedBases = (entry: ItemEntry, findItem: FindItem, lang: CatalogLang): ItemEntry[] =>
  basesToChoose(entry)
    .flatMap((id) => findItem(id) ?? [])
    .sort((one, other) => one.name[lang].localeCompare(other.name[lang], lang));

/** Qual versão do item mágico: o +N em botões; arma, armadura e as demais em lista com busca. */
function VersionPicker({
  entry,
  bases,
  choice,
  onChoice,
}: {
  entry: ItemEntry;
  bases: ItemEntry[];
  choice: VersionChoice;
  onChoice: (choice: VersionChoice) => void;
}) {
  const t = useT();
  const lang = useLang((s) => s.lang);
  const { type, variants = [] } = entry.magic ?? {};
  const isPlus = variants.every((variant) => variant.plus);
  const baseLabel = t(type === "armor" ? "items.base.armor" : bases[0]?.weapon ? "items.base.weapon" : "items.base.ammunition");
  if (variants.length === 0 && bases.length === 0) return null;
  return (
    <Group gap="xs" align="flex-end">
      {bases.length > 0 && (
        <Select
          style={{ flex: "1 1 180px" }}
          label={baseLabel}
          data={bases.map((base) => ({ value: base.id, label: base.name[lang] }))}
          value={choice.base ?? null}
          onChange={(base) => base && onChoice({ ...choice, base })}
          nothingFoundMessage={t("items.noVersion")}
          searchable
          allowDeselect={false}
        />
      )}
      {variants.length > 0 &&
        (isPlus ? (
          <SegmentedControl
            aria-label={t("items.bonusPlus")}
            data={variants.map(({ key, plus }) => ({ value: key, label: `+${plus}` }))}
            value={choice.variant}
            onChange={(variant) => onChoice({ ...choice, variant })}
          />
        ) : (
          <Select
            style={{ flex: "1 1 220px" }}
            label={t("items.version")}
            data={variants.map(({ key, name }) => ({ value: key, label: name[lang] }))}
            value={choice.variant ?? null}
            onChange={(variant) => variant && onChoice({ ...choice, variant })}
            nothingFoundMessage={t("items.noVersion")}
            searchable
            allowDeselect={false}
          />
        ))}
    </Group>
  );
}

function ItemReader({
  group,
  opensAt,
  findItem,
  action,
}: {
  group: ItemEntry;
  /** Só vale ao abrir; o que faltar começa no primeiro da lista. */
  opensAt: VersionChoice;
  findItem: FindItem;
  action: (entry: ItemEntry) => ReactNode;
}) {
  const t = useT();
  const lang = useLang((s) => s.lang);
  const bases = useMemo(() => sortedBases(group, findItem, lang), [group, findItem, lang]);
  const [choice, setChoice] = useState<VersionChoice>({ variant: group.magic?.variants?.[0]?.key, base: bases[0]?.id, ...opensAt });
  const details = useCatalogDetails(group.id, loadItemDetails);
  const entry = versionOf(group, choice, findItem) ?? group;
  const category = useCategory(entry);
  const { damage, element, ac, weapon, armor, weight, price, magic } = entry;
  const copied = { name: entry.name[lang], damage, element };
  const attunedBy = details?.attunement?.[lang];
  const magicLine = magic && [
    t(`items.magic.${magic.type}`),
    rarityText(entry, t),
    magic.attunement && `${t("items.attunement")}${attunedBy ? ` (${attunedBy})` : ""}`,
  ];

  return (
    <Stack gap="md" p="lg">
      <div>
        <Text ff="heading" fw={700} fz={20} c="bronze.4">
          {entry.name[lang]}
        </Text>
        {magicLine && (
          <Text size="sm" c="dimmed">
            {magicLine.filter(Boolean).join(" · ")}
          </Text>
        )}
        {(!magic || weapon || (armor && armor.category !== "shield")) && (
          <Text size="sm" c="dimmed">
            {category}
          </Text>
        )}
      </div>
      <SimpleGrid cols={2} spacing="md" verticalSpacing="xs">
        {damage && (
          <Fact label={t(damageKey(copied))}>{[damage, element && !isHealingItem(copied) && t(`element.${element}`)].filter(Boolean).join(" · ")}</Fact>
        )}
        {ac && <Fact label={t("items.ac")}>{ac[lang]}</Fact>}
        {weapon?.range && <Fact label={t("spells.range")}>{weapon.range.join("/")} ft</Fact>}
        {armor?.strength && (
          <Fact label={t("items.strength")}>
            {t("ability.str")} {armor.strength}
          </Fact>
        )}
        {armor?.stealth && <Fact label={t("items.stealth")}>{t("items.disadvantage")}</Fact>}
        {weight !== undefined && <Fact label={t("items.weight")}>{weightText(weight, lang)}</Fact>}
        {price && <Fact label={t("items.price")}>{priceText(price, lang, t)}</Fact>}
      </SimpleGrid>
      {details === undefined ? <Loader size="xs" color="bronze" /> : details?.text && <Prose text={details.text[lang]} />}
      <VersionPicker entry={group} bases={bases} choice={choice} onChoice={setChoice} />
      {/* Outra versão, outro dano sugerido: o formulário recomeça. */}
      <Fragment key={entry.id}>{action(entry)}</Fragment>
    </Stack>
  );
}

function AddToSheet({ entry, ally }: { entry: ItemEntry; ally: Combatant }) {
  const t = useT();
  const owned = qtyOf(ally.inventory, entry.id);
  return (
    <div>
      {owned > 0 && (
        <Group gap={6} mb={4}>
          <IconCircleCheck size={16} color="var(--mantine-color-copper-4)" />
          <Text size="sm">{t("items.ownedBy", { name: ally.name, n: owned })}</Text>
        </Group>
      )}
      <AddForm entry={entry} ally={ally} copy={copyOnSheet(ally.inventory, entry.id)} />
    </div>
  );
}

/** Quantidade e dano de um item do catálogo, com uma ou duas mãos na arma versátil. Os outros campos e o botão vêm ao lado. */
export function EntryFields({
  entry,
  qty,
  onQty,
  damage,
  onDamage,
  children,
}: {
  entry: ItemEntry;
  qty: string | number;
  onQty: (qty: string | number) => void;
  damage: string;
  onDamage: (damage: string) => void;
  children: ReactNode;
}) {
  const t = useT();
  const lang = useLang((s) => s.lang);
  const label = damageKey({ name: entry.name[lang], damage: entry.damage, element: entry.element });
  const twoHands = entry.weapon?.versatile;
  return (
    <>
      {twoHands && entry.damage && (
        <SegmentedControl
          size="xs"
          aria-label={t("items.hands")}
          data={[
            { value: entry.damage, label: `${t("items.oneHand")} · ${entry.damage}` },
            { value: twoHands, label: `${t("items.twoHands")} · ${twoHands}` },
          ]}
          value={damage.trim()}
          onChange={onDamage}
        />
      )}
      <Group gap="xs" align="flex-end">
        <NumberInput w={72} label={t("sheet.items.qty")} min={1} max={LIMITS.itemQty} allowDecimal={false} allowNegative={false} value={qty} onChange={onQty} />
        {entry.damage && (
          <TextInput
            w={104}
            label={t(label)}
            maxLength={LIMITS.dice.exprLength}
            value={damage}
            onChange={(event) => onDamage(event.currentTarget.value)}
            aria-label={t(label)}
          />
        )}
        {children}
      </Group>
    </>
  );
}

/**
 * Quantidade, dano e bônus antes de adicionar. O app não calcula o bônus (ADR-06): se a ficha já tem o item, dano e
 * bônus vêm dessa cópia, e adicionar soma na mesma linha. Depois de adicionar, o formulário continua, para pôr outro.
 */
function AddForm({ entry, ally, copy }: { entry: ItemEntry; ally: Combatant; copy: InventoryItem | undefined }) {
  const t = useT();
  const lang = useLang((s) => s.lang);
  const [qty, setQty] = useState<string | number>(1);
  const [damage, setDamage] = useState((copy ? copy.damage : entry.damage) ?? "");
  const [bonus, setBonus] = useState<string | number>(copy?.bonus ?? "");
  const [busy, setBusy] = useState(false);
  const takesBonus = !!entry.weapon || copy?.bonus !== undefined;

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    const res = await act("item:addFromCatalog", {
      id: ally.id,
      entryId: entry.id,
      lang,
      qty: Number(qty) || 1,
      bonus: bonus === "" ? null : Number(bonus),
      ...(entry.damage && { damage: damage.trim() }),
    });
    setBusy(false);
    if (res.ok) toast({ kind: "success", text: t("items.added", { item: entry.name[lang], name: ally.name }) });
  }

  return (
    <form onSubmit={submit} className="spell-add">
      <Stack gap="xs">
        <EntryFields entry={entry} qty={qty} onQty={setQty} damage={damage} onDamage={setDamage}>
          {takesBonus && (
            <NumberInput
              w={84}
              label={t("items.bonus")}
              placeholder="+5"
              allowDecimal={false}
              min={-20}
              max={40}
              value={bonus}
              onChange={setBonus}
              aria-label={t("items.bonusLabel")}
            />
          )}
          <Button type="submit" loading={busy} style={{ flex: "1 1 auto" }}>
            {t("spells.addTo", { name: ally.name })}
          </Button>
        </EntryFields>
        {takesBonus && (
          <Text size="xs" c="dimmed">
            {[t("items.bonusHint"), entry.weapon && entry.magic?.plus && t("items.plusHint", { n: entry.magic.plus })].filter(Boolean).join(" ")}
          </Text>
        )}
      </Stack>
    </form>
  );
}
