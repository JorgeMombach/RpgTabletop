import { Group, Portal, Text, Tooltip } from "@mantine/core";
import { IconArrowBarToDown, IconChevronRight, IconEye, IconEyeOff, IconSparkles, IconTrash, IconUsersGroup } from "@tabler/icons-react";
import type { ClientState } from "@rpg/shared";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { addGroupCondition, changeGroupHp, GROUP_BLOCK_MESSAGE, removeGroup, takeGroupOffMap, toggleGroupCondition, toggleGroupHidden } from "../commands";
import { allCombatants, turnLocked } from "../format";
import { useT } from "../i18n";
import { useApp } from "../store";
import { gmActionBlock, groupConditionState, groupMembers, otherConditions, shouldHideGroup } from "./groupActions";
import { StoreySubmenu } from "./storeys/StoreySubmenu";
import { ConditionGrid, MenuHpRow, MenuItem, useMenuFrame, type MenuFocus } from "./TokenMenu";

/**
 * Menu do botão direito (ou das teclas) num token do grupo (B-86): as ações do menu do token que valem para todos. Tudo
 * ou nada, conferido no servidor.
 */
export function GroupMenu({ state, x, y, focus, onClose }: { state: ClientState; x: number; y: number; focus?: MenuFocus; onClose: () => void }) {
  const t = useT();
  const ref = useRef<HTMLDivElement>(null);
  const condRef = useRef<HTMLButtonElement>(null);
  const { pos, attach } = useMenuFrame(ref, x, y, onClose);
  const [sub, setSub] = useState<"conditions" | "storeys" | null>(focus === "conditions" || focus === "storeys" ? focus : null);
  const condOpen = sub === "conditions";
  const groupIds = useApp((store) => store.groupIds);
  const members = groupMembers(allCombatants(state), groupIds);
  const gone = members.length < 2;

  // O grupo se desfez (outra cena, tirados do mapa, removidos): o menu some.
  useEffect(() => {
    if (gone) onClose();
  }, [gone, onClose]);
  if (gone) return null;

  const gm = state.self.role === "gm";
  const moveLocked = turnLocked(state, "moveOnTurn");
  const block = gmActionBlock(state.self.role, members);
  const hide = shouldHideGroup(members);
  const title = t("selected.count", { n: members.length });
  const closeSub = () => setSub(null);
  const run = (action: () => unknown) => () => {
    action();
    onClose();
  };

  return (
    <Portal>
      <div
        ref={attach}
        className="token-menu"
        role="menu"
        aria-label={t("group.menuLabel", { n: members.length })}
        style={pos}
        onContextMenu={(event) => event.preventDefault()}
      >
        <Group gap={8} wrap="nowrap" className="token-menu-head">
          <IconUsersGroup size={20} color="var(--mantine-color-bronze-4)" />
          <Text size="sm" fw={700} truncate>
            {title}
          </Text>
        </Group>

        <MenuHpRow focus={focus} onApply={changeGroupHp} />

        <MenuItem
          ref={condRef}
          icon={<IconSparkles size={16} />}
          kbd="K"
          open={condOpen}
          onClick={() => setSub("conditions")}
          onMouseEnter={() => setSub("conditions")}
          right={<IconChevronRight size={14} color="var(--mantine-color-dark-3)" />}
        >
          {t("menu.conditions")}
        </MenuItem>
        {gm && (
          <Blocked reason={block && t(GROUP_BLOCK_MESSAGE.hide[block])}>
            <MenuItem
              icon={hide ? <IconEyeOff size={16} /> : <IconEye size={16} />}
              kbd="H"
              disabled={!!block}
              onClick={() => !block && run(toggleGroupHidden)()}
              onMouseEnter={closeSub}
            >
              {hide ? t("menu.hide") : t("selected.reveal")}
            </MenuItem>
          </Blocked>
        )}
        {gm && (
          <StoreySubmenu
            state={state}
            ids={members.map(({ id }) => id)}
            menu={ref}
            open={sub === "storeys"}
            onOpen={() => setSub("storeys")}
            onClose={onClose}
          />
        )}
        <Blocked reason={moveLocked ? t("rules.moveLocked") : null}>
          <MenuItem icon={<IconArrowBarToDown size={16} />} disabled={moveLocked} onClick={() => !moveLocked && run(takeGroupOffMap)()} onMouseEnter={closeSub}>
            {t("selected.offMap")}
          </MenuItem>
        </Blocked>
        {gm && (
          <>
            <div className="token-menu-sep" />
            <Blocked reason={block && t(GROUP_BLOCK_MESSAGE.remove[block])}>
              <MenuItem danger icon={<IconTrash size={16} />} kbd="Del" disabled={!!block} onClick={() => !block && run(removeGroup)()} onMouseEnter={closeSub}>
                {t("common.remove")}
              </MenuItem>
            </Blocked>
          </>
        )}
      </div>
      {condOpen && (
        <ConditionGrid
          menu={ref}
          anchor={condRef}
          others={otherConditions(members)}
          stateOf={(name) => groupConditionState(members, name)}
          onToggle={toggleGroupCondition}
          onOther={addGroupCondition}
        />
      )}
    </Portal>
  );
}

/** Item apagado com o motivo na dica (o invólucro é quem recebe o mouse). */
function Blocked({ reason, children }: { reason: string | null; children: ReactNode }) {
  return (
    <Tooltip label={reason} disabled={!reason} position="right" multiline w={220}>
      <div>{children}</div>
    </Tooltip>
  );
}
