import type { Area, AreaKind, CombatantView, MapConfig } from "@rpg/shared";
import { create } from "zustand";
import { useShallow } from "zustand/react/shallow";
import { useApp } from "../store";
import { AreaShape, areaOrigin } from "./AreaShape";
import type { Point } from "./geometry";
import { tokenCenter } from "./Torch";

/**
 * Prévia da área ao passar o mouse (B-12, docs/design/previas-teste.html): só de quem mira, nada vai para o servidor.
 * Com um token escolhido, cone, linha e cubo saem da borda dele e apontam para o mouse; sem token (ou esfera e
 * cilindro), a origem segue o mouse e o ângulo é o do Q/E (ou Shift + roda). Fica num estado próprio: passar o mouse
 * não redesenha o mapa inteiro no React.
 */
export const useAreaAim = create<{ at: Point | null; angle: number }>(() => ({ at: null, angle: 0 }));

/** Passo do Q/E e do Shift + roda. */
export const AREA_TURN = Math.PI / 12;

/** Formas que saem do conjurador (as redondas são postas à distância). */
const AIMED: ReadonlySet<AreaKind> = new Set(["cone", "line", "cube"]);

/** Opacidade da prévia (aprovada na página de teste). */
const PREVIEW_OPACITY = 0.45;

/** O token de onde a área sai: o escolhido, se está no mapa. */
export function aimCaster(selectedId: string | null, combatants: CombatantView[]): CombatantView | null {
  const chosen = selectedId ? combatants.find((combatant) => combatant.id === selectedId) : undefined;
  return chosen?.pos ? chosen : null;
}

/**
 * A área que a prévia mostra (e que o clique põe) com o mouse em `at`, em pixels do mapa. A origem é livre; `snap`
 * (Shift) prende na casa (B-60).
 */
export function aimedArea(kind: AreaKind, feet: number, at: Point, angle: number, caster: CombatantView | null, grid: MapConfig, snap: boolean): Area {
  if (caster && AIMED.has(kind)) {
    const center = tokenCenter(caster, grid);
    const toward = Math.atan2(at.y - center.y, at.x - center.x);
    const radius = (center.span * grid.cellPx) / 2;
    const edge = { x: center.x + Math.cos(toward) * radius, y: center.y + Math.sin(toward) * radius };
    // em passos de 1°, como o arraste (angleTo)
    const step = Math.PI / 180;
    return { kind, feet, origin: areaOrigin(edge, grid, snap), angle: Math.round(toward / step) * step };
  }
  return { kind, feet, origin: areaOrigin(at, grid, snap), angle };
}

/** A prévia clara e tracejada seguindo o mouse (só com a ferramenta Área e nenhuma área posta). `snap`: Shift segurado. */
export function AreaAimPreview({ grid, scale, caster, snap }: { grid: MapConfig; scale: number; caster: CombatantView | null; snap: boolean }) {
  const { at, angle } = useAreaAim(useShallow((state) => ({ at: state.at, angle: state.angle })));
  const { areaKind, areaFeet } = useApp(useShallow((state) => ({ areaKind: state.areaKind, areaFeet: state.areaFeet })));
  if (!at) return null;
  return (
    <AreaShape
      area={aimedArea(areaKind, areaFeet, at, angle, caster, grid, snap)}
      grid={grid}
      scale={scale}
      color="#d8b47a"
      preview
      opacity={PREVIEW_OPACITY}
    />
  );
}
