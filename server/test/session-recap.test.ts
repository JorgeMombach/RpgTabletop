import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { LIMITS, type ActionName, type ActionPayloads, type SessionFile, type SessionMoment } from "@rpg/shared";
import { en } from "../../client/src/i18n/en";
import { es } from "../../client/src/i18n/es";
import { ptBR, type MessageKey } from "../../client/src/i18n/pt-BR";
import { gatherNames, nextSessionNumber, recapDraft } from "../../client/src/recap";
import { noteNatural } from "../src/moments";
import { act, join, nextState, useServer, type Client } from "./helpers";

// B-95 (docs/design/resumo-da-sessao.md): o servidor anota os momentos, e o rascunho separa o que os jogadores viram.
const { ctx, client } = useServer();
const moments = () => ctx.server.store.game.moments;
const falls = () => moments().filter((moment) => moment.kind === "fall");
const fights = () => moments().filter((moment) => moment.kind === "fight");

const sayIn =
  (catalog: Partial<Record<MessageKey, string>>) =>
  (key: MessageKey, params: Record<string, string | number> = {}) =>
    (catalog[key] ?? key).replace(/\{(\w+)\}/g, (hole, name: string) => (name in params ? String(params[name]) : hole));
const draft = (list: SessionMoment[] = moments()) => recapDraft(list, sayIn(ptBR));

async function gm() {
  const socket = await client();
  await join(socket, "Mestre");
  return socket;
}

async function player(ip = "10.95.0.1", name = "Ana") {
  const socket = await client(ip);
  await join(socket, name);
  return socket;
}

async function ok<Name extends ActionName>(socket: Client, name: Name, payload: ActionPayloads[Name]): Promise<string> {
  const answer = await act(socket, name, payload);
  assert.ok(answer.ok, answer.ok ? "" : `${name}: ${answer.error}`);
  return answer.ids?.[0] ?? "";
}

const recap = (socket: Client) => socket.timeout(2000).emitWithAck("journal:recap");

/** Lia contra dois goblins à vista e um espião oculto (fora da ordem) no mapa. */
async function table(g: Client) {
  const lia = await ok(g, "ally:create", { name: "Lia", hpMax: 20, dexMod: 5, ac: 14 });
  const mobs: string[] = [];
  for (const name of ["Goblin 1", "Goblin 2", "Espião"]) mobs.push(await ok(g, "mob:add", { name, hpMax: 7, dexMod: 0 }));
  await ok(g, "combatant:setHidden", { id: mobs[2], hidden: true });
  for (const [index, id] of [lia, mobs[0], mobs[1]].entries()) await ok(g, "init:set", { id, value: 20 - index });
  return { lia, goblins: mobs.slice(0, 2), spy: mobs[2] };
}

