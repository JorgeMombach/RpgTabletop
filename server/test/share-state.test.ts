import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { panelPropsIgnoring, samePanelProps, shareEqual, type ClientState } from "@rpg/shared";

// Estado que chega novo a cada envio: o cliente reaproveita o que não mudou para não redesenhar à toa.
const base = () =>
  ({
    self: { id: "a", name: "Ana" },
    allies: [{ id: "x", hp: 5 }],
    log: [],
    battle: {
      walls: [{ id: "p", door: { open: false } }],
      fog: { enabled: false },
      weather: { wind: 0 },
      sight: {},
      drawings: [],
      props: [{ id: "o", col: 1 }],
      bridges: [{ id: "b", width: 2 }],
      ships: [{ id: "n", rotation: 0 }],
      houses: [{ id: "h", rotation: 0 }],
      stairs: [{ id: "e", width: 1 }],
      currents: [],
      mobs: [{ id: "m" }],
      combat: { round: 1 },
    },
  }) as unknown as ClientState;

describe("reaproveitar o estado", () => {
  it("o que é igual continua sendo o mesmo objeto; o que mudou vem novo", () => {
    const prev = base();
    assert.equal(shareEqual(prev, base()), prev, "nada mudou: o próprio anterior");
    const next = base();
    (next.battle.walls[0].door as { open: boolean }).open = true;
    const out = shareEqual(prev, next);
    assert.notEqual(out, prev);
    assert.notEqual(out.battle.walls, prev.battle.walls);
    assert.equal(out.battle.mobs, prev.battle.mobs);
    assert.equal(out.allies, prev.allies);
    assert.deepEqual(out, next);
  });

  it("campo, item ou tipo diferente não passa por igual", () => {
    assert.deepEqual(shareEqual({ a: 1 } as object, { a: 1, b: 2 }), { a: 1, b: 2 });
    assert.deepEqual(shareEqual({ a: 1, b: 2 } as object, { a: 1 }), { a: 1 });
    assert.deepEqual(shareEqual([1, 2], [1]), [1]);
    assert.deepEqual(shareEqual([1] as unknown, { 0: 1 } as unknown), { 0: 1 });
    assert.equal(shareEqual({ a: null } as object, { a: null }).constructor, Object);
    assert.deepEqual(shareEqual({ a: { b: 1 } } as object, { a: null }), { a: null });
  });

  it("painel: porta, parede, desenho, névoa e objeto do mapa não redesenham; o resto, sim", () => {
    const prev = base();
    const change = (edit: (s: ClientState) => void) => {
      const next = base();
      edit(next);
      return samePanelProps({ state: prev }, { state: shareEqual(prev, next) });
    };
    assert.equal(
      change(() => {}),
      true,
    );
    assert.equal(
      change((s) => ((s.battle.walls[0].door as { open: boolean }).open = true)),
      true,
    );
    assert.equal(
      change((s) => ((s.battle.fog as { enabled: boolean }).enabled = true)),
      true,
    );
    // Objetos (árvores, pedras): só o mapa desenha; o painel Construir lê o escolhido pelo próprio seletor.
    assert.equal(
      change((s) => ((s.battle.props[0] as { col: number }).col = 2)),
      true,
    );
    // Pontes: só o mapa desenha.
    assert.equal(
      change((s) => ((s.battle.bridges[0] as { width: number }).width = 3)),
      true,
    );
    // Navios: só o mapa desenha.
    assert.equal(
      change((s) => ((s.battle.ships[0] as { rotation: number }).rotation = 90)),
      true,
    );
    // Casas de telhado: só o mapa desenha.
    assert.equal(
      change((s) => ((s.battle.houses[0] as { rotation: number }).rotation = 90)),
      true,
    );
    // Escadas: só o mapa desenha.
    assert.equal(
      change((s) => ((s.battle.stairs[0] as { width: number }).width = 2)),
      true,
    );
    // Correntezas da água: só o mapa desenha (riscar a correnteza não redesenha os painéis).
    assert.equal(
      change((s) => (s.battle.currents = [...s.battle.currents, { id: "c", points: [0, 0, 2, 0] }])),
      true,
    );
    assert.equal(
      change((s) => ((s.battle.mobs[0] as { pos?: unknown }).pos = { col: 1, row: 1 })),
      false,
    );
    assert.equal(
      change((s) => ((s.allies[0] as { hp: number }).hp = 1)),
      false,
    );
    assert.equal(
      change((s) => (s.battle.combat.round = 2)),
      false,
    );
    assert.equal(samePanelProps({ state: prev, inline: true }, { state: prev, inline: false }), false, "outro prop mudou");
  });

  it("painel que ignora log e clima (B-38): chat, rolagem, vento e hora não redesenham; o resto, como o de sempre", () => {
    const prev = base();
    const ignoring = panelPropsIgnoring({ state: ["log"], battle: ["weather"] });
    const change = (edit: (s: ClientState) => void) => {
      const next = base();
      edit(next);
      const shared = shareEqual(prev, next);
      return { ignoring: ignoring({ state: prev }, { state: shared }), usual: samePanelProps({ state: prev }, { state: shared }) };
    };
    const chat = change((s) => (s.log = [{ id: "l1", text: "oi" } as unknown as ClientState["log"][number]]));
    assert.deepEqual(chat, { ignoring: true, usual: false }, "linha nova no log: só o que ignora o log fica");
    assert.deepEqual(
      change((s) => ((s.battle.weather as { wind: number }).wind = 30)),
      { ignoring: true, usual: false },
      "vento",
    );
    assert.deepEqual(
      change((s) => ((s.battle.walls[0].door as { open: boolean }).open = true)),
      { ignoring: true, usual: true },
    );
    assert.deepEqual(
      change((s) => ((s.allies[0] as { hp: number }).hp = 1)),
      { ignoring: false, usual: false },
    );
    assert.deepEqual(
      change((s) => (s.battle.combat.round = 2)),
      { ignoring: false, usual: false },
    );
    assert.equal(ignoring({ state: prev, inline: true }, { state: prev, inline: false }), false, "outro prop mudou");
  });
});
