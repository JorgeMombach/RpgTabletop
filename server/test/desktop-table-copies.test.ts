// Cópias automáticas da mesa, gravadas pelo app do mestre (B-73).
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, describe, it } from "node:test";
import { COPIES_KEPT, TableCopies } from "../../desktop/src/tableCopies";
import type { RunningTable } from "../src/app";
import { exportSession, importSession } from "../src/session-file";
import { Store } from "../src/store";
import { act, join, stateWhere, useServer } from "./helpers";

const root = mkdtempSync(path.join(tmpdir(), "copias-"));
after(() => rmSync(root, { recursive: true, force: true }));
let folders = 0;
const newFolder = () => path.join(root, `mesa-${++folders}`);

/** Uma mesa de verdade, sem rede: `change()` é o que uma ação aceita faz na contagem. */
function table() {
  const store = new Store(6);
  const running: RunningTable = {
    unsavedRevision: () => (store.revision === store.savedRevision ? null : store.revision),
    exportSession: () => exportSession(store),
  };
  return { store, running, change: () => void store.revision++, save: () => void (store.savedRevision = store.revision) };
}

/** Relógio que anda um minuto a cada cópia. */
function clock(start = Date.UTC(2027, 0, 1, 20)) {
  let minute = 0;
  return () => new Date(start + minute++ * 60_000);
}

describe("cópias automáticas da mesa", () => {
  it("só grava quando há alteração não salva, e não repete a mesma", async () => {
    const folder = newFolder();
    const { running, change, save } = table();
    const copies = new TableCopies(folder, running, clock());
    assert.equal(await copies.save(), false, "mesa recém-aberta");

    change();
    assert.equal(await copies.save(), true);
    assert.equal(await copies.save(), false, "nada mudou desde a cópia");

    change();
    save();
    assert.equal(await copies.save(), false, "o mestre acabou de salvar");
    assert.equal(readdirSync(folder).length, 1);
  });

  it("a cópia não conta como salva: o aviso ao fechar continua", async () => {
    const { running, change } = table();
    change();
    await new TableCopies(newFolder(), running).save();
    assert.equal(running.unsavedRevision(), 1);
  });

  it("guarda só as últimas", async () => {
    const folder = newFolder();
    const { running, change } = table();
    const copies = new TableCopies(folder, running, clock());
    for (let copy = 0; copy < COPIES_KEPT + 2; copy++) {
      change();
      await copies.save();
    }
    const names = readdirSync(folder).sort();
    assert.equal(names.length, COPIES_KEPT);
    assert.match(names[0], /20-02-00/, "as duas primeiras saíram");
  });

  it("relógio do computador atrasado: a cópia recém-gravada nunca é a apagada", async () => {
    const folder = newFolder();
    const { running, change } = table();
    const ahead = new TableCopies(folder, running, clock(Date.UTC(2030, 0, 1)));
    for (let copy = 0; copy < COPIES_KEPT; copy++) {
      change();
      await ahead.save();
    }
    change();
    await new TableCopies(folder, running, clock()).save();
    const names = readdirSync(folder);
    assert.equal(names.length, COPIES_KEPT);
    assert.ok(names.some((name) => name.includes("2027")));
  });

  it("não mexe em arquivo que não é dela, e limpa o que uma queda deixou pela metade", async () => {
    const folder = newFolder();
    mkdirSync(folder);
    writeFileSync(path.join(folder, "jamals-tabletop-2026-12-31-2100.json"), "do mestre");
    writeFileSync(path.join(folder, "copia-2026-12-31T20-00-00-000Z.json.novo"), "pela met");
    const { running, change } = table();
    change();
    await new TableCopies(folder, running).save();
    const names = readdirSync(folder);
    assert.ok(names.includes("jamals-tabletop-2026-12-31-2100.json"));
    assert.equal(names.filter((name) => name.endsWith(".novo")).length, 0);
  });

  it("falhou ao gravar: avisa quem chamou e tenta de novo na próxima", async () => {
    const folder = newFolder();
    writeFileSync(folder, "um arquivo no lugar da pasta");
    const { running, change } = table();
    change();
    const copies = new TableCopies(folder, running);
    await assert.rejects(copies.save());
    rmSync(folder);
    assert.equal(await copies.save(), true);
  });

  it("duas ao mesmo tempo: a segunda espera a vez seguinte", async () => {
    const folder = newFolder();
    const { running, change } = table();
    change();
    const copies = new TableCopies(folder, running);
    assert.deepEqual(await Promise.all([copies.save(), copies.save()]), [true, false]);
    assert.equal(readdirSync(folder).length, 1);
  });
});

describe("a mesa no ar entrega o que copiar", () => {
  const { client, ctx } = useServer();

  it("a cópia tem o que foi feito na mesa e abre como arquivo de sessão, sem chave nem token", async () => {
    const socket = await client();
    const ready = stateWhere(socket, () => true);
    await join(socket, "Mestre");
    await ready;
    assert.equal(ctx.server.table.unsavedRevision(), null);
    assert.ok((await act(socket, "prop:add", { kind: "boulder", col: 2, row: 2 })).ok);

    const folder = newFolder();
    assert.equal(await new TableCopies(folder, ctx.server.table).save(), true);
    const text = readFileSync(path.join(folder, readdirSync(folder)[0]), "utf8");
    assert.equal(/gmKey|token"/.test(text), false);

    const reopened = new Store(6);
    const gm = reopened.createPlayer("Mestre", "gm");
    importSession(reopened, gm, JSON.parse(text));
    assert.equal(reopened.game.battle.storeys[0].props.length, 1);
  });
});
