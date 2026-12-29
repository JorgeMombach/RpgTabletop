import { randomUUID } from "node:crypto";
import { cutUnder, LIMITS, WALL_STYLES, WALL_THICKNESS, type GridPos, type Wall, type WallStyle } from "@rpg/shared";
import { eraseWall, pathOf } from "../erase";
import { fail, isRecord, requireNumber } from "../validate";
import { requireGm } from "./combatants";
import { requirePointsInFrame } from "./frameRule";
import type { HandlerMap } from "./types";
import { pieceStorey, storeyOf } from "../storey";

/**
 * Ponta da parede, em casas do grid: inteira no canto (traço "nos cantos") ou fracionada (traço livre, L5),
 * guardada em centésimos de casa.
 */
function corner(raw: unknown): GridPos {
  const p = raw as GridPos | undefined;
  const ok = (n: unknown) => typeof n === "number" && Number.isFinite(n) && Math.abs(n) <= LIMITS.gridCoord;
  if (!p || !ok(p.col) || !ok(p.row)) fail("Ponta da parede inválida.");
  const cent = (n: number) => Math.round(n * 100) / 100;
  return { col: cent(p.col), row: cent(p.row) };
}

function styleOf(raw: unknown): WallStyle {
  return WALL_STYLES.find((style) => style === raw) ?? fail("Desenho de parede inválido.");
}

/** Valida as pontas, a porta e o desenho de uma parede (do mestre ou do arquivo de sessão), sem o id. */
export function parseWall(raw: unknown): Omit<Wall, "id"> {
  const w: Record<string, unknown> = isRecord(raw) ? raw : {};
  const from = corner(w.from);
  const to = corner(w.to);
  const len = Math.max(Math.abs(to.col - from.col), Math.abs(to.row - from.row));
  // Menos de um décimo de casa: foi um clique, não um traço.
  if (len < 0.1) fail("Parede curta demais: arraste de uma ponta à outra.");
  if (len > LIMITS.wallLength) fail("Parede longa demais (máximo de {n} casas): trace em partes.", { n: LIMITS.wallLength });
  const out: Omit<Wall, "id"> = { from, to };
  if (w.thickness !== undefined) {
    const { min, max } = WALL_THICKNESS;
    const t = requireNumber(w.thickness, "Espessura da parede", min, max);
    // Em centésimos de casa; a espessura padrão fica sem campo.
    const cent = Math.round(t * 100) / 100;
    if (cent !== WALL_THICKNESS.default) out.thickness = cent;
  }
  if (w.door !== undefined) {
    const d = w.door;
    if (!isRecord(d) || typeof d.open !== "boolean") fail("Porta inválida.");
    out.door = { open: d.open };
    if (d.locked === true) out.door.locked = true;
    if (d.secret === true) out.door.secret = true;
  }
  if (w.window !== undefined) {
    if (out.door) fail("Escolha porta ou janela, não as duas.");
    const pane = w.window;
    if (!isRecord(pane) || (pane.closed !== undefined && typeof pane.closed !== "boolean")) fail("Janela inválida.");
    out.window = pane.closed === true ? { closed: true } : {};
  }
  if (w.style !== undefined) out.style = styleOf(w.style);
  return out;
}

function findWall(walls: Wall[], id: unknown): Wall {
  return walls.find((w) => w.id === id) ?? fail("Parede não encontrada.");
}

