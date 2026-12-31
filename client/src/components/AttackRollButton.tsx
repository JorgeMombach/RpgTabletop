import { Button, Tooltip } from "@mantine/core";
import type { AttackElement, Combatant } from "@rpg/shared";
import { act } from "../actions";
import { aimFields } from "../aim";
import { fmtMod } from "../format";
import { useT } from "../i18n";
import { buildExpr } from "../quickRoll";
import { useRollLock } from "../rollLock";
import { useApp } from "../store";
import { DieIcon } from "./DieIcon";

/**
 * Botão do acerto de um ataque ou magia da ficha: rola d20 + bônus com o nome e os alvos da mira. Mesma trava do painel
 * Dados; o mestre rola como o combatente (oculto se for mob ou NPC). O dano fica no `DamageRollButton`, ao lado.
 */
export function AttackRollButton({
  c,
  name,
  bonus,
  disabled,
  element,
  spell = false,
  labelled = false,
}: {
  c: Combatant;
  name: string;
  bonus: number;
  disabled?: boolean;
  element?: AttackElement;
  spell?: boolean;
  /** Com o nome do que rola escrito no botão (ficha completa, B-98). */
  labelled?: boolean;
}) {
  const t = useT();
  const gm = useApp((s) => s.state?.self.role === "gm");
  const lock = useRollLock();
  const expr = buildExpr(1, 20, bonus);
  const tip = t("sheet.attacks.rollAttack", { expr });
  return (
    <Tooltip label={lock.reason ? t(lock.reason) : tip}>
      <Button
        size="compact-sm"
        disabled={disabled}
        data-disabled={lock.blocked || undefined}
        onClick={() => {
          if (lock.blocked) return;
          const state = useApp.getState().state;
          const aim = state ? aimFields(state, c, { name, element, spell }) : {};
          void act("dice:roll", { expr, kind: "attack", name, ...aim, ...(gm ? { asId: c.id, hidden: c.type !== "ally" } : {}) });
        }}
        aria-label={`${name}: ${tip}`}
        style={{ flex: "none" }}
        leftSection={<DieIcon faces={20} size={16} />}
      >
        {labelled ? `${t("magic.bonus")} ${fmtMod(bonus)}` : fmtMod(bonus)}
      </Button>
    </Tooltip>
  );
}
