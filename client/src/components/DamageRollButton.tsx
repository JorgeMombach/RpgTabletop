import { Button, Tooltip } from "@mantine/core";
import { IconHeartPlus } from "@tabler/icons-react";
import { elementFor, type AttackElement, type Combatant } from "@rpg/shared";
import { act } from "../actions";
import { aimFields, healAimFields } from "../aim";
import { useT } from "../i18n";
import { useRollLock } from "../rollLock";
import { mainDie } from "../dieShapes";
import { useApp } from "../store";
import { DieIcon } from "./DieIcon";

/**
 * Botão de rolar o dano guardado numa magia ou habilidade da ficha ("Bola de fogo · Dano" no log).
 * Mesma trava do painel Dados; o mestre rola como o combatente (oculto se for mob ou NPC). Leva os alvos da mira (B-30).
 * Com o efeito cura (escolhido ou pelo nome, B-67), rola cura: sem ninguém na mira, em quem rola; a vida sobe pelo
 * *Aplicar* do log.
 */
export function DamageRollButton({
  c,
  name,
  expr,
  disabled,
  element,
  spell = false,
  labelled = false,
}: {
  c: Combatant;
  name: string;
  expr: string;
  disabled?: boolean;
  element?: AttackElement;
  spell?: boolean;
  /** Com o nome do que rola escrito no botão (ficha completa, B-98). */
  labelled?: boolean;
}) {
  const t = useT();
  const gm = useApp((s) => s.state?.self.role === "gm");
  const lock = useRollLock();
  const heal = elementFor({ name, element, spell }) === "cura";
  const tip = t(heal ? "sheet.rollHealOf" : "sheet.rollDamageOf", { name, expr });
  return (
    <Tooltip label={lock.reason ? t(lock.reason) : tip}>
      <Button
        size="compact-sm"
        variant="default"
        leftSection={heal ? <IconHeartPlus size={14} /> : <DieIcon faces={mainDie(expr) ?? 6} size={16} />}
        disabled={disabled}
        data-disabled={lock.blocked || undefined}
        onClick={() => {
          if (lock.blocked) return;
          const state = useApp.getState().state;
          const source = { name, element, spell };
          const aim = state ? (heal ? healAimFields(state, c, source) : aimFields(state, c, source)) : {};
          void act("dice:roll", { expr, kind: heal ? "heal" : "damage", name, ...aim, ...(gm ? { asId: c.id, hidden: c.type !== "ally" } : {}) });
        }}
        aria-label={tip}
        style={{ flex: "none" }}
      >
        {labelled ? `${t(heal ? "magic.heal" : "magic.damage")} ${expr}` : expr}
      </Button>
    </Tooltip>
  );
}
