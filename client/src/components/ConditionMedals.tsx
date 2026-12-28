import { Button, Group, NumberInput, TextInput, Tooltip, UnstyledButton } from "@mantine/core";
import { CONDITIONS, LIMITS } from "@rpg/shared";
import { useState } from "react";
import { conditionLabel, conditionName } from "../format";
import { useT } from "../i18n";
import { CONDITION_ICONS, CONDITION_OTHER } from "../map/gameIcons";

/** Acesa, meio acesa (no grupo, só alguns têm, B-86) ou apagada. */
export type MedalState = "all" | "some" | "none";

const PRESSED = { all: true, some: "mixed", none: false } as const;
const MEDAL_CLASS = { all: " on", some: " some", none: "" };

/** Os medalhões das condições e, embaixo, outra condição escrita. Do menu do token e do grupo (e do painel do grupo). */
export function ConditionMedals({
  others = [],
  stateOf,
  onToggle,
  onOther,
}: {
  /** Condições escritas à mão que entram na grade, depois das prontas (no grupo, B-86). */
  others?: string[];
  stateOf: (name: string) => MedalState;
  onToggle: (name: string) => void;
  /** Devolve se entrou, para limpar os campos. */
  onOther: (name: string, rounds: number | null) => Promise<boolean>;
}) {
  const t = useT();
  const [name, setName] = useState("");
  const [rounds, setRounds] = useState<string | number>("");

  async function addOther() {
    if (!name.trim()) return;
    if (await onOther(conditionName(name), rounds === "" ? null : Number(rounds))) {
      setName("");
      setRounds("");
    }
  }

  return (
    <>
      <div className="token-menu-grid">
        {[...CONDITIONS, ...others].map((condition) => {
          const state = stateOf(condition);
          const label = conditionLabel(condition);
          return (
            <UnstyledButton
              key={condition}
              className={`token-menu-medal${MEDAL_CLASS[state]}`}
              aria-pressed={PRESSED[state]}
              title={state === "some" ? t("group.conditionSome", { name: label }) : label}
              onClick={() => onToggle(condition)}
            >
              <span className="disc">
                <svg viewBox="0 0 512 512" aria-hidden>
                  <path d={CONDITION_ICONS[condition] ?? CONDITION_OTHER} />
                </svg>
              </span>
              <span className="name">{label}</span>
            </UnstyledButton>
          );
        })}
      </div>
      <Group gap={4} wrap="nowrap" mt={8} pt={8} className="token-menu-other">
        <TextInput
          style={{ flex: 1 }}
          placeholder={t("menu.otherCondition")}
          aria-label={t("conditions.name")}
          value={name}
          maxLength={LIMITS.conditionName}
          onChange={(event) => setName(event.currentTarget.value)}
          onKeyDown={(event) => event.key === "Enter" && void addOther()}
        />
        <Tooltip label={t("conditions.durationTip")}>
          <NumberInput
            w={48}
            min={1}
            hideControls
            allowDecimal={false}
            placeholder={t("conditions.rounds")}
            aria-label={t("conditions.duration")}
            value={rounds}
            onChange={setRounds}
          />
        </Tooltip>
        <Button variant="default" onClick={() => void addOther()} disabled={!name.trim()}>
          {t("menu.addCondition")}
        </Button>
      </Group>
    </>
  );
}
