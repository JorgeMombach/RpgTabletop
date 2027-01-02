import { ActionIcon, Badge, Button, Checkbox, Divider, Group, Menu, NumberInput, Stack, Text, Tooltip, UnstyledButton, VisuallyHidden } from "@mantine/core";
import {
  IconBrush,
  IconCaretRightFilled,
  IconChevronDown,
  IconChevronUp,
  IconClockPause,
  IconDots,
  IconFlagOff,
  IconPlayerTrackNext,
  IconPlayerTrackPrev,
  IconSwords,
  IconTrash,
} from "@tabler/icons-react";
import { LIMITS, groupName, groupRange, type ClientState, type CombatantView } from "@rpg/shared";
import { useState, type FormEvent, type ReactNode } from "react";
import { act } from "../actions";
import { useT } from "../i18n";
import { confirmEndCombat, confirmRerollAll, removeFallen } from "../commands";
import { isPlaced, unplacedMobs } from "../combatants";
import { allCombatants, fmtCondition, isDown } from "../format";
import { openSheet, select, useApp, useInitHeld } from "../store";
import { aimFromList } from "../map/storeys/storeyActions";
import { openClearBattle } from "./ClearBattleDialog";
import { CombatantAvatar } from "./CombatantAvatar";
import { PlaceMobs } from "./PlaceMobs";
import { DieIcon } from "./DieIcon";
import { HpBar } from "./HpBar";
import { Panel } from "./Panel";
import { EmptyState } from "./EmptyState";
import { StoreyTag } from "./StoreyTag";
import { TurnClock } from "./TurnClock";
import { TurnControls, delayTargets } from "./TurnControls";
import { HazardWarnings } from "./HazardWarnings";

