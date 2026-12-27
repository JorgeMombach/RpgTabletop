import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { CombatantView } from "@rpg/shared";
import { gmActionBlock, groupConditionState, groupMembers, idsWithoutCondition, otherConditions, shouldHideGroup } from "../../client/src/map/groupActions";

// Seleção múltipla (B-86, fase 3): o que o grupo pode fazer e sobre quem cada ação vale, sem tela.
const member = (id: string, extra: Partial<CombatantView> = {}): CombatantView => ({
  id,
  name: id,
  type: "mob",
  color: "#fff",
  dexMod: 0,
  initiative: null,
  initRoll: null,
  conditions: [],
  pos: { col: 0, row: 0 },
  ...extra,
});
const withConditions = (id: string, ...names: string[]) => member(id, { conditions: names.map((name) => ({ id: `${id}-${name}`, name, rounds: null })) });

describe("ocultar e remover em grupo", () => {
  const mob = member("goblin");
  const merchant = member("mercador", { type: "npc" });
  const ally = member("thorin", { type: "ally" });
  const summonedByAlly = member("lobo", { type: "ally", summonerId: "thorin" });
  const summonedByMob = member("esqueleto", { type: "mob", summonerId: "goblin" });

  it("mestre: só mobs e NPCs, invocados deles inclusive", () => {
    assert.equal(gmActionBlock("gm", [mob, merchant, summonedByMob]), null);
  });

  it("mestre: um aliado (ou invocado de aliado) no grupo bloqueia o grupo inteiro", () => {
    assert.equal(gmActionBlock("gm", [mob, ally]), "ally");
    assert.equal(gmActionBlock("gm", [mob, summonedByAlly]), "ally");
  });

  it("jogador nunca", () => {
    assert.equal(gmActionBlock("player", [ally, summonedByAlly]), "player");
  });
});

describe("ocultar ou revelar", () => {
  it("alguém visível: oculta todos; todos ocultos: revela", () => {
    assert.equal(shouldHideGroup([member("a", { hidden: true }), member("b")]), true);
    assert.equal(shouldHideGroup([member("a"), member("b")]), true);
    assert.equal(shouldHideGroup([member("a", { hidden: true }), member("b", { hidden: true })]), false);
  });
});

describe("condições do grupo", () => {
  const members = [withConditions("a", "Caído", "abençoado"), withConditions("b", "caído"), withConditions("c")];

  it("acesa com todos, meio acesa com alguns, apagada com ninguém; maiúsculas não importam", () => {
    assert.equal(groupConditionState(members.slice(0, 2), "Caído"), "all");
    assert.equal(groupConditionState(members, "Caído"), "some");
    assert.equal(groupConditionState(members, "Abençoado"), "some");
    assert.equal(groupConditionState(members, "Cego"), "none");
    assert.equal(groupConditionState([], "Cego"), "none");
  });

  it("pôr só em quem não tem", () => {
    assert.deepEqual(idsWithoutCondition(members, "CAÍDO"), ["c"]);
    assert.deepEqual(idsWithoutCondition(members, "Cego"), ["a", "b", "c"]);
    assert.deepEqual(idsWithoutCondition(members.slice(0, 2), "caído"), []);
  });
});

describe("condições escritas à mão", () => {
  it("as que alguém do grupo tem e não estão na grade, uma vez só, na ordem em que aparecem", () => {
    const members = [withConditions("a", "Caído", "Abençoado"), withConditions("b", "abençoado", "Voando"), withConditions("c", "CAÍDO")];
    assert.deepEqual(otherConditions(members), ["Abençoado", "Voando"]);
    assert.deepEqual(otherConditions([withConditions("d", "Cego")]), []);
  });
});

describe("quem está no grupo", () => {
  it("na ordem do grupo, sem quem já saiu da mesa", () => {
    const table = [member("a"), member("b"), member("c")];
    assert.deepEqual(
      groupMembers(table, ["c", "sumiu", "a"]).map((found) => found.id),
      ["c", "a"],
    );
  });
});
