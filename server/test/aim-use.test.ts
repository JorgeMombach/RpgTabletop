import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { aimKeptFor, type AimPurpose } from "../../client/src/aimUse";

const cleric = { id: "bia", type: "ally" } as const;
const fighter = { id: "ana", type: "ally" } as const;
const goblin = { id: "goblin", type: "mob" } as const;
const wolf = { id: "lobo", type: "mob" } as const;
const used = (...entries: [string, AimPurpose][]) => new Map(entries);

describe("mira: o alvo do ataque não é curado, nem o da cura atacado (B-105)", () => {
  it("cura depois do ataque: o inimigo atacado sai, a aliada recém-mirada fica", () => {
    assert.deepEqual(aimKeptFor("heal", [goblin, fighter], used(["goblin", "harm"]), cleric), ["ana"]);
  });

  it("ataque depois da cura: a aliada curada sai", () => {
    assert.deepEqual(aimKeptFor("harm", [fighter, goblin], used(["ana", "heal"]), cleric), ["goblin"]);
  });

  it("a mesma coisa de novo mantém os alvos; o que ninguém usou também fica", () => {
    assert.deepEqual(aimKeptFor("harm", [goblin, wolf], used(["goblin", "harm"]), cleric), ["goblin", "lobo"]);
    assert.deepEqual(aimKeptFor("heal", [goblin], used(), cleric), ["goblin"], "mirou de propósito, sem ter atacado");
  });

  it("feriu a aliada sem querer: ela continua na mira da cura", () => {
    assert.deepEqual(aimKeptFor("heal", [fighter], used(["ana", "harm"]), cleric), ["ana"]);
    assert.deepEqual(aimKeptFor("heal", [fighter, goblin], used(["ana", "harm"], ["goblin", "harm"]), undefined), ["ana"], "o mestre, sem ninguém escolhido");
  });

  it("o goblin que atacou a Ana e cura o lobo não cura a Ana", () => {
    assert.deepEqual(aimKeptFor("heal", [fighter, wolf], used(["ana", "harm"]), goblin), ["lobo"]);
  });
});
