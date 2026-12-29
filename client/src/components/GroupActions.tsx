import { Button, Divider, Group, Menu, Stack, Text, Tooltip } from "@mantine/core";
import { IconArrowBackUp, IconArrowBarToDown, IconEye, IconEyeOff, IconStairs, IconTrash } from "@tabler/icons-react";
import type { ClientState } from "@rpg/shared";
import { useState } from "react";
import {
  addGroupCondition,
  changeGroupHp,
  GROUP_BLOCK_MESSAGE,
  removeGroup,
  takeGroupOffMap,
  toggleGroupCondition,
  toggleGroupHidden,
  undoGroupHp,
} from "../commands";
import { allCombatants, turnLocked } from "../format";
import { useT } from "../i18n";
import { gmActionBlock, groupConditionState, groupMembers, otherConditions, shouldHideGroup } from "../map/groupActions";
import { takeToStorey } from "../map/storeys/storeyActions";
import { storeysToGo } from "../map/storeys/storeyList";
import { ConditionMedals } from "./ConditionMedals";
import { HpAmountRow } from "./HpControl";

/** Ações do grupo no painel Selecionado (B-86): vida, condições, ocultar, tirar do mapa e remover. */
export function GroupActions({ state, ids }: { state: ClientState; ids: string[] }) {
  const t = useT();
  const [amount, setAmount] = useState<string | number>("");
  const [conditionsOpen, setConditionsOpen] = useState(false);
  const members = groupMembers(allCombatants(state), ids);
  const gm = state.self.role === "gm";
  const moveLocked = turnLocked(state, "moveOnTurn");
  const block = gmActionBlock(state.self.role, members);
  const hide = shouldHideGroup(members);
  const targets = gm ? storeysToGo(state, ids) : [];

  function apply(sign: 1 | -1) {
    const value = Math.abs(Math.trunc(Number(amount)));
    if (!value) return;
    changeGroupHp(sign * value);
    setAmount("");
  }

  return (
    <Stack gap="xs">
      <Divider />
      <HpAmountRow amount={amount} onAmount={setAmount} onApply={apply} />
      <Group justify="space-between" gap="xs" wrap="wrap">
        <Text size="xs" c="dimmed" className="keyboard-hint">
          {t("hp.keys")}
        </Text>
        <Tooltip label={t("group.undoHpTip")}>
          <Button variant="default" ml="auto" leftSection={<IconArrowBackUp size={14} />} onClick={undoGroupHp}>
            {t("group.undoHp")}
          </Button>
        </Tooltip>
      </Group>

      <Divider />
      <Group justify="space-between" gap="xs" wrap="nowrap">
        <Text size="xs" fw={600} tt="uppercase" c="dimmed" style={{ letterSpacing: "0.04em" }}>
          {t("conditions.title")}
        </Text>
        <Button variant="default" aria-expanded={conditionsOpen} onClick={() => setConditionsOpen(!conditionsOpen)}>
          {conditionsOpen ? t("common.close") : t("conditions.add")}
        </Button>
      </Group>
      {conditionsOpen && (
        <div>
          <ConditionMedals
            others={otherConditions(members)}
            stateOf={(name) => groupConditionState(members, name)}
            onToggle={toggleGroupCondition}
            onOther={addGroupCondition}
          />
        </div>
      )}

      <Divider />
      <Group gap="xs">
        {gm && (
          <Tooltip label={block ? t(GROUP_BLOCK_MESSAGE.hide[block]) : t(hide ? "selected.hideTip" : "selected.revealTip")} multiline w={220}>
            {/* `data-disabled`, e não `disabled`: a dica continua explicando o porquê. */}
            <Button
              variant="default"
              data-disabled={block ? true : undefined}
              aria-disabled={!!block}
              leftSection={hide ? <IconEyeOff size={14} /> : <IconEye size={14} />}
              onClick={() => !block && toggleGroupHidden()}
            >
              {hide ? t("selected.hide") : t("selected.reveal")}
            </Button>
          </Tooltip>
        )}
        {targets.length > 0 && (
          <Menu position="top-start" shadow="md" withinPortal>
            <Menu.Target>
              <Button variant="default" leftSection={<IconStairs size={14} />}>
                {t("storeys.take")}
              </Button>
            </Menu.Target>
            <Menu.Dropdown>
              {targets.map(({ id, name }) => (
                <Menu.Item key={id} onClick={() => void takeToStorey(ids, id)}>
                  {name}
                </Menu.Item>
              ))}
            </Menu.Dropdown>
          </Menu>
        )}
        <Tooltip label={t("rules.moveLocked")} disabled={!moveLocked}>
          <Button
            variant="default"
            data-disabled={moveLocked || undefined}
            aria-disabled={moveLocked}
            leftSection={<IconArrowBarToDown size={14} />}
            onClick={() => !moveLocked && takeGroupOffMap()}
          >
            {t("selected.offMap")}
          </Button>
        </Tooltip>
      </Group>

      {gm && (
        <>
          <Divider />
          <Group justify="flex-end">
            <Tooltip label={block && t(GROUP_BLOCK_MESSAGE.remove[block])} disabled={!block} multiline w={220}>
              <Button
                variant="subtle"
                color="red"
                data-disabled={block ? true : undefined}
                aria-disabled={!!block}
                leftSection={<IconTrash size={14} />}
                onClick={() => !block && void removeGroup()}
              >
                {t("common.remove")}
              </Button>
            </Tooltip>
          </Group>
        </>
      )}
    </Stack>
  );
}
