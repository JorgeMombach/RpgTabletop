// Zonas com gatilho no mapa (B-93, docs/design/zonas-com-gatilho.md): o cartão aberto e o gesto de desenhar.
import type { GridPos, TriggerZoneView } from "@rpg/shared";
import type Konva from "konva";
import { create } from "zustand";
import { t } from "../../i18n";
import { toast } from "../../notify";
import { useApp } from "../../store";
import { closeKit } from "../kits/kitTool";
import { addZone, updateZone } from "../mapHistory";
import { pickMarker } from "../SceneMarkers";
import { cellAt } from "../geometry";
import { brushed, cellsBetween, cellsOfFlat, flatOfCells, framed, joined, without } from "./zoneCells";

export type ZoneShape = "rect" | "brush" | "erase";
export type ZoneStep =
  /** Esperando o desenho das casas; sem `zoneId`, nasce uma zona. */
  | { kind: "draw"; zoneId: string | null; shape: ZoneShape }
  /** Esperando o clique da casa para onde levar. */
  | { kind: "target"; zoneId: string };

interface ZoneTool {
  step: ZoneStep | null;
  pickedId: string | null;
  /** Acabou de nascer: o cartão abre com o nome pronto para escrever. */
  fresh: boolean;
  hoverId: string | null;
  /** As casas do gesto em andamento, para a prévia. */
  draft: GridPos[] | null;
}

export const useZoneTool = create<ZoneTool>(() => ({ step: null, pickedId: null, fresh: false, hoverId: null, draft: null }));

/** Um cartão por vez no canto do mapa. */
export function pickZone(pickedId: string | null, fresh = false) {
  if (pickedId) {
    pickMarker(null);
    closeKit();
  }
  useZoneTool.setState({ pickedId, fresh, hoverId: null });
}

/** O gesto em andamento, para largar de fora (Esc, outra ferramenta). */
let cancelStroke: (() => void) | null = null;

export function closeZoneStep() {
  cancelStroke?.();
  useZoneTool.setState({ step: null, draft: null });
}

/** Esc: larga o traço pela metade; sem traço, o modo; sem modo, o cartão. */
export function escapeZone() {
  if (cancelStroke) cancelStroke();
  else if (useZoneTool.getState().step) closeZoneStep();
  else pickZone(null);
}

/** O mapa volta à ferramenta Mover e larga o que mais estivesse esperando um clique. */
function begin(step: ZoneStep) {
  cancelStroke?.();
  closeKit();
  pickMarker(null);
  useApp.setState({ tool: "move", placing: null, gathering: false, calibRect: null });
  useZoneTool.setState({ step, draft: null });
}

export function drawZone(zoneId: string | null = null) {
  if (!zoneId) pickZone(null);
  begin({ kind: "draw", zoneId, shape: "rect" });
}
export const aimZone = (zoneId: string) => begin({ kind: "target", zoneId });

export function setZoneShape(shape: ZoneShape) {
  const { step } = useZoneTool.getState();
  if (step?.kind === "draw") useZoneTool.setState({ step: { ...step, shape } });
}

const zoneNow = (zoneId: string): TriggerZoneView | undefined => useApp.getState().state?.battle.zones.find(({ id }) => id === zoneId);

async function commit({ zoneId, shape }: Extract<ZoneStep, { kind: "draw" }>, cells: GridPos[]) {
  if (!zoneId) {
    const result = await addZone({ name: "", cells: flatOfCells(cells) });
    if (!result.ok || !result.ids?.[0]) return;
    const [born] = result.ids;
    pickZone(born, true);
    // O retângulo acaba num gesto só; o corredor torto pede mais de um traço.
    useZoneTool.setState({ step: shape === "brush" ? { kind: "draw", zoneId: born, shape } : null });
    return;
  }
  const zone = zoneNow(zoneId);
  if (!zone) return closeZoneStep();
  const before = cellsOfFlat(zone.cells);
  const after = shape === "erase" ? without(before, cells) : joined(before, cells);
  if (after.length === 0) return toast({ kind: "info", text: t("zones.lastCell") });
  if (after.length !== before.length) await updateZone(zoneId, () => ({ cells: flatOfCells(after) }));
}

/** O aperto no mapa com o modo ligado. Ouve a janela inteira: soltar fora do mapa vale, e nada fica preso. */
export function pressZone(stage: Konva.Stage, event: PointerEvent) {
  const { step } = useZoneTool.getState();
  const grid = useApp.getState().state?.battle.map;
  if (!step || !grid) return;
  const cellUnder = ({ clientX, clientY }: PointerEvent) => {
    const box = stage.container().getBoundingClientRect();
    return cellAt(
      stage
        .getAbsoluteTransform()
        .copy()
        .invert()
        .point({ x: clientX - box.left, y: clientY - box.top }),
      grid,
    );
  };
  const start = cellUnder(event);
  if (step.kind === "target") {
    closeZoneStep();
    void updateZone(step.zoneId, () => ({ sendTo: start }));
    return;
  }
  cancelStroke?.();
  let last = start;
  let cells: GridPos[] = [start];
  const preview = () => useZoneTool.setState({ draft: framed(cells, grid.frame) });
  const stop = () => {
    window.removeEventListener("pointermove", move);
    window.removeEventListener("pointerdown", another);
    window.removeEventListener("pointerup", release);
    window.removeEventListener("pointercancel", cancel);
    window.removeEventListener("blur", cancel);
    cancelStroke = null;
  };
  const cancel = () => {
    stop();
    useZoneTool.setState({ draft: null });
  };
  const move = (moved: PointerEvent) => {
    if (moved.pointerId !== event.pointerId) return;
    // O soltar se perdeu (janela do sistema, menu): acaba aqui.
    if (!(moved.buttons & 1)) return release(moved);
    const cell = cellUnder(moved);
    if (cell.col === last.col && cell.row === last.row) return;
    cells = step.shape === "rect" ? cellsBetween(start, cell) : brushed(cells, last, cell, grid.grid);
    last = cell;
    preview();
  };
  // Segundo dedo: é zoom, não desenho.
  const another = (pressed: PointerEvent) => pressed.pointerId !== event.pointerId && cancel();
  const release = (released: PointerEvent) => {
    if (released.pointerId !== event.pointerId) return;
    stop();
    const drawn = framed(cells, grid.frame);
    const done = () => useZoneTool.setState({ draft: null });
    if (drawn.length === 0) return done();
    // A prévia fica até a zona chegar: sem ela, o desenho piscaria.
    void commit(step, drawn).finally(done);
  };
  cancelStroke = cancel;
  window.addEventListener("pointermove", move);
  window.addEventListener("pointerdown", another);
  window.addEventListener("pointerup", release);
  window.addEventListener("pointercancel", cancel);
  window.addEventListener("blur", cancel);
  preview();
}
