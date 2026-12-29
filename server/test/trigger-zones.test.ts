import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { LIMITS, type ActionPayloads, type ActionResult, type ClientState, type GridPos } from "@rpg/shared";
import { exportSession, importSession } from "../src/session-file";
import { act, join, stateWhere, useServer, type Client } from "./helpers";

// Zonas com gatilho (B-93, docs/design/zonas-com-gatilho.md): o mestre é avisado de quem entrou, uma vez, e o jogador
// não percebe nada.
const { ctx, client } = useServer();
const store = () => ctx.server.store;
const game = () => store().game;

type ZoneDraft = ActionPayloads["zone:put"];
const IMAGE = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";
/** Colunas 5 e 6 da linha 5. */
const PIT: ZoneDraft = { name: "Fosso secreto", cells: [5, 5, 6, 5], note: "CD 15 para perceber" };
const row = (from: number, to: number, at = 5): GridPos[] =>
  Array.from({ length: Math.abs(to - from) + 1 }, (_, step) => ({ col: from + Math.sign(to - from) * step, row: at }));

function idsOf(result: ActionResult): string[] {
  assert.ok(result.ok, result.ok ? "" : result.error);
  return result.ids ?? [];
}
function errorOf(result: ActionResult): string {
  assert.equal(result.ok, false, "deveria recusar");
  return result.ok ? "" : result.error;
}

let ipSeq = 1;
/** Mestre e Ana, com Thorin em (1, 5) e Lia em (1, 6). */
async function table() {
  const gm = await client();
  await join(gm, "Mestre");
  const ana = await client(`10.93.0.${ipSeq++}`);
  await join(ana, "Ana");
  const place = async (name: string, pos: GridPos) => {
    const [id] = idsOf(await act(gm, "ally:create", { name, hpMax: 30, dexMod: 1, ac: 15 }));
    // Os dois são de Ana: cada jogador cria só um.
    const owner = [...store().players.values()].find((player) => player.name === "Ana");
    const ally = game().allies.find((candidate) => candidate.id === id);
    assert.ok(owner && ally);
    ally.ownerId = owner.id;
    idsOf(await act(gm, "token:move", { id, pos }));
    return id;
  };
  const thorin = await place("Thorin", { col: 1, row: 5 });
  const lia = await place("Lia", { col: 1, row: 6 });
  const walk = (id: string, path: GridPos[], socket: Client = ana) => act(socket, "token:move", { id, pos: path[path.length - 1], path });
  const put = async (draft: ZoneDraft) => idsOf(await act(gm, "zone:put", draft))[0];
  return { gm, ana, thorin, lia, walk, put };
}

const posOf = (id: string) => game().allies.find((ally) => ally.id === id)?.pos;
const alerts = () => store().zoneAlerts;
const whoEntered = () => alerts().map(({ entries }) => entries.map(({ combatantId }) => combatantId));

let mark = 0;
async function seenBy(gm: Client, viewer: Client): Promise<ClientState> {
  const label = `Marca ${++mark}`;
  const arrived = stateWhere(viewer, (state) => state.log.some((entry) => entry.label === label));
  idsOf(await act(gm, "dice:roll", { expr: "1d4", name: label }));
  return arrived;
}

