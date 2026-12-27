import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { LIMITS, type ActionPayloads, type ActionResult, type Area, type GridPos } from "@rpg/shared";
import { exportSession, importSession } from "../src/session-file";
import { act, join, stateWhere, useServer, type Client } from "./helpers";

/** Caminho do token no servidor (B-85): aviso ao atravessar um efeito e quanto andou na vez. */

const { ctx, client } = useServer();

function idsOf(res: ActionResult): string[] {
  assert.ok(res.ok, res.ok ? "" : res.error);
  return res.ids ?? [];
}
function errorOf(res: ActionResult): string {
  assert.equal(res.ok, false);
  return res.ok ? "" : res.error;
}

async function gm(): Promise<Client> {
  const socket = await client();
  await join(socket, "Mestre");
  return socket;
}
let ipSeq = 1;
async function player(name: string): Promise<Client> {
  const socket = await client(`10.85.0.${ipSeq++}`);
  await join(socket, name);
  return socket;
}

/** Cubo de 20 ft: casas de (2,0) a (5,3). */
const AREA: Area = { kind: "cube", origin: { col: 2, row: 2 }, angle: 0, feet: 20 };
const CLOUD: ActionPayloads["effect:add"] = { name: "Nuvem tóxica", preset: "toxic", area: AREA, damage: { dice: "2d6", type: "veneno" } };
const battle = () => ctx.server.store.game.battle;
const find = (id: string) => [...ctx.server.store.game.allies, ...battle().mobs, ...battle().npcs].find((c) => c.id === id)!;
const hazards = () => (battle().combat.hazards ?? []).map((warning) => `${find(warning.combatantId).name}:${warning.reason}`);
const row = (y: number, from: number, to: number): GridPos[] =>
  Array.from({ length: Math.abs(to - from) + 1 }, (_, i) => ({ col: from + Math.sign(to - from) * i, row: y }));
/** Anda pelas casas; a primeira é onde o token está. */
const walk = (socket: Client, id: string, path: GridPos[]) => act(socket, "token:move", { id, pos: path.at(-1)!, path });

/** Ordem: Thorin (Ana) → Goblin → Lia (Bia). Thorin em (0,1), à esquerda da nuvem. */
async function setup(start = true) {
  const g = await gm();
  const ana = await player("Ana");
  const bia = await player("Bia");
  const [thorin] = idsOf(await act(ana, "ally:create", { name: "Thorin", hpMax: 30, dexMod: 1 }));
  const [lia] = idsOf(await act(bia, "ally:create", { name: "Lia", hpMax: 30, dexMod: 3 }));
  const [goblin] = idsOf(await act(g, "mob:add", { name: "Goblin", hpMax: 30, dexMod: 2 }));
  await act(ana, "init:set", { id: thorin, value: 20 });
  await act(g, "init:set", { id: goblin, value: 15 });
  await act(bia, "init:set", { id: lia, value: 10 });
  await act(g, "token:move", { id: thorin, pos: { col: 0, row: 1 } });
  await act(g, "token:move", { id: goblin, pos: { col: 12, row: 10 } });
  await act(g, "token:move", { id: lia, pos: { col: 14, row: 10 } });
  const [cloud] = idsOf(await act(g, "effect:add", CLOUD));
  if (start) idsOf(await act(g, "combat:start", {}));
  return { g, ana, bia, thorin, lia, goblin, cloud };
}

