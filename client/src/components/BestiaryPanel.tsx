import { ActionIcon, Badge, Button, Checkbox, Group, Modal, NumberInput, Paper, SegmentedControl, Stack, Text, Tooltip } from "@mantine/core";
import { IconBook2, IconPaw, IconPencil, IconRestore, IconTrash } from "@tabler/icons-react";
import { LIMITS, MOB_COLORS, type GridPos, type MobTemplate, type SavedAttack } from "@rpg/shared";
import { useEffect, useState } from "react";
import { create } from "zustand";
import { act } from "../actions";
import { placeNewAt } from "../commands";
import { confirmAction } from "../confirm";
import { unplacedMobs } from "../combatants";
import { fmtMod } from "../format";
import { t, useLang, useT } from "../i18n";
import { toast } from "../notify";
import { setPlacing, useApp } from "../store";
import { PlaceMobs } from "./PlaceMobs";
import { Abbr } from "./Abbr";
import { CombatantAvatar } from "./CombatantAvatar";
import { CombatantForm } from "./CombatantForm";
import { EmptyState } from "./EmptyState";
import { openGmPanel, showPanelHome } from "./gmMode";
import { flashPanel, Panel } from "./Panel";
import { SheetFileMenu } from "./SheetFileMenu";
import { CatalogTab } from "./CatalogTab";
import { downloadMonsters } from "../sheetFiles";

type Mode = { kind: "none" } | { kind: "newTemplate" } | { kind: "newMob" } | { kind: "edit"; id: string };

/** Criatura (B-72) ou catálogo (B-101) que a busca Ctrl+K pediu para mostrar. O painel atende quando a lista já está desenhada e limpa. */
interface Wanted {
  templateId: string | null;
  /** Abrir na aba do catálogo; com `monsterId`, já no monstro. */
  catalog: boolean;
  monsterId: string | null;
}
const NOTHING_WANTED: Wanted = { templateId: null, catalog: false, monsterId: null };
const useWanted = create<Wanted>(() => NOTHING_WANTED);

/** Abre o bestiário na criatura: a aba dos modelos do mestre, com a linha dela à vista e piscando. */
export function openBestiaryAt(templateId: string) {
  useWanted.setState({ ...NOTHING_WANTED, templateId });
  showPanelHome("bestiary");
}

/** Abre o bestiário na aba do catálogo; com o id, já no monstro. */
export function openMonsterCatalog(monsterId: string | null = null) {
  useWanted.setState({ templateId: null, catalog: true, monsterId });
  // Com um monstro, a rolagem até a linha dele basta: a do painel, logo depois, a levaria de volta ao topo.
  if (monsterId) showPanelHome("bestiary");
  else openGmPanel("bestiary");
}

function showMonster(id: string) {
  useWanted.setState(NOTHING_WANTED);
  flashPanel("bestiary", id);
}

/** Mestre: modelos de mob da sessão e criação de mobs na batalha. */
export function BestiaryPanel({ templates }: { templates: MobTemplate[] }) {
  const t = useT();
  const [mode, setMode] = useState<Mode>({ kind: "none" });
  const [tab, setTab] = useState<BestiaryTab>(templates.length === 0 ? "catalog" : "mine");
  const { templateId: wantedId, catalog: wantsCatalog, monsterId } = useWanted();
  useEffect(() => {
    if (!wantedId) return;
    // No catálogo, as linhas do mestre só existem depois da troca de aba: o efeito roda de novo com ela.
    if (tab !== "mine") return setTab("mine");
    useWanted.setState(NOTHING_WANTED);
    flashPanel("bestiary", wantedId);
  }, [wantedId, tab]);
  useEffect(() => {
    if (!wantsCatalog) return;
    setTab("catalog");
    // Com um monstro, quem dá o pedido por atendido é a lista, quando a linha dele existe.
    if (!monsterId) useWanted.setState(NOTHING_WANTED);
  }, [wantsCatalog, monsterId]);
  return (
    <Panel
      title={t("bestiary.title")}
      anchor="bestiary"
      aside={tab === "mine" && mode.kind === "none" && <BestiaryActions setMode={setMode} templates={templates} />}
    >
      <Unplaced />
      <TabSwitch tab={tab} setTab={setTab} count={templates.length} />
      {tab === "mine" ? (
        <BestiaryBody templates={templates} mode={mode} setMode={setMode} />
      ) : (
        <CatalogTab templates={templates} wantedId={monsterId} onShown={showMonster} />
      )}
    </Panel>
  );
}

