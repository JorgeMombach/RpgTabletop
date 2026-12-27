import { useEffect, useMemo } from "react";
import { Shape } from "react-konva";
import { combatantInEffect, type CombatantView, type GridPos, type MapConfig, type MapEffect } from "@rpg/shared";
import { create } from "zustand";
import { useT } from "../i18n";
import { useDragOffset } from "./dragFollow";
import { tokenBody } from "./fxBody";
import { cellCenter, tokenOffset } from "./geometry";
import { drawTrail, drawWalkPlate, trailThread } from "./trailArt";

/**
 * Rastro do token que esta pessoa está arrastando (B-85): as casas desde a saída. O `Token` escreve só quando muda de
 * casa; onde a mão está agora vem do `useTokenDrag`. `direct`: Ctrl segurado, vai largar sem caminho.
 */
export const useTokenTrail = create<{ id: string | null; cells: GridPos[]; direct: boolean }>(() => ({ id: null, cells: [], direct: false }));

export function endTokenTrail(id: string) {
  if (useTokenTrail.getState().id === id) useTokenTrail.setState({ id: null, cells: [], direct: false });
}

interface Props {
  tokens: CombatantView[];
  effects: MapEffect[];
  /** Quem está na vez: o contador mostra também o total do turno. */
  activeIds: ReadonlySet<string>;
  grid: MapConfig;
  view: { x: number; scale: number };
  /** Largura do mapa na tela: a plaquinha não sai por ela. */
  width: number;
}

/** O fio por onde o token passou e a plaquinha com quanto andou. Só soma: o app não limita o movimento (ADR-06). */
export function TokenTrail(props: Props) {
  const id = useTokenTrail((trail) => trail.id);
  const c = props.tokens.find((token) => token.id === id);
  return c ? <DraggedTrail {...props} c={c} /> : null;
}

function DraggedTrail({ c, effects, activeIds, grid, view, width }: Props & { c: CombatantView }) {
  const { scale } = view;
  const t = useT();
  const { cells, direct } = useTokenTrail();
  const hand = useDragOffset(c.id);
  // Ctrl com a mão parada também troca a plaquinha.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Control" || event.key === "Meta") useTokenTrail.setState({ direct: event.type === "keydown" });
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("keyup", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("keyup", onKey);
    };
  }, []);

  const offset = tokenOffset(c.size, grid);
  const centerOf = (cell: GridPos) => {
    const center = cellCenter(cell, grid);
    return { x: center.x + offset.x, y: center.y + offset.y };
  };
  const thread = useMemo(() => {
    // Os mesmos efeitos que o servidor avisa (`warnOnEnter`): ligados, com dano e sem ser o que anda com ele.
    const damaging = effects.filter((effect) => effect.active && effect.damage && effect.followId !== c.id);
    const harmful = cells.map((pos) => damaging.some((effect) => combatantInEffect(effect, { pos, size: c.size }, grid)));
    return trailThread(cells.map(centerOf), harmful);
  }, [cells, effects, grid, c.id, c.size]);

  const body = tokenBody(c, grid);
  if (!body || cells.length === 0) return null;
  const start = centerOf(cells[0]);
  const at = { x: start.x + hand.dx, y: start.y + hand.dy };
  const boss = c.boss === true && c.type !== "ally";
  // O token na mão cresce um pouco (`tokenScale`), e a moldura do chefe passa da borda.
  const reach = body.r * (boss ? 1.25 : 1.12);
  const square = boss || c.type === "mob";
  // Em cima do token; voando, acima da plaquinha da altura.
  const rise = c.elevation ? Math.min(body.r * 2, grid.cellPx * 0.76) * 0.95 : 0;
  // Longe ou no celular, a plaquinha não fica ilegível; de perto, não toma a tela.
  const unit = Math.min(Math.max(grid.cellPx, 40 / scale), 96 / scale);
  const margin = 6;
  const visible = { from: (margin - view.x) / scale, to: (width - margin - view.x) / scale };
  const steps = cells.length - 1;
  const feet = (count: number) => count * grid.feetPerCell;
  const total = activeIds.has(c.id) && !direct ? t("walk.turn", { feet: feet((c.walked ?? 0) + steps) }) : null;

  return (
    <Shape
      listening={false}
      sceneFunc={(kctx) => {
        const ctx = kctx._context;
        if (steps > 0 && !direct) {
          ctx.save();
          // O fio passa por baixo do token, que está noutra camada: aqui, um buraco com a forma dele.
          const outside = new Path2D();
          const far = grid.cellPx * 1e5;
          outside.rect(at.x - far, at.y - far, far * 2, far * 2);
          if (square) outside.roundRect(at.x - reach, at.y - reach, reach * 2, reach * 2, reach * 0.36);
          else outside.arc(at.x, at.y, reach, 0, Math.PI * 2);
          ctx.clip(outside, "evenodd");
          drawTrail(ctx, thread, at, c.color, grid.cellPx, 1 / scale);
          ctx.restore();
        }
        drawWalkPlate(ctx, { x: at.x, y: at.y - reach - rise - unit * 0.1 }, unit, direct ? t("walk.direct") : `${feet(steps)} ft`, total, visible);
      }}
    />
  );
}