describe("resumo da sessão: o que é anotado", () => {
  it("combate: rodadas, quem esteve nele, derrotados e quem caiu e voltou", async () => {
    const g = await gm();
    const { lia, goblins } = await table(g);
    await ok(g, "combat:start", {});
    await ok(g, "hp:change", { id: goblins[0], delta: -7 });
    await ok(g, "hp:change", { id: goblins[1], delta: -9 });
    await ok(g, "hp:change", { id: lia, delta: -20 });
    await ok(g, "combat:next", {});
    await ok(g, "hp:change", { id: lia, delta: 5 });
    await ok(g, "combat:end", {});
    const { text } = draft();
    assert.equal(text, "Combate 1: 2 rodadas\nLia × Goblin ×2\nDerrotados: Goblin ×2\nCaíram: Lia (rodada 1, voltou na rodada 2)");
    assert.equal(fights()[0].open, undefined);
  });

  it("quem entra na última vez e quem já saiu do campo também contam", async () => {
    const g = await gm();
    const { goblins } = await table(g);
    await ok(g, "combat:start", {});
    await ok(g, "mob:remove", { id: goblins[0] });
    const ogre = await ok(g, "mob:add", { name: "Ogro", hpMax: 30, dexMod: 0 });
    await ok(g, "init:set", { id: ogre, value: 1 });
    await ok(g, "combat:end", {});
    assert.match(draft().text, /Lia × Goblin ×2, Ogro/);
  });

  it("rolar a iniciativa de novo continua o mesmo combate", async () => {
    const g = await gm();
    const { lia } = await table(g);
    await ok(g, "combat:start", {});
    await ok(g, "init:rerollAll", {});
    await ok(g, "init:set", { id: lia, value: 12 });
    await ok(g, "combat:start", {});
    assert.equal(fights().length, 1);
  });

  it("desfazer a vida apaga a queda; desfazer a cura volta a queda", async () => {
    const g = await gm();
    const { lia, goblins } = await table(g);
    await ok(g, "hp:change", { id: lia, delta: -20 });
    await ok(g, "hp:undo", { id: lia });
    assert.equal(falls().length, 0);
    await ok(g, "hp:set", { id: lia, value: 0 });
    await ok(g, "hp:full", { id: lia });
    assert.equal(falls()[0].up, true);
    await ok(g, "hp:undo", { id: lia });
    assert.equal(falls()[0].up, undefined);
    await ok(g, "group:hp", { ids: goblins, delta: -7 });
    assert.equal(falls().length, 3);
    await ok(g, "group:hpUndo", { ids: goblins });
    assert.equal(falls().length, 1);
  });

  it("chefe que troca de fase não caiu", async () => {
    const g = await gm();
    const boss = await ok(g, "mob:add", { name: "Dragão", hpMax: 10, dexMod: 0, boss: true, phases: [{ hpMax: 20 }] });
    await ok(g, "hp:change", { id: boss, delta: -10 });
    assert.equal(falls().length, 0);
    await ok(g, "hp:change", { id: boss, delta: -20 });
    assert.equal(falls().length, 1);
  });

  it("três falhas contra a morte ficam na queda, e o descanso longo levanta", async () => {
    const g = await gm();
    const { lia } = await table(g);
    await ok(g, "hp:set", { id: lia, value: 0 });
    await ok(g, "death:set", { id: lia, successes: 0, failures: 3 });
    assert.match(draft().text, /Caíram: Lia \(três falhas contra a morte\)/);
    await ok(g, "rest:all", { kind: "long" });
    assert.match(draft().text, /Caíram: Lia \(voltou\)[\s\S]*Descansos\nLongo: Lia/);
  });

  it("descansos um atrás do outro viram um só", async () => {
    const g = await gm();
    const { lia } = await table(g);
    const thorin = await ok(g, "ally:create", { name: "Thorin", hpMax: 20, dexMod: 0 });
    await ok(g, "rest", { id: lia, kind: "short" });
    await ok(g, "rest", { id: thorin, kind: "short" });
    assert.match(draft().text, /Curto: Lia, Thorin$/);
  });

  it("20 e 1 naturais: só ataque e teste, nunca dano nem dado solto", async () => {
    const g = await gm();
    const { lia } = await table(g);
    for (let index = 0; index < 60; index++) {
      await ok(g, "dice:roll", { expr: "1d20", asId: lia });
      await ok(g, "dice:roll", { expr: "1d20", asId: lia, kind: "damage" });
    }
    assert.equal(moments().length, 0);
    // 1 em 10 dá 20 ou 1: em 300, não vir nenhum é impossível na prática.
    for (let index = 0; index < 300 && moments().length === 0; index++) await ok(g, "dice:roll", { expr: "1d20+5", asId: lia, kind: "attack", name: "Arco" });
    assert.match(draft().text, /^Fora de combate\n(20|1) natural: Lia \(Arco\)$/);
  });
});