/** Os que entraram na luta e ficaram fora do mapa: em *Preparar*, a lista *Mobs* não está à vista. */
function Unplaced() {
  const mobs = useApp(({ state }) => state?.battle.mobs);
  return <PlaceMobs mobs={unplacedMobs(mobs ?? [])} />;
}

/** Abas do bestiário (Passo 12): os modelos do mestre e o catálogo embutido. */
type BestiaryTab = "mine" | "catalog";

function TabSwitch({ tab, setTab, count }: { tab: BestiaryTab; setTab: (t: BestiaryTab) => void; count: number }) {
  const t = useT();
  return (
    <SegmentedControl
      fullWidth
      size="xs"
      value={tab}
      onChange={(v) => setTab(v as BestiaryTab)}
      data={[
        { value: "mine", label: t("catalog.mine", { n: count }) },
        { value: "catalog", label: t("catalog.tab") },
      ]}
      aria-label={t("bestiary.title")}
    />
  );
}

/**
 * Bestiário numa janela, aberto do painel *Mobs* (o painel fica na aba Mesa, longe do combate) ou do *Pôr mob aqui*
 * do menu do chão: com `dropAt`, quem entra já vai para essa casa e em volta dela.
 */
export function BestiaryModal({
  templates,
  opened,
  onClose,
  dropAt,
}: {
  templates: MobTemplate[];
  opened: boolean;
  onClose: () => void;
  dropAt?: GridPos | null;
}) {
  const t = useT();
  const [mode, setMode] = useState<Mode>({ kind: "none" });
  const [tab, setTab] = useState<BestiaryTab>(templates.length === 0 ? "catalog" : "mine");
  const close = () => {
    setMode({ kind: "none" });
    onClose();
  };
  /** Quem entrou vai para a casa escolhida; sem ela, `later` diz o que acontece com os novos. */
  const enter = (later: (ids: string[], hidden?: boolean) => void) => (ids: string[], hidden?: boolean) => {
    if (ids.length > 0) (dropAt ? (arrived: string[]) => placeNewAt(arrived, dropAt) : later)(ids, hidden);
    close();
  };
  return (
    <Modal opened={opened} onClose={close} title={t("bestiary.title")} size="md">
      <Stack gap="sm">
        <TabSwitch tab={tab} setTab={setTab} count={templates.length} />
        {tab === "mine" && mode.kind === "none" && (
          <Group justify="flex-end">
            <BestiaryActions setMode={setMode} templates={templates} />
          </Group>
        )}
        {tab === "mine" ? (
          <BestiaryBody templates={templates} mode={mode} setMode={setMode} onAdded={enter(announceAdded)} />
        ) : (
          <CatalogTab templates={templates} onAdded={enter((ids) => setPlacing({ ids }))} />
        )}
      </Stack>
    </Modal>
  );
}

function BestiaryActions({ setMode, templates }: { setMode: (m: Mode) => void; templates: MobTemplate[] }) {
  const t = useT();
  return (
    <Group gap="xs">
      <SheetFileMenu
        importLabel={t("sheetFile.menuImportMonsters")}
        download={{
          label: t("sheetFile.downloadBestiary"),
          disabled: templates.length === 0,
          run: () => void downloadMonsters(templates, t("sheetFile.bestiaryName")),
        }}
      />
      <Tooltip label={t("bestiary.singleTip")}>
        <Button variant="default" onClick={() => setMode({ kind: "newMob" })}>
          {t("bestiary.single")}
        </Button>
      </Tooltip>
      <Tooltip label={t("bestiary.templateTip")}>
        <Button variant="default" onClick={() => setMode({ kind: "newTemplate" })}>
          {t("bestiary.template")}
        </Button>
      </Tooltip>
    </Group>
  );
}

