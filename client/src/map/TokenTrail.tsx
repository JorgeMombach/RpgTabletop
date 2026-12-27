import { useEffect, useMemo } from "react";
import { Shape } from "react-konva";
import { combatantInEffect, type CombatantView, type GridPos, type MapConfig, type MapEffect } from "@rpg/shared";
import { create } from "zustand";
import { useT } from "../i18n";
import { useDragOffset, useTokenDrag } from "./dragFollow";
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

/** O buraco no fio: o token na mão cresce um pouco (`tokenScale`), e a moldura do chefe passa da borda. */
function holeOf(token: CombatantView, radius: number): { reach: number; square: boolean } {
  const boss = token.boss === true && token.type !== "ally";
  return { reach: radius * (boss ? 1.25 : 1.12), square: boss || token.type === "mob" };
}

function DraggedTrail({ c, tokens, effects, activeIds, grid, view, width }: Props & { c: CombatantView }) {
  const { scale } = view;
  const t = useT();
  const { cells, direct } = useTokenTrail();
  const hand = useDragOffset(c.id);
  // Quem vai junto no arraste do grupo (B-86).
  const followers = useTokenDrag((drag) => drag.followers);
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
    // Os mesmos efeitos que o servidor avisa (`warnOnEnter`): ligados, com dano e sem ser o que anda com ele ou o grupo.
    const damaging = effects.filter(
      (effect) => effect.active && effect.damage && effect.followId !== c.id && !(effect.followId && followers.includes(effect.followId)),
    );
    const harmful = cells.map((pos) => damaging.some((effect) => combatantInEffect(effect, { pos, size: c.size }, grid)));
    return trailThread(cells.map(centerOf), harmful);
  }, [cells, effects, grid, c.id, c.size, followers]);

  // Quem vai junto também fica por cima do fio: a linha reta passa por eles.
  const companions = useMemo(() => tokens.filter((token) => followers.includes(token.id)), [tokens, followers]);

  const body = tokenBody(c, grid);
  if (!body || cells.length === 0) return null;
  const start = centerOf(cells[0]);
  const at = { x: start.x + hand.dx, y: start.y + hand.dy };
  const leaderHole = holeOf(c, body.r);
  const { reach } = leaderHole;
  const holes = [
    { ...leaderHole, ...at },
    ...companions.flatMap((token) => {
      const companionBody = tokenBody(token, grid);
      return companionBody ? [{ ...holeOf(token, companionBody.r), x: companionBody.x + hand.dx, y: companionBody.y + hand.dy }] : [];
    }),
  ];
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
          // O fio passa por baixo dos tokens, que estão noutra camada: aqui, um buraco com a forma de cada um na mão.
          const far = grid.cellPx * 1e5;
          for (const hole of holes) {
            const outside = new Path2D();
            outside.rect(hole.x - far, hole.y - far, far * 2, far * 2);
            if (hole.square) outside.roundRect(hole.x - hole.reach, hole.y - hole.reach, hole.reach * 2, hole.reach * 2, hole.reach * 0.36);
            else outside.arc(hole.x, hole.y, hole.reach, 0, Math.PI * 2);
            ctx.clip(outside, "evenodd");
          }
          drawTrail(ctx, thread, at, c.color, grid.cellPx, 1 / scale);
          ctx.restore();
        }
        drawWalkPlate(ctx, { x: at.x, y: at.y - reach - rise - unit * 0.1 }, unit, direct ? t("walk.direct") : `${feet(steps)} ft`, total, visible);
      }}
    />
  );
}