/** `inDrawer` = gaveta do mapa aberto: cada linha mostra a vida, e a vez (passar, ações gastas) fica na barra de baixo. */
export function InitiativePanel({ state, inDrawer = false }: { state: ClientState; inDrawer?: boolean }) {
  const t = useT();
  const selectedId = useApp((s) => s.selectedId);
  const grouped = useApp((s) => s.initGrouped);
  const gm = state.self.role === "gm";
  const { combat } = state.battle;

  const all = allCombatants(state);
  const byId = new Map(all.map((c) => [c.id, c]));
  const order = combat.order.map((id) => byId.get(id)).filter((c): c is CombatantView => !!c);
  // Rolagem automática do mestre: só mobs no mapa e visíveis (E21). NPCs rolam um a um.
  const inField = state.battle.mobs.filter((m) => isPlaced(m) && !m.hidden && !isDown(m)).length;
  const fallen = state.battle.mobs.filter(isDown).length;
  const currentId = combat.active ? combat.order[combat.turnIndex] : null;
  const canEdit = (c: CombatantView) => gm || (c.type === "ally" && c.ownerId === state.self.id);
  // Oculto fica fora da iniciativa até ser revelado.
  const pending = all.filter((c) => c.initiative === null && !c.hidden && canEdit(c));
  const myTurn = !gm && currentId !== null && byId.get(currentId)?.ownerId === state.self.id;

  const rollAll = async () => {
    for (const c of pending) await act("init:roll", { id: c.id });
  };

  return (
    <Panel
      title={t("init.title")}
      anchor="initiative"
      highlighted={myTurn}
      aside={
        combat.active && (
          <Group gap={6} wrap="nowrap">
            <TurnClock />
            <Badge key={combat.round} className="round-flip" color="copper" variant="light" size="sm">
              {t("top.round", { round: combat.round })}
            </Badge>
          </Group>
        )
      }
    >
      {myTurn && (
        // Aviso, não botão: sem fundo cheio, para ninguém clicar nele.
        <Text className="your-turn" ff="heading" fw={700} fz={18} c="bronze.4" ta="center" role="status">
          {t("init.yourTurn")}
        </Text>
      )}

      {gm && !(inDrawer && combat.active) && (
        <Group gap="xs" wrap="wrap">
          {combat.active ? (
            <>
              <Button
                data-tour="combat-next"
                size="sm"
                style={{ flex: "1 1 120px" }}
                rightSection={<IconPlayerTrackNext size={16} />}
                onClick={() => act("combat:next", {})}
              >
                {t("init.next")}
              </Button>
              <CombatMenu state={state} />
            </>
          ) : (
            <>
              <Tooltip label={inField === 0 ? t("init.rollMobsNone") : t("init.rollMobsTip")}>
                <Button
                  variant="default"
                  disabled={inField === 0}
                  leftSection={<DieIcon faces={20} size={16} />}
                  onClick={() => act("init:rollMobs", { grouped })}
                >
                  {t("init.rollMobs")}
                </Button>
              </Tooltip>
              <Button
                // na gaveta, a principal é a da barra
                variant={inDrawer ? "default" : undefined}
                data-tour="combat-start"
                style={{ flex: "1 1 120px" }}
                disabled={order.length === 0}
                onClick={() => act("combat:start", {})}
              >
                {combat.round > 0 ? t("init.resume", { round: combat.round }) : t("init.start")}
              </Button>
            </>
          )}
        </Group>
      )}
      {!inDrawer && combat.active && currentId && byId.get(currentId) && canEdit(byId.get(currentId)!) && (
        <TurnControls state={state} current={byId.get(currentId)!} />
      )}
      {combat.active && <HazardWarnings state={state} />}
      {gm && <PlaceMobs mobs={unplacedMobs(state.battle.mobs)} />}
      {gm && fallen > 0 && (
        <Button variant="default" leftSection={<IconTrash size={14} />} onClick={() => void removeFallen()}>
          {t("mobs.clearFallen", { n: fallen })}
        </Button>
      )}
      {gm && !combat.active && inField > 0 && (
        <Checkbox checked={grouped} onChange={(e) => useApp.setState({ initGrouped: e.currentTarget.checked })} label={t("init.grouped")} />
      )}

      {order.length === 0 ? (
        <EmptyState icon={IconSwords} title={t("empty.init")} text={gm ? t("init.emptyGm") : t("init.emptyPlayer")} />
      ) : (
        <ol className="init-list">
          {groupsOf(order).map(({ start, members }) => {
            const row = (c: CombatantView, i: number, current: boolean) => (
              <InitRow
                key={c.id}
                c={c}
                index={i}
                last={i === order.length - 1}
                current={current}
                selected={c.id === selectedId}
                mine={c.ownerId === state.self.id}
                // Na ordem, todo mundo já tem valor: mudar ou rolar de novo é com o mestre (iniciativa se rola uma vez).
                editable={gm}
                gm={gm}
                vitals={inDrawer}
              />
            );
            if (members.length === 1) return row(members[0], start, members[0].id === currentId);
            return (
              <GroupRow
                key={members[0].id}
                members={members}
                current={members.some((c) => c.id === currentId)}
                selected={members.some((c) => c.id === selectedId)}
              >
                {members.map((c, k) => row(c, start + k, false))}
              </GroupRow>
            );
          })}
        </ol>
      )}

      {pending.length > 0 && (
        <>
          <Divider label={t("init.pending")} labelPosition="left" />
          <Stack gap={6}>
            {/* Personagem com invocações: um dado por criatura, sem clicar em cada uma (B-84). */}
            {!gm && pending.length > 1 && (
              <Button variant="default" leftSection={<DieIcon faces={20} size={16} />} onClick={() => void rollAll()}>
                {t("init.rollAll", { n: pending.length })}
              </Button>
            )}
            {pending.map((c) => (
              <PendingRow key={c.id} c={c} selected={c.id === selectedId} />
            ))}
          </Stack>
        </>
      )}

      {/* Em combate, fica nos três pontos, ao lado de *Encerrar o combate*. */}
      {gm && !combat.active && (
        <>
          <Divider />
          <Group justify="space-between" gap="xs" wrap="nowrap">
            <Text size="xs" c="dimmed">
              {t("top.clearFieldTip")}
            </Text>
            <Button variant="default" leftSection={<IconBrush size={14} />} onClick={openClearBattle} style={{ flex: "none" }}>
              {t("top.clearField")}
            </Button>
          </Group>
        </>
      )}
    </Panel>
  );
}

