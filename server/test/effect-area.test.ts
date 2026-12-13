import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { combatantInEffect, geometryOf, type Area, type GridPos, type Size } from "@rpg/shared";

/** Quem está dentro de um efeito no chão (B-27): alguma casa do token com o centro dentro da área. */

const SQUARE = { feetPerCell: 5, grid: undefined };
const area = (kind: Area["kind"], feet: number, angle = 0): Area => ({ kind, origin: { col: 4, row: 4 }, angle, feet });
const token = (col: number, row: number, size?: Size) => ({ pos: { col, row } as GridPos, size });

describe("token dentro da área do efeito", () => {
  it("esfera de 10 ft: a casa do centro conta; a que só encosta no círculo, não", () => {
    const sphere = { area: area("sphere", 10) };
    assert.equal(combatantInEffect(sphere, token(4, 4), SQUARE), true);
    assert.equal(combatantInEffect(sphere, token(2, 3), SQUARE), true, "centro (2,5; 3,5) a 1,58 casa");
    assert.equal(combatantInEffect(sphere, token(5, 5), SQUARE), false, "centro a 2,12 casas, raio 2");
    assert.equal(combatantInEffect({ area: area("cylinder", 10) }, token(6, 3), SQUARE), false);
  });

  it("token grande conta se só uma das casas dele cai na área", () => {
    const sphere = { area: area("sphere", 10) };
    assert.equal(combatantInEffect(sphere, token(6, 4), SQUARE), false, "médio ao lado fica fora");
    assert.equal(combatantInEffect(sphere, token(5, 4, "large"), SQUARE), true, "grande pega a borda com (5,4)");
    assert.equal(combatantInEffect(sphere, token(5, 5, "huge"), SQUARE), false, "enorme: a casa mais perto, (5,5), fica a 2,12");
  });

  it("cone de 15 ft para a direita: na frente conta, atrás e de lado não", () => {
    const cone = { area: area("cone", 15) };
    assert.equal(combatantInEffect(cone, token(5, 4), SQUARE), true);
    assert.equal(combatantInEffect(cone, token(6, 4), SQUARE), true);
    assert.equal(combatantInEffect(cone, token(6, 5), SQUARE), false, "o cone abre meia casa por casa: em (6,5; 5,5) ainda não chega");
    assert.equal(combatantInEffect(cone, token(3, 4), SQUARE), false, "atrás da origem");
    assert.equal(combatantInEffect(cone, token(4, 2), SQUARE), false, "de lado, perto da origem");
    assert.equal(combatantInEffect(cone, token(7, 4), SQUARE), false, "depois do fim do cone");
  });

  it("linha e cubo pelo polígono do 5e", () => {
    const line = { area: { kind: "line" as const, origin: { col: 4, row: 4.5 }, angle: 0, feet: 30 } };
    assert.equal(combatantInEffect(line, token(8, 4), SQUARE), true);
    assert.equal(combatantInEffect(line, token(8, 3), SQUARE), false, "a linha tem 5 ft de largura: uma fileira");
    assert.equal(combatantInEffect(line, token(10, 4), SQUARE), false, "depois dos 30 ft");
    const cube = { area: { kind: "cube" as const, origin: { col: 2, row: 2 }, angle: 0, feet: 10 } };
    assert.equal(combatantInEffect(cube, token(2, 1), SQUARE), true);
    assert.equal(combatantInEffect(cube, token(3, 2), SQUARE), true);
    assert.equal(combatantInEffect(cube, token(4, 2), SQUARE), false);
    assert.equal(combatantInEffect(cube, token(1, 1), SQUARE), false, "atrás da face de origem");
  });

  it("pintura: vale a casa pintada, de qualquer casa do token; fora do mapa não conta", () => {
    const painted = { area: area("cube", 5), cells: [1, 2, 7, 7] };
    assert.equal(combatantInEffect(painted, token(1, 2), SQUARE), true);
    assert.equal(combatantInEffect(painted, token(2, 2), SQUARE), false);
    assert.equal(combatantInEffect(painted, token(0, 1, "large"), SQUARE), true);
    assert.equal(combatantInEffect(painted, token(4, 4), SQUARE), false, "a área (cubo) não vale na pintura");
    assert.equal(combatantInEffect(painted, { pos: null }, SQUARE), false);
  });

  it("hex: o raio é contado em hexes a partir do centro", () => {
    const hex = { feetPerCell: 5, grid: "hexRows" as const };
    const center = geometryOf("hexRows").center({ col: 4, row: 4 });
    const sphere = { area: { kind: "sphere" as const, origin: { col: center.x, row: center.y }, angle: 0, feet: 5 } };
    assert.equal(combatantInEffect(sphere, token(4, 4), hex), true);
    assert.equal(combatantInEffect(sphere, token(5, 4), hex), true, "vizinho a 1 hex, na borda do raio");
    assert.equal(combatantInEffect(sphere, token(6, 4), hex), false);
  });
});
