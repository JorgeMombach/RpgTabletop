import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { act, join, stateWhere, useServer } from "./helpers";

// "Não salvo" (aviso ao fechar): o servidor conta as alterações. Qualquer ação que muda o que vai no arquivo de sessão
// conta (terreno, relevo, piso, objetos... que não chegam no estado), e só o que não vai no arquivo (som, o que o
// mestre mostra, pausa) não conta.
describe("alterações não salvas", () => {
  const { client } = useServer();

  async function gm() {
    const socket = await client();
    const ready = stateWhere(socket, () => true);
    await join(socket, "Mestre");
    return { socket, first: await ready };
  }

  it("mesa recém-aberta: nada a salvar", async () => {
    const { first } = await gm();
    assert.equal(first.unsaved, false);
  });

  it("só pintar terreno já conta como alteração", async () => {
    const { socket } = await gm();
    const changed = stateWhere(socket, (s) => s.unsaved === true);
    assert.ok((await act(socket, "terrain:paint", { terrain: "sand", radius: 1, strength: 1, points: [3, 3] })).ok);
    await changed;
  });

  it("objeto e relevo também contam", async () => {
    const { socket } = await gm();
    const changed = stateWhere(socket, (s) => s.unsaved === true);
    assert.ok((await act(socket, "prop:add", { kind: "boulder", col: 2, row: 2 })).ok);
    await changed;
  });

  it("salvar no arquivo zera; mudar de novo acende", async () => {
    const { socket } = await gm();
    await act(socket, "terrain:paint", { terrain: "sand", radius: 1, strength: 1, points: [3, 3] });
    const exported = await socket.timeout(2000).emitWithAck("session:export");
    assert.ok(exported.ok);
    const clean = stateWhere(socket, (s) => s.unsaved === false);
    assert.ok((await socket.timeout(2000).emitWithAck("session:saved", exported.revision)).ok);
    await clean;
    const dirty = stateWhere(socket, (s) => s.unsaved === true);
    await act(socket, "relief:paint", { level: 1, soft: false, radius: 1, points: [4, 4] });
    await dirty;
  });

  it("salvar cancelado (sem aviso de salvo) continua não salvo", async () => {
    const { socket } = await gm();
    await act(socket, "terrain:paint", { terrain: "sand", radius: 1, strength: 1, points: [3, 3] });
    assert.ok((await socket.timeout(2000).emitWithAck("session:export")).ok);
    // o mestre cancelou o "Salvar como": o app não avisa que salvou
    const next = stateWhere(socket, () => true);
    await act(socket, "handout:close", {});
    assert.equal((await next).unsaved, true);
  });

  it("salvo de uma versão velha (mudou enquanto salvava) continua não salvo", async () => {
    const { socket } = await gm();
    await act(socket, "terrain:paint", { terrain: "sand", radius: 1, strength: 1, points: [3, 3] });
    const exported = await socket.timeout(2000).emitWithAck("session:export");
    assert.ok(exported.ok);
    await act(socket, "terrain:paint", { terrain: "grass", radius: 1, strength: 1, points: [5, 5] });
    const after = stateWhere(socket, () => true);
    await socket.timeout(2000).emitWithAck("session:saved", exported.revision);
    assert.equal((await after).unsaved, true);
  });

  it("carregar um arquivo conta como salvo", async () => {
    const { socket } = await gm();
    await act(socket, "terrain:paint", { terrain: "sand", radius: 1, strength: 1, points: [3, 3] });
    const exported = await socket.timeout(2000).emitWithAck("session:export");
    assert.ok(exported.ok);
    const loaded = stateWhere(socket, (s) => s.unsaved === false);
    assert.ok((await socket.timeout(2000).emitWithAck("session:import", exported.file)).ok);
    await loaded;
  });

  it("o que não vai no arquivo (mostrar à mesa, pausa) não conta", async () => {
    const { socket } = await gm();
    const after = stateWhere(socket, (s) => s.pause !== null);
    assert.ok((await act(socket, "pause:set", { paused: true })).ok);
    assert.equal((await after).unsaved, false);
  });

  it("jogador nunca recebe o aviso", async () => {
    const { socket } = await gm();
    await act(socket, "terrain:paint", { terrain: "sand", radius: 1, strength: 1, points: [3, 3] });
    const player = await client("10.0.0.7");
    const ready = stateWhere(player, () => true);
    await join(player, "Ana");
    assert.equal((await ready).unsaved, false);
  });
});