describe("zonas com gatilho: entrar", () => {
  it("quem para dentro ou atravessa avisa, com a primeira casa que tocou; quem passa ao lado, não", async () => {
    const { thorin, lia, walk, put } = await table();
    const zoneId = await put({ ...PIT, always: true });
    idsOf(await walk(lia, row(1, 9, 6)));
    assert.deepEqual(alerts(), []);
    idsOf(await walk(thorin, row(1, 9)));
    assert.deepEqual(posOf(thorin), { col: 9, row: 5 }, "o token vai aonde foi solto");
    const [{ id: _id, ...alert }] = alerts();
    assert.deepEqual(alert, { zoneId, entries: [{ combatantId: thorin, entrance: { col: 5, row: 5 }, arrival: { col: 9, row: 5 }, stepsPast: 4 }] });
  });

  it("sem caminho (Ctrl), só a chegada conta; pôr no mapa e andar dentro não contam", async () => {
    const { gm, ana, thorin, walk, put } = await table();
    await put({ ...PIT, always: true });
    idsOf(await act(ana, "token:move", { id: thorin, pos: { col: 9, row: 5 } }));
    assert.deepEqual(alerts(), [], "pulou a zona");
    idsOf(await act(gm, "token:move", { id: thorin, pos: null }));
    idsOf(await act(gm, "token:move", { id: thorin, pos: { col: 5, row: 5 } }));
    assert.deepEqual(alerts(), [], "posto dentro dela");
    idsOf(await walk(thorin, row(5, 6)));
    assert.deepEqual(alerts(), [], "já estava dentro");
    idsOf(await walk(thorin, row(6, 8)));
    idsOf(await act(ana, "token:move", { id: thorin, pos: { col: 6, row: 5 } }));
    assert.deepEqual(whoEntered(), [[thorin]]);
  });

  it("uma vez: gasta no primeiro aviso, e armar de novo volta a avisar; mob nunca dispara", async () => {
    const { gm, thorin, lia, walk, put } = await table();
    const zoneId = await put(PIT);
    const [orc] = idsOf(await act(gm, "mob:add", { name: "Orc", hpMax: 15, dexMod: 1 }));
    idsOf(await act(gm, "token:move", { id: orc, pos: { col: 1, row: 4 } }));
    idsOf(await walk(orc, [{ col: 1, row: 4 }, ...row(2, 6)], gm));
    assert.deepEqual(alerts(), [], "mob não dispara");
    assert.equal(game().battle.storeys[0].zones[0].spent, undefined);
    idsOf(await act(gm, "token:move", { id: orc, pos: null }));

    idsOf(await walk(thorin, row(1, 8)));
    assert.deepEqual(whoEntered(), [[thorin]]);
    assert.equal(game().battle.storeys[0].zones[0].spent, true);
    idsOf(await act(gm, "zone:dismiss", { id: alerts()[0].id }));
    idsOf(await walk(lia, [{ col: 1, row: 6 }, ...row(2, 6)]));
    assert.deepEqual(alerts(), [], "já avisou");

    idsOf(await act(gm, "zone:put", { ...PIT, id: zoneId, note: "outra nota" }));
    assert.equal(game().battle.storeys[0].zones[0].spent, true, "editar não arma");
    idsOf(await act(gm, "zone:arm", { id: zoneId, armed: true }));
    idsOf(await walk(thorin, row(8, 5)));
    assert.deepEqual(whoEntered(), [[thorin]]);
  });

  it("o grupo que entra junto dá um cartão; sempre: quem entra depois se junta ao aberto", async () => {
    const { ana, thorin, lia, walk, put } = await table();
    await put({ ...PIT, cells: [5, 5, 5, 6] });
    idsOf(await act(ana, "group:move", { leaderId: thorin, ids: [thorin, lia], pos: { col: 7, row: 5 } }));
    assert.deepEqual(whoEntered(), [[thorin, lia]]);

    store().zoneAlerts = [];
    await put({ name: "", cells: [10, 5, 10, 6], always: true });
    idsOf(await walk(thorin, row(7, 12)));
    idsOf(await walk(lia, row(7, 11, 6)));
    assert.deepEqual(whoEntered(), [[thorin, lia]]);
    idsOf(await walk(thorin, row(12, 9)));
    assert.equal(alerts().length, 1);
    assert.deepEqual(alerts()[0].entries.find(({ combatantId }) => combatantId === thorin)?.entrance, { col: 10, row: 5 });
    assert.equal(alerts()[0].entries.length, 2, "ninguém aparece duas vezes");
  });

  it("criatura grande entra com qualquer casa dela", async () => {
    const { gm, thorin, walk, put } = await table();
    idsOf(await act(gm, "token:move", { id: thorin, pos: { col: 1, row: 1 } }));
    game().allies.find((ally) => ally.id === thorin)!.size = "large";
    await put({ ...PIT, cells: [5, 2] });
    idsOf(await walk(thorin, row(1, 4, 1)));
    assert.deepEqual(alerts()[0].entries[0].entrance, { col: 4, row: 1 });
  });
});

