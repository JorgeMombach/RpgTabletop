import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { CombatantView, MapConfig } from "@rpg/shared";
import { shapeCenterAt } from "../../client/src/map/geometry";
import {
  addToGroup,
  coherentSelection,
  groupEligible,
  isGroupModifier,
  removeFromSelection,
  toggleInGroup,
  tokensInRect,
  type GroupTable,
  type Selection,
} from "../../client/src/map/groupSelection";

// Seleção múltipla (B-86, fase 2): quem entra no grupo, o principal, a coerência e quem o laço toca, sem tela.
const token = (id: string, col: number, row: number, extra: Partial<CombatantView> = {}): CombatantView => ({
  id,
  name: id,
  type: "mob",
  color: "#fff",
  dexMod: 0,
  initiative: null,
  initRoll: null,
  conditions: [],
  pos: { col, row },
  ...extra,
});

const table = (role: "gm" | "player", allies: CombatantView[], mobs: CombatantView[] = [], npcs: CombatantView[] = []): GroupTable => ({
  self: { id: "ana", role },
  allies,
  battle: { mobs, npcs },
});

const anaAlly = token("ana-ally", 0, 0, { type: "ally", ownerId: "ana" });
const anaPet = token("ana-pet", 1, 0, { type: "ally", ownerId: "ana", summonerId: "ana-ally" });
const anaOffMap = token("ana-off", 0, 0, { type: "ally", ownerId: "ana", pos: null });
const biaAlly = token("bia-ally", 2, 0, { type: "ally", ownerId: "bia" });
const goblin = token("goblin", 3, 0);
const hiddenGoblin = token("hidden", 4, 0, { hidden: true });
const merchant = token("merchant", 5, 0, { type: "npc" });
const allies = [anaAlly, anaPet, anaOffMap, biaAlly];

const none: Selection = { selectedId: null, groupIds: [] };
const only = (selectedId: string): Selection => ({ selectedId, groupIds: [] });
const everyone = new Set(["a", "b", "c", "d"]);

describe("quem pode entrar no grupo", () => {
  it("mestre: todos os que estão no mapa, inclusive ocultos; fora do mapa não", () => {
    const eligible = groupEligible(table("gm", allies, [goblin, hiddenGoblin], [merchant]));
    assert.deepEqual([...eligible].sort(), ["ana-ally", "ana-pet", "bia-ally", "goblin", "hidden", "merchant"]);
  });

  it("jogador: só os próprios aliados no mapa (invocados dele inclusive)", () => {
    const eligible = groupEligible(table("player", allies, [goblin], [merchant]));
    assert.deepEqual([...eligible].sort(), ["ana-ally", "ana-pet"]);
  });
});

describe("Ctrl + clique põe e tira", () => {
  it("o primeiro vira seleção simples; o segundo forma o grupo, com o clicado como principal", () => {
    assert.deepEqual(toggleInGroup(none, "a", everyone), only("a"));
    assert.deepEqual(toggleInGroup(only("a"), "b", everyone), { selectedId: "b", groupIds: ["a", "b"] });
    assert.deepEqual(toggleInGroup({ selectedId: "b", groupIds: ["a", "b"] }, "c", everyone), { selectedId: "c", groupIds: ["a", "b", "c"] });
  });

  it("tirar quem não é o principal mantém o principal; tirar o principal passa para outro do grupo", () => {
    const three: Selection = { selectedId: "c", groupIds: ["a", "b", "c"] };
    assert.deepEqual(toggleInGroup(three, "a", everyone), { selectedId: "c", groupIds: ["b", "c"] });
    assert.deepEqual(toggleInGroup(three, "c", everyone), { selectedId: "b", groupIds: ["a", "b"] });
  });

  it("ficando um só, é a seleção simples; tirando o único selecionado, nada", () => {
    assert.deepEqual(toggleInGroup({ selectedId: "b", groupIds: ["a", "b"] }, "b", everyone), only("a"));
    assert.deepEqual(toggleInGroup(only("a"), "a", everyone), none);
  });

  it("quem não pode entrar não muda nada (o mesmo objeto)", () => {
    const before: Selection = { selectedId: "b", groupIds: ["a", "b"] };
    assert.equal(toggleInGroup(before, "stranger", everyone), before);
  });

  it("o selecionado que não pode estar num grupo (mob visto pelo jogador) sai ao formar um", () => {
    assert.deepEqual(toggleInGroup(only("stranger"), "a", everyone), only("a"));
  });
});

describe("laço", () => {
  it("soma ao grupo e ao selecionado, sem repetir, e mantém o principal", () => {
    assert.deepEqual(addToGroup(only("a"), ["b", "a", "c"], everyone), { selectedId: "a", groupIds: ["a", "b", "c"] });
  });

  it("sem principal, o último tocado vira o principal; sem ninguém tocado, nada muda", () => {
    assert.deepEqual(addToGroup(none, ["a", "b"], everyone), { selectedId: "b", groupIds: ["a", "b"] });
    const before = only("stranger");
    assert.equal(addToGroup(before, [], everyone), before);
    assert.equal(addToGroup(before, ["stranger"], everyone), before);
  });
});

