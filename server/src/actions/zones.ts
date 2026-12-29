// Zonas com gatilho (B-93, docs/design/zonas-com-gatilho.md): só o mestre desenha, arma e dispara.
import { randomUUID } from "node:crypto";
import {
  cellsInsideFrame,
  GEN_SOUNDS,
  LIMITS,
  type Combatant,
  type GridPos,
  type SoundSource,
  type Storey,
  type TriggerZone,
  type ZoneAlert,
  type ZoneShow,
} from "@rpg/shared";
import { allCombatants, byId } from "../combat";
import type { Store } from "../store";
import { fail, isRecord, requireImage } from "../validate";
import { requireGm } from "./combatants";
import { requireTokenInFrame } from "./frameRule";
import { settleSpots, walkGroup } from "./groups";
import { showHandout } from "./handout";
import { block, line } from "./journal";
import { gridPosOf } from "./map";
import type { HandlerMap } from "./types";
import { onStorey, storeyById, storeyOf, storeyWith } from "../storey";

function idOf(raw: unknown): string {
  return typeof raw === "string" && raw && raw.length <= 64 ? raw : fail("Zona inválida.");
}

/** Casas da zona, sem repetir. */
function cellsOf(raw: unknown): number[] {
  if (!Array.isArray(raw) || raw.length === 0 || raw.length % 2 !== 0) fail("Casas inválidas.");
  if (raw.length > LIMITS.zoneCells * 2) fail("Até {n} casas numa zona.", { n: LIMITS.zoneCells });
  const numbers = raw.filter((value): value is number => Number.isInteger(value) && Math.abs(value) <= LIMITS.gridCoord);
  if (numbers.length !== raw.length) fail("Casas inválidas.");
  const seen = new Set<string>();
  const cells: number[] = [];
  for (let index = 0; index + 1 < numbers.length; index += 2) {
    const key = `${numbers[index]},${numbers[index + 1]}`;
    if (seen.has(key)) continue;
    seen.add(key);
    cells.push(numbers[index], numbers[index + 1]);
  }
  return cells;
}

function revealOf(raw: unknown): string[] {
  if (!Array.isArray(raw)) fail("Zona inválida.");
  if (raw.length > LIMITS.zoneReveal) fail("Até {n} criaturas para revelar numa zona.", { n: LIMITS.zoneReveal });
  return [...new Set(raw.map(idOf))];
}

/** Só a forma: o arquivo pode não estar na pasta agora, e tocar já avisa. */
function sfxOf(raw: unknown): SoundSource {
  if (isRecord(raw)) {
    const generated = (Object.keys(GEN_SOUNDS.sfx) as (keyof typeof GEN_SOUNDS.sfx)[]).find((id) => id === raw.id);
    if (raw.kind === "gen" && generated) return { kind: "gen", id: generated };
    if (raw.kind === "file" && typeof raw.name === "string" && raw.name && raw.name.length <= 255) return { kind: "file", name: raw.name };
  }
  return fail("Som inválido.");
}

/** `null` na imagem = sem imagem. Nada para mostrar = ausente. */
function showOf(raw: unknown): ZoneShow | undefined {
  if (!isRecord(raw)) fail("Zona inválida.");
  const title = line(raw.title, LIMITS.handoutTitle);
  if (title.length > LIMITS.handoutTitle) fail("Título: até {n} letras.", { n: LIMITS.handoutTitle });
  const text = block(raw.text, LIMITS.handoutText);
  if (text.length > LIMITS.handoutText) fail("Texto: até {n} letras.", { n: LIMITS.handoutText });
  const image = raw.image === undefined || raw.image === null ? undefined : requireImage(raw.image, "Imagem", LIMITS.zoneImageChars);
  if (!title && !text && !image) return undefined;
  return { ...(title && { title }), ...(text && { text }), ...(image && { image }) };
}

/** Confere uma zona inteira (da ação ou do arquivo de sessão). Vazios e falsos ficam ausentes. */
export function parseZone(raw: unknown): TriggerZone {
  if (!isRecord(raw)) fail("Zona inválida.");
  const name = line(raw.name, LIMITS.zoneName);
  if (name.length > LIMITS.zoneName) fail("Nome: até {n} letras.", { n: LIMITS.zoneName });
  const note = block(raw.note, LIMITS.zoneNote);
  if (note.length > LIMITS.zoneNote) fail("Nota: até {n} letras.", { n: LIMITS.zoneNote });
  const reveal = raw.reveal === undefined ? [] : revealOf(raw.reveal);
  const show = raw.show === undefined ? undefined : showOf(raw.show);
  return {
    id: idOf(raw.id),
    name,
    cells: cellsOf(raw.cells),
    ...(note && { note }),
    ...(raw.always === true ? { always: true } : raw.spent === true && { spent: true }),
    ...(reveal.length > 0 && { reveal }),
    ...(raw.sound !== undefined && { sound: sfxOf(raw.sound) }),
    ...(show && { show }),
    ...(raw.sendTo !== undefined && { sendTo: gridPosOf(raw.sendTo) ?? fail("Posição inválida.") }),
  };
}

/** A zona, em qualquer andar: o cartão de quem entrou pode ser de um que o mestre não está vendo. */
function findZone(store: Store, id: unknown): { zone: TriggerZone; storey: Storey } {
  const storey = storeyWith(store, "zones", id);
  const zone = storey?.zones.find((other) => other.id === id);
  return storey && zone ? { zone, storey } : fail("Essa zona não existe mais.");
}