describe("zonas com gatilho: segredo", () => {
  it("o jogador recebe o mesmo de sempre: a mesma resposta e só o token no lugar novo", async () => {
    const { gm, ana, thorin, walk, put } = await table();
    const zoneId = await put({ ...PIT, show: { title: "Título secreto", image: IMAGE } });
    const before = await seenBy(gm, ana);
    const answer = await walk(thorin, row(1, 8));
    assert.deepEqual(answer, { ok: true });
    assert.equal(alerts().length, 1);
    const after = await seenBy(gm, ana);
    assert.deepEqual([after.battle.zones, after.battle.zoneAlerts], [[], []]);
    const allies = before.allies.map((ally) => (ally.id === thorin ? { ...ally, pos: { col: 8, row: 5 } } : ally));
    assert.deepEqual({ ...after, log: [] }, { ...before, allies, log: [] }, "nada mais mudou");
    assert.equal(after.log.length, before.log.length + 1, "só a marca do teste");
    for (const secret of [zoneId, "Fosso secreto", "CD 15", "Título secreto"]) assert.ok(!JSON.stringify(after).includes(secret), secret);

    const forGm = await seenBy(gm, gm);
    assert.equal(forGm.battle.zoneAlerts.length, 1);
    assert.deepEqual(forGm.battle.zones[0].show, { title: "Título secreto", hasImage: true });
    assert.ok(!JSON.stringify(forGm).includes(IMAGE), "a imagem não vai no estado");
  });

  it("o telão também não recebe, e o jogador não mexe em nada", async () => {
    const { ana, thorin, walk, put } = await table();
    const zoneId = await put({ ...PIT, show: { text: "x" }, sendTo: { col: 2, row: 2 } });
    idsOf(await walk(thorin, row(1, 5)));
    const screen = await client();
    const opened = stateWhere(screen, () => true);
    assert.ok((await screen.timeout(2000).emitWithAck("screen:join", {})).ok);
    const shown = await opened;
    assert.deepEqual([shown.battle.zones, shown.battle.zoneAlerts], [[], []]);
    assert.ok(!JSON.stringify(shown).includes("Fosso secreto"));

    const [{ id }] = alerts();
    const refused = [
      await act(ana, "zone:put", PIT),
      await act(ana, "zone:remove", { id: zoneId }),
      await act(ana, "zone:arm", { id: zoneId, armed: true }),
      await act(ana, "zone:show", { id }),
      await act(ana, "zone:send", { id, to: "target" }),
      await act(ana, "zone:dismiss", { id }),
      // Quem tenta adivinhar um id recebe a mesma recusa.
      await act(ana, "zone:remove", { id: "nada" }),
    ];
    assert.equal(new Set(refused.map(errorOf)).size, 1);
    assert.equal(game().battle.storeys[0].zones.length, 1);
    assert.deepEqual(posOf(thorin), { col: 5, row: 5 });
  });
});