export const wallHandlers: HandlerMap = {
  "wall:add": (store, player, payload) => {
    requireGm(player);
    const storey = storeyOf(store, player);
    if (payload?.door === true && payload.window === true) fail("Escolha porta ou janela, não as duas.");
    const wall: Wall = { id: randomUUID(), ...parseWall({ from: payload?.from, to: payload?.to, thickness: payload?.thickness, style: payload?.style }) };
    requirePointsInFrame(storey, [
      { x: wall.from.col, y: wall.from.row },
      { x: wall.to.col, y: wall.to.row },
    ]);
    if (payload.door === true) wall.door = { open: false };
    if (payload.window === true) wall.window = {};
    // Porta e janela por cima de paredes alinhadas cortam essas paredes (docs/design/paredes.md).
    const { cut, pieces } = wall.door || wall.window ? cutUnder(wall, storey.walls) : { cut: [], pieces: [] };
    const placed = pieces.map((piece): Wall => ({ id: randomUUID(), ...piece }));
    if (storey.walls.length - cut.length + placed.length + 1 > LIMITS.walls) fail("Limite de {n} paredes e portas no mapa.", { n: LIMITS.walls });
    storey.walls = [...storey.walls.filter((w) => !cut.includes(w)), ...placed, wall];
    return [wall.id, ...placed.map((piece) => piece.id)];
  },

  "wall:remove": (store, player, payload) => {
    requireGm(player);
    const storey = pieceStorey(store, player, "walls", payload?.id);
    const wall = findWall(storey.walls, payload?.id);
    storey.walls = storey.walls.filter((w) => w !== wall);
  },

  "wall:erase": (store, player, payload) => {
    requireGm(player);
    const raw = payload?.points;
    const coord = (n: unknown) => typeof n === "number" && Number.isFinite(n) && Math.abs(n) <= LIMITS.gridCoord;
    if (!Array.isArray(raw) || raw.length < 2 || raw.length % 2 !== 0 || raw.length > LIMITS.eraserNumbers || !raw.every(coord))
      fail("Caminho da borracha inválido.");
    const { min, max } = LIMITS.wallEraserRadius;
    const radius = requireNumber(payload.radius, "Tamanho da borracha", min, max);
    const path = pathOf(raw);
    const storey = storeyOf(store, player);
    const out: Wall[] = [];
    const ids: string[] = [];
    for (const w of storey.walls) {
      const left = eraseWall(w, path, radius);
      if (left === null) {
        out.push(w);
        continue;
      }
      // Os trechos que sobram continuam a parede (mesma espessura e desenho), com ids novos.
      for (const part of left) {
        const piece: Wall = { id: randomUUID(), ...part, ...(w.thickness !== undefined && { thickness: w.thickness }), ...(w.style && { style: w.style }) };
        out.push(piece);
        ids.push(piece.id);
      }
    }
    if (out.length > LIMITS.walls) fail("Limite de {n} paredes e portas no mapa.", { n: LIMITS.walls });
    storey.walls = out;
    return ids;
  },

  "wall:style": (store, player, payload) => {
    requireGm(player);
    const ids = payload?.ids;
    if (!Array.isArray(ids) || ids.length === 0 || ids.length > LIMITS.walls) fail("Paredes inválidas.");
    const storey = pieceStorey(store, player, "walls", ids[0]);
    const style = payload.style === null ? null : styleOf(payload.style);
    // Confere todas antes de mudar alguma.
    const targets = ids.map((id) => findWall(storey.walls, id));
    for (const w of targets) {
      if (style) w.style = style;
      else delete w.style;
    }
  },

  "wall:clear": (store, player) => {
    requireGm(player);
    const storey = storeyOf(store, player);
    storey.walls = [];
  },

  "window:set": (store, player, payload) => {
    requireGm(player);
    const storey = pieceStorey(store, player, "walls", payload?.id);
    const target = findWall(storey.walls, payload?.id);
    if (!target.window) fail("Isso é uma parede, não uma janela.");
    if (typeof payload.closed !== "boolean") fail("Valor inválido.");
    target.window = payload.closed ? { closed: true } : {};
  },

  "door:set": (store, player, payload) => {
    const storey = pieceStorey(store, player, "walls", payload?.id);
    const { door } = findWall(storey.walls, payload?.id);
    const gm = player.role === "gm";
    // Para o jogador, a porta secreta é parede: a mesma resposta, para a recusa não entregar qual é.
    if (!door || (!gm && door.secret)) fail("Isso é uma parede, não uma porta.");
    const flags = ["open", "locked", "secret"] as const;
    for (const k of flags) if (payload[k] !== undefined && typeof payload[k] !== "boolean") fail("Valor inválido.");
    if (!gm) {
      // Jogador só abre e fecha, e só a porta que ele vê e que não está trancada.
      if (payload.locked !== undefined || payload.secret !== undefined) fail("Só o mestre tranca ou esconde portas.");
      if (door.locked) fail("A porta está trancada.");
    }
    if (payload.open !== undefined) door.open = payload.open;
    if (payload.locked !== undefined) {
      if (payload.locked) door.locked = true;
      else delete door.locked;
    }
    if (payload.secret !== undefined) {
      if (payload.secret) door.secret = true;
      else delete door.secret;
    }
  },
};
