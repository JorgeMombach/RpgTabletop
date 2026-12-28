// Seleção múltipla (B-86, fase 3): o que o grupo pode fazer e sobre quem cada ação vale. Só contas, sem tela nem store;
// a permissão continua sendo do servidor.
import { CONDITIONS, type ClientState, type CombatantView } from "@rpg/shared";

/** Por que o grupo não pode ser ocultado nem removido: a pessoa é jogador, ou há um aliado nele. */
export type GroupBlock = "player" | "ally";

export function groupMembers<Member extends CombatantView>(combatants: Member[], ids: string[]): Member[] {
  const byId = new Map(combatants.map((combatant) => [combatant.id, combatant]));
  return ids.flatMap((id) => byId.get(id) ?? []);
}

/** Ocultar e remover: só o mestre, e só se ninguém é aliado (invocado de aliado é aliado). Nunca em parte do grupo. */
export function gmActionBlock(role: ClientState["self"]["role"], members: Pick<CombatantView, "type">[]): GroupBlock | null {
  if (role !== "gm") return "player";
  return members.some((member) => member.type === "ally") ? "ally" : null;
}

/** Alguém visível: oculta todos. Todos ocultos: revela. */
export function shouldHideGroup(members: Pick<CombatantView, "hidden">[]): boolean {
  return members.some((member) => !member.hidden);
}

/** A mesma comparação do servidor (`sameConditionName`): sem diferenciar maiúsculas. */
const conditionKey = (name: string) => name.toLocaleLowerCase("pt-BR");

function hasCondition(member: Pick<CombatantView, "conditions">, name: string): boolean {
  const wanted = conditionKey(name);
  return member.conditions.some((condition) => conditionKey(condition.name) === wanted);
}

/** Condições escritas à mão que alguém do grupo tem: sem elas na grade, não dava para tirá-las de todos. */
export function otherConditions(members: Pick<CombatantView, "conditions">[]): string[] {
  const seen = new Set(CONDITIONS.map(conditionKey));
  return members
    .flatMap((member) => member.conditions.map((condition) => condition.name))
    .filter((name) => {
      const key = conditionKey(name);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}

export function idsWithoutCondition(members: Pick<CombatantView, "id" | "conditions">[], name: string): string[] {
  return members.filter((member) => !hasCondition(member, name)).map((member) => member.id);
}

/** Quantos têm a condição: todos (acesa), alguns (meio acesa) ou ninguém. */
export function groupConditionState(members: Pick<CombatantView, "id" | "conditions">[], name: string): "all" | "some" | "none" {
  const missing = idsWithoutCondition(members, name).length;
  if (missing === members.length) return "none";
  return missing === 0 ? "all" : "some";
}
