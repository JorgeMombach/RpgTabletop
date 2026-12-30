import { ActionIcon, Button, Group, Kbd, NumberInput, Portal, SimpleGrid, Text, Tooltip, UnstyledButton } from "@mantine/core";
import {
  IconArrowBarToDown,
  IconArrowBigUpLine,
  IconArrowDown,
  IconArrowDownLeft,
  IconArrowDownRight,
  IconArrowLeft,
  IconArrowRight,
  IconArrowUp,
  IconArrowUpLeft,
  IconArrowUpRight,
  IconArrowsUp,
  IconX,
  IconChevronRight,
  IconDroplet,
  IconEye,
  IconEyeOff,
  IconFlame,
  IconHeartPlus,
  IconId,
  IconSparkles,
  IconTrash,
} from "@tabler/icons-react";
import { LIMITS, type ClientState, type CombatantView } from "@rpg/shared";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { act } from "../actions";
import { removeCombatant } from "../commands";
import { CombatantAvatar } from "../components/CombatantAvatar";
import { ConditionMedals, type MedalState } from "../components/ConditionMedals";
import { HpBar } from "../components/HpBar";
import { allCombatants, turnLocked } from "../format";
import { useT } from "../i18n";
import { select } from "../store";
import { tourSignal } from "../tour/runTrail";
import { WAY_ICON, WAY_LABEL } from "./stair/wayLabel";
import { climbStair } from "./storeys/storeyActions";
import { waysFrom } from "./storeys/storeyList";
import { StoreySubmenu } from "./storeys/StoreySubmenu";

/** Atalho que abriu o menu (L8): D = dano, C = cura (o Enter aplica esse), K = já com as condições. */
export type MenuFocus = "damage" | "heal" | "conditions" | "storeys";

/** Margem até a borda da janela ao encaixar o menu. */
const EDGE = 8;

/**
 * Menu de contexto do token (L8): botão direito no mapa, ou tocar e segurar no celular. Vida rápida (Enter =
 * dano, Shift+Enter = cura), condições em medalhões, ver no painel, tocha, esconder (mestre), tirar do mapa e
 * remover. As mesmas ações do painel Selecionado, com as mesmas permissões (o servidor confere de novo).
 */
