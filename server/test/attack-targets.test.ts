import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { LIMITS, type ActionResult, type Area } from "@rpg/shared";
import { act, join, stateWhere, useServer, type Client } from "./helpers";

// B-30: ataque com alvo (efeito de um token no outro), marcação de acerto e o que cada um recebe.
const { ctx, client } = useServer();

function idsOf(res: ActionResult): string[] {
  assert.ok(res.ok, res.ok ? "" : res.error);
  return res.ids ?? [];
}

function errorOf(res: ActionResult): string {
  assert.equal(res.ok, false, "deveria recusar");
  return res.ok ? "" : res.error;
}

let ipSeq = 1;
async function player(name: string): Promise<Client> {
  const s = await client(`10.8.0.${ipSeq++}`);
  await join(s, name);
  return s;
}

const game = () => ctx.server.store.game;
const lastLog = () => game().log.at(-1)!;
const sphere = (col: number, row: number): Area => ({ kind: "sphere", origin: { col, row }, angle: 0, feet: 20 });

/** Mestre, Ana com Thorin, Bia com Lia e um Goblin 2 do mestre (fora de combate). */
async function setup() {
  const g = await client();
  await join(g, "Mestre");
  const ana = await player("Ana");
  const bia = await player("Bia");
  const [thorin] = idsOf(await act(ana, "ally:create", { name: "Thorin", hpMax: 20, dexMod: 1 }));
  const [lia] = idsOf(await act(bia, "ally:create", { name: "Lia", hpMax: 15, dexMod: 3 }));
  const [goblin] = idsOf(await act(g, "mob:add", { name: "Goblin 2", hpMax: 7, dexMod: 2 }));
  return { g, ana, bia, thorin, lia, goblin };
}

describe("rolar com alvo", () => {
  it("o ataque guarda quem atacou, os alvos e o efeito", async () => {
    const { ana, thorin, goblin } = await setup();
    const fx = { element: "corte", form: "golpe" } as const;
    assert.ok((await act(ana, "dice:roll", { expr: "1d20+5", kind: "attack", targetIds: [goblin], fx })).ok);
    const entry = lastLog();
    assert.equal(entry.byId, thorin);
    assert.deepEqual(entry.targetIds, [goblin]);
    assert.deepEqual(entry.fx, fx);
    assert.equal(entry.outcome, undefined);
  });

  it("o mestre rola como o goblin, mirando numa área", async () => {
    const { g, goblin } = await setup();
    const [fogo] = idsOf(await act(g, "effect:add", { name: "Bola de fogo", preset: "fire", area: sphere(6, 6), casterId: null }));
    assert.ok((await act(g, "dice:roll", { expr: "8d6", kind: "damage", asId: goblin, targetEffectId: fogo, fx: { element: "fogo", form: "feixe" } })).ok);
    assert.equal(lastLog().byId, goblin);
    assert.equal(lastLog().targetEffectId, fogo);
  });

  it("sem alvo, a rolagem fica como sempre (o efeito é ignorado)", async () => {
    const { ana } = await setup();
    assert.ok((await act(ana, "dice:roll", { expr: "1d20", kind: "attack", targetIds: [], fx: { element: "fogo", form: "feixe" } })).ok);
    const entry = lastLog();
    assert.equal(entry.byId, undefined);
    assert.equal(entry.targetIds, undefined);
    assert.equal(entry.fx, undefined);
  });

  it("recusa alvo que não existe, repetido, demais, efeito inválido e alvo fora de ataque ou dano, sem rolar", async () => {
    const { ana, goblin } = await setup();
    const before = game().log.length;
    assert.match(errorOf(await act(ana, "dice:roll", { expr: "1d20", kind: "attack", targetIds: ["nao-existe"] })), /Combatente não encontrado/);
    assert.match(errorOf(await act(ana, "dice:roll", { expr: "1d20", kind: "attack", targetIds: [goblin, goblin] })), /Alvo repetido/);
    const many = Array.from({ length: LIMITS.attackTargets + 1 }, (_, i) => `alvo-${i}`);
    assert.match(errorOf(await act(ana, "dice:roll", { expr: "1d20", kind: "attack", targetIds: many })), /No máximo/);
    // Payload fora do contrato, como um cliente adulterado mandaria.
    const badFx = JSON.parse('{ "element": "lava", "form": "golpe" }');
    assert.match(errorOf(await act(ana, "dice:roll", { expr: "1d20", kind: "attack", targetIds: [goblin], fx: badFx })), /Efeito do ataque inválido/);
    assert.match(errorOf(await act(ana, "dice:roll", { expr: "1d20", targetIds: [goblin] })), /Alvo só em ataque, dano ou cura/);
    assert.match(errorOf(await act(ana, "dice:roll", { expr: "1d20", kind: "damage", targetEffectId: "nao-existe" })), /Efeito não encontrado/);
    assert.equal(game().log.length, before, "recusa não deixa linha no log");
  });
});

