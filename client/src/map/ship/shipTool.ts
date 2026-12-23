import { refitShip, shipAt, snapShip, snapShipTurn, type LightPoint, type Ship } from "@rpg/shared";
import { create } from "zustand";
import { useApp } from "../../store";
import { addShip, updateShip } from "../mapHistory";

/**
 * Ferramenta Navio (mestre, docs/design/navio.md): clique na água põe a escuna da prévia; clique num navio escolhe, e
 * arrastar move; com um escolhido, clique fora só solta. A alça da proa gira. Estado próprio, fora do mapa: mexer o
 * mouse redesenha só a prévia (`ShipEditLayer`), não o mapa no React nem o chão da placa.
 */

/** Casas que o ponteiro anda até o aperto virar arraste. */
const DRAG_START = 0.3;

export const useShipDraft = create<{
  /** O mouse no mapa, em casas (`null` = fora dele), e se o Shift solta do grid. */
  hover: LightPoint | null;
  free: boolean;
  /** Navio sendo posto (sem id), movido ou girado, onde ele vai ficar; continua ali até o servidor responder. */
  draft: Omit<Ship, "id"> | null;
}>(() => ({ hover: null, free: false, draft: null }));

/** Aperto em curso; `ship` = o navio embaixo dele (`null` = lugar vazio: põe ao soltar). */
let press: { at: LightPoint; ship: Ship | null; dragged: boolean } | null = null;
/** Pondo ou mudando no servidor: a prévia é dele, e outro clique espera. */
let sending = false;

const shipsOf = () => useApp.getState().state?.battle.ships ?? [];

/** A escuna que o clique ali vai pôr. */
export function shipToPlace(at: LightPoint, free: boolean): Omit<Ship, "id"> {
  const { size, rigging, seed } = useApp.getState().shipBrush;
  const loose = { kind: "schooner" as const, size, rigging, seed, rotation: 0, col: at.x, row: at.y };
  return { ...loose, ...snapShip(loose, free) };
}

/** Outra variação para o próximo navio. */
export function nextShipSeed() {
  useApp.setState(({ shipBrush }) => ({ shipBrush: { ...shipBrush, seed: Math.floor(Math.random() * 2 ** 16) } }));
}

export function pressShip(at: LightPoint) {
  if (sending) return;
  const ships = shipsOf();
  const { selectedShipId } = useApp.getState();
  const ship = shipAt(ships, at);
  const chosen = ships.some((other) => other.id === selectedShipId);
  if (ship || selectedShipId) useApp.setState({ selectedShipId: ship?.id ?? null });
  // com um escolhido, o clique no vazio só solta
  press = ship || !chosen ? { at, ship, dragged: false } : null;
  // no toque o ponteiro não passa antes por ali: a prévia ainda estava no lugar de antes
  useShipDraft.setState({ hover: at });
}

export function moveShip(at: LightPoint, free: boolean) {
  useShipDraft.setState({ hover: at, free });
  if (!press?.ship) return;
  const [alongX, alongY] = [at.x - press.at.x, at.y - press.at.y];
  if (!press.dragged && Math.hypot(alongX, alongY) < DRAG_START) return;
  press.dragged = true;
  const { ship } = press;
  const loose = { ...ship, col: ship.col + alongX, row: ship.row + alongY };
  useShipDraft.setState({ draft: { ...loose, ...snapShip(loose, free) } });
}

export function releaseShip(free: boolean) {
  const released = press;
  press = null;
  if (!released) return;
  if (released.ship) return released.dragged ? commitShipDraft(released.ship) : undefined;
  const placed = shipToPlace(useShipDraft.getState().hover ?? released.at, free);
  sending = true;
  useShipDraft.setState({ draft: placed });
  void addShip(placed)
    .then((result) => {
      if (!result.ok) return;
      nextShipSeed();
      // trocou de ferramenta antes da resposta: nada fica escolhido
      const id = result.ids?.[0];
      if (id && useApp.getState().tool === "ship") useApp.setState({ selectedShipId: id });
    })
    .finally(endSending);
}

/** A alça girou até a direção dada (graus): o navio encaixado continua encaixado; com Shift, gira no lugar. */
export function turnShip(ship: Ship, degrees: number, free: boolean): Omit<Ship, "id"> {
  const rotation = snapShipTurn(degrees, free);
  const draft = { ...ship, ...(free ? { rotation } : refitShip(ship, { rotation })) };
  useShipDraft.setState({ draft });
  return draft;
}

/** Soltou o navio ou a alça: manda só o que mudou de lugar e de giro. */
export function commitShipDraft(ship: Ship) {
  const { draft } = useShipDraft.getState();
  if (!draft || sending) return;
  const changes = {
    ...(draft.col !== ship.col && { col: draft.col }),
    ...(draft.row !== ship.row && { row: draft.row }),
    ...(draft.rotation !== ship.rotation && { rotation: draft.rotation }),
  };
  if (Object.keys(changes).length === 0) return useShipDraft.setState({ draft: null });
  sending = true;
  void updateShip(ship, changes).finally(endSending);
}

function endSending() {
  sending = false;
  useShipDraft.setState({ draft: null });
}

/** Desiste do aperto e da prévia (trocou de ferramenta, segundo dedo, Delete); o que já foi ao servidor fica. */
export function cancelShip() {
  press = null;
  if (!sending) useShipDraft.setState({ draft: null });
}

/** O mouse saiu do mapa: nada vai ser posto; o navio arrastado é solto onde está (quem chama solta). */
export function leaveWithShip() {
  if (press && !press.ship) press = null;
  useShipDraft.setState({ hover: null });
}