/** O que se usa de vez em quando no combate, ao lado do *Próximo turno*: um botão só, em vez de quatro iguais. */
export function CombatMenu({ state }: { state: ClientState }) {
  const t = useT();
  const later = delayTargets(state);
  return (
    <Menu position="bottom-end" withinPortal>
      <Menu.Target>
        <Tooltip label={t("init.more")}>
          <ActionIcon data-tour="combat-end" variant="default" size={36} aria-label={t("init.more")}>
            <IconDots size={18} />
          </ActionIcon>
        </Tooltip>
      </Menu.Target>
      <Menu.Dropdown>
        <Menu.Item leftSection={<IconPlayerTrackPrev size={14} />} onClick={() => act("combat:prev", {})}>
          {t("init.prev")}
        </Menu.Item>
        {later.length > 0 && (
          <Menu.Sub>
            <Menu.Sub.Target>
              <Menu.Sub.Item leftSection={<IconClockPause size={14} />}>{t("turn.delay")}</Menu.Sub.Item>
            </Menu.Sub.Target>
            <Menu.Sub.Dropdown mah={320} style={{ overflowY: "auto" }}>
              <Menu.Label>{t("turn.delayLabel")}</Menu.Label>
              {later.map((c) => (
                <Menu.Item key={c.id} onClick={() => act("combat:delay", { afterId: c.id })}>
                  {c.name}
                </Menu.Item>
              ))}
            </Menu.Sub.Dropdown>
          </Menu.Sub>
        )}
        <Menu.Item leftSection={<DieIcon faces={20} size={16} />} title={t("init.rerollTip")} onClick={() => void confirmRerollAll()}>
          {t("init.reroll")}
        </Menu.Item>
        <Menu.Divider />
        <Menu.Item color="red" leftSection={<IconFlagOff size={14} />} onClick={() => void confirmEndCombat()}>
          {t("init.endFull")}
        </Menu.Item>
        <Menu.Item color="red" leftSection={<IconBrush size={14} />} title={t("top.clearFieldTip")} onClick={openClearBattle}>
          {t("top.clearField")}
        </Menu.Item>
      </Menu.Dropdown>
    </Menu>
  );
}

/** Ordem em blocos: cada combatente sozinho ou um grupo de mobs iguais lado a lado (agem juntos). */
export function groupsOf(order: CombatantView[]): { start: number; members: CombatantView[] }[] {
  const ids = order.map((c) => c.id);
  const byId = new Map(order.map((c) => [c.id, c]));
  const out: { start: number; members: CombatantView[] }[] = [];
  for (let i = 0; i < order.length;) {
    const end = groupRange(ids, i, (id) => byId.get(id))[1];
    out.push({ start: i, members: order.slice(i, end) });
    i = end;
  }
  return out;
}

/** Grupo de mobs iguais numa linha só ("Goblin 1–6"); abre para ver e editar cada um. */
function GroupRow({ members, current, selected, children }: { members: CombatantView[]; current: boolean; selected: boolean; children: ReactNode }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const head = members[0];
  const name = groupName(members.map((c) => c.name));
  const down = members.every(isDown);
  // Dados ainda rolando: o número espera.
  const held = useInitHeld();
  const rolling = members.some((c) => held.has(c.id));

  return (
    <li
      className={`init-row ${current ? "current" : ""} ${selected ? "selected" : ""} ${down ? "down" : ""}`}
      onClick={() => !aimFromList(members) && select(head.id)}
      onDoubleClick={() => openSheet(head.id)}
    >
      <Group gap={4} wrap="nowrap">
        <CombatantAvatar c={head} size={28} />
        {current && <IconCaretRightFilled size={14} color="var(--mantine-color-bronze-4)" style={{ flex: "none" }} aria-label={t("init.onTurn")} />}
        <Text size="sm" fw={current ? 600 : 400} truncate title={members.map((c) => c.name).join(", ")} style={{ flex: 1, minWidth: 0 }}>
          {name}
        </Text>
        <Tooltip label={t("init.groupTip", { n: members.length })}>
          <span className="init-value">
            <InitDie value={head.initHidden ? "—" : (head.initiative ?? "")} rolling={rolling} />
          </span>
        </Tooltip>
        <Tooltip label={open ? t("init.groupClose") : t("init.groupOpen")}>
          <ActionIcon
            size={24}
            aria-label={open ? t("init.groupClose") : t("init.groupOpen")}
            aria-expanded={open}
            onClick={(e) => {
              e.stopPropagation();
              setOpen(!open);
            }}
          >
            {open ? <IconChevronUp size={14} /> : <IconChevronDown size={14} />}
          </ActionIcon>
        </Tooltip>
      </Group>
      {/* Fechado, diz o andar de quem o clique na trilha procura; aberto, cada um diz o seu. */}
      {!open && <StoreyTag c={members.find((member) => member.pos) ?? head} indent={26} />}
      {open && <ol className="init-list init-sub">{children}</ol>}
    </li>
  );
}

