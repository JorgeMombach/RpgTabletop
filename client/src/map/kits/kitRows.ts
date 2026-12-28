import type { KitPieces } from "@rpg/shared";
import type { MessageKey } from "../../i18n/pt-BR";
import { PROP_LABEL } from "../props/propLabels";

/** Uma linha da lista do que vai no conjunto: uma criatura, um baú, ou as peças iguais juntas ("Barril × 3"). */
export interface KitRow {
  key: string;
  /** Nome próprio (criatura, baú, efeito) ou o do tipo da peça. */
  label: { name: string } | { message: MessageKey };
  ids: string[];
  /** `follows`: fica de fora porque o mestre desmarcou a peça de que ela depende (a parede da arandela, quem conjurou). */
  state: "in" | "out" | "follows";
}

type Named = { id: string; name: string };
/** O que a lista lê das peças: vale para as do estado e para as do arquivo. */
type Listed = Omit<KitPieces, "mobs" | "npcs"> & { mobs: Named[]; npcs: Named[] };

/** Criaturas primeiro; depois as peças, as de um tipo numa linha só. `effectName` traduz o efeito sem nome próprio. */
export function kitRows(found: Listed, chosen: Listed, without: ReadonlySet<string>, effectName: (effect: KitPieces["effects"][number]) => string): KitRow[] {
  const chosenIds = new Set(Object.values(chosen).flatMap((list: { id: string }[]) => list.map(({ id }) => id)));
  const row = (key: string, label: KitRow["label"], ids: string[]): KitRow => ({
    key,
    label,
    ids,
    state: ids.some((id) => chosenIds.has(id)) ? "in" : ids.every((id) => without.has(id)) ? "out" : "follows",
  });
  const single = ({ id, name }: Named) => row(id, { name }, [id]);
  const grouped = <Piece extends { id: string }>(pieces: Piece[], messageOf: (piece: Piece) => MessageKey) => {
    const groups = new Map<MessageKey, string[]>();
    for (const piece of pieces) groups.set(messageOf(piece), [...(groups.get(messageOf(piece)) ?? []), piece.id]);
    return [...groups].map(([message, ids]) => row(message, { message }, ids));
  };
  return [
    ...[...found.mobs, ...found.npcs].map(single),
    ...found.chests.map(single),
    ...found.effects.map((effect) => single({ id: effect.id, name: effectName(effect) })),
    ...grouped(found.walls, (wall) => (wall.door ? "kits.door" : wall.window ? "kits.window" : "kits.wall")),
    ...grouped(found.houses, () => "kits.house"),
    ...grouped(found.ships, () => "kits.ship"),
    ...grouped(found.bridges, () => "kits.bridge"),
    ...grouped(found.stairs, () => "kits.stair"),
    ...grouped(found.torches, ({ style }) => `torches.${style}`),
    ...grouped(found.props, ({ kind }) => PROP_LABEL[kind]),
  ];
}
