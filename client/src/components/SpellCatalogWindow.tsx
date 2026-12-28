import { Badge, Button, Group, Loader, NumberInput, Select, SimpleGrid, Stack, Text, TextInput } from "@mantine/core";
import { IconCircleCheck, IconSearch, IconSparkles } from "@tabler/icons-react";
import { LIMITS, SPELL_CLASSES, SPELL_SCHOOLS, type Combatant, type SpellEntry } from "@rpg/shared";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { create } from "zustand";
import { act } from "../actions";
import { loadSpellDetails, loadSpells } from "../catalogs";
import { useLang, useT, type MessageKey } from "../i18n";
import { toast } from "../notify";
import { spellsByLevel, usualSpellBonus, type SpellFilter } from "../spellSearch";
import { useApp } from "../store";
import { CatalogRow, CatalogWindow, Fact, useCatalogDetails, useCatalogList, useFreshQuery } from "./CatalogWindow";
import { Prose } from "./Prose";

/** De quem é a ficha e que magia está aberta. Fora da ficha: o Esc daqui não pode fechar a ficha embaixo. */
export const useSpellCatalog = create<{ allyId: string | null; spellId: string | null }>(() => ({ allyId: null, spellId: null }));

/** Abre o catálogo para uma ficha; com `spellId`, já na magia. */
export const openSpellCatalog = (allyId: string, spellId: string | null = null) => useSpellCatalog.setState({ allyId, spellId });
const pick = (spellId: string | null) => useSpellCatalog.setState({ spellId });

const NO_FILTER: SpellFilter = { query: "", level: null, school: null, spellClass: null };

/**
 * Catálogo de magias do SRD (B-90, docs/design/catalogo-magias.md): buscar, ler no próprio idioma e pôr na ficha.
 * A lista de um lado e a magia do outro; no celular, uma de cada vez.
 */
export function SpellCatalogWindow({ fullScreen = false }: { fullScreen?: boolean }) {
  const t = useT();
  const { allyId, spellId } = useSpellCatalog();
  const ally = useApp((s) => s.state?.allies.find((one) => one.id === allyId)) as Combatant | undefined;
  const [filter, setFilter] = useState(NO_FILTER);
  const opened = !!ally;
  useFreshQuery(opened, setFilter);
  const close = () => useSpellCatalog.setState({ allyId: null, spellId: null });
  const spells = useCatalogList(opened, loadSpells, close);

  // Saiu da mesa ou deixou de ser desta pessoa com a janela aberta: não reabre sozinha se voltar.
  useEffect(() => {
    if (allyId && !opened) close();
  }, [allyId, opened]);

  const owned = useMemo(() => new Set(ally?.spells?.map((spell) => spell.source)), [ally?.spells]);
  const entry = spells?.find((spell) => spell.id === spellId);

  return (
    <CatalogWindow
      opened={opened}
      onClose={close}
      fullScreen={fullScreen}
      icon={<IconSparkles size={18} />}
      title={t("spells.title")}
      loading={!spells || !ally}
      list={
        <>
          <Filters filter={filter} onChange={setFilter} />
          {spells && <SpellList spells={spells} filter={filter} owned={owned} selectedId={spellId} />}
        </>
      }
      reading={spellId !== null}
      back={t("spells.back")}
      onBack={() => pick(null)}
    >
      {entry && ally ? (
        <SpellReader key={entry.id} entry={entry} ally={ally} owned={owned.has(entry.id)} />
      ) : (
        <Text c="dimmed" p="lg">
          {t(spellId ? "spells.unknown" : "spells.pick")}
        </Text>
      )}
    </CatalogWindow>
  );
}

function Filters({ filter, onChange }: { filter: SpellFilter; onChange: (filter: SpellFilter) => void }) {
  const t = useT();
  return (
    <Stack gap={8} p="sm" className="journal-tools">
      <TextInput
        data-autofocus
        leftSection={<IconSearch size={14} />}
        placeholder={t("spells.search")}
        aria-label={t("spells.search")}
        value={filter.query}
        onChange={(event) => onChange({ ...filter, query: event.currentTarget.value })}
      />
      <Select
        placeholder={t("spells.anyClass")}
        aria-label={t("spells.class")}
        data={SPELL_CLASSES.map((value) => ({ value, label: t(`spells.class.${value}` as MessageKey) }))}
        value={filter.spellClass}
        onChange={(value) => onChange({ ...filter, spellClass: SPELL_CLASSES.find((one) => one === value) ?? null })}
        clearable
      />
      <Group gap={8} grow wrap="nowrap">
        <Select
          placeholder={t("spells.anyLevel")}
          aria-label={t("magic.levelLabel")}
          data={Array.from({ length: 10 }, (_, level) => ({
            value: String(level),
            label: level === 0 ? t("magic.cantrips") : t("magic.circle", { n: level }),
          }))}
          value={filter.level === null ? null : String(filter.level)}
          onChange={(value) => onChange({ ...filter, level: value === null ? null : Number(value) })}
          clearable
        />
        <Select
          placeholder={t("spells.anySchool")}
          aria-label={t("spells.school")}
          data={SPELL_SCHOOLS.map((value) => ({ value, label: t(`spells.school.${value}` as MessageKey) }))}
          value={filter.school}
          onChange={(value) => onChange({ ...filter, school: SPELL_SCHOOLS.find((one) => one === value) ?? null })}
          clearable
        />
      </Group>
      <Text size="xs" c="dimmed">
        {t("spells.optional")}
      </Text>
    </Stack>
  );
}