function findAlert(store: Store, id: unknown): ZoneAlert {
  return store.zoneAlerts.find((alert) => alert.id === id) ?? fail("Esse aviso não está mais valendo.");
}

/** Com moldura, as casas de fora saem (o retângulo pode passar da borda); a zona que já estava lá não muda sozinha. */
function insideFrame({ map: { frame } }: Storey, cells: number[]): number[] {
  if (!frame) return cells;
  const kept: number[] = [];
  for (let index = 0; index + 1 < cells.length; index += 2) {
    const [col, row] = [cells[index], cells[index + 1]];
    if (cellsInsideFrame(frame, [{ col, row }])) kept.push(col, row);
  }
  return kept.length > 0 ? kept : fail("Fora da moldura.");
}

const samePlace = (one: GridPos | undefined, other: GridPos | undefined) => one?.col === other?.col && one?.row === other?.row;

/** Quem entrou e ainda está no andar da zona. */
function enteredOnMap(store: Store, storey: Storey, alert: ZoneAlert) {
  const entered = alert.entries.flatMap((entry) => {
    const member = byId(store, entry.combatantId);
    return member?.pos && member.storeyId === storey.id ? [{ entry, member }] : [];
  });
  return entered.length > 0 ? entered : fail("Ninguém que entrou está no mapa.");
}

/** Parou antes: os passos depois da entrada saem do andado da vez. */
function takeBackSteps(member: Combatant, steps: number) {
  if (member.walked === undefined) return;
  const walked = member.walked - steps;
  if (walked > 0) member.walked = walked;
  else delete member.walked;
}

export const zoneHandlers: HandlerMap = {
  // Cria ou troca por inteiro; com o `id` de uma apagada, traz de volta (o Desfazer), com a imagem e armada ou não.
  "zone:put": (store, player, payload) => {
    requireGm(player);
    // `spent` não vem daqui: editar o texto não arma de novo.
    const zone = parseZone(isRecord(payload) ? { ...payload, id: payload.id ?? randomUUID(), spent: undefined } : payload);
    const removed = store.removedZones.get(zone.id);
    // Editar e desfazer valem no andar da zona, mesmo que o mestre já veja outro.
    const storey = storeyWith(store, "zones", zone.id) ?? storeyById(store, removed?.storeyId) ?? storeyOf(store, player);
    const current = storey.zones.find(({ id }) => id === zone.id);
    const before = current ?? removed?.zone;
    if (JSON.stringify(before?.cells) !== JSON.stringify(zone.cells)) zone.cells = insideFrame(storey, zone.cells);
    if (zone.sendTo && !samePlace(before?.sendTo, zone.sendTo)) requireTokenInFrame(storey, zone.sendTo, undefined);
    if (!current && storey.zones.length >= LIMITS.zones) fail("Limite de {n} zonas na cena: apague alguma.", { n: LIMITS.zones });
    const image = before?.show?.image;
    if (image && payload.show && payload.show.image === undefined) zone.show = { ...zone.show, image };
    if (before?.spent && !zone.always) zone.spent = true;
    storey.zones = current ? storey.zones.map((other) => (other === current ? zone : other)) : [...storey.zones, zone];
    store.removedZones.delete(zone.id);
    return [zone.id];
  },

  "zone:remove": (store, player, payload) => {
    requireGm(player);
    const { zone, storey } = findZone(store, payload?.id);
    storey.zones = storey.zones.filter((other) => other !== zone);
    store.zoneAlerts = store.zoneAlerts.filter((alert) => alert.zoneId !== zone.id);
    store.removedZones.set(zone.id, { zone, storeyId: storey.id });
  },

  "zone:arm": (store, player, payload) => {
    requireGm(player);
    const { zone } = findZone(store, payload?.id);
    if (typeof payload.armed !== "boolean") fail("Valor inválido.");
    if (payload.armed) delete zone.spent;
    else if (zone.always) fail("Esta zona avisa sempre: desligue essa opção para desarmar.");
    else zone.spent = true;
  },

  "zone:show": (store, player, payload) => {
    requireGm(player);
    const { show } = findZone(store, findAlert(store, payload?.id).zoneId).zone;
    if (!show) fail("Esta zona não tem nada para mostrar.");
    return [showHandout(store, show)];
  },

  "zone:send": (store, player, payload) => {
    requireGm(player);
    const alert = findAlert(store, payload?.id);
    const { zone, storey } = findZone(store, alert.zoneId);
    const { sendTo } = zone;
    const { to } = payload;
    if (to !== "target" && to !== "entrance") fail("Valor inválido.");
    const target = to === "target" ? (sendTo ?? fail("Esta zona não leva a lugar nenhum.")) : undefined;
    const entered = enteredOnMap(store, storey, alert);
    const going = new Set(entered.map(({ member }) => member.id));
    const spots = settleSpots(
      storey,
      onStorey(storey, allCombatants(store)).filter((other) => !going.has(other.id)),
      entered.map(({ entry, member }) => ({ member, pos: target ?? entry.entrance, placed: true })),
    );
    if (!target) for (const { entry, member } of entered) if (samePlace(member.pos ?? undefined, entry.arrival)) takeBackSteps(member, entry.stepsPast);
    // Levado pelo mestre: não soma no andado nem dispara outra zona.
    walkGroup(store, storey, spots, { direct: true, carried: true });
    return entered.map(({ member }) => member.id);
  },

  "zone:dismiss": (store, player, payload) => {
    requireGm(player);
    const alert = findAlert(store, payload?.id);
    store.zoneAlerts = store.zoneAlerts.filter((other) => other !== alert);
  },
};
