// Salvamento automático da mesa, feito pelo app do mestre (B-73).
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, describe, it } from "node:test";
import { LIMITS } from "@rpg/shared";
import { COPIES_KEPT, EARLIER_TABLES_KEPT, TableCopies } from "../../desktop/src/tableCopies";
import type { RunningTable } from "../src/app";
import { exportSession, importSession } from "../src/session-file";
import { Store } from "../src/store";
import { act, join, stateWhere, useServer } from "./helpers";

const root = mkdtempSync(path.join(tmpdir(), "copias-"));
after(() => rmSync(root, { recursive: true, force: true }));
let folders = 0;
const newFolder = () => path.join(root, `mesa-${++folders}`);
const copiesIn = (folder: string) =>
  readdirSync(folder)
    .filter((name) => name.startsWith("copia-"))
    .sort();

/** Uma mesa sem rede: `change()` é o que uma ação aceita faz na contagem, e `load()`, carregar outra sessão. */
function table() {
  const store = new Store(6);
  let loads = 0;
  const running: RunningTable = {
    revision: () => store.revision,
    loads: () => loads,
    exportSession: () => exportSession(store),
    markSaved: (revision) => void (store.savedRevision = revision),
    restore: () => ({ ok: true }),
  };
  return { store, running, change: () => void store.revision++, load: () => void (loads++, store.revision++) };
}

/** Relógio que anda um minuto a cada consulta. */
function clock(start = Date.UTC(2027, 0, 1, 20)) {
  let minute = 0;
  return () => new Date(start + minute++ * 60_000);
}