function SpellList({
  spells,
  filter,
  owned,
  selectedId,
}: {
  spells: SpellEntry[];
  filter: SpellFilter;
  owned: ReadonlySet<string | undefined>;
  selectedId: string | null;
}) {
  const t = useT();
  const lang = useLang((s) => s.lang);
  const groups = useMemo(() => spellsByLevel(spells, filter, lang), [spells, filter, lang]);
  return (
    <div className="journal-rows">
      {groups.length === 0 && (
        <Text size="sm" c="dimmed" p="sm">
          {t("spells.none")}
        </Text>
      )}
      {groups.map((group) => (
        <div key={group.level}>
          <div className="journal-group">{group.level === 0 ? t("magic.cantrips") : t("magic.circle", { n: group.level })}</div>
          {group.spells.map((spell) => (
            <CatalogRow
              key={spell.id}
              id={spell.id}
              name={spell.name[lang]}
              side={t(`spells.school.${spell.school}` as MessageKey)}
              owned={owned.has(spell.id) ? t("spells.owned") : null}
              active={spell.id === selectedId}
              onPick={pick}
            />
          ))}
        </div>
      ))}
    </div>
  );
}

function SpellReader({ entry, ally, owned }: { entry: SpellEntry; ally: Combatant; owned: boolean }) {
  const t = useT();
  const lang = useLang((s) => s.lang);
  const details = useCatalogDetails(entry.id, loadSpellDetails);

  return (
    <Stack gap="md" p="lg">
      <div>
        <Text ff="heading" fw={700} fz={20} c="bronze.4">
          {entry.name[lang]}
        </Text>
        <Group gap={6}>
          <Text size="sm" c="dimmed">
            {entry.level === 0 ? t("magic.cantrip") : t("magic.circle", { n: entry.level })} · {t(`spells.school.${entry.school}` as MessageKey)}
          </Text>
          {entry.concentration && <Badge size="sm">{t("condition.concentration")}</Badge>}
          {entry.ritual && (
            <Badge size="sm" variant="default">
              {t("spells.ritual")}
            </Badge>
          )}
        </Group>
      </div>
      {details === undefined ? (
        <Loader size="xs" color="bronze" />
      ) : (
        details && (
          <>
            <SimpleGrid cols={2} spacing="md" verticalSpacing="xs">
              <Fact label={t("spells.casting")}>{details.casting[lang]}</Fact>
              <Fact label={t("spells.range")}>{details.range[lang]}</Fact>
              <Fact label={t("spells.duration")}>{details.duration[lang]}</Fact>
              <Fact label={t("spells.components")}>
                {details.components}
                {details.material && ` (${details.material[lang]})`}
              </Fact>
              {details.save && <Fact label={t("spells.save")}>{t(`ability.${details.save}.name` as MessageKey)}</Fact>}
              <Fact label={t("spells.classes")}>{entry.classes.map((one) => t(`spells.class.${one}` as MessageKey)).join(", ")}</Fact>
            </SimpleGrid>
            <Prose text={details.text[lang]} />
            {details.higher && (
              <div>
                <Text size="sm" fw={700} c="bronze.3">
                  {t(entry.level === 0 ? "spells.higherCantrip" : "spells.higher")}
                </Text>
                <Prose text={details.higher[lang]} />
              </div>
            )}
          </>
        )
      )}
      {owned ? (
        <Group gap={6}>
          <IconCircleCheck size={16} color="var(--mantine-color-copper-4)" />
          <Text size="sm">{t("spells.ownedBy", { name: ally.name })}</Text>
        </Group>
      ) : (
        <AddForm entry={entry} ally={ally} />
      )}
    </Stack>
  );
}

/** Acerto e dano antes de adicionar: o app não calcula o bônus nem o dano do nível da pessoa (ADR-06). */
function AddForm({ entry, ally }: { entry: SpellEntry; ally: Combatant }) {
  const t = useT();
  const lang = useLang((s) => s.lang);
  const [bonus, setBonus] = useState<string | number>(() => (entry.attack ? (usualSpellBonus(ally.spells) ?? "") : ""));
  const [damage, setDamage] = useState(entry.damage ?? "");
  const [busy, setBusy] = useState(false);
  const healing = entry.element === "cura";

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    const res = await act("spell:addFromCatalog", {
      id: ally.id,
      entryId: entry.id,
      lang,
      bonus: bonus === "" ? null : Number(bonus),
      ...(entry.damage && { damage: damage.trim() }),
    });
    setBusy(false);
    if (res.ok) toast({ kind: "success", text: t("spells.added", { spell: entry.name[lang], name: ally.name }) });
  }

  return (
    <form onSubmit={submit} className="spell-add">
      <Group gap="xs" align="flex-end">
        {entry.attack && (
          <NumberInput
            w={84}
            label={t("magic.bonus")}
            placeholder="+5"
            allowDecimal={false}
            min={-20}
            max={40}
            value={bonus}
            onChange={setBonus}
            aria-label={t("magic.bonusLabel")}
          />
        )}
        {entry.damage && (
          <TextInput
            w={120}
            label={t(healing ? "magic.heal" : "magic.damage")}
            maxLength={LIMITS.dice.exprLength}
            value={damage}
            onChange={(event) => setDamage(event.currentTarget.value)}
            aria-label={t(healing ? "magic.healLabel" : "magic.damageLabel")}
          />
        )}
        <Button type="submit" loading={busy} style={{ flex: "1 1 auto" }}>
          {t("spells.addTo", { name: ally.name })}
        </Button>
      </Group>
    </form>
  );
}