describe("atravessar um efeito com dano (B-85)", () => {
  it("passar por dentro e parar do outro lado avisa; contornar, não", async () => {
    const { ana, thorin } = await setup();
    const around = [{ col: 0, row: 1 }, { col: 0, row: 2 }, { col: 0, row: 3 }, ...row(4, 1, 6)];
    idsOf(await walk(ana, thorin, around));
    assert.deepEqual(hazards(), []);
    idsOf(await walk(ana, thorin, [...row(4, 6, 6), { col: 6, row: 3 }, { col: 6, row: 2 }, ...row(1, 6, 0)]));
    assert.deepEqual(hazards(), ["Thorin:enter"]);
  });

  it("sem o caminho, vale a regra de antes: só a saída e a chegada", async () => {
    const { ana, thorin } = await setup();
    idsOf(await act(ana, "token:move", { id: thorin, pos: { col: 8, row: 1 } }));
    assert.deepEqual(hazards(), []);
  });

  it("entrar, sair e entrar de novo no mesmo caminho é um aviso só; andar dentro não avisa", async () => {
    const { g, ana, thorin } = await setup();
    idsOf(await walk(ana, thorin, [...row(1, 0, 2), { col: 1, row: 2 }, { col: 2, row: 3 }]));
    assert.deepEqual(hazards(), ["Thorin:enter"]);
    await act(g, "hazard:dismiss", { id: battle().combat.hazards![0].id });
    idsOf(await walk(ana, thorin, row(3, 2, 5)));
    assert.deepEqual(hazards(), []);
  });

  it("criatura grande que só raspa a beirada no meio do caminho também é avisada", async () => {
    const { g, goblin } = await setup();
    find(goblin).size = "large";
    // Grande ocupa 2 × 2: na linha 4 não toca a nuvem (até a linha 3); na 3, toca.
    await act(g, "token:move", { id: goblin, pos: { col: 7, row: 4 } });
    idsOf(
      await walk(g, goblin, [
        { col: 7, row: 4 },
        { col: 6, row: 4 },
        { col: 5, row: 4 },
        { col: 4, row: 4 },
      ]),
    );
    assert.deepEqual(hazards(), []);
    idsOf(
      await walk(g, goblin, [
        { col: 4, row: 4 },
        { col: 3, row: 3 },
        { col: 2, row: 4 },
      ]),
    );
    assert.deepEqual(hazards(), ["Goblin:enter"]);
  });

  it("fora de combate, efeito desligado e efeito que anda com o próprio token não avisam", async () => {
    const { g, ana, thorin, cloud } = await setup(false);
    idsOf(await walk(ana, thorin, row(1, 0, 8)));
    assert.deepEqual(hazards(), []);
    await act(g, "combat:start", {});
    await act(g, "effect:toggle", { id: cloud, active: false });
    const aura: Area = { kind: "sphere", origin: { col: 8.5, row: 1.5 }, angle: 0, feet: 5 };
    idsOf(await act(ana, "effect:add", { name: "Aura", preset: "fire", area: aura, casterId: thorin, follow: true, damage: { dice: "1d6", type: "fogo" } }));
    const before = hazards().length;
    idsOf(await walk(ana, thorin, row(1, 8, 0)));
    assert.equal(hazards().length, before, "a aura vai junto: ninguém entra na própria");
  });
});

describe("caminho recusado (B-85)", () => {
  it("não começa no token, não termina no destino, pula casa ou é longo demais: nada muda", async () => {
    const { ana, thorin } = await setup();
    const at = (path: GridPos[], pos = path.at(-1)!) => act(ana, "token:move", { id: thorin, pos, path });
    assert.match(errorOf(await at(row(1, 1, 4))), /saiu do lugar/);
    assert.match(errorOf(await at(row(1, 0, 4), { col: 9, row: 9 })), /Caminho inválido/);
    assert.match(
      errorOf(
        await at([
          { col: 0, row: 1 },
          { col: 4, row: 1 },
        ]),
      ),
      /Caminho inválido/,
    );
    const zigzag = Array.from({ length: LIMITS.movePath + 1 }, (_, i) => ({ col: i % 2, row: 1 }));
    assert.match(errorOf(await at(zigzag)), /Caminho inválido/);
    assert.match(errorOf(await at([])), /Caminho inválido|Posição inválida/);
    assert.match(errorOf(await act(ana, "token:move", { id: thorin, pos: null, path: row(1, 0, 1) })), /Caminho inválido/);
    assert.deepEqual(find(thorin).pos, { col: 0, row: 1 });
    assert.equal(find(thorin).walked, undefined);
    assert.deepEqual(hazards(), []);
  });

  it("casa de chegada ocupada: recusa e não conta nem avisa", async () => {
    const { g, ana, thorin, goblin } = await setup();
    await act(g, "token:move", { id: goblin, pos: { col: 8, row: 1 } });
    assert.match(errorOf(await walk(ana, thorin, row(1, 0, 8))), /ocupada/);
    assert.equal(find(thorin).walked, undefined);
    assert.deepEqual(hazards(), []);
  });

  it("casa ocupada no meio do caminho não impede: o movimento é livre (ADR-06)", async () => {
    const { g, ana, thorin, goblin } = await setup();
    await act(g, "token:move", { id: goblin, pos: { col: 1, row: 1 } });
    idsOf(await walk(ana, thorin, row(1, 0, 6)));
    assert.deepEqual(find(thorin).pos, { col: 6, row: 1 });
  });
});

