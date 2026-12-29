// Marcadores na cena (B-91, docs/design/marcadores-cena.md): só o mestre põe, muda e apaga.
import { randomUUID } from "node:crypto";
import { LIMITS, SCENE_MARKER_ICONS, type SceneMarker } from "@rpg/shared";
import { fail, isRecord } from "../validate";
import { requireGm } from "./combatants";
import { requirePointsInFrame } from "./frameRule";
import { block, line } from "./journal";
import type { HandlerMap } from "./types";
import { pieceStorey } from "../storey";

function idOf(raw: unknown): string {
  return typeof raw === "string" && raw && raw.length <= 64 ? raw : fail("Marcador inválido.");
}

/** Coordenada em casas, em centésimos; o marcador fica em qualquer ponto. */
function coordinate(raw: unknown): number {
  if (typeof raw !== "number" || !Number.isFinite(raw) || Math.abs(raw) > LIMITS.gridCoord) fail("Posição do marcador inválida.");
  return Math.round(raw * 100) / 100;
}

/** Confere um marcador inteiro (da ação ou do arquivo de sessão). Vazios e falsos ficam ausentes. */
export function parseSceneMarker(raw: unknown): SceneMarker {
  if (!isRecord(raw)) fail("Marcador inválido.");
  const name = line(raw.name, LIMITS.markerName);
  if (name.length > LIMITS.markerName) fail("Nome: até {n} letras.", { n: LIMITS.markerName });
  const text = block(raw.text, LIMITS.markerText);
  if (text.length > LIMITS.markerText) fail("Texto: até {n} letras.", { n: LIMITS.markerText });
  const note = block(raw.note, LIMITS.markerNote);
  if (note.length > LIMITS.markerNote) fail("Nota: até {n} letras.", { n: LIMITS.markerNote });
  return {
    id: idOf(raw.id),
    col: coordinate(raw.col),
    row: coordinate(raw.row),
    icon: SCENE_MARKER_ICONS.find((icon) => icon === raw.icon) ?? fail("Ícone inválido."),
    name,
    text,
    ...(note && { note }),
    ...(raw.journalId !== undefined && { journalId: idOf(raw.journalId) }),
    ...(raw.shared === true && { shared: true }),
  };
}

export const markerHandlers: HandlerMap = {
  // Cria ou troca por inteiro; com o `id` de um apagado, traz de volta (o Desfazer).
  "marker:put": (store, player, payload) => {
    requireGm(player);
    const { journal } = store.game;
    const storey = pieceStorey(store, player, "markers", payload?.id);
    const marker = parseSceneMarker(isRecord(payload) ? { ...payload, id: payload.id ?? randomUUID() } : payload);
    const current = storey.markers.find(({ id }) => id === marker.id);
    // Moldura posta depois dele: editar no lugar pode, mover para fora não.
    const moved = current?.col !== marker.col || current.row !== marker.row;
    if (moved) requirePointsInFrame(storey, [{ x: marker.col, y: marker.row }]);
    if (!current && storey.markers.length >= LIMITS.sceneMarkers) fail("Limite de {n} marcadores na cena: apague algum.", { n: LIMITS.sceneMarkers });
    // Entrada apagada nesse meio-tempo: o marcador fica sem a ligação.
    if (!journal.some(({ id }) => id === marker.journalId)) delete marker.journalId;
    storey.markers = current ? storey.markers.map((other) => (other === current ? marker : other)) : [...storey.markers, marker];
    return [marker.id];
  },

  "marker:remove": (store, player, payload) => {
    requireGm(player);
    const storey = pieceStorey(store, player, "markers", payload?.id);
    const marker = storey.markers.find(({ id }) => id === payload?.id) ?? fail("Esse marcador não existe mais.");
    storey.markers = storey.markers.filter((other) => other !== marker);
  },
};
