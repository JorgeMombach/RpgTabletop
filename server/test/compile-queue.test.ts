import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { CompileQueue } from "../../client/src/map/ground/compileQueue";

// Fila dos programas da placa: o que o painel aberto espera passa na frente do preparo em segundo plano.

const owner = {};

/** Fila com os programas dados já esperando, e a ordem em que eles saem. */
function queueWith(...keys: string[]) {
  const queue = new CompileQueue();
  const started: string[] = [];
  const add = (key: string) => queue.add(owner, key, () => started.push(key));
  keys.forEach(add);
  const drain = () => {
    for (let job = queue.next(); job; job = queue.next()) job.start();
    return started;
  };
  return { queue, add, drain };
}

describe("fila de compilação", () => {
  it("sem pressa, sai na ordem do pedido", () => {
    assert.deepEqual(queueWith("barril", "mesa", "ponte").drain(), ["barril", "mesa", "ponte"]);
  });

  it("o pedido com pressa passa na frente, na ordem dele", () => {
    const { queue, add, drain } = queueWith("barril", "mesa");
    queue.rush(() => ["corda", "tábuas"].forEach(add));
    assert.deepEqual(drain(), ["corda", "tábuas", "barril", "mesa"]);
  });

  it("o que já estava na fila sobe em vez de entrar duas vezes", () => {
    const { queue, add, drain } = queueWith("barril", "mesa", "telhado");
    queue.rush(() => add("telhado"));
    assert.deepEqual(drain(), ["telhado", "barril", "mesa"]);
  });

  it("trocou de painel: o último aberto vem primeiro", () => {
    const { queue, add, drain } = queueWith("barril");
    queue.rush(() => add("telhado"));
    queue.rush(() => add("ponte"));
    assert.deepEqual(drain(), ["ponte", "telhado", "barril"]);
  });

  it("pedido sem pressa não tira a pressa de quem já tinha", () => {
    const { queue, add, drain } = queueWith("barril");
    queue.rush(() => add("telhado"));
    add("telhado");
    assert.deepEqual(drain(), ["telhado", "barril"]);
  });

  it("segura (painel esperando imagem): ninguém sai até soltar", () => {
    const { queue, drain } = queueWith("barril");
    let waiting = true;
    queue.held = () => waiting;
    assert.deepEqual(drain(), []);
    waiting = false;
    assert.deepEqual(drain(), ["barril"]);
  });

  it("descarta os pedidos de quem saiu", () => {
    const { queue, drain } = queueWith("barril");
    const other = {};
    queue.add(other, "barril", () => assert.fail("não era para compilar"));
    queue.drop(other);
    assert.deepEqual(drain(), ["barril"]);
  });
});
