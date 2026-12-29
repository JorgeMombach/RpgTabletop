import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  characterSheet,
  LIMITS,
  sameItemFields,
  type ActionResult,
  type CharacterSheet,
  type ClientState,
  type ItemSecret,
  type LootInput,
  type SheetCheckResult,
} from "@rpg/shared";
import { exportSession, importSession } from "../src/session-file";
import { act, join, useServer, type Client } from "./helpers";

// Item não identificado (B-100, fase 5): o jogador só recebe a aparência; os dados reais ficam em `secret`, com o mestre.
const { ctx, client } = useServer();
const game = () => ctx.server.store.game;
const allyOf = (id: string) => game().allies.find((ally) => ally.id === id) ?? assert.fail("sem o personagem");

/** Valores que não aparecem em mais lugar nenhum: achou um deles num envio ao jogador, vazou. */
const SECRET: ItemSecret = {
  name: "Lâmina Zurzal",
  note: "Zurzalina",
  damage: "7d7+7",
  element: "corte",
  source: "srd:weapon-plus/2/longsword",
  ac: "Zurz 19",
  weight: 77.7,
  price: { amount: 7777, coin: "gp" },
};
const RUNES: LootInput = { kind: "item", name: "Espada com runas", qty: 1, secret: SECRET };
const LEAKS = ["Zurz", "7d7+7", "weapon-plus", '"weight":77.7', '"amount":7777', '"secret":{'];

function idsOf(result: ActionResult): string[] {
  assert.ok(result.ok, result.ok ? "" : result.error);
  return result.ids ?? [];
}
function errorOf(result: ActionResult): string {
  assert.equal(result.ok, false, "deveria recusar");
  return result.ok ? "" : result.error;
}

let ipSeq = 1;
/** Um jogador com o personagem dele, e tudo o que o servidor mandar para ele a partir da conexão. */
async function playerWith(name: string, character: string) {
  const socket = await client(`10.79.0.${ipSeq++}`);
  const received: string[] = [];
  socket.onAny((event: string, ...payload: unknown[]) => received.push(JSON.stringify([event, payload])));
  received.push(JSON.stringify(await join(socket, name)));
  const [id] = idsOf(await act(socket, "ally:create", { name: character, hpMax: 20, dexMod: 1 }));
  return { socket, received, id };
}
async function gameMaster(): Promise<Client> {
  const socket = await client();
  await join(socket, "Mestre");
  return socket;
}
const playerId = (name: string) => [...ctx.server.store.players.values()].find((player) => player.name === name)?.id ?? assert.fail("sem o jogador");

const fillChest = (gm: Client, id: string, loot: unknown) =>
  // Entrada malformada de propósito em alguns casos, por isso `unknown`.
  act(gm, "chest:update", { id, name: "Arca", style: "wood", locked: false, hidden: false, loot: loot as LootInput[] });

async function chestWith(gm: Client, loot: LootInput[]): Promise<string> {
  const [id] = idsOf(await act(gm, "chest:add", { col: 0, row: 0, style: "wood" }));
  idsOf(await fillChest(gm, id, loot));
  return id;
}

/** O item não identificado já na ficha, pelo caminho de verdade: baú aberto e *Dar para…*. */
async function giveSecret(gm: Client, allyId: string, loot: LootInput = RUNES): Promise<string> {
  ctx.server.store.lootMsOverride = 0;
  const chestId = await chestWith(gm, [loot]);
  idsOf(await act(gm, "chest:open", { id: chestId }));
  const [entry] = game().battle.storeys[0].chests[0].loot;
  idsOf(await act(gm, "loot:give", { chestId, lootId: entry.id, to: allyId, qty: loot.kind === "coins" ? 0 : loot.qty }));
  idsOf(await act(gm, "chest:remove", { id: chestId }));
  return allyOf(allyId).inventory?.at(-1)?.id ?? assert.fail("não entrou na ficha");
}