/** O valor da iniciativa dentro de um d20; enquanto o dado rola, ele gira sem número. */
function InitDie({ value, rolling }: { value: string | number; rolling: boolean }) {
  const t = useT();
  if (rolling)
    return (
      <span className="init-held" role="img" aria-label={t("init.rolling")}>
        <DieIcon faces={20} size={32} />
      </span>
    );
  return (
    <>
      <DieIcon faces={20} size={32} value={value} />
      <VisuallyHidden>{value}</VisuallyHidden>
    </>
  );
}

function InitRow(props: {
  c: CombatantView;
  index: number;
  last: boolean;
  current: boolean;
  selected: boolean;
  mine: boolean;
  editable: boolean;
  gm: boolean;
  vitals: boolean;
}) {
  const { c, index, last, current, selected, mine, editable, gm, vitals } = props;
  const t = useT();
  const [editing, setEditing] = useState<string | number | null>(null);
  const down = isDown(c);
  const rolling = useInitHeld().has(c.id);

  function commit(e?: FormEvent) {
    e?.preventDefault();
    if (editing !== null && String(editing).trim() !== "") void act("init:set", { id: c.id, value: Number(editing) });
    setEditing(null);
  }

  const stop = (fn: () => void) => (e: { stopPropagation: () => void }) => {
    e.stopPropagation();
    fn();
  };

  return (
    <li
      className={`init-row hover-row ${current ? "current" : ""} ${selected ? "selected" : ""} ${down ? "down" : ""}`}
      onClick={stop(() => !aimFromList([c]) && select(c.id))}
      onDoubleClick={stop(() => openSheet(c.id))}
    >
      <Group gap={4} wrap="nowrap">
        <CombatantAvatar c={c} size={28} />
        {current && <IconCaretRightFilled size={14} color="var(--mantine-color-bronze-4)" style={{ flex: "none" }} aria-label={t("init.onTurn")} />}
        <Text size="sm" fw={current ? 600 : 400} truncate title={c.name} style={{ flex: 1, minWidth: 0 }}>
          {c.name}
          {mine && (
            <Text span size="xs" c="dimmed">
              {" "}
              {t("common.yours")}
            </Text>
          )}
        </Text>

        {editing !== null ? (
          <form onSubmit={commit} onClick={(e) => e.stopPropagation()}>
            <NumberInput
              w={56}
              autoFocus
              value={editing}
              min={LIMITS.initiative.min}
              max={LIMITS.initiative.max}
              allowDecimal={false}
              onChange={setEditing}
              onBlur={() => commit()}
              onKeyDown={(e) => e.key === "Escape" && setEditing(null)}
              aria-label={t("init.of", { name: c.name })}
            />
          </form>
        ) : (
          <Tooltip
            label={
              c.initHidden
                ? t("init.hiddenTip")
                : (c.initRoll !== null ? `d20: ${c.initRoll}` : t("init.typed")) + (editable ? ` · ${t("init.clickEdit")}` : "")
            }
          >
            <UnstyledButton className="init-value" disabled={!editable} onClick={stop(() => setEditing(c.initiative ?? ""))}>
              <InitDie value={c.initHidden ? "—" : (c.initiative ?? "")} rolling={rolling} />
            </UnstyledButton>
          </Tooltip>
        )}

        {/* Rolar de novo e mudar a ordem: um botão só, com o mouse em cima ou a linha escolhida (B-32, B-106). */}
        {gm && editable && (
          <span className="row-actions" onClick={(e) => e.stopPropagation()} onDoubleClick={(e) => e.stopPropagation()}>
            <Menu position="bottom-end" withinPortal>
              <Menu.Target>
                <ActionIcon size={24} aria-label={t("init.moreOf", { name: c.name })}>
                  <IconDots size={16} />
                </ActionIcon>
              </Menu.Target>
              <Menu.Dropdown>
                <Menu.Item leftSection={<DieIcon faces={20} size={16} />} title={t("init.rollAgainTip")} onClick={() => void act("init:roll", { id: c.id })}>
                  {t("init.rollAgain")}
                </Menu.Item>
                <Menu.Item
                  leftSection={<IconChevronUp size={14} />}
                  disabled={index === 0}
                  onClick={() => void act("init:move", { id: c.id, toIndex: index - 1 })}
                >
                  {t("init.upTip")}
                </Menu.Item>
                <Menu.Item leftSection={<IconChevronDown size={14} />} disabled={last} onClick={() => void act("init:move", { id: c.id, toIndex: index + 1 })}>
                  {t("init.downTip")}
                </Menu.Item>
              </Menu.Dropdown>
            </Menu>
          </span>
        )}
      </Group>
      <StoreyTag c={c} indent={34} />
      {vitals && c.hp !== undefined && c.hpMax !== undefined && (
        <Group gap={8} wrap="nowrap" pl={34} mt={2}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <HpBar hp={c.hp} hpMax={c.hpMax} tempHp={c.tempHp} boss={c.boss} />
          </div>
          <Text size="xs" c={down ? "red.4" : "dimmed"} ta="right" miw={42} style={{ flex: "none" }}>
            {c.hp}/{c.hpMax}
          </Text>
        </Group>
      )}
      {c.conditions.length > 0 && (
        <Text size="xs" c="bronze.4" truncate pl={34} title={c.conditions.map(fmtCondition).join(", ")}>
          {c.conditions.map(fmtCondition).join(" · ")}
        </Text>
      )}
    </li>
  );
}