describe("zonas com gatilho: o cartão", () => {
  it("parar na entrada devolve à primeira casa e desconta do andado; levar põe no lugar, sem disparar outra zona", async () => {
    const { gm, thorin, walk, put } = await table();
    await put({ ...PIT, sendTo: { col: 20, row: 20 } });
    await put({ name: "Poço", cells: [20, 20], always: true });
    idsOf(await act(gm, "init:set", { id: thorin, value: 20 }));
    idsOf(await act(gm, "combat:start", {}));
    idsOf(await walk(thorin, row(1, 9)));
    const ally = () => game().allies.find(({ id }) => id === thorin);
    assert.equal(ally()?.walked, 8);
    const [{ id }] = alerts();
    idsOf(await act(gm, "zone:send", { id, to: "entrance" }));
    assert.deepEqual(posOf(thorin), { col: 5, row: 5 });
    assert.equal(ally()?.walked, 4);
    idsOf(await act(gm, "zone:send", { id, to: "entrance" }));
    assert.equal(ally()?.walked, 4, "de novo não desconta outra vez");

    idsOf(await act(gm, "zone:send", { id, to: "target" }));
    assert.deepEqual(posOf(thorin), { col: 20, row: 20 });
    assert.equal(ally()?.walked, 4, "levado não andou");
    assert.equal(alerts().length, 1, "o Poço não avisou");
    idsOf(await act(gm, "zone:dismiss", { id }));
    assert.match(errorOf(await act(gm, "zone:send", { id, to: "target" })), /não está mais valendo/);
  });

  it("levar um grupo acha lugar para todos; quem saiu do mapa fica de fora", async () => {
    const { gm, ana, thorin, lia, put } = await table();
    await put({ ...PIT, cells: [5, 5, 5, 6], sendTo: { col: 20, row: 20 } });
    idsOf(await act(ana, "group:move", { leaderId: thorin, ids: [thorin, lia], pos: { col: 7, row: 5 } }));
    const [{ id }] = alerts();
    assert.deepEqual(idsOf(await act(gm, "zone:send", { id, to: "target" })), [thorin, lia]);
    assert.deepEqual(posOf(thorin), { col: 20, row: 20 });
    assert.notDeepEqual(posOf(lia), posOf(thorin));
    idsOf(await act(gm, "token:move", { id: thorin, pos: null }));
    idsOf(await act(gm, "token:move", { id: lia, pos: null }));
    assert.match(errorOf(await act(gm, "zone:send", { id, to: "target" })), /está no mapa/);
  });

  it("mostra à mesa o texto e a imagem guardados", async () => {
    const { gm, thorin, walk, put } = await table();
    await put({ ...PIT, show: { title: "O chão some", text: "Você cai.", image: IMAGE } });
    idsOf(await walk(thorin, row(1, 5)));
    idsOf(await act(gm, "zone:show", { id: alerts()[0].id }));
    const { handout } = store();
    assert.deepEqual([handout?.title, handout?.text, handout?.image], ["O chão some", "Você cai.", IMAGE]);
  });

  it("aliado que saiu da mesa some do cartão; trocar de cena e limpar fecham todos", async () => {
    const { gm, thorin, walk, put } = await table();
    await put({ ...PIT, always: true });
    idsOf(await walk(thorin, row(1, 5)));
    const home = game().sceneId;
    const [other] = idsOf(await act(gm, "scene:add", { name: "Outra" }));
    idsOf(await act(gm, "scene:switch", { id: other }));
    assert.deepEqual(alerts(), []);
    assert.deepEqual(game().battle.storeys[0].zones, [], "a zona é da cena dela");
    idsOf(await act(gm, "scene:switch", { id: home }));
    assert.equal(game().battle.storeys[0].zones.length, 1);
    assert.deepEqual(alerts(), [], "abrir a cena não dispara");

    idsOf(await walk(thorin, row(5, 8)));
    idsOf(await walk(thorin, row(8, 6)));
    assert.equal((await seenBy(gm, gm)).battle.zoneAlerts.length, 1);
    idsOf(await act(gm, "ally:remove", { id: thorin }));
    assert.deepEqual((await seenBy(gm, gm)).battle.zoneAlerts, []);
    idsOf(await act(gm, "battle:clear", { keepTemplates: false }));
    assert.deepEqual([alerts(), game().battle.storeys[0].zones], [[], []]);
  });
});