describe("acertou ou errou", () => {
  it("quem rolou marca e troca; o mestre também; null tira", async () => {
    const { g, ana, goblin } = await setup();
    const [attackId] = idsOf(await act(ana, "dice:roll", { expr: "1d20+5", kind: "attack", targetIds: [goblin] }));
    const entry = () => game().log.find((e) => e.id === attackId)!;
    assert.ok((await act(ana, "roll:outcome", { logId: attackId, outcome: "miss" })).ok);
    assert.equal(entry().outcome, "miss");
    assert.ok((await act(g, "roll:outcome", { logId: attackId, outcome: "hit" })).ok);
    assert.equal(entry().outcome, "hit");
    assert.ok((await act(ana, "roll:outcome", { logId: attackId, outcome: null })).ok);
    assert.equal(entry().outcome, undefined);
  });

  it("outro jogador não marca; linha de dano não tem acerto", async () => {
    const { ana, bia, goblin } = await setup();
    const [attackId] = idsOf(await act(ana, "dice:roll", { expr: "1d20+5", kind: "attack", targetIds: [goblin] }));
    assert.match(errorOf(await act(bia, "roll:outcome", { logId: attackId, outcome: "hit" })), /Só quem rolou ou o mestre/);
    const [damageId] = idsOf(await act(ana, "dice:roll", { expr: "1d8", kind: "damage" }));
    assert.match(errorOf(await act(ana, "roll:outcome", { logId: damageId, outcome: "hit" })), /num ataque/);
    assert.match(errorOf(await act(ana, "roll:outcome", { logId: "nao-existe", outcome: "hit" })), /Rolagem não encontrada/);
  });

  it("rolar o dano no mesmo alvo marca acertou; marcado errou, fica errou", async () => {
    const { ana, goblin } = await setup();
    const [first] = idsOf(await act(ana, "dice:roll", { expr: "1d20+5", kind: "attack", targetIds: [goblin] }));
    await act(ana, "dice:roll", { expr: "1d8+3", kind: "damage", targetIds: [goblin] });
    assert.equal(game().log.find((e) => e.id === first)!.outcome, "hit");

    const [second] = idsOf(await act(ana, "dice:roll", { expr: "1d20+5", kind: "attack", targetIds: [goblin] }));
    await act(ana, "roll:outcome", { logId: second, outcome: "miss" });
    await act(ana, "dice:roll", { expr: "1d8+3", kind: "damage", targetIds: [goblin] });
    assert.equal(game().log.find((e) => e.id === second)!.outcome, "miss");
  });

  it("dano em outro alvo, ou só no ataque mais antigo, não marca", async () => {
    const { ana, goblin, lia } = await setup();
    const [onGoblin] = idsOf(await act(ana, "dice:roll", { expr: "1d20+5", kind: "attack", targetIds: [goblin] }));
    await act(ana, "dice:roll", { expr: "1d8+3", kind: "damage", targetIds: [lia] });
    assert.equal(game().log.find((e) => e.id === onGoblin)!.outcome, undefined);
    // Um ataque mais novo em Lia: o dano no goblin não volta para o ataque antigo.
    await act(ana, "dice:roll", { expr: "1d20+5", kind: "attack", targetIds: [lia] });
    await act(ana, "dice:roll", { expr: "1d8+3", kind: "damage", targetIds: [goblin] });
    assert.equal(game().log.find((e) => e.id === onGoblin)!.outcome, undefined);
  });

  it("em combate, o dano só marca o ataque do mesmo turno", async () => {
    const { g, ana, bia, thorin, lia, goblin } = await setup();
    await act(ana, "init:set", { id: thorin, value: 20 });
    await act(g, "init:set", { id: goblin, value: 15 });
    await act(bia, "init:set", { id: lia, value: 10 });
    assert.ok((await act(g, "combat:start", {})).ok);
    const [attackId] = idsOf(await act(ana, "dice:roll", { expr: "1d20+5", kind: "attack", targetIds: [goblin] }));
    await act(g, "combat:next", {});
    await act(g, "combat:next", {});
    await act(g, "combat:next", {}); // de volta na vez de Thorin, no round seguinte
    await act(ana, "dice:roll", { expr: "1d8+3", kind: "damage", targetIds: [goblin] });
    assert.equal(game().log.find((e) => e.id === attackId)!.outcome, undefined);
  });
});