function PendingRow({ c, selected }: { c: CombatantView; selected: boolean }) {
  const t = useT();
  const [value, setValue] = useState<string | number>("");

  return (
    <Group
      component="form"
      className={`init-pending ${selected ? "selected" : ""}`}
      gap="xs"
      wrap="nowrap"
      onSubmit={(e) => {
        e.preventDefault();
        if (String(value).trim()) void act("init:set", { id: c.id, value: Number(value) }).then((r) => r.ok && setValue(""));
      }}
    >
      {/* Como nas outras listas: clicar escolhe, dois cliques abrem a ficha (B-104). */}
      <UnstyledButton
        className="init-pending-name"
        aria-pressed={selected}
        onClick={() => !aimFromList([c]) && select(c.id)}
        onDoubleClick={() => openSheet(c.id)}
      >
        <CombatantAvatar c={c} size={22} />
        <Text span size="sm" truncate title={c.name}>
          {c.name}
        </Text>
      </UnstyledButton>
      <Tooltip label={t("init.physicalTip")}>
        <NumberInput
          w={60}
          placeholder={t("init.value")}
          value={value}
          min={LIMITS.initiative.min}
          max={LIMITS.initiative.max}
          allowDecimal={false}
          onChange={setValue}
          aria-label={t("init.of", { name: c.name })}
        />
      </Tooltip>
      <Tooltip label={t("init.rollTip")}>
        <ActionIcon variant="default" size="md" aria-label={t("init.rollOf", { name: c.name })} onClick={() => act("init:roll", { id: c.id })}>
          <DieIcon faces={20} size={18} />
        </ActionIcon>
      </Tooltip>
    </Group>
  );
}
