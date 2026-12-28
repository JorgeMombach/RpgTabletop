import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { LIMITS, type ActionPayloads, type ActionResult, type Area } from "@rpg/shared";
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
      Array.from({ length: LIMITS.areaTargets + 1 }, (_, index) => `alvo-${index}`),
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

describe("dano em área: a área mirada vira lista de alvos (B-87, fase 2)", () => {
  const sphere = (col: number, row: number): Area => ({ kind: "sphere", origin: { col, row }, angle: 0, feet: 20 });
  const place = async (gm: Client, id: string, col: number, row: number) => idsOf(await act(gm, "token:move", { id, pos: { col, row } }));

  /** Bola de fogo em (6,6) com Thorin e os goblins 1 e 2 dentro; o goblin 3 fora da área. */
  async function fireball() {
    const table = await setup();
    const { gm, thorin, goblins } = table;
    await place(gm, thorin, 6, 6);
    await place(gm, goblins[0], 5, 6);
    await place(gm, goblins[1], 7, 6);
    await place(gm, goblins[2], 15, 6);
    const [fire] = idsOf(await act(gm, "effect:add", { name: "Bola de fogo", preset: "fire", area: sphere(6, 6), casterId: null }));
    return { ...table, fire };
  }

  it("o dano lista todos os que estão dentro, aliados também; quem está fora ou sem token no mapa, não", async () => {
    const { gm, thorin, goblins, fire } = await fireball();
    await act(gm, "mob:add", { name: "Reserva", hpMax: 5, dexMod: 0 });
    const [logId] = idsOf(await act(gm, "dice:roll", { expr: "8d6", kind: "damage", targetEffectId: fire }));
    assert.deepEqual(new Set(entryOf(logId).targetIds), new Set([thorin, goblins[0], goblins[1]]));
    assert.equal(entryOf(logId).targetEffectId, fire);
    idsOf(await act(gm, "roll:apply", { logId, targetIds: entryOf(logId).targetIds!, share: "none" }));
  });

  it("ataque e cura na área continuam sem lista, e a área vazia também", async () => {
    const { gm, goblins, fire } = await fireball();
    for (const kind of ["attack", "heal"] as const) {
      const [logId] = idsOf(await act(gm, "dice:roll", { expr: "1d20", kind, targetEffectId: fire }));
      assert.equal(entryOf(logId).targetIds, undefined, kind);
    }
    const [far] = idsOf(await act(gm, "effect:add", { name: "Longe", preset: "fire", area: sphere(30, 30), casterId: null }));
    const [logId] = idsOf(await act(gm, "dice:roll", { expr: "8d6", kind: "damage", targetEffectId: far }));
    assert.equal(entryOf(logId).targetIds, undefined);
    assert.equal(goblins.length, 3);
  });

  it("quem já estava na mira vem primeiro, sem repetir; só ele marca acertou no ataque", async () => {
    const { gm, goblins, fire } = await fireball();
    const [first, second, outside] = goblins;
    const [onSecond] = idsOf(await act(gm, "dice:roll", { expr: "1d20", kind: "attack", asId: outside, targetIds: [second] }));
    const [logId] = idsOf(await act(gm, "dice:roll", { expr: "8d6", kind: "damage", asId: outside, targetIds: [outside, first], targetEffectId: fire }));
    const { targetIds } = entryOf(logId);
    assert.deepEqual(targetIds?.slice(0, 2), [outside, first]);
    assert.equal(targetIds?.length, 4);
    assert.equal(entryOf(onSecond).outcome, undefined, "estar na área não diz que o ataque de antes acertou");
  });

  it("o jogador não recebe o mob escondido que está na área; o mestre recebe", async () => {
    const { gm, ana, goblins, fire } = await fireball();
    await act(gm, "combatant:setHidden", { id: goblins[1], hidden: true });
    const arrived = stateWhere(ana, (state) => state.log.some((entry) => entry.kind === "damage"));
    const [logId] = idsOf(await act(ana, "dice:roll", { expr: "8d6", kind: "damage", targetEffectId: fire }));
    assert.ok(entryOf(logId).targetIds?.includes(goblins[1]));
    const seenIds = (await arrived).log.find((entry) => entry.id === logId)?.targetIds;
    assert.ok(seenIds?.includes(goblins[0]));
    assert.ok(!seenIds?.includes(goblins[1]));
  });

  it("até 30 na área, resolvidos de uma vez; o que passa fica de fora e só o mestre é avisado", async () => {
    const { gm, ana, fire } = await fireball();
    // As 36 casas do meio da área, menos as três já ocupadas por Thorin e pelos goblins.
    const free = Array.from({ length: 36 }, (_, index) => ({ col: 3 + (index % 6), row: 3 + Math.floor(index / 6) })).filter(
      ({ col, row }) => row !== 6 || col < 5 || col > 7,
    );
    for (const { col, row } of free.slice(0, LIMITS.areaTargets)) {
      const [mob] = idsOf(await act(gm, "mob:add", { name: "Rato", hpMax: 9, dexMod: 0 }));
      await place(gm, mob, col, row);
    }
    const arrived = stateWhere(ana, (state) => state.log.some((entry) => entry.kind === "damage"));
    const [logId] = idsOf(await act(gm, "dice:roll", { expr: "1d4", kind: "damage", targetEffectId: fire }));
    const targetIds = entryOf(logId).targetIds!;
    assert.equal(targetIds.length, LIMITS.areaTargets);
    const notice = game().log.find((entry) => entry.system && /limite de 30/.test(entry.text));
    assert.equal(notice?.textParams?.n, 3);
    assert.equal(notice?.hidden, true);
    assert.ok(!(await arrived).log.some((entry) => entry.id === notice?.id));
    idsOf(await act(gm, "roll:apply", { logId, targetIds, share: "half" }));
    assert.equal(entryOf(logId).applied?.length, LIMITS.areaTargets);
  });

  it("área só marcada, sem fixar: o dano lista quem está dentro, com o efeito saindo de quem rolou (B-97)", async () => {
    const { gm, thorin, goblins } = await fireball();
    const fx = { element: "fogo", form: "projetil" } as const;
    const [logId] = idsOf(await act(gm, "dice:roll", { expr: "8d6", kind: "damage", asId: goblins[2], targetArea: sphere(6, 6), fx }));
    const entry = entryOf(logId);
    assert.deepEqual(new Set(entry.targetIds), new Set([thorin, goblins[0], goblins[1]]));
    assert.equal(entry.targetEffectId, undefined);
    assert.equal(entry.byId, goblins[2]);
    assert.deepEqual(entry.fx, fx);
    idsOf(await act(gm, "roll:apply", { logId, targetIds: entry.targetIds!, share: "half" }));
  });

  it("área marcada: soma com a mira e a área fixada sem repetir; vazia não lista; inválida recusa; fora do dano é ignorada", async () => {
    const { gm, goblins, fire } = await fireball();
    const roll = async (payload: Partial<ActionPayloads["dice:roll"]>) => {
      const [logId] = idsOf(await act(gm, "dice:roll", { expr: "1d6", kind: "damage", ...payload }));
      return entryOf(logId).targetIds;
    };
    assert.equal((await roll({ targetIds: [goblins[0]], targetEffectId: fire, targetArea: sphere(15, 6) }))?.length, 4);
    assert.equal(await roll({ targetArea: sphere(40, 40) }), undefined);
    assert.equal(await roll({ kind: "attack", targetArea: sphere(6, 6) }), undefined);
    assert.equal(await roll({ kind: "heal", targetArea: sphere(6, 6) }), undefined);
    assert.match(errorOf(await act(gm, "dice:roll", { expr: "1d6", kind: "damage", targetArea: { ...sphere(6, 6), feet: -5 } })), /Área inválida/);
  });

  it("área marcada pelo jogador: ele não recebe o mob escondido que está dentro", async () => {
    const { gm, ana, goblins } = await fireball();
    await act(gm, "combatant:setHidden", { id: goblins[1], hidden: true });
    const arrived = stateWhere(ana, (state) => state.log.some((entry) => entry.kind === "damage"));
    const [logId] = idsOf(await act(ana, "dice:roll", { expr: "8d6", kind: "damage", targetArea: sphere(6, 6) }));
    assert.ok(entryOf(logId).targetIds?.includes(goblins[1]));
    const seenIds = (await arrived).log.find((entry) => entry.id === logId)?.targetIds;
    assert.ok(seenIds?.includes(goblins[0]));
    assert.ok(!seenIds?.includes(goblins[1]));
  });

  it("área marcada só com um mob escondido: para o jogador, a linha é igual à da área vazia (B-97)", async () => {
    const { gm, ana, thorin, goblins } = await fireball();
    await act(gm, "combatant:setHidden", { id: goblins[2], hidden: true });
    const fx = { element: "fogo", form: "projetil" } as const;
    const seenLine = async (targetArea: Area) => {
      const lines = game().log.filter((entry) => entry.kind === "damage").length;
      const arrived = stateWhere(ana, (state) => state.log.filter((entry) => entry.kind === "damage").length > lines);
      const [logId] = idsOf(await act(ana, "dice:roll", { expr: "1d6", kind: "damage", asId: thorin, targetArea, fx }));
      const line = (await arrived).log.find((entry) => entry.id === logId);
      assert.ok(line);
      return Object.keys(line).sort();
    };
    assert.deepEqual(await seenLine(sphere(15, 6)), await seenLine(sphere(40, 40)));
  });

  it("token a token, a mira continua em 8", async () => {
    const { gm, fire } = await fireball();
    const many = Array.from({ length: LIMITS.attackTargets + 1 }, (_, index) => `alvo-${index}`);
    assert.match(errorOf(await act(gm, "dice:roll", { expr: "1d6", kind: "damage", targetIds: many, targetEffectId: fire })), /No máximo 8/);
  });
});