export function TokenMenu({
  state,
  id,
  x,
  y,
  focus,
  onClose,
}: {
  state: ClientState;
  id: string;
  x: number;
  y: number;
  focus?: MenuFocus;
  onClose: () => void;
}) {
  const t = useT();
  const ref = useRef<HTMLDivElement>(null);
  const condRef = useRef<HTMLButtonElement>(null);
  const poseRef = useRef<HTMLButtonElement>(null);
  const { pos, attach } = useMenuFrame(ref, x, y, onClose);
  // Submenu aberto ao lado: condições ou altura e direção (Passo 10). Passar por outro item fecha.
  const [sub, setSub] = useState<"conditions" | "pose" | "storeys" | null>(focus === "conditions" || focus === "storeys" ? focus : null);
  const condOpen = sub === "conditions";
  const setCondOpen = (open: boolean) => setSub(open ? "conditions" : null);
  const c = allCombatants(state).find((o) => o.id === id);

  // Saiu do jogo (removido por alguém): o menu some.
  useEffect(() => {
    if (!c) onClose();
  }, [c, onClose]);
  // Tutorial (B-34): o passo "abra o menu do token" avança.
  useEffect(() => tourSignal("tokenMenu"), []);
  if (!c) return null;

  const gm = state.self.role === "gm";
  const canEdit = gm || (c.type === "ally" && c.ownerId === state.self.id);
  const moveLocked = turnLocked(state, "moveOnTurn");
  const knownHp = c.hp !== undefined && c.hpMax !== undefined;

  const run = (fn: () => unknown) => () => {
    fn();
    onClose();
  };

  return (
    <Portal>
      <div
        ref={attach}
        className="token-menu"
        data-tour="token-menu"
        role="menu"
        aria-label={t("menu.label", { name: c.name })}
        style={pos}
        onContextMenu={(e) => e.preventDefault()}
      >
        <Group gap={8} wrap="nowrap" className="token-menu-head">
          <CombatantAvatar c={c} size={28} />
          <div style={{ minWidth: 0, flex: 1 }}>
            <Text size="sm" fw={700} truncate title={c.name}>
              {c.name}
            </Text>
            {knownHp && (
              <>
                <Text size="xs" c="dimmed">
                  {c.hp}/{c.hpMax}
                  {c.tempHp ? ` + ${c.tempHp}` : ""}
                </Text>
                <HpBar hp={c.hp!} hpMax={c.hpMax!} tempHp={c.tempHp} boss={c.boss} />
              </>
            )}
          </div>
        </Group>

        {canEdit && <MenuHpRow focus={focus} onApply={(delta) => void act("hp:change", { id: c.id, delta })} />}

        {canEdit && knownHp && c.hp! <= 0 && (
          <MenuItem
            icon={<IconArrowBigUpLine size={16} />}
            onClick={run(() => act("hp:change", { id: c.id, delta: 1 }))}
            onMouseEnter={() => setCondOpen(false)}
          >
            {t("hp.raise")}
          </MenuItem>
        )}
        {canEdit && (
          <MenuItem
            ref={condRef}
            icon={<IconSparkles size={16} />}
            kbd="K"
            open={condOpen}
            onClick={() => setCondOpen(true)}
            onMouseEnter={() => setCondOpen(true)}
            right={
              <>
                {c.conditions.length > 0 && <span className="token-menu-count">{c.conditions.length}</span>}
                <IconChevronRight size={14} color="var(--mantine-color-dark-3)" />
              </>
            }
          >
            {t("menu.conditions")}
          </MenuItem>
        )}
        {canEdit && c.pos && (
          <MenuItem
            ref={poseRef}
            icon={<IconArrowsUp size={16} />}
            open={sub === "pose"}
            onClick={() => setSub("pose")}
            onMouseEnter={() => setSub("pose")}
            right={
              <>
                {!!c.elevation && (
                  <span className="token-menu-count">
                    {c.elevation > 0 ? "↑" : "↓"}
                    {Math.abs(c.elevation)}
                  </span>
                )}
                <IconChevronRight size={14} color="var(--mantine-color-dark-3)" />
              </>
            }
          >
            {t("pose.menu")}
          </MenuItem>
        )}
        <MenuItem icon={<IconId size={16} />} onClick={run(() => select(c.id))} onMouseEnter={() => setCondOpen(false)}>
          {t("menu.view")}
        </MenuItem>
        {canEdit && (
          <>
            <MenuItem
              icon={<IconFlame size={16} />}
              kbd="T"
              onClick={run(() => act("torch:set", { id: c.id, lit: !c.torch }))}
              onMouseEnter={() => setCondOpen(false)}
            >
              {c.torch ? t("torch.off") : t("menu.torchOn")}
            </MenuItem>
            {gm && c.type !== "ally" && (
              <MenuItem
                icon={c.hidden ? <IconEye size={16} /> : <IconEyeOff size={16} />}
                kbd="H"
                onClick={run(() => act("combatant:setHidden", { id: c.id, hidden: !c.hidden }))}
                onMouseEnter={() => setCondOpen(false)}
              >
                {c.hidden ? t("selected.reveal") : t("menu.hide")}
              </MenuItem>
            )}
            {waysFrom(state, c).map(({ id: stairId, up, name }) => {
              const Icon = WAY_ICON[up ? "up" : "down"];
              return (
                <Tooltip key={stairId} label={t("rules.moveLocked")} disabled={!moveLocked} position="right">
                  <MenuItem
                    icon={<Icon size={16} />}
                    disabled={moveLocked}
                    onClick={run(() => !moveLocked && climbStair(stairId, c.id))}
                    onMouseEnter={() => setCondOpen(false)}
                  >
                    {t(WAY_LABEL[up ? "up" : "down"], { storey: name })}
                  </MenuItem>
                </Tooltip>
              );
            })}
            {gm && <StoreySubmenu state={state} ids={[c.id]} menu={ref} open={sub === "storeys"} onOpen={() => setSub("storeys")} onClose={onClose} />}
            {c.pos && (
              <Tooltip label={t("rules.moveLocked")} disabled={!moveLocked} position="right">
                <MenuItem
                  icon={<IconArrowBarToDown size={16} />}
                  disabled={moveLocked}
                  onClick={run(() => !moveLocked && act("token:move", { id: c.id, pos: null }))}
                  onMouseEnter={() => setCondOpen(false)}
                >
                  {t("selected.offMap")}
                </MenuItem>
              </Tooltip>
            )}
            {(gm || c.type === "ally") && (
              <>
                <div className="token-menu-sep" />
                <MenuItem danger icon={<IconTrash size={16} />} kbd="Del" onClick={run(() => void removeCombatant(c))} onMouseEnter={() => setCondOpen(false)}>
                  {t("common.remove")}
                  {c.type === "ally" ? "…" : ""}
                </MenuItem>
              </>
            )}
          </>
        )}
      </div>
      {condOpen && canEdit && (
        <ConditionGrid
          menu={ref}
          anchor={condRef}
          stateOf={(name) => (c.conditions.some((condition) => condition.name === name) ? "all" : "none")}
          onToggle={(name) => {
            const on = c.conditions.find((condition) => condition.name === name);
            if (on) void act("condition:remove", { id: c.id, conditionId: on.id });
            else void act("condition:add", { id: c.id, name, rounds: null });
          }}
          onOther={async (name, rounds) => (await act("condition:add", { id: c.id, name, rounds })).ok}
        />
      )}
      {sub === "pose" && canEdit && <PosePanel c={c} menu={ref} anchor={poseRef} />}
    </Portal>
  );
}