describe("zonas com gatilho: guardar", () => {
  it("editar mantém a imagem, null tira; o Desfazer de apagar traz tudo de volta", async () => {
    const { gm, put } = await table();
    const id = await put({ ...PIT, show: { text: "a", image: IMAGE } });
    await put({ ...PIT, id, show: { text: "b" } });
    assert.deepEqual(game().battle.storeys[0].zones[0].show, { text: "b", image: IMAGE });
    await put({ ...PIT, id, show: {} });
    assert.deepEqual(game().battle.storeys[0].zones[0].show, { image: IMAGE }, "só a imagem também vale");
    idsOf(await act(gm, "zone:arm", { id, armed: false }));
    const kept = structuredClone(game().battle.storeys[0].zones);
    idsOf(await act(gm, "zone:remove", { id }));
    assert.deepEqual(game().battle.storeys[0].zones, []);
    await put({ ...PIT, id, show: {} });
    assert.deepEqual(game().battle.storeys[0].zones, kept);
    await put({ ...PIT, id, show: { image: null } });
    assert.equal(game().battle.storeys[0].zones[0].show, undefined);
    await put({ ...PIT, id, always: true });
    assert.equal(game().battle.storeys[0].zones[0].spent, undefined, "a que avisa sempre nunca fica gasta");
    assert.match(errorOf(await act(gm, "zone:arm", { id, armed: false })), /avisa sempre/);
  });

  it("recusa o que não vale, sem mudar nada, e respeita os limites", async () => {
    const { gm, put } = await table();
    const refused: unknown[] = [
      null,
      { ...PIT, cells: [] },
      { ...PIT, cells: [1] },
      { ...PIT, cells: [1.5, 2] },
      { ...PIT, cells: [1e9, 2] },
      { ...PIT, cells: Array.from({ length: LIMITS.zoneCells * 2 + 2 }, () => 1) },
      { ...PIT, id: "" },
      { ...PIT, name: "a".repeat(LIMITS.zoneName + 1) },
      { ...PIT, note: "a".repeat(LIMITS.zoneNote + 1) },
      { ...PIT, reveal: [3] },
      { ...PIT, reveal: Array.from({ length: LIMITS.zoneReveal + 1 }, (_, index) => `m${index}`) },
      { ...PIT, sound: { kind: "gen", id: "rain" } },
      { ...PIT, sound: "gong" },
      { ...PIT, show: { image: "http://exemplo/x.png" } },
      { ...PIT, sendTo: { col: 1.5, row: 1 } },
      { ...PIT, sendTo: null },
    ];
    for (const payload of refused) assert.equal((await act(gm, "zone:put", payload as ZoneDraft)).ok, false, JSON.stringify(payload)?.slice(0, 120));
    assert.deepEqual(game().battle.storeys[0].zones, []);
    await put({ ...PIT, cells: [1, 1, 1, 1, 2, 1] });
    assert.deepEqual(game().battle.storeys[0].zones[0].cells, [1, 1, 2, 1], "casa repetida conta uma vez");
    for (let count = 1; count < LIMITS.zones; count++) await put(PIT);
    assert.match(errorOf(await act(gm, "zone:put", PIT)), /30 zonas/);
  });

  it("com moldura, as casas de fora saem, e toda fora é recusada", async () => {
    const { gm, put } = await table();
    idsOf(await act(gm, "battle:grid", { frame: { cols: 40, rows: 25, style: "stone" } }));
    await put({ ...PIT, cells: [39, 2, 40, 2] });
    assert.deepEqual(game().battle.storeys[0].zones[0].cells, [39, 2]);
    assert.match(errorOf(await act(gm, "zone:put", { ...PIT, cells: [90, 2] })), /moldura/);
    assert.match(errorOf(await act(gm, "zone:put", { ...PIT, sendTo: { col: 90, row: 2 } })), /moldura/);
  });

  it("vai no arquivo de sessão; arquivo de antes abre sem nenhuma; carregar fecha os cartões", async () => {
    const { thorin, walk, put } = await table();
    await put({ ...PIT, show: { text: "x", image: IMAGE }, sound: { kind: "gen", id: "gong" }, sendTo: { col: 2, row: 2 } });
    idsOf(await walk(thorin, row(1, 5)));
    const zones = structuredClone(game().battle.storeys[0].zones);
    const file = JSON.parse(JSON.stringify(exportSession(store())));
    const master = [...store().players.values()].find(({ role }) => role === "gm");
    assert.ok(master);
    importSession(store(), master, structuredClone(file));
    assert.deepEqual(game().battle.storeys[0].zones, zones);
    assert.deepEqual(alerts(), []);
    delete file.game.battle.storeys[0].zones;
    importSession(store(), master, file);
    assert.deepEqual(game().battle.storeys[0].zones, []);
  });

  it("cena duplicada: zona armada e revelando as criaturas da cópia", async () => {
    const { gm, thorin, walk, put } = await table();
    const [orc] = idsOf(await act(gm, "mob:add", { name: "Orc", hpMax: 15, dexMod: 1 }));
    await put({ ...PIT, reveal: [orc, "ja-saiu"] });
    idsOf(await walk(thorin, row(1, 5)));
    assert.equal(game().battle.storeys[0].zones[0].spent, true);
    const [copyId] = idsOf(await act(gm, "scene:duplicate", { id: game().sceneId }));
    const copy = game().scenes.find(({ id }) => id === copyId)?.stored;
    assert.ok(copy);
    assert.equal(copy.storeys[0].zones[0].spent, undefined);
    assert.notEqual(copy.mobs[0].id, orc);
    assert.deepEqual(copy.storeys[0].zones[0].reveal, [copy.mobs[0].id]);
    assert.notEqual(copy.storeys[0].zones[0].id, game().battle.storeys[0].zones[0].id);
  });
});
