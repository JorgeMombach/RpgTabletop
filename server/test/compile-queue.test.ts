import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { CompileQueue, frontLanesFor, PendingPrograms } from "../../client/src/map/ground/compileQueue";

// Fila dos programas da placa: o que a cena na tela espera passa na frente de tudo; depois, o que o painel aberto espera;
// por último, o preparo em segundo plano.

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

describe("fila de compilação: a cena na tela", () => {
  it("o que a cena espera passa na frente do painel aberto e do preparo", () => {
    const { queue, add, drain } = queueWith("barril");
    queue.rush(() => add("ponte"));
    queue.drawScene(() => ["terra", "muralha"].forEach(add));
    assert.deepEqual(drain(), ["terra", "muralha", "ponte", "barril"]);
  });

  it("o painel esperando imagem segura o preparo, mas não a cena", () => {
    const { queue, add, drain } = queueWith("barril");
    queue.held = () => true;
    queue.drawScene(() => add("terra"));
    assert.deepEqual(drain(), ["terra"]);
  });

  it("com a cena esperando, um ícone ou amostra não pega a vaga por fora da fila", () => {
    const { queue, add, drain } = queueWith();
    assert.equal(queue.panelMayStart, true);
    queue.drawScene(() => add("terra"));
    assert.equal(queue.panelMayStart, false);
    drain();
    assert.equal(queue.panelMayStart, true);
  });

  it("a cena não espera um programa do preparo que já está compilando", () => {
    const { queue, add } = queueWith("barril");
    queue.started({}, () => false, "background");
    assert.equal(queue.next(), undefined, "o preparo espera a vaga");
    queue.drawScene(() => add("terra"));
    assert.ok(queue.next(), "a cena não");
  });

  it("trocou de cena: o que só a anterior esperava sai da frente", () => {
    const { queue, add, drain } = queueWith("barril", "telhado");
    queue.drawScene(() => ["muralha", "telhado"].forEach(add));
    queue.drawScene(() => add("areia"));
    assert.deepEqual(drain(), ["areia", "barril", "telhado"]);
  });

  it("cada desenho pede de novo sem repetir, e a cena pronta não espera nada", () => {
    const { queue, add, drain } = queueWith();
    queue.drawScene(() => ["terra", "terra"].forEach(add));
    queue.drawScene(() => add("terra"));
    assert.equal(queue.sceneWaiting, true);
    assert.deepEqual(drain(), ["terra"]);
    assert.equal(queue.sceneWaiting, false);
  });

  it("descarta também o que a cena esperava de quem saiu", () => {
    const { queue, add } = queueWith();
    queue.drawScene(() => add("terra"));
    queue.drop(owner);
    assert.equal(queue.sceneWaiting, false);
    assert.equal(queue.length, 0);
  });
});

/** Placa de mentira: cada programa da cena ou do preparo termina quando o teste manda. */
function cardWith(frontLanes = 1) {
  const queue = new CompileQueue(frontLanes);
  const programs = new Map<string, { finished: boolean }>();
  const add = (key: string) =>
    queue.add(owner, key, (reason) => {
      const program = { finished: false };
      programs.set(key, program);
      queue.started(program, () => program.finished, reason);
    });
  /** Um desenho da cena que precisa destes programas (como o `ProgramCache.get`), e a fila andando depois dele. */
  const draw = (...keys: string[]) => {
    queue.drawScene(() => {
      for (const key of keys) {
        const program = programs.get(key);
        if (!program) add(key);
        else if (!program.finished) queue.sceneNeeds(program);
      }
    });
    pump();
  };
  const pump = () => {
    for (let job = queue.next(); job; job = queue.next()) job.start();
  };
  const finish = (key: string) => {
    const program = programs.get(key);
    assert.ok(program, `${key} não começou`);
    program.finished = true;
  };
  return { queue, add, draw, pump, finish, begun: () => [...programs.keys()] };
}