describe("efeito salvo em ataque, arma e magia", () => {
  it("guarda o efeito; editar sem ele volta a adivinhar pelo nome", async () => {
    const { ana, thorin } = await setup();
    const sheet = () => game().allies.find((a) => a.id === thorin)!;
    const [attackId] = idsOf(await act(ana, "attack:upsert", { id: thorin, name: "Sopro", damage: "2d6", element: "relampago" }));
    assert.equal(sheet().attacks?.[0].element, "relampago");
    await act(ana, "attack:upsert", { id: thorin, attackId, name: "Sopro", damage: "2d6" });
    assert.equal(sheet().attacks?.[0].element, undefined);

    const [itemId] = idsOf(await act(ana, "item:upsert", { id: thorin, name: "Martelo", qty: 1, bonus: 5, damage: "1d8+3", element: "impacto" }));
    assert.equal(sheet().inventory?.find((item) => item.id === itemId)?.element, "impacto");
    await act(ana, "item:upsert", { id: thorin, itemId, name: "Martelo", qty: 1, bonus: 5, damage: "1d8+3", element: null });
    assert.equal(sheet().inventory?.find((item) => item.id === itemId)?.element, undefined);

    const [spellId] = idsOf(await act(ana, "spell:add", { id: thorin, name: "Raio de gelo", level: 0, bonus: 5, damage: "1d8", element: "frio" }));
    assert.equal(sheet().spells?.find((spell) => spell.id === spellId)?.element, "frio");
  });

  it("recusa efeito que não existe, sem salvar nada", async () => {
    const { ana, thorin } = await setup();
    const badElement = JSON.parse('"lava"');
    assert.match(errorOf(await act(ana, "attack:upsert", { id: thorin, name: "Sopro", damage: "2d6", element: badElement })), /Efeito do ataque inválido/);
    assert.match(errorOf(await act(ana, "spell:add", { id: thorin, name: "Lava", level: 1, damage: "2d6", element: badElement })), /Efeito do ataque inválido/);
    const sheet = game().allies.find((a) => a.id === thorin)!;
    assert.equal(sheet.attacks?.length ?? 0, 0);
    assert.equal(sheet.spells?.length ?? 0, 0);
  });
});

describe("o que o jogador recebe", () => {
  it("mob escondido atacando: o jogador recebe o alvo, sem o id de quem atacou", async () => {
    const { g, ana, thorin, goblin } = await setup();
    await act(g, "combatant:setHidden", { id: goblin, hidden: true });
    const seen = stateWhere(ana, (s) => s.log.some((e) => e.kind === "attack"));
    await act(g, "dice:roll", { expr: "1d20+4", kind: "attack", asId: goblin, targetIds: [thorin], fx: { element: "perfuracao", form: "projetil" } });
    const entry = (await seen).log.find((e) => e.kind === "attack")!;
    assert.equal(entry.byId, undefined);
    assert.deepEqual(entry.targetIds, [thorin]);
    assert.deepEqual(entry.fx, { element: "perfuracao", form: "projetil" });
    // O mestre recebe tudo.
    assert.equal(lastLog().byId, goblin);
  });

  it("atacando um mob escondido: o jogador não recebe o id dele; a saída de quem atacou continua", async () => {
    const { g, ana, lia, goblin } = await setup();
    await act(g, "combatant:setHidden", { id: goblin, hidden: true });
    const seen = stateWhere(ana, (s) => s.log.some((e) => e.kind === "damage"));
    await act(g, "dice:roll", { expr: "2d6", kind: "damage", asId: lia, targetIds: [goblin], fx: { element: "fogo", form: "feixe" } });
    const entry = (await seen).log.find((e) => e.kind === "damage")!;
    assert.equal(entry.byId, lia, "Lia é aliada: vai sempre");
    assert.equal(entry.targetIds, undefined);
    assert.deepEqual(entry.fx, { element: "fogo", form: "feixe" }, "a saída de Lia ainda aparece");
  });
});
