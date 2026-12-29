import { cellsToRects, geometryOf, LIMITS, sizeOfSpan, paintFog, roomCells, type FogRect, type Storey } from "@rpg/shared";
import { forgetSight } from "../sight";
import { fail, isRecord, requireInt } from "../validate";
import type { Store } from "../store";
import { requireGm } from "./combatants";
import type { HandlerMap } from "./types";
import { onStorey, storeyOf } from "../storey";

function fogRect(raw: unknown): FogRect {
  if (!isRecord(raw)) fail("Área da névoa inválida.");
  const r = raw;
  const lim = LIMITS.gridCoord;
  const side = LIMITS.fogRectSide;
  return {
    col: requireInt(r.col, "Coluna", -lim, lim),
    row: requireInt(r.row, "Linha", -lim, lim),
    w: requireInt(r.w, "Largura", 1, side),
    h: requireInt(r.h, "Altura", 1, side),
  };
}

/** Cobriu: as marcas de "visto por último" que ficaram embaixo somem, e quem sumiu agora não deixa marca. */
function covered(store: Store, storey: Storey, rects: FogRect[]) {
  const inside = (col: number, row: number) => rects.some((r) => col >= r.col && col < r.col + r.w && row >= r.row && row < r.row + r.h);
  // A marca guarda só o lado da forma: no hex (Passo 16) a forma vem da geometria pelo tamanho.
  const { fog } = storey;
  const geometry = geometryOf(storey.map.grid);
  fog.lastSeen = fog.lastSeen.filter((m) => !geometry.footprint(m.pos, sizeOfSpan(m.span)).some((p) => inside(p.col, p.row)));
  // NPC que ficou embaixo é esquecido (se alguém ainda o vê, a visão encontra de novo).
  const npcs = onStorey(storey, store.game.battle.npcs);
  fog.foundNpcs = fog.foundNpcs.filter((id) => {
    const pos = npcs.find((c) => c.id === id)?.pos;
    if (!pos) return true;
    return !geometry.footprint(pos, npcs.find((c) => c.id === id)?.size).some((p) => inside(p.col, p.row));
  });
  forgetSight(storey);
}

/** Névoa de guerra (G): o mestre liga, revela e cobre partes do mapa da cena. */
export const fogHandlers: HandlerMap = {
  "fog:set": (store, player, payload) => {
    requireGm(player);
    const storey = storeyOf(store, player);
    if (typeof payload?.enabled !== "boolean") fail("Informe se a névoa fica ligada.");
    storey.fog.enabled = payload.enabled;
  },

  "fog:paint": (store, player, payload) => {
    requireGm(player);
    const storey = storeyOf(store, player);
    if (typeof payload?.reveal !== "boolean") fail("Informe se é para revelar ou cobrir.");
    if (!Array.isArray(payload.rects) || payload.rects.length === 0) fail("Nada para pintar.");
    if (payload.rects.length > LIMITS.fogRects) fail("Pincelada grande demais: pinte em partes.");
    // Valida tudo antes de pintar.
    const rects = payload.rects.map(fogRect);
    for (const r of rects) paintFog(storey.fog, r, payload.reveal);
    if (!payload.reveal) covered(store, storey, rects);
  },

  "fog:room": (store, player, payload) => {
    requireGm(player);
    if (typeof payload?.reveal !== "boolean") fail("Informe se é para revelar ou cobrir.");
    const raw: Record<string, unknown> = isRecord(payload.cell) ? payload.cell : {};
    const lim = LIMITS.gridCoord;
    const cell = { col: requireInt(raw.col, "Coluna", -lim, lim), row: requireInt(raw.row, "Linha", -lim, lim) };
    const storey = storeyOf(store, player);
    const cells = roomCells(cell, storey.walls, LIMITS.fogRoom, storey.map.grid);
    if (!cells) fail("Essa área não está fechada por paredes e portas: feche o cômodo ou use o pincel ou o retângulo.");
    const rects = cellsToRects(cells);
    for (const r of rects) paintFog(storey.fog, r, payload.reveal);
    if (!payload.reveal) covered(store, storey, rects);
  },

  "fog:vision": (store, player, payload) => {
    requireGm(player);
    const storey = storeyOf(store, player);
    if (typeof payload?.enabled !== "boolean") fail("Informe se a visão dos personagens fica ligada.");
    storey.fog.vision = payload.enabled;
  },

  "fog:range": (store, player, payload) => {
    requireGm(player);
    const storey = storeyOf(store, player);
    const feet = payload?.feet === null ? null : requireInt(payload?.feet, "Alcance", LIMITS.visionFeet.min, LIMITS.visionFeet.max);
    storey.fog.range = feet;
    forgetSight(storey);
  },

  "fog:reset": (store, player) => {
    requireGm(player);
    const storey = storeyOf(store, player);
    storey.fog.revealed = {};
    storey.fog.explored = {};
    storey.fog.lastSeen = [];
    storey.fog.foundNpcs = [];
    // Quem sumiu porque o mapa foi coberto não deixa "?" (antes era preciso cobrir duas vezes).
    forgetSight(storey);
  },
};
