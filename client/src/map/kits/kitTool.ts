// Conjuntos no mapa (B-89, docs/design/biblioteca-de-cenas.md): marcar a área, conferir a lista e pôr com a silhueta.
import { type GridPos, type KitArea, type KitFile, kitPiecesIn, type KitSummary } from "@rpg/shared";
import type { ClientState } from "@rpg/shared";
import { create } from "zustand";
import { localizeError, t } from "../../i18n";
import { toast } from "../../notify";
import { socket } from "../../socket";
import { useApp } from "../../store";
import { toCellUnits } from "../geometry";
import type { LassoRect } from "../groupSelection";
import { placeKit, undoKit } from "../mapHistory";
import { usePlaceAim } from "../placeAim";

export type KitStep =
  /** Esperando o retângulo no mapa. */
  | { kind: "area" }
  /** Conferindo a lista do que há na área; `without` são os ids desmarcados. */
  | { kind: "review"; area: KitArea; without: ReadonlySet<string> }
  /** Escolhendo onde pôr. */
  | { kind: "place"; id: string; kit: KitFile };

export const useKitTool = create<{ step: KitStep | null }>(() => ({ step: null }));

export const closeKit = () => useKitTool.setState({ step: null });

/** O mapa volta à ferramenta Mover e larga o que mais estivesse esperando um clique. */
function begin(step: KitStep) {
  useApp.setState({ tool: "move", placing: null, gathering: false, calibRect: null });
  usePlaceAim.setState({ at: null });
  useKitTool.setState({ step });
}

export const startKitArea = () => begin({ kind: "area" });

/** Área desenhada (pixels do mapa): no quadrado, até a borda das casas que ela toca, para a parede da borda entrar. */
export function areaOfRect({ from, to }: LassoRect, grid: ClientState["battle"]["map"]): KitArea {
  const [first, second] = [toCellUnits(from, grid), toCellUnits(to, grid)];
  const start = { col: Math.min(first.x, second.x), row: Math.min(first.y, second.y) };
  const end = { col: Math.max(first.x, second.x), row: Math.max(first.y, second.y) };
  if (grid.grid && grid.grid !== "square") return { from: start, to: end };
  return { from: { col: Math.floor(start.col), row: Math.floor(start.row) }, to: { col: Math.ceil(end.col), row: Math.ceil(end.row) } };
}

export function reviewKit(rect: LassoRect) {
  const { state } = useApp.getState();
  if (state) useKitTool.setState({ step: { kind: "review", area: areaOfRect(rect, state.battle.map), without: new Set() } });
}

/** Marca ou desmarca as peças de uma linha da lista. */
export function setKitPieces(ids: string[], on: boolean) {
  const { step } = useKitTool.getState();
  if (step?.kind !== "review") return;
  const without = new Set(step.without);
  for (const id of ids) {
    if (on) without.delete(id);
    else without.add(id);
  }
  useKitTool.setState({ step: { ...step, without } });
}

/** O que há na área e o que vai no conjunto, pela mesma conta do servidor. */
export function kitChoice({ battle, players }: Pick<ClientState, "battle" | "players">, { area, without }: Extract<KitStep, { kind: "review" }>) {
  const playerIds = new Set(players.flatMap(({ id, role }) => (role === "player" ? [id] : [])));
  const inArea = (left: ReadonlySet<string>) => kitPiecesIn(battle, area, battle.map.grid, { without: left, playerIds });
  return { found: inArea(new Set()), chosen: inArea(without) };
}

/** Um conjunto inteiro, com as peças; sem ele, avisa e devolve nada. */
export async function fetchKit(id: string): Promise<KitFile | null> {
  let answer;
  try {
    answer = await socket.timeout(30_000).emitWithAck("kit:export", id);
  } catch {
    toast({ kind: "error", text: t("common.noServer") });
    return null;
  }
  if (answer.ok) return answer.file;
  toast({ kind: "error", text: localizeError(answer) });
  return null;
}

export async function startKitPlace({ id }: Pick<KitSummary, "id">) {
  const kit = await fetchKit(id);
  if (kit) begin({ kind: "place", id, kit });
}

/** Um clique só: enquanto o servidor responde, o segundo não põe outro. */
let placing = false;

/** Põe na casa clicada. Recusado, a silhueta continua, para tentar em outro lugar. */
export async function placeKitAt(cell: GridPos) {
  const { step } = useKitTool.getState();
  if (step?.kind !== "place" || placing) return;
  placing = true;
  const result = await placeKit(step.id, cell);
  placing = false;
  const placementId = result.ok ? result.ids?.[0] : undefined;
  if (!placementId) return;
  if (useKitTool.getState().step === step) closeKit();
  toast({ kind: "success", text: t("kits.placed", { name: step.kit.name }), action: { label: t("kits.undo"), run: () => void undoKit(placementId) } }, 10_000);
}