describe("coerência", () => {
  const group: Selection = { selectedId: "c", groupIds: ["a", "b", "c"] };

  it("quem sai da mesa sai do grupo; saindo o principal, outro vira", () => {
    assert.deepEqual(coherentSelection(group, new Set(["b", "c"])), { selectedId: "c", groupIds: ["b", "c"] });
    assert.deepEqual(coherentSelection(group, new Set(["a", "b"])), { selectedId: "b", groupIds: ["a", "b"] });
    assert.deepEqual(coherentSelection(group, new Set(["a"])), only("a"));
    assert.deepEqual(coherentSelection(group, new Set()), none);
  });

  it("nada mudou: o mesmo objeto; sem grupo, a seleção simples fica como está (mesmo fora do mapa)", () => {
    assert.equal(coherentSelection(group, everyone), group);
    const single = only("gone");
    assert.equal(coherentSelection(single, new Set()), single);
  });

  it("principal trocado por fora do grupo (ou solto) desfaz o grupo", () => {
    assert.deepEqual(coherentSelection({ selectedId: "d", groupIds: ["a", "b"] }, everyone), only("d"));
    assert.deepEqual(coherentSelection({ selectedId: null, groupIds: ["a", "b"] }, everyone), none);
  });

  it("outra cena (ou fora da mesa): o grupo se desfaz, o principal segue a regra de sempre", () => {
    assert.deepEqual(coherentSelection(group, null), only("c"));
  });

  it("tirar removidos: só eles saem, e o grupo segue", () => {
    assert.deepEqual(removeFromSelection(group, ["c"]), { selectedId: "b", groupIds: ["a", "b"] });
    assert.deepEqual(removeFromSelection(only("a"), ["a"]), none);
    const single = only("a");
    assert.equal(removeFromSelection(single, ["b"]), single);
  });
});

describe("quem o laço toca", () => {
  const grid: MapConfig = { cellPx: 100, offsetX: 0, offsetY: 0 } as MapConfig;
  const rect = (x1: number, y1: number, x2: number, y2: number) => ({ from: { x: x1, y: y1 }, to: { x: x2, y: y2 } });

  it("basta encostar no desenho do token, em qualquer sentido do arraste", () => {
    // token médio na casa 0,0: centro (50, 50), raio 38
    const list = [token("a", 0, 0, { type: "ally" }), token("b", 3, 0)];
    assert.deepEqual(tokensInRect(list, grid, rect(0, 0, 15, 50)), ["a"]);
    assert.deepEqual(tokensInRect(list, grid, rect(15, 50, 0, 0)), ["a"]);
    assert.deepEqual(tokensInRect(list, grid, rect(0, 0, 10, 100)), []);
    assert.deepEqual(tokensInRect(list, grid, rect(60, 0, 320, 100)), ["a", "b"]);
  });

  it("o redondo não é tocado pelo canto da casa; o quadrado (mob) é", () => {
    const corner = rect(0, 0, 20, 20);
    assert.deepEqual(tokensInRect([token("a", 0, 0, { type: "ally" })], grid, corner), []);
    assert.deepEqual(tokensInRect([token("m", 0, 0)], grid, corner), ["m"]);
  });

  it("token grande: toca pela beirada, longe da casa de apoio; fora do mapa nunca", () => {
    // grande em 0,0 cobre 2 × 2: centro (100, 100), raio 76
    const list = [token("big", 0, 0, { type: "ally", size: "large" }), token("off", 0, 0, { pos: null })];
    assert.deepEqual(tokensInRect(list, grid, rect(170, 100, 400, 110)), ["big"]);
    assert.deepEqual(tokensInRect(list, grid, rect(180, 100, 400, 110)), []);
  });

  it("grid hex e deslocado: usa o mesmo centro do desenho", () => {
    const hex = { cellPx: 100, offsetX: 1000, offsetY: 500, grid: "hexRows" } as MapConfig;
    const list = [token("a", 0, 1, { type: "ally" }), token("big", 4, 4, { type: "ally", size: "huge" })];
    const around = (x: number, y: number) => rect(x - 1, y - 1, x + 1, y + 1);
    const center = shapeCenterAt({ col: 0, row: 1 }, undefined, hex);
    assert.deepEqual(tokensInRect(list, hex, around(center.x, center.y)), ["a"]);
    const big = shapeCenterAt({ col: 4, row: 4 }, "huge", hex);
    assert.deepEqual(tokensInRect(list, hex, around(big.x + 100, big.y)), ["big"]);
    assert.deepEqual(tokensInRect(list, hex, around(center.x + 70, center.y)), []);
  });
});

describe("tecla do grupo", () => {
  it("Ctrl no Windows e Linux; Cmd no Mac, onde Ctrl + clique é o botão direito", () => {
    assert.equal(isGroupModifier({ ctrlKey: true, metaKey: false }, false), true);
    assert.equal(isGroupModifier({ ctrlKey: false, metaKey: true }, false), false);
    assert.equal(isGroupModifier({ ctrlKey: true, metaKey: false }, true), false);
    assert.equal(isGroupModifier({ ctrlKey: false, metaKey: true }, true), true);
  });
});