const sheetFile = (items: unknown[]) => ({
  app: "jamals-tabletop",
  kind: "characters",
  format: 1,
  appVersion: "2.25.0",
  savedAt: "2026-12-28T10:00:00.000Z",
  items,
});
const checkFile = (socket: Client, file: unknown): Promise<SheetCheckResult> => socket.timeout(5000).emitWithAck("sheets:check", file);

/** Espera os envios pendentes: uma ida e volta depois de tudo. */
const settled = () => new Promise((resolve) => setTimeout(resolve, 120));

const nextPreview = (socket: Client): Promise<ClientState | null> => new Promise((resolve) => socket.once("view:preview", resolve));

describe("item não identificado", () => {
  it("de ponta a ponta: nada do que o jogador recebe traz os dados reais", async () => {
    const gm = await gameMaster();
    const ana = await playerWith("Ana", "Lia");
    const bia = await playerWith("Bia", "Rui");
    const { store } = ctx.server;
    store.lootMsOverride = 60_000;

    const chestId = await chestWith(gm, [RUNES]);
    idsOf(await act(ana.socket, "chest:open", { id: chestId }));
    const [entry] = game().battle.storeys[0].chests[0].loot;
    for (const player of [ana, bia]) player.received.push(JSON.stringify(await act(player.socket, "loot:want", { chestId, lootId: entry.id, want: true })));
    idsOf(await act(gm, "loot:end", {}));
    const winner = allyOf(ana.id).inventory ? ana : bia;
    const [item] = allyOf(winner.id).inventory ?? [];
    assert.deepEqual(item, { id: item.id, name: "Espada com runas", qty: 1, secret: SECRET });
    assert.equal(store.lootResults?.lines[0].name, "Espada com runas", "a disputa mostra a aparência");

    const edited = { id: winner.id, itemId: item.id, name: "Espada com runas", qty: 2, damage: "1d8" };
    winner.received.push(JSON.stringify(await act(winner.socket, "item:upsert", edited)));
    winner.received.push(JSON.stringify(await act(winner.socket, "item:wield", { id: winner.id, itemId: item.id, wielded: true })));
    winner.received.push(JSON.stringify(await act(winner.socket, "dice:roll", { expr: "1d8", kind: "damage", name: "Espada com runas" })));
    winner.received.push(JSON.stringify(await act(winner.socket, "item:use", { id: winner.id, itemId: item.id })));
    winner.received.push(JSON.stringify(await act(winner.socket, "item:identify", { id: winner.id, itemId: item.id })));

    // A ficha que o jogador baixa é a que a tela dele tem; conferir devolve também a ficha da mesa.
    const own = characterSheet(allyOf(winner.id), false);
    const checked = await checkFile(winner.socket, sheetFile([{ ...own, hpMax: 21 }]));
    assert.ok(checked.ok);
    winner.received.push(JSON.stringify([own, checked]));

    const preview = nextPreview(gm);
    gm.emit("view:as", playerId(winner === ana ? "Ana" : "Bia"));
    const asPlayer = JSON.stringify(await preview);
    await settled();

    assert.ok(
      winner.received.some((sent) => sent.includes('"inventory":[{') && sent.includes("Espada com runas")),
      "a aparência chegou na ficha",
    );
    assert.ok(
      bia.received.some((sent) => sent.includes('"loot":[{') && sent.includes("Espada com runas")),
      "a aparência chegou no baú",
    );
    for (const sent of [...ana.received, ...bia.received, asPlayer])
      for (const leak of LEAKS) assert.ok(!sent.includes(leak), `vazou ${leak}: ${sent.slice(0, 200)}`);
  });

  it("o mestre recebe os dados reais, no baú e na ficha", async () => {
    const gm = await gameMaster();
    const ana = await playerWith("Ana", "Lia");
    let last: ClientState | undefined;
    gm.on("state:full", (state) => (last = state));
    await giveSecret(gm, ana.id);
    await chestWith(gm, [RUNES]);
    await settled();
    assert.deepEqual(last?.allies[0].inventory?.[0].secret, SECRET);
    const [entry] = last?.battle.chests[0].loot ?? [];
    assert.ok(entry?.kind === "item");
    assert.deepEqual(entry.secret, SECRET);
  });

  it("baú: recusa aparência ou nome real vazio, sem mudar nada; da aparência só entram nome e quantidade", async () => {
    const gm = await gameMaster();
    const chestId = await chestWith(gm, [RUNES]);
    const before = structuredClone(game().battle.storeys[0].chests);
    assert.match(errorOf(await fillChest(gm, chestId, [{ ...RUNES, name: " " }])), /Informe o nome do item/);
    assert.match(errorOf(await fillChest(gm, chestId, [{ ...RUNES, secret: { ...SECRET, name: "" } }])), /Informe o nome do item/);
    assert.match(errorOf(await fillChest(gm, chestId, [{ ...RUNES, secret: "x" }])), /Item inválido/);
    assert.match(errorOf(await fillChest(gm, chestId, [{ ...RUNES, secret: { ...SECRET, weight: -1 } }])), /Peso inválido/);
    assert.deepEqual(game().battle.storeys[0].chests, before);

    // Mesmo que a tela mande o tipo e os números junto, eles contariam o segredo.
    idsOf(
      await fillChest(
        gm,
        chestId,
        [{ ...RUNES, ...SECRET, name: "Espada com runas", kind: "weapon", bonus: 2 }].map((loot) => ({ ...loot, secret: SECRET })),
      ),
    );
    const [{ id: _id, ...entry }] = game().battle.storeys[0].chests[0].loot;
    assert.deepEqual(entry, RUNES);
  });

  it("só se junta o que é igual também no segredo", async () => {
    const face = { name: "Espada com runas" };
    const other: ItemSecret = { ...SECRET, name: "Outra" };
    assert.ok(sameItemFields({ ...face, secret: SECRET }, { ...face, secret: structuredClone(SECRET) }));
    for (const [one, two] of [
      [{ ...face, secret: SECRET }, face],
      [face, { ...face, secret: SECRET }],
      [
        { ...face, secret: SECRET },
        { ...face, secret: other },
      ],
    ])
      assert.equal(sameItemFields(one, two), false);

    const gm = await gameMaster();
    const ana = await playerWith("Ana", "Lia");
    await giveSecret(gm, ana.id);
    await giveSecret(gm, ana.id);
    await giveSecret(gm, ana.id, { ...RUNES, secret: other });
    idsOf(await act(ana.socket, "item:addFromCatalog", { id: ana.id, entryId: "srd:weapon-plus/2/longsword", lang: "pt-BR", qty: 1 }));
    assert.deepEqual(
      allyOf(ana.id).inventory?.map(({ name, qty }) => [name, qty]),
      [
        ["Espada com runas", 2],
        ["Espada com runas", 1],
        ["Espada Longa +2", 1],
      ],
    );
  });

  it("o jogador edita a aparência, mas não põe, tira nem troca o segredo", async () => {
    const gm = await gameMaster();
    const ana = await playerWith("Ana", "Lia");
    const itemId = await giveSecret(gm, ana.id);
    const forged = { id: ana.id, itemId, name: "Minha espada", qty: 3, note: "brilha", secret: { name: "Falsa" } };
    idsOf(await act(ana.socket, "item:upsert", forged));
    const [item] = allyOf(ana.id).inventory ?? [];
    assert.deepEqual(item, { id: itemId, name: "Minha espada", qty: 3, note: "brilha", secret: SECRET });
    const { itemId: _itemId, ...fresh } = forged;
    idsOf(await act(ana.socket, "item:upsert", fresh));
    assert.equal(allyOf(ana.id).inventory?.at(-1)?.secret, undefined);
  });

  it("identificar: só o mestre, uma vez; fica o que o jogador escreveu", async () => {
    const gm = await gameMaster();
    const ana = await playerWith("Ana", "Lia");
    const itemId = await giveSecret(gm, ana.id);
    const target = { id: ana.id, itemId };
    assert.match(errorOf(await act(ana.socket, "item:identify", target)), /permissão/);
    idsOf(await act(ana.socket, "item:upsert", { ...target, name: "Espada com runas", qty: 2, note: "brilha", bonus: 5, damage: "1d8" }));
    idsOf(await act(ana.socket, "item:wield", { ...target, wielded: true }));

    assert.deepEqual(idsOf(await act(gm, "item:identify", target)), [itemId]);
    assert.deepEqual(allyOf(ana.id).inventory, [{ id: itemId, qty: 2, ...SECRET, note: "Zurzalina · brilha", bonus: 5, wielded: true }]);
    assert.match(errorOf(await act(gm, "item:identify", target)), /já está identificado/);
    assert.match(errorOf(await act(gm, "item:identify", { id: ana.id, itemId: "nada" })), /não encontrado/);
  });

  it("identificar o que não é arma guarda a mão vazia; observação longa é cortada no limite", async () => {
    const gm = await gameMaster();
    const ana = await playerWith("Ana", "Lia");
    const ring: ItemSecret = { name: "Anel de Proteção", ac: "+1" };
    const itemId = await giveSecret(gm, ana.id, { kind: "item", name: "Anel de prata", qty: 1, secret: ring });
    const target = { id: ana.id, itemId };
    const note = "x".repeat(LIMITS.spellNote);
    idsOf(await act(ana.socket, "item:upsert", { ...target, name: "Anel de prata", qty: 1, note, bonus: 3, damage: "1d4" }));
    idsOf(await act(ana.socket, "item:wield", { ...target, wielded: true }));
    idsOf(await act(gm, "item:identify", target));
    assert.deepEqual(allyOf(ana.id).inventory, [{ id: itemId, qty: 1, ...ring, note }]);

    const long = await giveSecret(gm, ana.id);
    idsOf(await act(ana.socket, "item:upsert", { id: ana.id, itemId: long, name: "Espada com runas", qty: 1, note }));
    idsOf(await act(gm, "item:identify", { id: ana.id, itemId: long }));
    assert.equal(allyOf(ana.id).inventory?.at(-1)?.note?.length, LIMITS.spellNote);
  });

  it("o aviso de identificado chega ao mestre e ao dono, e não aos outros", async () => {
    const gm = await gameMaster();
    const ana = await playerWith("Ana", "Lia");
    const bia = await playerWith("Bia", "Rui");
    const logs: { gm: string[]; ana: string[]; bia: string[] } = { gm: [], ana: [], bia: [] };
    const watch = (socket: Client, into: keyof typeof logs) => socket.on("state:full", (state) => (logs[into] = state.log.map(({ text }) => text)));
    watch(gm, "gm");
    watch(ana.socket, "ana");
    watch(bia.socket, "bia");
    const itemId = await giveSecret(gm, ana.id);
    idsOf(await act(gm, "item:identify", { id: ana.id, itemId }));
    await settled();
    assert.equal(logs.gm.at(-1), "Identificado na ficha de Lia: Espada com runas é Lâmina Zurzal.");
    assert.equal(logs.ana.at(-1), "Identificado: Espada com runas é Lâmina Zurzal.");
    assert.ok(!logs.bia.some((text) => text.includes("Zurzal")));

    // Personagem do mestre (sem jogador): só ele lê.
    const [own] = idsOf(await act(gm, "ally:create", { name: "Aldo", hpMax: 9, dexMod: 0 }));
    idsOf(await act(gm, "item:identify", { id: own, itemId: await giveSecret(gm, own) }));
    await settled();
    assert.equal(logs.gm.at(-1), "Identificado na ficha de Aldo: Espada com runas é Lâmina Zurzal.");
    assert.ok(![...logs.ana, ...logs.bia].some((text) => text.includes("ficha de Aldo")));
  });

  it("ficha em arquivo do jogador: não denuncia o segredo, não o apaga e não o cria", async () => {
    const gm = await gameMaster();
    const ana = await playerWith("Ana", "Lia");
    const itemId = await giveSecret(gm, ana.id);
    const own = characterSheet(allyOf(ana.id), false);
    assert.ok(!JSON.stringify(own).includes("Zurz"));
    const same = await checkFile(ana.socket, sheetFile([own]));
    assert.ok(same.ok);
    assert.equal(same.items[0].status, "same", "dizer que é diferente entregaria o segredo");

    // Id repetido: o segredo volta uma vez só. Segredo escrito à mão no arquivo não entra.
    const face = { id: itemId, name: "Espada com runas", qty: 1 };
    const changed: CharacterSheet = { ...own, hpMax: 30, inventory: [face, face, { id: "novo", name: "Corda", qty: 1, secret: { name: "Falsa" } }] };
    idsOf(await act(ana.socket, "sheets:import", { file: sheetFile([changed]), choices: { [ana.id]: "replace" } }));
    assert.equal(allyOf(ana.id).hpMax, 30);
    assert.deepEqual(
      allyOf(ana.id).inventory?.map(({ secret }) => secret),
      [SECRET, undefined, undefined],
    );

    idsOf(await act(ana.socket, "sheets:import", { file: sheetFile([{ ...own, inventory: [] }]), choices: { [ana.id]: "replace" } }));
    assert.ok(!allyOf(ana.id).inventory?.length);
    idsOf(await act(gm, "sheet:undo", { id: ana.id }));
    assert.deepEqual(allyOf(ana.id).inventory?.[0].secret, SECRET, "o mestre desfaz, e o segredo volta");
  });

  it("ficha em arquivo do mestre: leva o segredo; o arquivo do jogador não apaga o da mesa", async () => {
    const gm = await gameMaster();
    const ana = await playerWith("Ana", "Lia");
    await giveSecret(gm, ana.id);
    const complete = characterSheet(allyOf(ana.id));
    const publicSheet = characterSheet(allyOf(ana.id), false);
    idsOf(await act(gm, "sheets:import", { file: sheetFile([{ ...publicSheet, hpMax: 40 }]), choices: { [ana.id]: "replace" } }));
    assert.equal(allyOf(ana.id).hpMax, 40);
    assert.deepEqual(allyOf(ana.id).inventory?.[0].secret, SECRET);

    game().allies = [];
    idsOf(await act(gm, "sheets:import", { file: sheetFile([complete]) }));
    assert.deepEqual(allyOf(ana.id).inventory?.[0].secret, SECRET);
  });

  it("sessão, cena em arquivo e conjunto guardam o segredo", async () => {
    const gm = await gameMaster();
    const ana = await playerWith("Ana", "Lia");
    await giveSecret(gm, ana.id);
    await chestWith(gm, [RUNES]);
    const lootOf = () => game().battle.storeys[0].chests.map(({ loot }) => loot.map(({ id: _id, ...entry }) => entry));

    const [kitId] = idsOf(await act(gm, "kit:save", { name: "Arca", area: { from: { col: 0, row: 0 }, to: { col: 1, row: 1 } } }));
    idsOf(await act(gm, "kit:place", { id: kitId, at: { col: 10, row: 10 } }));
    assert.deepEqual(lootOf(), [[RUNES], [RUNES]]);

    const { store } = ctx.server;
    const scene = await gm.timeout(5000).emitWithAck("scene:export", game().sceneId);
    assert.ok(scene.ok);
    assert.ok(JSON.stringify(scene.file).includes("Zurzal"));
    idsOf(await act(gm, "scene:import", { file: JSON.parse(JSON.stringify(scene.file)) }));
    assert.ok(JSON.stringify(game().scenes.at(-1)).includes("Zurzal"), "a cena nova traz o baú com o segredo");

    const master = [...store.players.values()].find((player) => player.role === "gm") ?? assert.fail("sem mestre");
    const inventory = structuredClone(allyOf(ana.id).inventory);
    importSession(store, master, JSON.parse(JSON.stringify(exportSession(store))));
    assert.deepEqual(lootOf(), [[RUNES], [RUNES]]);
    assert.deepEqual(allyOf(ana.id).inventory, inventory);
    assert.deepEqual(inventory?.[0].secret, SECRET);
  });
});
