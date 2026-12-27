// Seleção múltipla (B-86, docs/design/selecao-multipla.md): quem entra no grupo, quem é o principal, o que mantém os
// dois coerentes e quem o laço toca. Só contas, sem tela nem store.
import { geometryOf, type ClientState, type CombatantView, type MapConfig } from "@rpg/shared";
import { cellCenter, tokenFill, tokenOffset, type Point } from "./geometry";

export interface Selection {
  /** O principal: o último clicado. Tudo o que depende de um só (ficha, *Rolar como*, área) parte dele. */
  selectedId: string | null;
  /** O grupo, com o principal dentro, na ordem em que entraram; vazio na seleção simples (nunca um só). */
  groupIds: string[];
}

/** Sem grupo: sempre o mesmo objeto, para quem assina o grupo não redesenhar à toa. */
export const NO_GROUP: string[] = [];

/** O que do estado do jogo diz quem pode estar num grupo. */
export interface GroupTable {
  self: Pick<ClientState["self"], "id" | "role">;
  allies: CombatantView[];
  battle: Pick<ClientState["battle"], "mobs" | "npcs">;
}

/** Tokens que esta pessoa pode pôr num grupo: no mapa; o mestre, todos (ocultos também), o jogador, só os seus aliados. */
export function groupEligible({ self, allies, battle }: GroupTable): Set<string> {
  const list = self.role === "gm" ? [...allies, ...battle.mobs, ...battle.npcs] : allies.filter((ally) => ally.ownerId === self.id);
  return new Set(list.filter((combatant) => combatant.pos).map((combatant) => combatant.id));
}

/** A seleção com estes tokens: um só (ou nenhum) é a seleção simples; o principal, se saiu, é o último que entrou. */
function selectionOf(ids: string[], principal: string | null): Selection {
  const selectedId = principal && ids.includes(principal) ? principal : (ids.at(-1) ?? null);
  return { selectedId, groupIds: ids.length > 1 ? ids : NO_GROUP };
}

/** Quem está escolhido agora, um ou vários. */
function chosenIds({ selectedId, groupIds }: Selection): string[] {
  return groupIds.length ? groupIds : selectedId ? [selectedId] : [];
}

/** Ctrl + clique: põe ou tira do grupo. Quem não pode entrar não muda nada. */
export function toggleInGroup(selection: Selection, id: string, eligible: Set<string>): Selection {
  if (!eligible.has(id)) return selection;
  const current = chosenIds(selection).filter((chosen) => eligible.has(chosen));
  if (current.includes(id))
    return selectionOf(
      current.filter((chosen) => chosen !== id),
      selection.selectedId,
    );
  return selectionOf([...current, id], id);
}

/** O laço soma ao que já estava escolhido; o principal continua (não houve clique num token). */
export function addToGroup(selection: Selection, ids: string[], eligible: Set<string>): Selection {
  const added = ids.filter((id) => eligible.has(id));
  if (!added.length) return selection;
  const current = chosenIds(selection).filter((chosen) => eligible.has(chosen));
  return selectionOf([...new Set([...current, ...added])], selection.selectedId);
}

/** Tira da seleção quem foi removido; o resto do grupo continua. */
export function removeFromSelection(selection: Selection, goneIds: string[]): Selection {
  const current = chosenIds(selection);
  const kept = current.filter((id) => !goneIds.includes(id));
  return kept.length === current.length ? selection : selectionOf(kept, selection.selectedId);
}

/**
 * Mantém o grupo de acordo com a mesa e com o principal. `eligible` `null` = outra cena (ou fora da mesa): o grupo se
 * desfaz. Sem grupo, a seleção simples fica como está. Nada a mudar: devolve o mesmo objeto.
 */
export function coherentSelection(selection: Selection, eligible: Set<string> | null): Selection {
  const { selectedId, groupIds } = selection;
  if (!groupIds.length) return selection;
  // O principal foi trocado (ou solto) sem passar pelo grupo.
  if (!eligible || !selectedId || !groupIds.includes(selectedId)) return { selectedId, groupIds: NO_GROUP };
  const kept = groupIds.filter((id) => eligible.has(id));
  return kept.length === groupIds.length ? selection : selectionOf(kept, selectedId);
}

/** O retângulo do laço, em pixels do mapa: de onde o arraste começou até onde está. */
export interface LassoRect {
  from: Point;
  to: Point;
}

type Grid = Pick<MapConfig, "cellPx" | "offsetX" | "offsetY" | "grid">;

/**
 * Tokens que o laço encosta: vale o desenho que se vê (mob é quadrado; os outros, redondos; o hexágono do NPC conta como
 * redondo), com o tamanho e o lugar de cada um, no grid quadrado e no hex.
 */
export function tokensInRect(tokens: CombatantView[], grid: Grid, { from, to }: LassoRect): string[] {
  const left = Math.min(from.x, to.x);
  const right = Math.max(from.x, to.x);
  const top = Math.min(from.y, to.y);
  const bottom = Math.max(from.y, to.y);
  return tokens
    .filter((combatant) => {
      if (!combatant.pos) return false;
      const center = cellCenter(combatant.pos, grid);
      const offset = tokenOffset(combatant.size, grid);
      const x = center.x + offset.x;
      const y = center.y + offset.y;
      const radius = (grid.cellPx * geometryOf(grid.grid).drawSpan(combatant.size) * tokenFill(combatant)) / 2;
      // do centro do token até o ponto mais perto do retângulo
      const dx = Math.max(left - x, 0, x - right);
      const dy = Math.max(top - y, 0, y - bottom);
      const square = combatant.type === "mob" || (combatant.boss === true && combatant.type !== "ally");
      return square ? dx <= radius && dy <= radius : Math.hypot(dx, dy) <= radius;
    })
    .map((combatant) => combatant.id);
}

/** A tecla que mexe no grupo: Ctrl; no Mac, Cmd (lá, Ctrl + clique é o botão direito). */
export function isGroupModifier({ ctrlKey, metaKey }: { ctrlKey: boolean; metaKey: boolean }, mac: boolean): boolean {
  return mac ? metaKey : ctrlKey;
}