describe("salvamento automático da mesa", () => {
  it("mesa em que ninguém mexeu não gera arquivo; a mesma mesa não é gravada duas vezes", async () => {
    const folder = newFolder();
    const { running, change } = table();
    const copies = new TableCopies(folder, running, clock());
    assert.equal(await copies.save(), null);
    change();
    assert.ok(await copies.save());
    assert.equal(await copies.save(), null);
    assert.equal(copiesIn(folder).length, 1);
  });

  it("conta como salva", async () => {
    const { store, running, change } = table();
    change();
    await new TableCopies(newFolder(), running).save();
    assert.equal(store.savedRevision, store.revision);
  });

  it("o que mudou enquanto gravava continua não salvo", async () => {
    const { store, running, change } = table();
    change();
    const saving = new TableCopies(newFolder(), running).save();
    await Promise.resolve().then(() => undefined);
    change();
    await saving;
    assert.equal(store.revision - store.savedRevision, 1);
  });

  it("o mestre salvou num arquivo: a cópia é feita assim mesmo, para continuar do ponto certo", async () => {
    const folder = newFolder();
    const { store, running, change } = table();
    change();
    store.savedRevision = store.revision;
    assert.ok(await new TableCopies(folder, running).save());
    assert.equal(copiesIn(folder).length, 1);
  });

  it("guarda só as últimas da mesa aberta", async () => {
    const folder = newFolder();
    const { running, change } = table();
    const copies = new TableCopies(folder, running, clock());
    for (let copy = 0; copy < COPIES_KEPT + 2; copy++) {
      change();
      await copies.save();
    }
    const names = copiesIn(folder);
    assert.equal(names.length, COPIES_KEPT);
    assert.match(names[0], /20-03-00/, "as duas primeiras saíram");
    assert.deepEqual(
      (await copies.list()).map(({ name }) => name),
      names.reverse(),
      "a mais nova primeiro",
    );
  });

  it("mesa nova não empurra para fora as de antes: fica a última de cada", async () => {
    const folder = newFolder();
    const now = clock();
    for (let opening = 0; opening < EARLIER_TABLES_KEPT + 2; opening++) {
      const { running, change } = table();
      const copies = new TableCopies(folder, running, now);
      for (let copy = 0; copy < COPIES_KEPT; copy++) {
        change();
        await copies.save();
      }
    }
    assert.equal(copiesIn(folder).length, COPIES_KEPT + EARLIER_TABLES_KEPT);
  });

  it("carregar outra sessão com o app aberto também é outra mesa", async () => {
    const folder = newFolder();
    const { running, change, load } = table();
    const copies = new TableCopies(folder, running, clock());
    change();
    await copies.save();
    const before = copiesIn(folder)[0];
    load();
    for (let copy = 0; copy < COPIES_KEPT + 1; copy++) {
      change();
      await copies.save();
    }
    assert.ok(copiesIn(folder).includes(before));
  });

  it("relógio do computador atrasado: a cópia recém-gravada nunca é a apagada", async () => {
    const folder = newFolder();
    const { running, change } = table();
    let ahead = true;
    const copies = new TableCopies(folder, running, () => new Date(Date.UTC(ahead ? 2030 : 2027, 0, 1, 0, 0, running.revision())));
    for (let copy = 0; copy < COPIES_KEPT; copy++) {
      change();
      await copies.save();
    }
    ahead = false;
    change();
    await copies.save();
    assert.equal(copiesIn(folder).length, COPIES_KEPT);
    assert.ok(copiesIn(folder).some((name) => name.includes("2027")));
  });

  it("não mexe em arquivo que não é dela, e limpa o que uma queda deixou pela metade", async () => {
    const folder = newFolder();
    mkdirSync(folder);
    writeFileSync(path.join(folder, "jamals-tabletop-2026-12-31-2100.json"), "do mestre");
    writeFileSync(path.join(folder, "copia-2026-12-31T20-00-00-000Z_abc-0.json.novo"), "pela met");
    const { running, change } = table();
    change();
    await new TableCopies(folder, running).save();
    const names = readdirSync(folder);
    assert.ok(names.includes("jamals-tabletop-2026-12-31-2100.json"));
    assert.equal(names.filter((name) => name.endsWith(".novo")).length, 0);
  });

  it("falhou ao gravar: avisa quem chamou, continua não salva e tenta de novo na próxima", async () => {
    const folder = newFolder();
    writeFileSync(folder, "um arquivo no lugar da pasta");
    const { store, running, change } = table();
    change();
    const copies = new TableCopies(folder, running);
    await assert.rejects(copies.save());
    assert.equal(store.savedRevision, 0);
    rmSync(folder);
    assert.ok(await copies.save());
  });

  it("fechar no meio de uma gravação: a segunda espera a primeira e não repete", async () => {
    const folder = newFolder();
    const { running, change } = table();
    change();
    const copies = new TableCopies(folder, running);
    const [first, second] = await Promise.all([copies.save(), copies.save()]);
    assert.ok(first);
    assert.equal(second, null);
    assert.equal(copiesIn(folder).length, 1);
  });

  it("sem os resumos, a cópia ainda aparece, com a data", async () => {
    const folder = newFolder();
    const { running, change } = table();
    change();
    const copies = new TableCopies(folder, running, clock());
    await copies.save();
    writeFileSync(path.join(folder, "resumos.json"), "estragado");
    const [copy] = await copies.list();
    assert.deepEqual([copy.savedAt, copy.scene, copy.characters], ["2027-01-01T20:01:00Z", "", []]);
  });
});