describe("resumo da sessão: segredos", () => {
  it("só o mestre recebe os momentos, e eles não vão no estado de ninguém", async () => {
    const g = await gm();
    const ana = await player();
    const { spy } = await table(g);
    const seenByAna = nextState(ana);
    const seenByGm = nextState(g);
    await ok(g, "hp:set", { id: spy, value: 0 });
    assert.equal("moments" in (await seenByAna), false);
    assert.equal("moments" in (await seenByGm), false);
    const refused = await recap(ana);
    assert.equal(refused.ok, false);
    assert.equal(JSON.stringify(refused).includes("Espião"), false);
    const answer = await recap(g);
    assert.ok(answer.ok && answer.moments.length === 1);
  });

  it("mob oculto, rolagem oculta e nome da cena só na nota", async () => {
    const g = await gm();
    const { spy, lia } = await table(g);
    await ok(g, "scene:rename", { id: ctx.server.store.game.sceneId, name: "Covil do traidor" });
    await ok(g, "combat:start", {});
    await ok(g, "hp:set", { id: spy, value: 0 });
    for (let index = 0; index < 300 && !moments().some(({ kind }) => kind === "natural"); index++)
      await ok(g, "dice:roll", { expr: "1d20", asId: lia, check: "wis", hidden: true });
    await ok(g, "combat:end", {});
    const { text, note } = draft();
    assert.equal(text, "Combate 1: 1 rodada\nLia × Goblin ×2");
    assert.match(note, /^Combate 1: 1 rodada\nCena: Covil do traidor\nDerrotados: Espião\n(20|1) natural: Lia \(teste\)$/);
  });

  it("rolagem às cegas do jogador fica na nota", async () => {
    const g = await gm();
    const ana = await player();
    await ok(ana, "ally:create", { name: "Nina", hpMax: 10, dexMod: 0 });
    void g;
    for (let index = 0; index < 300 && moments().length === 0; index++) await ok(ana, "dice:roll", { expr: "1d20", check: "wis", secret: true });
    assert.equal(draft().text, "");
    assert.match(draft().note, /Nina/);
  });

  it("mob na névoa é escondido; visto depois, passa para o texto com o nome de agora", async () => {
    const g = await gm();
    const { goblins } = await table(g);
    for (const [index, id] of goblins.entries()) await ok(g, "token:move", { id, pos: { col: 10 + index, row: 10 } });
    await ok(g, "fog:set", { enabled: true });
    await ok(g, "combat:start", {});
    assert.match(draft().note, /Escondidos: Goblin ×2/);
    assert.doesNotMatch(draft().text, /Goblin/);
    await ok(g, "fog:set", { enabled: false });
    await ok(g, "combat:next", {});
    assert.match(draft().text, /Lia × Goblin ×2/);
    // Escondido e renomeado depois de visto: o texto fica com o nome que o grupo conhecia.
    await ok(g, "fog:set", { enabled: true });
    await ok(g, "combatant:update", { id: goblins[0], name: "Príncipe disfarçado" });
    await ok(g, "combat:next", {});
    assert.doesNotMatch(draft().text, /Príncipe/);
  });

  it("combate que ninguém viu não aparece nem gasta número", () => {
    const hidden: SessionMoment = {
      kind: "fight",
      id: "a",
      scene: "Porão",
      from: 1,
      to: 2,
      people: [{ id: "x", name: "Rato", type: "mob", secret: true }],
    };
    const seen: SessionMoment = { kind: "fight", id: "b", scene: "Rua", from: 1, to: 1, people: [{ id: "y", name: "Lia", type: "ally" }] };
    const { text, note } = draft([hidden, seen]);
    assert.equal(text, "Combate 1: 1 rodada\nLia");
    assert.match(note, /^Combate que o grupo não viu: 2 rodadas\nCena: Porão\nEscondidos: Rato/);
  });
});

describe("resumo da sessão: salvar o rascunho", () => {
  const entry = { title: "Sessão 1", tag: "session", text: "Foi assim." } as const;

  it("gasta os momentos até o último usado; o que veio depois fica", async () => {
    const g = await gm();
    const { lia, goblins } = await table(g);
    await ok(g, "hp:set", { id: goblins[0], value: 0 });
    const used = moments().at(-1)!.id;
    await ok(g, "hp:set", { id: lia, value: 0 });
    await ok(g, "journal:upsert", { ...entry, recapUpTo: used });
    assert.deepEqual(
      falls().map(({ name }) => name),
      ["Lia"],
    );
  });

  it("entrada comum, edição e recusa não gastam nada", async () => {
    const g = await gm();
    const { lia } = await table(g);
    await ok(g, "hp:set", { id: lia, value: 0 });
    const used = moments()[0].id;
    const id = await ok(g, "journal:upsert", entry);
    await ok(g, "journal:upsert", { ...entry, id, recapUpTo: used });
    assert.equal((await act(g, "journal:upsert", { ...entry, title: "", recapUpTo: used })).ok, false);
    await ok(g, "journal:upsert", { ...entry, recapUpTo: "nao-existe" });
    assert.equal(moments().length, 1);
  });

  it("combate em andamento continua no próximo resumo, contando só dali em diante", async () => {
    const g = await gm();
    const { goblins } = await table(g);
    await ok(g, "combat:start", {});
    await ok(g, "hp:set", { id: goblins[0], value: 0 });
    await ok(g, "journal:upsert", { ...entry, recapUpTo: moments().at(-1)!.id });
    assert.equal(draft().text, "", "nada novo: nada a resumir");
    await ok(g, "hp:set", { id: goblins[1], value: 0 });
    assert.match(draft().text, /^Combate 1 \(continuação\): 1 rodada\n.*\nDerrotados: Goblin 2$/);
  });
});

