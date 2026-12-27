import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { LIMITS, type ActionResult } from "@rpg/shared";
import { act, join, stateWhere, useServer, type Client } from "./helpers";

// B-87: dano em área pelo log. Um `roll:apply` resolve vários alvos (inteiro, metade ou nada), tudo ou nada.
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
  const socket = await client(`10.7.0.${ipSeq++}`);
  await join(socket, name);
  return socket;
}

const game = () => ctx.server.store.game;
const entryOf = (logId: string) => game().log.find((entry) => entry.id === logId)!;
const combatant = (id: string) => [...game().allies, ...game().battle.mobs].find((found) => found.id === id)!;
const hpOf = (ids: string[]) => ids.map((id) => combatant(id).hp);

/** Mestre, Ana com Thorin (30 de vida) e três goblins (20 de vida). */
async function setup() {
  const gm = await client();
  await join(gm, "Mestre");
  const ana = await player("Ana");
  const [thorin] = idsOf(await act(ana, "ally:create", { name: "Thorin", hpMax: 30, dexMod: 1 }));
  const goblins: string[] = [];
  for (let index = 1; index <= 3; index++) goblins.push(...idsOf(await act(gm, "mob:add", { name: `Goblin ${index}`, hpMax: 20, dexMod: 2 })));
  return { gm, ana, thorin, goblins };
}

/** Dano do mestre nos alvos, com o total fixado em 9 (ímpar) para a conta da metade. */
async function damageOfNine(gm: Client, targetIds: string[]): Promise<string> {
  const [logId] = idsOf(await act(gm, "dice:roll", { expr: "1d2+7", kind: "damage", targetIds }));
  entryOf(logId).roll!.total = 9;
  return logId;
}

describe("dano em área: inteiro, metade ou nada", () => {
  it("sem `share`, vai o total inteiro em cada alvo da lista", async () => {
    const { gm, goblins } = await setup();
    const logId = await damageOfNine(gm, goblins);
    idsOf(await act(gm, "roll:apply", { logId, targetIds: goblins }));
    assert.deepEqual(hpOf(goblins), [11, 11, 11]);
    assert.deepEqual(entryOf(logId).applied, goblins);
    assert.equal(entryOf(logId).shares, undefined);
  });

  it("metade arredonda para baixo e fica registrada por alvo", async () => {
    const { gm, goblins } = await setup();
    const [first, second] = goblins;
    const logId = await damageOfNine(gm, goblins);
    idsOf(await act(gm, "roll:apply", { logId, targetIds: [first], share: "half" }));
    idsOf(await act(gm, "roll:apply", { logId, targetIds: [second], share: "full" }));
    assert.deepEqual(hpOf(goblins), [16, 11, 20]);
    assert.deepEqual(entryOf(logId).applied, [first, second]);
    assert.deepEqual(entryOf(logId).shares, { [first]: "half" });
  });

  it("nada não mexe na vida, nem pede Concentração, nem apaga o desfazer; o alvo fica resolvido", async () => {
    const { gm, goblins } = await setup();
    const [goblin] = goblins;
    await act(gm, "condition:add", { id: goblin, name: "Concentração" });
    await act(gm, "hp:change", { id: goblin, delta: -3 });
    const logId = await damageOfNine(gm, [goblin]);
    const before = game().log.length;
    idsOf(await act(gm, "roll:apply", { logId, targetIds: [goblin], share: "none" }));
    assert.equal(combatant(goblin).hp, 17);
    assert.equal(game().log.length, before, "nenhum aviso novo no log");
    assert.deepEqual(entryOf(logId).applied, [goblin]);
    assert.deepEqual(entryOf(logId).shares, { [goblin]: "none" });
    assert.match(errorOf(await act(gm, "roll:apply", { logId, targetIds: [goblin] })), /já recebeu/);
    idsOf(await act(gm, "hp:undo", { id: goblin }));
    assert.equal(combatant(goblin).hp, 20);
  });

  it("oito alvos se resolvem numa ação", async () => {
    const { gm, goblins } = await setup();
    const many = [...goblins];
    for (let index = 4; index <= LIMITS.attackTargets; index++)
      many.push(...idsOf(await act(gm, "mob:add", { name: `Goblin ${index}`, hpMax: 20, dexMod: 2 })));
    const logId = await damageOfNine(gm, many);
    idsOf(await act(gm, "roll:apply", { logId, targetIds: many, share: "half" }));
    assert.deepEqual(
      hpOf(many),
      many.map(() => 16),
    );
    assert.equal(Object.keys(entryOf(logId).shares ?? {}).length, LIMITS.attackTargets);
  });
});