describe("continuar de onde parou", () => {
  const { client, ctx } = useServer();

  async function gm() {
    const socket = await client();
    const ready = stateWhere(socket, () => true);
    await join(socket, "Mestre");
    await ready;
    return socket;
  }

  it("a mesa volta como estava, já salva; o que havia nela é guardado antes", async () => {
    const socket = await gm();
    const copies = new TableCopies(newFolder(), ctx.server.table);
    await act(socket, "prop:add", { kind: "boulder", col: 2, row: 2 });
    await copies.save();
    const [first] = await copies.list();
    assert.ok(first.scene, "a lista diz a cena");
    await act(socket, "prop:add", { kind: "boulder", col: 5, row: 5 });

    const back = stateWhere(socket, (state) => state.battle.props.length === 1 && state.unsaved === false);
    const scenes = ctx.server.store.game.scenes.map((scene) => scene.id);
    assert.deepEqual(await copies.restore(first.name), { ok: true, ids: scenes });
    await back;
    assert.equal((await copies.list()).length, 2, "a mesa com os dois objetos também ficou");
    assert.equal(await copies.save(), null, "a mesa recém-aberta já está guardada");
  });

  it("depois de uma queda, o jogador entra com o mesmo nome e reencontra o personagem", async () => {
    const folder = newFolder();
    await gm();
    const ana = await client("10.0.0.7");
    await join(ana, "Ana");
    await act(ana, "ally:create", { name: "Lyra", hpMax: 18, dexMod: 3 });
    await new TableCopies(folder, ctx.server.table).save();

    // O app abre de novo: outro servidor, outro mestre, ninguém na mesa.
    const store = new Store(6);
    const newGm = store.createPlayer("Mestre", "gm");
    const copies = new TableCopies(folder, { ...table().running, restore: (file) => (importSession(store, newGm, file), { ok: true }) });
    const [last] = await copies.list();
    assert.deepEqual(last.characters, ["Lyra"]);
    assert.deepEqual(await copies.restore(last.name), { ok: true });
    const [lyra] = store.game.allies;
    assert.equal(lyra.ownerId && store.players.get(lyra.ownerId)?.name, "Ana");
  });

  it("sessão acima do limite por arquivo: salva sozinha e abre, mesmo sem dar para salvar num arquivo", async () => {
    const socket = await gm();
    await act(socket, "prop:add", { kind: "boulder", col: 2, row: 2 });
    // muitas notas de mesmo texto: o arquivo passa do limite sem ocupar a memória do teste
    const note = "x".repeat(10_000_000);
    const pieces = Math.ceil(LIMITS.sessionFileBytes / note.length) + 1;
    Object.assign(ctx.server.store.game.scenes[0], { padding: Array.from({ length: pieces }, () => note) });
    assert.equal((await socket.timeout(20_000).emitWithAck("session:export")).ok, false);

    const folder = newFolder();
    const copies = new TableCopies(folder, ctx.server.table);
    assert.ok(await copies.save());
    const [last] = await copies.list();
    assert.ok(statSync(path.join(folder, last.name)).size > LIMITS.sessionFileBytes);
    await act(socket, "prop:add", { kind: "boulder", col: 5, row: 5 });
    assert.ok((await copies.restore(last.name)).ok);
    assert.equal(ctx.server.store.game.battle.storeys[0].props.length, 1);
  });

  it("a cópia não leva token nem chave de mestre", async () => {
    const socket = await gm();
    await act(socket, "prop:add", { kind: "boulder", col: 2, row: 2 });
    const folder = newFolder();
    await new TableCopies(folder, ctx.server.table).save();
    const text = readFileSync(path.join(folder, copiesIn(folder)[0]), "utf8");
    assert.equal(text.includes(ctx.server.rules.gmKey), false);
    for (const { token } of ctx.server.store.players.values()) assert.equal(text.includes(token), false);
  });

  it("só abre arquivo feito pelo salvamento automático, daquela pasta", async () => {
    await gm();
    const folder = newFolder();
    mkdirSync(folder);
    writeFileSync(path.join(root, "fora.json"), "{}");
    const copies = new TableCopies(folder, ctx.server.table);
    for (const name of ["../fora.json", "copia-../../fora.json", "resumos.json", ""]) assert.equal((await copies.restore(name)).ok, false, name);
  });

  it("cópia estragada é recusada e a mesa fica como está", async () => {
    const socket = await gm();
    await act(socket, "prop:add", { kind: "boulder", col: 2, row: 2 });
    const folder = newFolder();
    mkdirSync(folder);
    writeFileSync(path.join(folder, "copia-2026-12-31T20-00-00-000Z_abc-0.json"), '{"app":"outro"}');
    assert.equal((await new TableCopies(folder, ctx.server.table).restore("copia-2026-12-31T20-00-00-000Z_abc-0.json")).ok, false);
    assert.equal(ctx.server.store.game.battle.storeys[0].props.length, 1);
  });
});