/**
 * Posição do menu flutuante no ponteiro, encaixada na janela (se não couber à direita ou embaixo, abre para o outro
 * lado), e fechamento com Esc, clique fora ou a roda do mouse (zoom do mapa). Serve ao menu do token e ao do mapa.
 * `attach` vai no `ref` do menu: o Portal do Mantine monta o conteúdo depois do primeiro desenho, então a medida
 * espera o elemento existir (antes, o menu perto da borda de baixo saía da tela).
 */
export function useMenuFrame(ref: React.RefObject<HTMLDivElement | null>, x: number, y: number, onClose: () => void) {
  const [pos, setPos] = useState({ left: x, top: y });
  const [node, setNode] = useState<HTMLDivElement | null>(null);
  const attach = useCallback(
    (el: HTMLDivElement | null) => {
      ref.current = el;
      setNode(el);
    },
    [ref],
  );
  // O tamanho sem a animação de abrir (offset*, não getBoundingClientRect).
  useLayoutEffect(() => {
    if (!node) return;
    const width = node.offsetWidth;
    const height = node.offsetHeight;
    setPos({
      left: x + width + EDGE > window.innerWidth ? Math.max(EDGE, x - width) : x,
      top: y + height + EDGE > window.innerHeight ? Math.max(EDGE, window.innerHeight - height - EDGE) : y,
    });
  }, [node, x, y]);

  useEffect(() => {
    const outside = (e: Event) => {
      const target = e.target as HTMLElement;
      if (!target.closest(".token-menu")) onClose();
    };
    const key = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("pointerdown", outside, true);
    window.addEventListener("wheel", outside, true);
    window.addEventListener("keydown", key);
    return () => {
      window.removeEventListener("pointerdown", outside, true);
      window.removeEventListener("wheel", outside, true);
      window.removeEventListener("keydown", key);
    };
  }, [onClose]);
  return { pos, attach };
}

/**
 * Posição do painel que abre ao lado do menu, na altura do item; sem espaço à direita, abre à esquerda. O tamanho é sem a
 * animação de abrir (offset*), medido quando o painel monta e quando `content` muda.
 */
export function useSidePanel(menu: React.RefObject<HTMLDivElement | null>, anchor: React.RefObject<HTMLButtonElement | null>, content = 0) {
  const [panel, attach] = useState<HTMLDivElement | null>(null);
  const [pos, setPos] = useState({ left: -9999, top: -9999 });
  useLayoutEffect(() => {
    const menuBox = menu.current?.getBoundingClientRect();
    const anchorBox = anchor.current?.getBoundingClientRect();
    if (!menuBox || !anchorBox || !panel) return;
    const right = menuBox.right + 4;
    setPos({
      left: right + panel.offsetWidth + EDGE > window.innerWidth ? Math.max(EDGE, menuBox.left - panel.offsetWidth - 4) : right,
      top: Math.max(EDGE, Math.min(anchorBox.top - 8, window.innerHeight - panel.offsetHeight - EDGE)),
    });
  }, [menu, anchor, panel, content]);
  return { pos, attach };
}

