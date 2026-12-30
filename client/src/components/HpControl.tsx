import { ActionIcon, Badge, Button, Group, Menu, NumberInput, Stack, Text, Tooltip, UnstyledButton } from "@mantine/core";
import {
  IconArrowBackUp,
  IconArrowBigUpLine,
  IconDots,
  IconDroplet,
  IconHeartBroken,
  IconHeartFilled,
  IconHeartPlus,
  IconShieldHalf,
  IconX,
} from "@tabler/icons-react";
import type { Combatant } from "@rpg/shared";
import { useState, type FormEvent, type ReactNode } from "react";
import { act } from "../actions";
import { useT } from "../i18n";
import { HpBar } from "./HpBar";
import { usePulse } from "./usePulse";

/** Chefe com fases: "Fase 2 de 3" e uma barra cheia para cada fase que ainda vem. */
function PhaseBars({ c }: { c: Combatant }) {
  const t = useT();
  const current = c.phase ?? 1;
  const next = c.phases ?? [];
  return (
    <Stack gap={4}>
      <Text size="xs" c="bronze.4">
        {t("phases.current", { n: current, total: current + next.length })}
      </Text>
      {next.map((p, i) => (
        <Group key={i} gap="xs" wrap="nowrap">
          <Text size="xs" c="dimmed" w={44} style={{ flex: "none" }}>
            {t("phases.label", { n: current + i + 1 })}
          </Text>
          <div style={{ flex: 1 }}>
            <HpBar hp={p.hpMax} hpMax={p.hpMax} />
          </div>
          <Text size="xs" c="dimmed" truncate maw={140} title={p.name}>
            {p.hpMax}
            {p.name ? ` · ${p.name}` : ""}
            {p.ac !== undefined ? ` · CA ${p.ac}` : ""}
          </Text>
        </Group>
      ))}
    </Stack>
  );
}

/** Quantidade com Dano e Cura: Enter = dano, Shift+Enter = cura. De um combatente e do grupo (B-86). */
export function HpAmountRow({
  amount,
  onAmount,
  onApply,
  more,
}: {
  amount: string | number;
  onAmount: (amount: string | number) => void;
  onApply: (sign: 1 | -1) => void;
  /** No fim da linha: o menu do que se usa de vez em quando. */
  more?: ReactNode;
}) {
  const t = useT();
  const empty = !Math.trunc(Number(amount));
  return (
    <Group gap="xs" wrap="nowrap" className="hp-amount">
      <NumberInput
        flex={1}
        miw={48}
        min={1}
        allowDecimal={false}
        allowNegative={false}
        placeholder={t("hp.amount")}
        value={amount}
        onChange={onAmount}
        onKeyDown={(e) => {
          if (e.key === "Enter") onApply(e.shiftKey ? 1 : -1);
        }}
        aria-label={t("hp.amountLabel")}
      />
      <Button className="hp-hurt" color="red" variant="light" leftSection={<IconDroplet size={16} />} onClick={() => onApply(-1)} disabled={empty}>
        {t("hp.damage")}
      </Button>
      <Button className="hp-mend" color="copper" variant="light" leftSection={<IconHeartPlus size={16} />} onClick={() => onApply(1)} disabled={empty}>
        {t("hp.heal")}
      </Button>
      {more}
    </Group>
  );
}

/**
 * Vida de um combatente: o sistema só soma/subtrai o que a pessoa informar (ADR-06).
 * Vida temporária à parte: o dano tira dela primeiro (o servidor faz a conta).
 */