/**
 * Formulários e templates do bestiário. `onAdded`: chamado quando mobs ou NPCs entram na batalha
 * (a janela fecha para o mestre ver os novos na lista e arrastá-los ao mapa).
 */
function BestiaryBody({
  templates,
  mode,
  setMode,
  onAdded,
}: {
  templates: MobTemplate[];
  mode: Mode;
  setMode: (m: Mode) => void;
  onAdded?: (ids: string[], hidden?: boolean) => void;
}) {
  const t = useT();
  const close = () => setMode({ kind: "none" });

  return (
    <>
      {mode.kind === "newTemplate" && (
        <CombatantForm
          palette={MOB_COLORS}
          submitLabel={t("bestiary.createTemplate")}
          withNotes
          withPhases
          withAttacks
          onCancel={close}
          onSubmit={async (v) => {
            const ok = (await act("template:upsert", v)).ok;
            if (ok) close();
            return ok;
          }}
        />
      )}

      {mode.kind === "newMob" && (
        <CombatantForm
          palette={MOB_COLORS}
          submitLabel={t("bestiary.addToBattle")}
          withHidden
          withNotes
          withPhases
          withAttacks
          onCancel={close}
          onSubmit={async (v) => {
            const res = await act("mob:add", v);
            if (res.ok) {
              close();
              onAdded?.(res.ids ?? [], v.hidden);
            }
            return res.ok;
          }}
        />
      )}

      {templates.length === 0 && mode.kind === "none" && <EmptyState icon={IconBook2} title={t("empty.bestiary")} text={t("bestiary.empty")} />}

      {templates.map((tpl) =>
        mode.kind === "edit" && mode.id === tpl.id ? (
          <CombatantForm
            key={tpl.id}
            initial={tpl}
            palette={MOB_COLORS}
            submitLabel={t("common.save")}
            withNotes
            withPhases
            withAttacks
            onCancel={close}
            onSubmit={async (v) => {
              const ok = (await act("template:upsert", { ...v, id: tpl.id })).ok;
              if (ok) close();
              return ok;
            }}
          />
        ) : (
          <TemplateRow key={tpl.id} t={tpl} onEdit={() => setMode({ kind: "edit", id: tpl.id })} onAdded={onAdded} />
        ),
      )}
    </>
  );
}

/** Em *Preparar* a lista *Mobs* não aparece: diz para onde foram e oferece pôr no mapa (B-84). */
function announceAdded(ids: string[], hidden = false) {
  toast(
    {
      kind: "success",
      text: t(hidden ? "bestiary.addedHidden" : "bestiary.added", { n: ids.length }),
      action: { label: t("selected.onMap"), onward: true, run: () => setPlacing({ ids }) },
    },
    12_000,
  );
}

/** "Cimitarra +4 (1d6+2)": o ataque no cartão da criatura (B-84). */
const attackText = ({ name, bonus, damage }: SavedAttack) => [name, bonus !== undefined && fmtMod(bonus), damage && `(${damage})`].filter(Boolean).join(" ");