export function MenuItem({
  icon,
  children,
  right,
  kbd,
  danger = false,
  disabled = false,
  open = false,
  onClick,
  onMouseEnter,
  ref,
}: {
  icon: ReactNode;
  children: ReactNode;
  right?: ReactNode;
  /** Tecla de atalho mostrada à direita (L8). */
  kbd?: string;
  danger?: boolean;
  disabled?: boolean;
  open?: boolean;
  onClick: () => void;
  onMouseEnter?: () => void;
  ref?: React.Ref<HTMLButtonElement>;
}) {
  return (
    <UnstyledButton
      ref={ref}
      role="menuitem"
      className={`token-menu-item${danger ? " danger" : ""}${open ? " open" : ""}`}
      data-disabled={disabled || undefined}
      aria-disabled={disabled || undefined}
      onClick={onClick}
      onMouseEnter={onMouseEnter}
    >
      <span className="token-menu-icon">{icon}</span>
      <span style={{ flex: 1, minWidth: 0 }}>{children}</span>
      {kbd && <Kbd className="game-kbd small">{kbd}</Kbd>}
      {right}
    </UnstyledButton>
  );
}

/** Vida rápida do menu (do token e do grupo): Enter aplica o do atalho (C = cura); Shift+Enter, o outro. */
export function MenuHpRow({ focus, onApply }: { focus?: MenuFocus; onApply: (delta: number) => void }) {
  const t = useT();
  const [amount, setAmount] = useState<string | number>("");

  function apply(sign: 1 | -1) {
    const value = Math.abs(Math.trunc(Number(amount)));
    if (!value) return;
    onApply(sign * value);
    setAmount("");
  }

  return (
    <Group gap={4} wrap="nowrap" className="token-menu-hp">
      <Tooltip label={t("menu.amountTip")}>
        <NumberInput
          w={64}
          min={0}
          max={LIMITS.hpMax.max}
          allowDecimal={false}
          allowNegative={false}
          hideControls
          data-autofocus
          autoFocus
          placeholder={t("menu.amount")}
          aria-label={t("hp.amountLabel")}
          value={amount}
          onChange={setAmount}
          onKeyDown={(event) => {
            const heal = focus === "heal" ? !event.shiftKey : event.shiftKey;
            if (event.key === "Enter") apply(heal ? 1 : -1);
          }}
        />
      </Tooltip>
      <Button variant="light" color="red" style={{ flex: 1 }} leftSection={<IconDroplet size={14} />} onClick={() => apply(-1)}>
        {t("menu.damage")}
      </Button>
      <Button variant="light" color="copper" style={{ flex: 1 }} leftSection={<IconHeartPlus size={14} />} onClick={() => apply(1)}>
        {t("menu.heal")}
      </Button>
    </Group>
  );
}

/** Grade de condições ao lado do menu: os medalhões do token; clicar liga ou desliga. Embaixo, outra condição. */
export function ConditionGrid({
  menu,
  anchor,
  ...medals
}: {
  menu: React.RefObject<HTMLDivElement | null>;
  anchor: React.RefObject<HTMLButtonElement | null>;
  others?: string[];
  stateOf: (name: string) => MedalState;
  onToggle: (name: string) => void;
  onOther: (name: string, rounds: number | null) => Promise<boolean>;
}) {
  const t = useT();
  // Medido de novo quando a grade cresce ou encolhe com as condições escritas à mão.
  const { pos, attach } = useSidePanel(menu, anchor, medals.others?.length ?? 0);

  return (
    <div ref={attach} className="token-menu token-menu-conditions" style={pos} onContextMenu={(e) => e.preventDefault()}>
      <Text ff="heading" fz={12} fw={700} tt="uppercase" c="bronze.4" mb={6} style={{ letterSpacing: "0.08em" }}>
        {t("menu.conditions")}
      </Text>
      <ConditionMedals {...medals} />
    </div>
  );
}