describe("resumo da sessão: limites e arquivo", () => {
  it("lista cheia: saem os naturais mais antigos, nunca o combate", async () => {
    const g = await gm();
    await table(g);
    await ok(g, "combat:start", {});
    const { store } = ctx.server;
    for (let index = 0; index < LIMITS.moments + 20; index++) noteNatural(store, { name: `N${index}`, value: 20, roll: "attack" });
    assert.equal(moments().length, LIMITS.moments);
    assert.equal(fights().length, 1);
    assert.equal(
      moments().some((moment) => moment.kind === "natural" && moment.name === "N0"),
      false,
    );
  });

  it("rascunho grande: saem os naturais primeiro e depois o fim, dentro do limite do diário", () => {
    const naturals: SessionMoment[] = Array.from({ length: 200 }, (_, index) => ({
      kind: "natural",
      id: `n${index}`,
      name: `Aventureiro${index}x`,
      value: 20,
      roll: "attack",
    }));
    const rest: SessionMoment = { kind: "rest", id: "r", rest: "long", names: ["Lia"] };
    const withoutNaturals = draft([...naturals, rest]);
    assert.deepEqual(withoutNaturals, { text: "Descansos\nLongo: Lia", note: "", cut: true });
    const loot: SessionMoment[] = Array.from({ length: 300 }, (_, index) => ({
      kind: "loot",
      id: `l${index}`,
      name: `Pessoa ${index}`,
      what: "Poção",
      chest: "Baú",
    }));
    const long = draft(loot);
    assert.ok(long.cut && long.text.length <= LIMITS.journalText && long.text.endsWith("\n…"));
  });

  it("baú: junta o que cada um levou", () => {
    const loot = (id: string, what: string): SessionMoment => ({ kind: "loot", id, name: "Lia", what, chest: "Baú do capitão" });
    assert.equal(draft([loot("1", "40 po"), loot("2", "Poção de cura")]).text, "Tesouro\nLia: 40 po, Poção de cura (Baú do capitão)");
    assert.equal(gatherNames(["Goblin 1", "Ogro", "Goblin 3", "Orc 2"]), "Goblin ×2, Ogro, Orc 2");
  });

  it("pegar do baú anota quem levou", async () => {
    const g = await gm();
    const { lia } = await table(g);
    const chestId = await ok(g, "chest:add", { col: 5, row: 5, style: "wood" });
    await ok(g, "chest:update", {
      id: chestId,
      name: "Baú",
      style: "wood",
      locked: false,
      hidden: false,
      loot: [{ kind: "item", name: "Poção de cura", qty: 1 }],
    });
    const lootId = ctx.server.store.game.battle.storeys[0].chests[0].loot[0].id;
    await ok(g, "loot:give", { chestId, lootId, to: lia, qty: 1 });
    assert.match(draft().text, /^Tesouro\nLia: Poção de cura/);
  });

  it("salvar e carregar traz os momentos; arquivo antigo abre sem nenhum e o estranho é recusado", async () => {
    const g = await gm();
    const { lia } = await table(g);
    await ok(g, "combat:start", {});
    await ok(g, "hp:set", { id: lia, value: 0 });
    const before = structuredClone(moments());
    const saved = await g.timeout(2000).emitWithAck("session:export");
    assert.ok(saved.ok);
    const file: SessionFile = saved.file;
    const load = (value: unknown) => g.timeout(5000).emitWithAck("session:import", value);
    assert.ok((await load(file)).ok);
    assert.deepEqual(moments(), before);
    const { moments: _moments, ...oldGame } = file.game;
    assert.ok((await load({ ...file, game: oldGame })).ok);
    assert.deepEqual(moments(), []);
    for (const bad of [[{ kind: "outro", id: "a" }], [before[0], before[0]], "texto"])
      assert.equal((await load({ ...file, game: { ...file.game, moments: bad } })).ok, false);
  });

  it("o título segue a numeração das sessões", () => {
    assert.equal(nextSessionNumber([]), 1);
    assert.equal(nextSessionNumber(["Sessão 4 — A queda da ponte", "Sessão 2", "Session 3"]), 5);
    assert.equal(nextSessionNumber(["A queda da ponte", "O barão"]), 3);
    assert.equal(nextSessionNumber(["34 po e 2 mapas"]), 2);
  });

  it("os três idiomas têm todos os textos do resumo", () => {
    for (const key of Object.keys(ptBR).filter((name) => name.startsWith("recap."))) for (const catalog of [en, es]) assert.ok(key in catalog, key);
  });
});