describe("quanto andou na vez (B-85)", () => {
  it("soma as casas de cada caminho e zera no começo da próxima vez dele", async () => {
    const { g, ana, thorin } = await setup();
    idsOf(
      await walk(ana, thorin, [
        { col: 0, row: 1 },
        { col: 0, row: 2 },
        { col: 1, row: 3 },
      ]),
    );
    assert.equal(find(thorin).walked, 2);
    idsOf(await walk(ana, thorin, row(3, 1, -2)));
    assert.equal(find(thorin).walked, 5);
    for (let turn = 0; turn < 2; turn++) await act(g, "combat:next", {});
    assert.equal(find(thorin).walked, 5, "continua à vista até a próxima vez");
    await act(g, "combat:next", {});
    assert.equal(find(thorin).walked, undefined);
  });

  it("fora da própria vez, sem caminho e fora de combate não soma", async () => {
    const { g, ana, bia, thorin, lia } = await setup(false);
    idsOf(await walk(ana, thorin, row(1, 0, -3)));
    assert.equal(find(thorin).walked, undefined, "fora de combate");
    await act(g, "combat:start", {});
    idsOf(await walk(bia, lia, row(10, 14, 16)));
    assert.equal(find(lia).walked, undefined, "não é a vez dela");
    idsOf(await act(ana, "token:move", { id: thorin, pos: { col: -5, row: 1 } }));
    assert.equal(find(thorin).walked, undefined, "largado direto na casa");
  });

  it("voltar o turno devolve o total de quem estava na vez", async () => {
    const { g, ana, thorin } = await setup();
    idsOf(await walk(ana, thorin, row(1, 0, -3)));
    await act(g, "combat:next", {});
    await act(g, "combat:prev", {});
    assert.equal(find(thorin).walked, 3);
    idsOf(await walk(ana, thorin, row(1, -3, -4)));
    assert.equal(find(thorin).walked, 4);
  });

  it("zerar: quem move o token pode; os outros jogadores, não", async () => {
    const { g, ana, bia, thorin } = await setup();
    idsOf(await walk(ana, thorin, row(1, 0, -3)));
    assert.match(errorOf(await act(bia, "token:resetWalk", { id: thorin })), /Sem permissão/);
    assert.equal(find(thorin).walked, 3);
    idsOf(await act(ana, "token:resetWalk", { id: thorin }));
    assert.equal(find(thorin).walked, undefined);
    idsOf(await walk(ana, thorin, row(1, -3, -4)));
    idsOf(await act(g, "token:resetWalk", { id: thorin }));
    assert.equal(find(thorin).walked, undefined);
  });

  it("encerrar o combate limpa o total", async () => {
    const { g, ana, thorin } = await setup();
    idsOf(await walk(ana, thorin, row(1, 0, -3)));
    await act(g, "combat:end", {});
    assert.equal(find(thorin).walked, undefined);
  });

  it("o total de mob só vai para o mestre; o de aliado, para todos", async () => {
    const { g, ana, bia, thorin, goblin } = await setup();
    idsOf(await walk(ana, thorin, row(1, 0, -3)));
    await act(g, "combat:next", {});
    const forGm = stateWhere(g, (state) => state.battle.mobs[0]?.walked === 2);
    const forPlayer = stateWhere(bia, (state) => state.battle.mobs[0]?.pos?.col === 10);
    idsOf(await walk(g, goblin, row(10, 12, 10)));
    await forGm;
    const seen = await forPlayer;
    assert.ok(!("walked" in seen.battle.mobs[0]));
    assert.equal(seen.allies.find((ally) => ally.id === thorin)?.walked, 3);
  });

  it("arquivo de sessão guarda o total; valor inválido é recusado", async () => {
    const { ana, thorin } = await setup();
    idsOf(await walk(ana, thorin, row(1, 0, -3)));
    const { store } = ctx.server;
    const file = JSON.parse(JSON.stringify(exportSession(store)));
    find(thorin).walked = 99;
    importSession(store, store.createPlayer("Mestre do arquivo", "gm"), file);
    assert.equal(find(thorin).walked, 3);
    file.game.allies[0].walked = -1;
    assert.throws(() => importSession(store, store.createPlayer("Outro", "gm"), file), /quanto andou/);
  });
});