/** Rosa das 8 direções (0° = para cima); o meio tira a direção. */
const COMPASS = [
  [IconArrowUpLeft, 315],
  [IconArrowUp, 0],
  [IconArrowUpRight, 45],
  [IconArrowLeft, 270],
  [null, null],
  [IconArrowRight, 90],
  [IconArrowDownLeft, 225],
  [IconArrowDown, 180],
  [IconArrowDownRight, 135],
] as const;

/** Altura e direção ao lado do menu (Passo 10): só visual. Atalhos com o token selecionado: PgUp/PgDn e , . */
function PosePanel({ c, menu, anchor }: { c: CombatantView; menu: React.RefObject<HTMLDivElement | null>; anchor: React.RefObject<HTMLButtonElement | null> }) {
  const t = useT();
  const { pos, attach } = useSidePanel(menu, anchor);
  const [height, setHeight] = useState<string | number>(c.elevation ?? 0);
  useEffect(() => setHeight(c.elevation ?? 0), [c.elevation]);

  const setElevation = (v: number) =>
    void act("token:pose", { id: c.id, elevation: Math.max(LIMITS.elevation.min, Math.min(LIMITS.elevation.max, Math.round(v))) });
  const label = { ff: "heading", fz: 11, fw: 700, tt: "uppercase", c: "bronze.4", style: { letterSpacing: "0.08em" } } as const;

  return (
    <div ref={attach} className="token-menu token-menu-pose" style={pos} onContextMenu={(e) => e.preventDefault()}>
      <Text {...label} mb={6}>
        {t("pose.height")}
      </Text>
      <Group gap={4} wrap="nowrap">
        <Button size="compact-sm" variant="default" onClick={() => setElevation((c.elevation ?? 0) - 5)}>
          −5
        </Button>
        <NumberInput
          w={76}
          size="xs"
          hideControls
          allowDecimal={false}
          suffix=" ft"
          min={LIMITS.elevation.min}
          max={LIMITS.elevation.max}
          value={height}
          onChange={setHeight}
          onBlur={() => Number(height) !== (c.elevation ?? 0) && setElevation(Number(height) || 0)}
          onKeyDown={(e) => e.key === "Enter" && setElevation(Number(height) || 0)}
          aria-label={t("pose.height")}
        />
        <Button size="compact-sm" variant="default" onClick={() => setElevation((c.elevation ?? 0) + 5)}>
          +5
        </Button>
        <Button size="compact-sm" variant="subtle" color="gray" disabled={!c.elevation} onClick={() => setElevation(0)}>
          {t("pose.ground")}
        </Button>
      </Group>
      <Text size="xs" c="dimmed" mt={4}>
        <Kbd className="game-kbd small">PgUp</Kbd> <Kbd className="game-kbd small">PgDn</Kbd> {t("pose.heightKeys")}
      </Text>
      <Text {...label} mt={10} mb={6}>
        {t("pose.facing")}
      </Text>
      <Group gap="sm" wrap="nowrap" align="flex-start">
        <SimpleGrid cols={3} spacing={2} verticalSpacing={2}>
          {COMPASS.map(([Icon, deg], i) =>
            Icon ? (
              <ActionIcon
                key={i}
                variant={c.facing === deg ? "filled" : "default"}
                size="md"
                aria-label={t("pose.face", { deg })}
                aria-pressed={c.facing === deg}
                onClick={() => void act("token:pose", { id: c.id, facing: deg })}
              >
                <Icon size={14} />
              </ActionIcon>
            ) : (
              <Tooltip key={i} label={t("pose.noFacing")}>
                <ActionIcon
                  variant="subtle"
                  color="gray"
                  size="md"
                  disabled={c.facing === undefined}
                  aria-label={t("pose.noFacing")}
                  onClick={() => void act("token:pose", { id: c.id, facing: null })}
                >
                  <IconX size={14} />
                </ActionIcon>
              </Tooltip>
            ),
          )}
        </SimpleGrid>
        <Text size="xs" c="dimmed">
          <Kbd className="game-kbd small">,</Kbd> <Kbd className="game-kbd small">.</Kbd> {t("pose.facingKeys")}
        </Text>
      </Group>
    </div>
  );
}
