import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { generateScene, PROP_DEFAULTS, type MapProp, type SceneGenOptions, type Wall } from "@rpg/shared";

const SEEDS = Array.from({ length: 12 }, (_, index) => index * 37 + 5);
const BUILT: Pick<SceneGenOptions, "kind" | "levels">[] = [
  { kind: "tavern", levels: [2, 1, 1] },
  { kind: "farm", levels: [1, 2, 1, 1] },
  { kind: "city", levels: [1, 1, 1, 1] },
];

/** Distância (casas) de um ponto à parede mais perto que não é porta nem janela (as que o gerador respeita). */
function toWall(point: { x: number; y: number }, walls: readonly Omit<Wall, "id">[]): number {
  return Math.min(
    ...walls
      .filter((wall) => !wall.door && !wall.window)
      .map(({ from, to }) => {
        const [dx, dy] = [to.col - from.col, to.row - from.row];
        const along = Math.max(0, Math.min(1, ((point.x - from.col) * dx + (point.y - from.row) * dy) / (dx * dx + dy * dy)));
        return Math.hypot(point.x - from.col - along * dx, point.y - from.row - along * dy);
      }),
  );
}

/** A cabeceira: o desenho da cama tem ela à esquerda, a 0,95 casa do centro. */
function headOf(bed: Omit<MapProp, "id">) {
  const angle = (bed.rotation * Math.PI) / 180;
  return { x: bed.col - Math.cos(angle) * 0.95 * bed.size, y: bed.row - Math.sin(angle) * 0.95 * bed.size };
}

describe("gerador: móveis no lugar (B-84)", () => {
  for (const { kind, levels } of BUILT)
    it(`${kind}: cama com a cabeceira na parede, sem barril em cima, e carga fora da parede`, () => {
      let beds = 0;
      let loads = 0;
      for (const seed of SEEDS) {
        const scene = generateScene({ kind, size: "medium", levels, seed });
        const piles = scene.props.filter((prop) => ["barrel", "crates", "sacks", "crate"].includes(prop.kind));
        loads += piles.length;
        for (const pile of piles)
          assert.ok(
            toWall({ x: pile.col, y: pile.row }, scene.walls) >= PROP_DEFAULTS[pile.kind].foot * pile.size - 0.01,
            `${pile.kind} na parede, semente ${seed}`,
          );
        for (const bed of scene.props.filter((prop) => prop.kind === "bed")) {
          beds++;
          assert.ok(toWall(headOf(bed), scene.walls) <= 0.4, `cama longe da parede, semente ${seed}`);
          const upright = Math.round(bed.rotation / 90) % 2 !== 0;
          const [halfCol, halfRow] = upright ? [0.55, 0.95] : [0.95, 0.55];
          const on = piles.find((pile) => Math.abs(pile.col - bed.col) < halfCol * bed.size && Math.abs(pile.row - bed.row) < halfRow * bed.size);
          assert.equal(on, undefined, `carga em cima da cama, semente ${seed}`);
        }
      }
      assert.ok(beds > 5 && loads > 5, `poucos móveis para valer: ${beds} camas, ${loads} cargas`);
    });

  it("masmorra: grilhão e tapeçaria inteiros do lado de dentro da parede", () => {
    let hung = 0;
    for (const seed of SEEDS) {
      const scene = generateScene({ kind: "dungeon", size: "medium", levels: [1, 2, 0], seed });
      for (const prop of scene.props.filter(({ kind }) => kind === "shackles" || kind === "tapestry")) {
        hung++;
        assert.ok(toWall({ x: prop.col, y: prop.row }, scene.walls) >= 0.6 * prop.size, `${prop.kind} na parede, semente ${seed}`);
      }
    }
    assert.ok(hung > 5, `poucos enfeites: ${hung}`);
  });
});
