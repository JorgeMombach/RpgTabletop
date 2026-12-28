import { Button, Group, Loader, NumberInput, SegmentedControl, Select, SimpleGrid, Stack, Text, TextInput } from "@mantine/core";
import { IconBackpack, IconCircleCheck, IconSearch } from "@tabler/icons-react";
import { ITEM_KINDS, LIMITS, type Combatant, type InventoryItem, type ItemEntry } from "@rpg/shared";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { create } from "zustand";
import { act } from "../actions";
import { loadItemDetails, loadItems } from "../catalogs";
import { useLang, useT } from "../i18n";
import { itemStat, priceText, weightText } from "../itemFacts";
import { copyOnSheet, itemsByKind, ownedQty, type ItemFilter } from "../itemSearch";
import { toast } from "../notify";
import { useApp } from "../store";
import { CatalogRow, CatalogWindow, Fact, useCatalogDetails, useCatalogList } from "./CatalogWindow";
import { Prose } from "./Prose";

/** De quem é a ficha e que item está aberto. Fora da ficha: o Esc daqui não pode fechar a ficha embaixo. */
export const useItemCatalog = create<{ allyId: string | null; itemId: string | null }>(() => ({ allyId: null, itemId: null }));

/** Abre o catálogo para uma ficha; com `itemId`, já no item. */
export const openItemCatalog = (allyId: string, itemId: string | null = null) => useItemCatalog.setState({ allyId, itemId });
const pick = (itemId: string | null) => useItemCatalog.setState({ itemId });

const NO_FILTER: ItemFilter = { query: "", kind: null };

/**
 * Catálogo de itens do SRD (B-100, docs/design/catalogo-itens.md): buscar, ler no próprio idioma e pôr na ficha.
 * Mesma moldura do catálogo de magias.
 */
export function ItemCatalogWindow({ fullScreen = false }: { fullScreen?: boolean }) {
  const t = useT();
  const { allyId, itemId } = useItemCatalog();
  const ally = useApp((s) => s.state?.allies.find((one) => one.id === allyId)) as Combatant | undefined;
  const [filter, setFilter] = useState(NO_FILTER);
  const opened = !!ally;
  const close = () => useItemCatalog.setState({ allyId: null, itemId: null });
  const items = useCatalogList(opened, loadItems, close);

  // Saiu da mesa ou deixou de ser desta pessoa com a janela aberta: não reabre sozinha se voltar.
  useEffect(() => {
    if (allyId && !opened) close();
  }, [allyId, opened]);

  const owned = useMemo(() => ownedQty(ally?.inventory), [ally?.inventory]);
  const entry = items?.find((item) => item.id === itemId);

  return (
    <CatalogWindow
      opened={opened}
      onClose={close}
      fullScreen={fullScreen}
      icon={<IconBackpack size={18} />}
      title={t("items.title")}
      loading={!items || !ally}
      list={
        <>
          <Filters filter={filter} onChange={setFilter} />
          {items && <ItemList items={items} filter={filter} owned={owned} selectedId={itemId} />}
        </>
      }
      reading={itemId !== null}
      back={t("items.back")}
      onBack={() => pick(null)}
    >
      {entry && ally ? (
        <ItemReader key={entry.id} entry={entry} ally={ally} owned={owned.get(entry.id) ?? 0} />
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
      <Select
        placeholder={t("items.anyKind")}
        aria-label={t("items.kind")}
        data={ITEM_KINDS.map((value) => ({ value, label: t(`items.kind.${value}`) }))}
        value={filter.kind}
        onChange={(value) => onChange({ ...filter, kind: ITEM_KINDS.find((one) => one === value) ?? null })}
        clearable
      />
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
  selectedId,
}: {
  items: ItemEntry[];
  filter: ItemFilter;
  owned: ReadonlyMap<string, number>;
  selectedId: string | null;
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
              owned={owned.has(item.id) ? t("spells.owned") : null}
              ownedQty={owned.get(item.id)}
              active={item.id === selectedId}
              onPick={pick}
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

function ItemReader({ entry, ally, owned }: { entry: ItemEntry; ally: Combatant; owned: number }) {
  const t = useT();
  const lang = useLang((s) => s.lang);
  const details = useCatalogDetails(entry.id, loadItemDetails);
  const category = useCategory(entry);
  const { damage, element, ac, weapon, armor, weight, price } = entry;

  return (
    <Stack gap="md" p="lg">
      <div>
        <Text ff="heading" fw={700} fz={20} c="bronze.4">
          {entry.name[lang]}
        </Text>
        <Text size="sm" c="dimmed">
          {category}
        </Text>
      </div>
      <SimpleGrid cols={2} spacing="md" verticalSpacing="xs">
        {damage && <Fact label={t("magic.damage")}>{[damage, element && t(`element.${element}`)].filter(Boolean).join(" · ")}</Fact>}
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
      <div>
        {owned > 0 && (
          <Group gap={6} mb={4}>
            <IconCircleCheck size={16} color="var(--mantine-color-copper-4)" />
            <Text size="sm">{t("items.ownedBy", { name: ally.name, n: owned })}</Text>
          </Group>
        )}
        <AddForm entry={entry} ally={ally} copy={copyOnSheet(ally.inventory, entry.id)} />
      </div>
    </Stack>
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
  const twoHands = entry.weapon?.versatile;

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
        {twoHands && entry.damage && (
          <SegmentedControl
            size="xs"
            aria-label={t("items.hands")}
            data={[
              { value: entry.damage, label: `${t("items.oneHand")} · ${entry.damage}` },
              { value: twoHands, label: `${t("items.twoHands")} · ${twoHands}` },
            ]}
            value={damage.trim()}
            onChange={setDamage}
          />
        )}
        <Group gap="xs" align="flex-end">
          <NumberInput
            w={72}
            label={t("sheet.items.qty")}
            min={1}
            max={LIMITS.itemQty}
            allowDecimal={false}
            allowNegative={false}
            value={qty}
            onChange={setQty}
          />
          {entry.damage && (
            <TextInput
              w={104}
              label={t("magic.damage")}
              maxLength={LIMITS.dice.exprLength}
              value={damage}
              onChange={(event) => setDamage(event.currentTarget.value)}
              aria-label={t("magic.damageLabel")}
            />
          )}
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
        </Group>
        {takesBonus && (
          <Text size="xs" c="dimmed">
            {t("items.bonusHint")}
          </Text>
        )}
      </Stack>
    </form>
  );
}