export function HpControl({ c }: { c: Combatant }) {
  const pulse = usePulse(c.hp);
  const t = useT();
  const [amount, setAmount] = useState<string | number>("");
  const [editing, setEditing] = useState<string | number | null>(null);
  const down = c.hp <= 0;
  const value = Math.abs(Math.trunc(Number(amount)));

  function apply(sign: 1 | -1) {
    if (!value) return;
    void act("hp:change", { id: c.id, delta: sign * value });
    setAmount("");
  }

  function setTemp() {
    if (!value) return;
    void act("hp:temp", { id: c.id, value });
    setAmount("");
  }

  function commitEdit(e?: FormEvent) {
    e?.preventDefault();
    if (editing !== null && String(editing).trim() !== "") void act("hp:set", { id: c.id, value: Number(editing) });
    setEditing(null);
  }

  return (
    <Stack gap="xs">
      <Group gap={6} align="center" wrap="nowrap" className="hp-line">
        {down ? <IconHeartBroken size={24} className="hp-heart" aria-hidden /> : <IconHeartFilled size={24} className="hp-heart" aria-hidden />}
        {editing === null ? (
          <Tooltip label={t("hp.editTip")}>
            <UnstyledButton className="hp-value" onClick={() => setEditing(c.hp)}>
              <Text key={pulse.pulseKey} span className={`hp-now ${pulse.className ?? ""}`}>
                {c.hp}
              </Text>
            </UnstyledButton>
          </Tooltip>
        ) : (
          <form onSubmit={commitEdit}>
            <NumberInput
              size="sm"
              w={90}
              autoFocus
              min={0}
              max={c.hpMax}
              allowDecimal={false}
              value={editing}
              onChange={setEditing}
              onBlur={() => commitEdit()}
              onKeyDown={(e) => e.key === "Escape" && setEditing(null)}
              aria-label={t("hp.current")}
            />
          </form>
        )}
        <Text span className="hp-max">
          / {c.hpMax}
        </Text>
        {c.tempHp !== undefined && (
          <Tooltip label={t("hp.tempTip")}>
            <Badge
              variant="light"
              color="gray"
              rightSection={
                <ActionIcon
                  size={24}
                  mr={-6}
                  variant="transparent"
                  color="gray"
                  onClick={() => act("hp:temp", { id: c.id, value: 0 })}
                  aria-label={t("hp.tempClear")}
                >
                  <IconX size={12} />
                </ActionIcon>
              }
            >
              {t("hp.tempBadge", { n: c.tempHp })}
            </Badge>
          </Tooltip>
        )}
        {down && (
          <Group gap={6} ml="auto" wrap="nowrap">
            <Badge color="red" variant="light">
              {c.type === "mob" ? t("hp.downMob") : t("hp.down")}
            </Badge>
            {/* Levantar = cura de 1 (zera os testes contra a morte); curar mais também levanta. */}
            <Tooltip label={t("hp.raiseTip")} multiline w={240}>
              <Button
                size="compact-xs"
                variant="light"
                color="copper"
                leftSection={<IconArrowBigUpLine size={12} />}
                onClick={() => void act("hp:change", { id: c.id, delta: 1 })}
              >
                {t("hp.raise")}
              </Button>
            </Tooltip>
          </Group>
        )}
      </Group>

      <HpBar hp={c.hp} hpMax={c.hpMax} tempHp={c.tempHp} thick boss={c.boss} />
      {(c.phases || c.phase) && <PhaseBars c={c} />}

      <HpAmountRow
        amount={amount}
        onAmount={setAmount}
        onApply={apply}
        more={
          <Menu position="bottom-end" withinPortal>
            <Menu.Target>
              <Tooltip label={t("hp.more")}>
                <ActionIcon variant="default" size="input-xs" aria-label={t("hp.more")}>
                  <IconDots size={16} />
                </ActionIcon>
              </Tooltip>
            </Menu.Target>
            <Menu.Dropdown>
              <Menu.Item leftSection={<IconShieldHalf size={14} />} disabled={!value} title={t("hp.tempSetTip")} onClick={setTemp}>
                {t(value ? "hp.tempMenu" : "hp.tempMenuEmpty")}
              </Menu.Item>
              <Menu.Item leftSection={<IconArrowBackUp size={14} />} onClick={() => void act("hp:undo", { id: c.id })}>
                {t("hp.undoShort")}
              </Menu.Item>
              <Menu.Item leftSection={<IconHeartFilled size={14} />} disabled={c.hp === c.hpMax} onClick={() => void act("hp:full", { id: c.id })}>
                {t("hp.full")}
              </Menu.Item>
            </Menu.Dropdown>
          </Menu>
        }
      />
      <Text size="xs" c="dimmed" className="keyboard-hint">
        {t("hp.keys")}
      </Text>
    </Stack>
  );
}
