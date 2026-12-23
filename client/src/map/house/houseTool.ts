import { houseAt, refitHouse, snapHouse, snapHouseTurn, type House, type LightPoint } from "@rpg/shared";
import { create } from "zustand";
import { useApp } from "../../store";
import { addHouse, updateHouse } from "../mapHistory";

/**
 * Ferramenta Casa (mestre, docs/design/gerador.md): clique no chão põe a casa da prévia, e a próxima já vem com outra
 * variação; clique numa casa escolhe, e arrastar move; com uma escolhida, clique fora só solta. A alça gira. Estado
 * próprio, fora do mapa: mexer o mouse redesenha só a prévia (`HouseEditLayer`).
 */

/** Casas que o ponteiro anda até o aperto virar arraste. */
const DRAG_START = 0.3;

export const useHouseDraft = create<{
  /** O mouse no mapa, em casas (`null` = fora dele), e se o Shift solta do grid. */
  hover: LightPoint | null;
  free: boolean;
  /** Casa sendo posta (sem id), movida ou girada, onde ela vai ficar; continua ali até o servidor responder. */
  draft: Omit<House, "id"> | null;
}>(() => ({ hover: null, free: false, draft: null }));

/** Aperto em curso; `house` = a casa embaixo dele (`null` = lugar vazio: põe ao soltar). */
let press: { at: LightPoint; house: House | null; dragged: boolean } | null = null;
/** Pondo ou mudando no servidor: a prévia é dela, e outro clique espera. */
let sending = false;

const housesOf = () => useApp.getState().state?.battle.houses ?? [];

/** A casa que o clique ali vai pôr. */
export function houseToPlace(at: LightPoint, free: boolean): Omit<House, "id"> {
  const loose = { ...useApp.getState().houseBrush, col: at.x, row: at.y };
  return { ...loose, ...snapHouse(loose, free) };
}

/** Outra variação para a próxima casa. */
export function nextHouseSeed() {
  useApp.setState(({ houseBrush }) => ({ houseBrush: { ...houseBrush, seed: Math.floor(Math.random() * 2 ** 16) } }));
}

export function pressHouse(at: LightPoint) {
  if (sending) return;
  const houses = housesOf();
  const { selectedHouseId } = useApp.getState();
  const house = houseAt(houses, at);
  const chosen = houses.some((other) => other.id === selectedHouseId);
  if (house || selectedHouseId) useApp.setState({ selectedHouseId: house?.id ?? null });
  // com uma escolhida, o clique no vazio só solta
  press = house || !chosen ? { at, house, dragged: false } : null;
  // no toque o ponteiro não passa antes por ali: a prévia ainda estava no lugar de antes
  useHouseDraft.setState({ hover: at });
}

export function moveHouse(at: LightPoint, free: boolean) {
  useHouseDraft.setState({ hover: at, free });
  if (!press?.house) return;
  const [alongX, alongY] = [at.x - press.at.x, at.y - press.at.y];
  if (!press.dragged && Math.hypot(alongX, alongY) < DRAG_START) return;
  press.dragged = true;
  const { house } = press;
  const loose = { ...house, col: house.col + alongX, row: house.row + alongY };
  useHouseDraft.setState({ draft: { ...loose, ...snapHouse(loose, free) } });
}

export function releaseHouse(free: boolean) {
  const released = press;
  press = null;
  if (!released) return;
  if (released.house) return released.dragged ? commitHouseDraft(released.house) : undefined;
  const placed = houseToPlace(useHouseDraft.getState().hover ?? released.at, free);
  sending = true;
  useHouseDraft.setState({ draft: placed });
  // a casa posta não fica escolhida: o próximo clique já põe outra (uma rua inteira em poucos cliques)
  void addHouse(placed)
    .then((result) => {
      if (result.ok) nextHouseSeed();
    })
    .finally(endSending);
}

/** A alça girou até a direção dada (graus): a casa encaixada continua encaixada; com Shift, gira no lugar. */
export function turnHouse(house: House, degrees: number, free: boolean): Omit<House, "id"> {
  const rotation = snapHouseTurn(degrees, free);
  const draft = { ...house, ...(free ? { rotation } : refitHouse(house, { rotation })) };
  useHouseDraft.setState({ draft });
  return draft;
}

/** Soltou a casa ou a alça: manda só o que mudou de lugar e de giro. */
export function commitHouseDraft(house: House) {
  const { draft } = useHouseDraft.getState();
  if (!draft || sending) return;
  const changes = {
    ...(draft.col !== house.col && { col: draft.col }),
    ...(draft.row !== house.row && { row: draft.row }),
    ...(draft.rotation !== house.rotation && { rotation: draft.rotation }),
  };
  if (Object.keys(changes).length === 0) return useHouseDraft.setState({ draft: null });
  sending = true;
  void updateHouse(house, changes).finally(endSending);
}

function endSending() {
  sending = false;
  useHouseDraft.setState({ draft: null });
}

/** Desiste do aperto e da prévia (trocou de ferramenta, segundo dedo, Delete); o que já foi ao servidor fica. */
export function cancelHouse() {
  press = null;
  if (!sending) useHouseDraft.setState({ draft: null });
}

/** O mouse saiu do mapa: nada vai ser posto; a casa arrastada é solta onde está (quem chama solta). */
export function leaveWithHouse() {
  if (press && !press.house) press = null;
  useHouseDraft.setState({ hover: null });
}