describe("aviso de cena carregando", () => {
  it("falta algo até o desenho em que o último programa sai", () => {
    const { queue, draw, finish, begun } = cardWith();
    draw("terra", "muralha");
    assert.deepEqual(begun(), ["terra"]);
    assert.equal(queue.sceneLoading, true);
    finish("terra");
    draw("terra", "muralha");
    assert.deepEqual(begun(), ["terra", "muralha"]);
    assert.equal(queue.sceneLoading, true);
    finish("muralha");
    draw("terra", "muralha");
    assert.equal(queue.sceneLoading, false);
  });

  it("o preparo compilando não conta para a cena que não precisa dele", () => {
    const { queue, add, draw, pump, finish } = cardWith();
    add("escada");
    pump();
    draw("terra");
    finish("terra");
    draw("terra");
    assert.equal(queue.sceneLoading, false);
  });

  it("conta quando a cena precisa do que o preparo já tinha começado", () => {
    const { queue, add, draw, pump, finish, begun } = cardWith();
    add("escada");
    pump();
    draw("escada");
    assert.deepEqual(begun(), ["escada"]);
    assert.equal(queue.sceneLoading, true);
    finish("escada");
    draw("escada");
    assert.equal(queue.sceneLoading, false);
  });

  it("trocou para uma cena pronta: não espera o que era da anterior", () => {
    const { queue, draw } = cardWith();
    draw("terra", "muralha");
    draw();
    assert.equal(queue.sceneLoading, false);
  });

  it("programa apagado no meio da compilação não prende a vaga nem o aviso", () => {
    const { queue, draw, begun } = cardWith();
    const gone = {};
    queue.started(gone, () => false, "scene");
    assert.equal(queue.sceneLoading, true);
    queue.release(gone);
    assert.equal(queue.sceneLoading, false);
    draw("terra");
    assert.deepEqual(begun(), ["terra"]);
  });
});

describe("vários programas ao mesmo tempo", () => {
  it("a cena enche as vagas da frente e o próximo entra quando uma fica livre", () => {
    const { draw, pump, finish, begun } = cardWith(2);
    draw("terra", "muralha", "telhado");
    assert.deepEqual(begun(), ["terra", "muralha"]);
    finish("terra");
    pump();
    assert.deepEqual(begun(), ["terra", "muralha", "telhado"]);
  });

  it("o preparo compila um por vez, por mais vagas que haja", () => {
    const { add, pump, finish, begun } = cardWith(4);
    ["barril", "mesa"].forEach(add);
    pump();
    assert.deepEqual(begun(), ["barril"]);
    finish("barril");
    pump();
    assert.deepEqual(begun(), ["barril", "mesa"]);
  });

  it("as amostras do painel aberto compilam juntas, sem esperar o painel que elas mesmas seguram", () => {
    const { queue, add, pump, begun } = cardWith(2);
    add("barril");
    queue.held = () => true;
    queue.rush(() => ["grama", "terra", "areia"].forEach(add), true);
    pump();
    assert.deepEqual(begun(), ["grama", "terra"]);
  });

  it("a cena passa na frente das amostras do painel aberto", () => {
    const { queue, add, draw, begun } = cardWith(2);
    queue.rush(() => ["grama", "terra"].forEach(add), true);
    draw("muralha");
    assert.deepEqual(begun(), ["muralha", "grama"]);
    assert.equal(queue.sceneLoading, true);
  });

  it("metade dos núcleos, entre 1 e 6", () => {
    assert.deepEqual([undefined, 1, 2, 4, 8, 12, 32].map(frontLanesFor), [2, 1, 1, 2, 4, 6, 6]);
  });
});

describe("aviso de programa que falta ao mapa", () => {
  const withQueue = () => {
    const queue = new CompileQueue();
    return { queue, pending: new PendingPrograms(queue) };
  };

  it("a amostra de um painel não liga o aviso", () => {
    const { queue, pending } = withQueue();
    queue.drawSample(() => pending.mark());
    assert.equal(pending.any, false);
  });

  it("o desenho do mapa liga, e uma amostra depois não desliga; o desenho seguinte limpa", () => {
    const { queue, pending } = withQueue();
    queue.drawScene(() => pending.mark());
    queue.drawSample(() => pending.mark());
    assert.equal(pending.any, true);
    pending.clear();
    assert.equal(pending.any, false);
  });

  it("o preparo da visão seguinte, fora do desenho da cena, também liga", () => {
    const { pending } = withQueue();
    pending.mark();
    assert.equal(pending.any, true);
  });

  it("amostra que falha não deixa o aviso mudo para o mapa", () => {
    const { queue, pending } = withQueue();
    assert.throws(() =>
      queue.drawSample(() => {
        throw new Error("placa");
      }),
    );
    pending.mark();
    assert.equal(pending.any, true);
  });
});
