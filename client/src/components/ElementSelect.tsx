import { Select } from "@mantine/core";
import { ATTACK_ELEMENTS, isAttackElement, type AttackElement } from "@rpg/shared";
import { elementFor } from "../attackElement";
import { useT } from "../i18n";

/**
 * Campo *Efeito* do ataque, da arma e da magia (B-30): o elemento que aparece no mapa ao mirar. Vazio, o app
 * adivinha pelo nome, e o campo mostra o palpite ("Pelo nome: Fogo") para a pessoa saber se precisa escolher.
 */
export function ElementSelect({
  value,
  onChange,
  name,
  spell,
}: {
  value: AttackElement | null;
  onChange: (element: AttackElement | null) => void;
  /** Nome digitado, para o palpite. */
  name: string;
  spell: boolean;
}) {
  const t = useT();
  const guess = elementFor({ name, spell });
  // Rótulo sempre visível (B-42): o dono não achava onde escolher o efeito na magia.
  return (
    <Select
      label={t("element.field")}
      placeholder={t("element.auto", { element: t(`element.${guess}`) })}
      data={ATTACK_ELEMENTS.map((element) => ({ value: element, label: t(`element.${element}`) }))}
      value={value}
      onChange={(picked) => onChange(picked !== null && isAttackElement(picked) ? picked : null)}
      clearable
      allowDeselect
    />
  );
}