function TemplateRow({ t: tpl, onEdit, onAdded }: { t: MobTemplate; onEdit: () => void; onAdded?: (ids: string[], hidden?: boolean) => void }) {
  const t = useT();
  const [qty, setQty] = useState<string | number>(1);
  const [hidden, setHidden] = useState(false);

  async function remove() {
    const ok = await confirmAction({
      title: t("bestiary.deleteTitle", { name: tpl.name }),
      message: t("bestiary.deleteMessage"),
      confirmLabel: t("common.delete"),
      danger: true,
    });
    if (ok) void act("template:remove", { id: tpl.id });
  }

  /** Volta vida, CA, atributos e ataques aos do catálogo; nome, cor e imagem ficam (Passo 12). */
  async function restore() {
    const ok = await confirmAction({
      title: t("catalog.restoreTitle", { name: tpl.name }),
      message: t("catalog.restoreMessage"),
      confirmLabel: t("catalog.restore"),
    });
    if (ok) void act("template:restore", { id: tpl.id, lang: useLang.getState().lang });
  }

  return (
    <Paper p="xs" bg="dark.7" data-row={tpl.id}>
      <Stack gap="xs">
        <Group gap="sm" wrap="nowrap">
          <CombatantAvatar c={{ ...tpl, type: "mob" }} size={28} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <Text size="sm" truncate title={tpl.notes ? `${tpl.name} — ${tpl.notes}` : tpl.name}>
              {tpl.animal && <IconPaw size={14} style={{ verticalAlign: -2, marginRight: 4 }} aria-label={t("kind.animal")} />}
              {tpl.name}
              {tpl.source && (
                <Tooltip label={t("catalog.sourceTip")}>
                  <Badge size="xs" variant="outline" color="bronze" ml={6} style={{ verticalAlign: 1 }}>
                    SRD
                  </Badge>
                </Tooltip>
              )}
            </Text>
            <Text size="xs" c="dimmed">
              {t("bestiary.hp", { n: tpl.hpMax })}
              {tpl.ac !== undefined && (
                <>
                  {" · "}
                  <Abbr title={t("bestiary.acTitle")}>{t("bestiary.ac")}</Abbr> {tpl.ac}
                </>
              )}
              {" · "}
              <Abbr title={t("selected.initTip")}>{t("selected.init")}</Abbr> {fmtMod(tpl.dexMod)}
              {tpl.phases && tpl.phases.length > 0 && ` · ${t("bestiary.phases", { n: tpl.phases.length + 1 })}`}
            </Text>
            {tpl.attacks && tpl.attacks.length > 0 && (
              <Text size="xs" c="dimmed" truncate title={tpl.attacks.map(attackText).join(" · ")}>
                {t("bestiary.attack")}: {tpl.attacks.map(attackText).join(" · ")}
              </Text>
            )}
          </div>
          {tpl.source && (
            <Tooltip label={t("catalog.restoreTip")}>
              <ActionIcon size="sm" onClick={() => void restore()} aria-label={t("catalog.restore")}>
                <IconRestore size={16} />
              </ActionIcon>
            </Tooltip>
          )}
          <Tooltip label={t("bestiary.edit")}>
            <ActionIcon size="sm" onClick={onEdit} aria-label={t("bestiary.editOf", { name: tpl.name })}>
              <IconPencil size={16} />
            </ActionIcon>
          </Tooltip>
          <Tooltip label={t("bestiary.delete")}>
            <ActionIcon size="sm" onClick={() => void remove()} aria-label={t("bestiary.deleteOf", { name: tpl.name })}>
              <IconTrash size={16} />
            </ActionIcon>
          </Tooltip>
        </Group>
        <Group
          component="form"
          gap="xs"
          wrap="wrap"
          onSubmit={(e) => {
            e.preventDefault();
            void act("mob:addFromTemplate", { templateId: tpl.id, qty: Number(qty) || 1, hidden }).then(
              (res) => res.ok && (onAdded ?? announceAdded)(res.ids ?? [], hidden),
            );
          }}
        >
          <Tooltip label={t("summon.qty")}>
            <NumberInput
              w={64}
              min={LIMITS.qty.min}
              max={LIMITS.qty.max}
              allowDecimal={false}
              allowNegative={false}
              clampBehavior="strict"
              value={qty}
              onChange={setQty}
              aria-label={t("summon.qty")}
            />
          </Tooltip>
          <Tooltip label={t("bestiary.addMobsTip")}>
            <Button type="submit" style={{ flex: "1 1 auto" }}>
              {t("bestiary.addMobs")}
            </Button>
          </Tooltip>
          <Tooltip label={t("bestiary.addNpcTip")}>
            <Button
              variant="default"
              style={{ flex: "1 1 auto" }}
              onClick={() => void act("npc:addFromTemplate", { templateId: tpl.id, hidden }).then((res) => res.ok && onAdded?.(res.ids ?? [], hidden))}
            >
              {t("npcs.add")}
            </Button>
          </Tooltip>
        </Group>
        <Tooltip label={t("bestiary.hiddenTip")}>
          <Checkbox size="xs" label={t("bestiary.hidden")} checked={hidden} onChange={(e) => setHidden(e.currentTarget.checked)} w="fit-content" />
        </Tooltip>
      </Stack>
    </Paper>
  );
}