describe("dano em área: tudo ou nada", () => {
  it("um alvo inválido, repetido, já resolvido ou sem permissão derruba a lista inteira", async () => {
    const { gm, ana, thorin, goblins } = await setup();
    const [first, second, third] = goblins;
    const logId = await damageOfNine(gm, [first, second, thorin]);
    const refused = async (targetIds: string[], message: RegExp, socket: Client = gm) => {
      assert.match(errorOf(await act(socket, "roll:apply", { logId, targetIds })), message);
    };
    await refused([], /pelo menos um alvo/);
    await refused([first, first], /repetido/);
    await refused([first, third], /não foi alvo/);
    await refused(
      Array.from({ length: LIMITS.attackTargets + 1 }, (_, index) => `alvo-${index}`),
      /No máximo/,
    );
    await refused([thorin, first], /Sem permissão/, ana);
    assert.deepEqual(hpOf([first, second, thorin]), [20, 20, 30]);
    assert.equal(entryOf(logId).applied, undefined);

    idsOf(await act(gm, "roll:apply", { logId, targetIds: [second], share: "none" }));
    await refused([first, second], /já recebeu/);
    assert.equal(combatant(first).hp, 20);
    assert.deepEqual(entryOf(logId).applied, [second]);
  });

  it("recusa uma parte que não existe", async () => {
    const { gm, goblins } = await setup();
    const logId = await damageOfNine(gm, goblins);
    // Valor de fora do contrato, como um cliente mexido mandaria.
    const res = await act(gm, "roll:apply", JSON.parse(JSON.stringify({ logId, targetIds: goblins, share: "double" })));
    assert.match(errorOf(res), /inteiro, metade ou nada/);
    assert.deepEqual(hpOf(goblins), [20, 20, 20]);
  });

  it("cura só se aplica inteira", async () => {
    const { gm, goblins } = await setup();
    await act(gm, "hp:change", { id: goblins[0], delta: -10 });
    const [logId] = idsOf(await act(gm, "dice:roll", { expr: "1d2+3", kind: "heal", targetIds: goblins }));
    for (const share of ["half", "none"] as const) {
      assert.match(errorOf(await act(gm, "roll:apply", { logId, targetIds: goblins, share })), /Cura só se aplica inteira/);
    }
    assert.equal(combatant(goblins[0]).hp, 10);
    assert.equal(entryOf(logId).applied, undefined);
    idsOf(await act(gm, "roll:apply", { logId, targetIds: goblins, share: "full" }));
    assert.equal(combatant(goblins[0]).hp, 10 + entryOf(logId).roll!.total);
  });

  it("rolagem secreta: só o mestre resolve, nem que seja com nada", async () => {
    const { gm, ana, thorin } = await setup();
    const [logId] = idsOf(await act(ana, "dice:roll", { expr: "1d2+3", kind: "damage", secret: true, targetIds: [thorin] }));
    assert.match(errorOf(await act(ana, "roll:apply", { logId, targetIds: [thorin], share: "none" })), /secreta/);
    idsOf(await act(gm, "roll:apply", { logId, targetIds: [thorin], share: "half" }));
    assert.deepEqual(entryOf(logId).shares, { [thorin]: "half" });
  });
});

describe("dano em área: o que o jogador recebe", () => {
  it("nem `applied` nem `shares` levam o id de um mob escondido", async () => {
    const { gm, ana, thorin, goblins } = await setup();
    const [hidden] = goblins;
    await act(gm, "combatant:setHidden", { id: hidden, hidden: true });
    const logId = await damageOfNine(gm, [hidden, thorin]);
    idsOf(await act(gm, "roll:apply", { logId, targetIds: [hidden], share: "half" }));
    const seen = stateWhere(ana, (state) => state.log.some((entry) => entry.id === logId && entry.applied !== undefined));
    idsOf(await act(gm, "roll:apply", { logId, targetIds: [thorin], share: "none" }));
    const entry = (await seen).log.find((found) => found.id === logId)!;
    assert.deepEqual(entry.applied, [thorin]);
    assert.deepEqual(entry.shares, { [thorin]: "none" });
    assert.ok(!JSON.stringify(entry).includes(hidden), "o id do mob escondido não vai em lugar nenhum da linha");
  });
});
