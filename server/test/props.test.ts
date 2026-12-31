import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { isRevealed, LIMITS, PROP_DEFAULTS, PROP_KINDS, sightVolumes, sightCells, type ActionResult, type MapProp } from "@rpg/shared";
import { scatter } from "../../client/src/map/scatter";
import { exportSession, importSession } from "../src/session-file";
import { act, join, stateWhere, useServer, type Client } from "./helpers";

// Cenário, passo 2 (docs/design/cenario.md): objetos no mapa (árvore, pedregulho, barril…), só do mestre.
const { ctx, client } = useServer();
const props = () => ctx.server.store.game.battle.storeys[0].props;

function idsOf(res: ActionResult): string[] {
  assert.ok(res.ok, res.ok ? "" : res.error);
  return res.ids ?? [];
}

function errorOf(res: ActionResult): string {
  assert.equal(res.ok, false, "deveria recusar");
  return res.ok ? "" : res.error;
}

let ipSeq = 1;
async function setup() {
  const g: Client = await client();
  await join(g, "Mestre");
  const ana: Client = await client(`10.74.0.${ipSeq++}`);
  await join(ana, "Ana");
  return { g, ana };
}

describe("objetos no mapa", () => {
  it("tamanho padrão por tipo (B-15): sem tamanho, o objeto entra com o do tipo; todos dentro do limite", async () => {
    for (const kind of PROP_KINDS) {
      const { size } = PROP_DEFAULTS[kind];
      assert.ok(size >= LIMITS.propSize.min && size <= LIMITS.propSize.max, `${kind}: ${size} fora do limite`);
    }
    assert.equal(PROP_DEFAULTS.mushrooms.size, 0.6);
    assert.equal(PROP_DEFAULTS.tree.size, 1);
    const { g } = await setup();
    const [cogumelo] = idsOf(await act(g, "prop:add", { kind: "mushrooms", col: 4, row: 4 }));
    assert.equal(props().find((p) => p.id === cogumelo)!.size, 0.6);
    const [flores] = idsOf(await act(g, "prop:add", { kind: "flowers", col: 6, row: 4, size: 1.5 }));
    assert.equal(props().find((p) => p.id === flores)!.size, 1.5, "tamanho mandado vale mais que o padrão");
  });

  it("espalhar (B-15): o sorteio do conjunto multiplica o tamanho padrão do tipo", () => {
    const cells = new Set<string>();
    for (let col = 0; col < 12; col++) for (let row = 0; row < 12; row++) cells.add(`${col},${row}`);
    let state = 7;
    const random = () => (state = (state * 16807) % 2147483647) / 2147483647;
    const items = scatter("grove", cells, 1, [], random, "square");
    const mushrooms = items.filter((item) => item.kind === "mushrooms");
    assert.ok(mushrooms.length > 0, "o bosque tem cogumelos");
    // bosque: cogumelos de 0,8 a 1,2 × 0,6
    for (const item of mushrooms) assert.ok(item.size >= 0.48 && item.size <= 0.72, `cogumelo com ${item.size}`);
  });

  it("espalhar rente à moldura: só o que cairia fora sai, e o servidor aceita o resto (B-71, caso 15)", async () => {
    const { g } = await setup();
    const { map } = ctx.server.store.game.battle.storeys[0];
    const frame = { cols: 12, rows: 10, style: "wood" as const };
    map.frame = frame;
    // Pincel 5 × 5 com o centro na primeira fileira: duas fileiras passam da borda.
    const cells = new Set<string>();
    for (let col = 0; col < 12; col++) for (let row = -2; row < 3; row++) cells.add(`${col},${row}`);
    let state = 7;
    const random = () => (state = (state * 16807) % 2147483647) / 2147483647;
    const loose = scatter("forest", cells, 1, [], random, "square");
    assert.ok(loose.some(({ row }) => row < 0));
    assert.equal(errorOf(await act(g, "prop:addMany", { items: loose })), "Fora da moldura.");
    const kept = scatter("forest", cells, 1, [], random, "square", [], frame);
    assert.ok(kept.length > 0);
    assert.equal(idsOf(await act(g, "prop:addMany", { items: kept })).length, kept.length);
    delete map.frame;
  });

  it("o mestre põe objetos; o tipo dá a camada e se bloqueia a visão; jogador e tipo inválido são recusados", async () => {
    const { g, ana } = await setup();
    const [arvore] = idsOf(await act(g, "prop:add", { kind: "tree", col: 3.456, row: 2, seed: 42 }));
    const [barril] = idsOf(await act(g, "prop:add", { kind: "barrel", col: 5, row: 5 }));
    const a = props().find((p) => p.id === arvore)!;
    assert.deepEqual({ ...a, id: "" }, {
      id: "",
      kind: "tree",
      col: 3.46,
      row: 2,
      size: 1,
      rotation: 0,
      seed: 42,
      above: true,
      blocks: true,
    } satisfies MapProp);
    const b = props().find((p) => p.id === barril)!;
    assert.equal(b.above, false);
    assert.equal(b.blocks, false);
    assert.ok(Number.isInteger(b.seed) && b.seed >= 0, "sem semente: o servidor sorteia");
    assert.match(errorOf(await act(ana, "prop:add", { kind: "tree", col: 1, row: 1 })), /permissão/);
    assert.match(errorOf(await act(g, "prop:add", { kind: "dragão" as "tree", col: 1, row: 1 })), /Objeto inválido/);
    assert.match(errorOf(await act(g, "prop:add", { kind: "tree", col: LIMITS.gridCoord + 1, row: 1 })), /Lugar do objeto inválido/);
    assert.equal(props().length, 2);
  });

  it("pinheiro, palmeira e grama alta (vento nas plantas) saem com os padrões do desenho", async () => {
    const { g } = await setup();
    const [pinheiro] = idsOf(await act(g, "prop:add", { kind: "pine", col: 1, row: 1 }));
    const [palmeira] = idsOf(await act(g, "prop:add", { kind: "palm", col: 3, row: 1 }));
    const [grama] = idsOf(await act(g, "prop:add", { kind: "tallGrass", col: 5, row: 1 }));
    const layerOf = (id: string) => {
      const prop = props().find((p) => p.id === id)!;
      return { above: prop.above, blocks: prop.blocks };
    };
    assert.deepEqual(layerOf(pinheiro), { above: true, blocks: true });
    assert.deepEqual(layerOf(palmeira), { above: true, blocks: false });
    assert.deepEqual(layerOf(grama), { above: false, blocks: false });
  });

  it("segunda leva: estátua, barraca e estante atrapalham a visão; os outros não; nenhum fica por cima dos tokens", async () => {
    const { g } = await setup();
    const kinds = ["statue", "bones", "altar", "tent", "cart", "well", "shelf", "bed", "sacks", "mushrooms", "flowers"] as const;
    const ids = idsOf(await act(g, "prop:addMany", { items: kinds.map((kind, i) => ({ kind, col: i * 2, row: 1 })) }));
    assert.equal(ids.length, 11);
    assert.deepEqual(
      props()
        .filter((p) => p.blocks)
        .map((p) => p.kind),
      ["statue", "tent", "shelf"],
    );
    assert.equal(props().filter((p) => p.above).length, 0);
  });

  it("2.18, lote A: barcos, destroços, armas, escudo, flechas, esqueleto e sangue ficam no chão e não atrapalham a visão", async () => {
    const { g } = await setup();
    const kinds = ["rowboat", "sailboat", "wreckage", "skeleton", "sword", "axe", "spear", "shield", "arrows", "blood"] as const;
    const ids = idsOf(await act(g, "prop:addMany", { items: kinds.map((kind, i) => ({ kind, col: i * 2, row: 1 })) }));
    assert.equal(ids.length, kinds.length);
    assert.deepEqual(
      props().map((p) => p.kind),
      [...kinds],
    );
    assert.equal(props().filter((p) => p.above || p.blocks).length, 0);
  });

  it("2.18, lote B: acampamento e masmorra ficam no chão, não atrapalham a visão e giram como os outros", async () => {
    const { g } = await setup();
    const kinds = [
      "campfireOut",
      "cartTipped",
      "barrelBroken",
      "crateBroken",
      "fence",
      "signpost",
      "bedroll",
      "shackles",
      "cage",
      "coins",
      "pottery",
      "tapestry",
    ] as const;
    const ids = idsOf(await act(g, "prop:addMany", { items: kinds.map((kind, i) => ({ kind, col: i * 2, row: 1 })) }));
    assert.equal(ids.length, kinds.length);
    assert.deepEqual(
      props().map((p) => p.kind),
      [...kinds],
    );
    assert.equal(props().filter((p) => p.above || p.blocks).length, 0);
    // a placa em pé gira livre (o desenho assa uma forma por giro)
    assert.ok((await act(g, "prop:update", { id: ids[5], rotation: 135 })).ok);
    assert.equal(props()[5].rotation, 135);
  });

  it("2.19, mobília de taverna: entra no chão, só a prateleira de garrafas e a lareira atrapalham a visão, e gira", async () => {
    const { g } = await setup();
    const kinds = [
      "counter",
      "bench",
      "stool",
      "longTable",
      "roundTable",
      "bottleShelf",
      "aleCask",
      "fireplace",
      "kitchenStove",
      "kitchenTable",
      "tableware",
    ] as const;
    const ids = idsOf(await act(g, "prop:addMany", { items: kinds.map((kind, i) => ({ kind, col: i * 2, row: 1 })) }));
    assert.equal(ids.length, kinds.length);
    assert.deepEqual(
      props().map((p) => p.kind),
      [...kinds],
    );
    assert.equal(props().filter((p) => p.above).length, 0);
    assert.deepEqual(
      props()
        .filter((p) => p.blocks)
        .map((p) => p.kind),
      ["bottleShelf", "fireplace"],
    );
    // em pé, cada giro é uma forma à parte no desenho: o giro livre vale
    assert.ok((await act(g, "prop:update", { id: ids[0], rotation: 90 })).ok);
    assert.equal(props()[0].rotation, 90);
  });

  it("2.20, deserto: cacto, arbusto seco e ossada entram no chão, sem tapar a visão, e giram", async () => {
    const { g } = await setup();
    const kinds = ["cactus", "dryBush", "carcass"] as const;
    const ids = idsOf(await act(g, "prop:addMany", { items: kinds.map((kind, i) => ({ kind, col: i * 3, row: 1 })) }));
    assert.deepEqual(
      props().map((p) => p.kind),
      [...kinds],
    );
    assert.equal(props().filter((p) => p.above || p.blocks).length, 0);
    assert.ok((await act(g, "prop:update", { id: ids[2], rotation: 90 })).ok);
    assert.equal(props()[2].rotation, 90);
  });

  it("2.20, fazenda: plantação, feno, cocho e espantalho entram no chão, sem tapar a visão, e giram", async () => {
    const { g } = await setup();
    const kinds = ["wheat", "corn", "vegetables", "haystack", "hayBales", "trough", "scarecrow"] as const;
    const ids = idsOf(await act(g, "prop:addMany", { items: kinds.map((kind, i) => ({ kind, col: i * 3, row: 1 })) }));
    assert.deepEqual(
      props().map((p) => p.kind),
      [...kinds],
    );
    assert.equal(props().filter((p) => p.above || p.blocks).length, 0);
    assert.ok((await act(g, "prop:update", { id: ids[1], rotation: 90 })).ok);
    assert.equal(props()[1].rotation, 90);
  });

  it("2.20, portões: barraca, estandarte, cavalete, balista e tronco entram no chão, sem tapar a visão, e giram", async () => {
    const { g } = await setup();
    const kinds = ["marketStall", "banner", "weaponRack", "ballista", "pillory"] as const;
    const ids = idsOf(await act(g, "prop:addMany", { items: kinds.map((kind, i) => ({ kind, col: i * 3, row: 1 })) }));
    assert.deepEqual(
      props().map((p) => p.kind),
      [...kinds],
    );
    assert.equal(props().filter((p) => p.above || p.blocks).length, 0);
    assert.ok((await act(g, "prop:update", { id: ids[3], rotation: 180 })).ok);
    assert.equal(props()[3].rotation, 180);
  });

  it("2.20, cidade: chafariz e varal entram no chão, sem tapar a visão, e giram", async () => {
    const { g } = await setup();
    const kinds = ["fountain", "clothesline"] as const;
    const ids = idsOf(await act(g, "prop:addMany", { items: kinds.map((kind, i) => ({ kind, col: 2 + i * 4, row: 2 })) }));
    assert.deepEqual(
      props().map((p) => p.kind),
      [...kinds],
    );
    assert.equal(props().filter((p) => p.above || p.blocks).length, 0);
    assert.ok((await act(g, "prop:update", { id: ids[1], rotation: 90 })).ok);
    assert.equal(props()[1].rotation, 90);
  });

  it("mexer: lugar, tamanho, giro, semente, camada e bloqueio; valor inválido não muda nada", async () => {
    const { g } = await setup();
    const [id] = idsOf(await act(g, "prop:add", { kind: "crate", col: 1, row: 1 }));
    assert.ok((await act(g, "prop:update", { id, col: 2.5, row: 3, size: 1.75, rotation: -90, seed: 7, above: true, blocks: true })).ok);
    const p = props()[0];
    assert.deepEqual([p.col, p.row, p.size, p.rotation, p.seed, p.above, p.blocks], [2.5, 3, 1.75, 270, 7, true, true]);
    assert.match(errorOf(await act(g, "prop:update", { id, size: 9 })), /Tamanho/);
    assert.match(errorOf(await act(g, "prop:update", { id, col: 9, size: 0 })), /Tamanho/);
    assert.equal(props()[0].col, 2.5, "a recusa não mexe em nada");
    assert.match(errorOf(await act(g, "prop:update", { id: "nada", size: 1 })), /Objeto não encontrado/);
  });

  it("apagar vários de uma vez; id desconhecido recusa sem apagar nenhum", async () => {
    const { g } = await setup();
    const [a] = idsOf(await act(g, "prop:add", { kind: "stones", col: 1, row: 1 }));
    const [b] = idsOf(await act(g, "prop:add", { kind: "stump", col: 2, row: 1 }));
    idsOf(await act(g, "prop:add", { kind: "log", col: 3, row: 1 }));
    assert.match(errorOf(await act(g, "prop:remove", { ids: [a, "nada"] })), /Objeto não encontrado/);
    assert.equal(props().length, 3);
    assert.ok((await act(g, "prop:remove", { ids: [a, b] })).ok);
    assert.deepEqual(
      props().map((p) => p.kind),
      ["log"],
    );
  });

  it("pincel de espalhar: vários objetos num envio só; um inválido ou passar do limite recusa a pincelada inteira", async () => {
    const { g, ana } = await setup();
    const items = [
      { kind: "tree" as const, col: 1.2, row: 1.3, size: 1.1, rotation: 40, seed: 5 },
      { kind: "bush" as const, col: 2.5, row: 2.5, size: 0.9, rotation: 0, seed: 6 },
    ];
    const ids = idsOf(await act(g, "prop:addMany", { items }));
    assert.equal(ids.length, 2);
    assert.deepEqual(
      props().map((p) => [p.kind, p.size, p.above, p.blocks]),
      [
        ["tree", 1.1, true, true],
        ["bush", 0.9, false, false],
      ],
    );
    assert.match(errorOf(await act(ana, "prop:addMany", { items })), /permissão/);
    assert.match(errorOf(await act(g, "prop:addMany", { items: [items[0], { ...items[1], kind: "dragão" as "bush" }] })), /Objeto inválido/);
    assert.match(errorOf(await act(g, "prop:addMany", { items: [] })), /Objeto inválido/);
    const many = Array.from({ length: LIMITS.props - 1 }, (_, i) => ({
      kind: "stones" as const,
      col: i % 30,
      row: Math.floor(i / 30),
      size: 1,
      rotation: 0,
      seed: i,
    }));
    assert.match(errorOf(await act(g, "prop:addMany", { items: many })), /Limite de/);
    assert.equal(props().length, 2, "a recusa não põe nada");
  });

  it("objeto que bloqueia atrapalha a visão pelo pé; o que não bloqueia, não", () => {
    const base: MapProp = { id: "p", kind: "boulder", col: 3.5, row: 3.5, size: 1, rotation: 0, seed: 1, above: false, blocks: true };
    const viewer = [{ pos: { col: 1, row: 3 }, span: 1, feet: 30 }];
    const sees = (p: MapProp) => sightCells(viewer, [], 5, [], undefined, undefined, sightVolumes([], [p])).some((c) => c.col === 6 && c.row === 3);
    assert.equal(sees(base), false, "pedregulho tapa a casa de trás");
    assert.equal(sees({ ...base, blocks: false }), true);
    assert.deepEqual(sightVolumes([], [{ ...base, blocks: false }]).circles, []);
  });

  it("a visão dos personagens refaz a conta quando um objeto passa a bloquear e quando o desenho da parede muda", async () => {
    const { g, ana } = await setup();
    const [lia] = idsOf(await act(ana, "ally:create", { name: "Lia", hpMax: 10, dexMod: 0 }));
    await act(ana, "token:move", { id: lia, pos: { col: 1, row: 3 } });
    await act(g, "fog:set", { enabled: true });
    await act(g, "fog:vision", { enabled: true });
    const [pedra] = idsOf(await act(g, "prop:add", { kind: "boulder", col: 3.5, row: 3.5 }));
    await act(g, "prop:update", { id: pedra, blocks: false });
    let s = await stateWhere(ana, (x) => x.battle.props.length === 1 && !x.battle.props[0].blocks);
    assert.ok(isRevealed({ ...s.battle.fog, revealed: s.battle.sight }, 6, 3), "sem bloquear, vê atrás da pedra");
    await act(g, "prop:update", { id: pedra, blocks: true });
    s = await stateWhere(ana, (x) => x.battle.props[0]?.blocks === true);
    assert.equal(isRevealed({ ...s.battle.fog, revealed: s.battle.sight }, 6, 3), false, "bloqueando, não vê");
    // Parede: cerca deixa ver; trocada para tijolo, passa a tapar.
    await act(g, "prop:remove", { ids: [pedra] });
    const [muro] = idsOf(await act(g, "wall:add", { from: { col: 4, row: 0 }, to: { col: 4, row: 8 }, style: "fence" }));
    s = await stateWhere(ana, (x) => x.battle.props.length === 0 && x.battle.walls.length === 1);
    assert.ok(isRevealed({ ...s.battle.fog, revealed: s.battle.sight }, 6, 3));
    await act(g, "wall:style", { ids: [muro], style: "brick" });
    s = await stateWhere(ana, (x) => x.battle.walls[0]?.style === "brick");
    assert.equal(isRevealed({ ...s.battle.fog, revealed: s.battle.sight }, 6, 3), false);
  });

  it("com névoa, o jogador só recebe o objeto em parte revelada", async () => {
    const { g, ana } = await setup();
    await act(g, "fog:set", { enabled: true });
    await act(g, "fog:paint", { reveal: true, rects: [{ col: 0, row: 0, w: 3, h: 3 }] });
    const [perto] = idsOf(await act(g, "prop:add", { kind: "barrel", col: 1.5, row: 1.5 }));
    await act(g, "prop:add", { kind: "barrel", col: 20.5, row: 20.5 });
    const s = await stateWhere(ana, (x) => x.battle.props.length > 0);
    assert.deepEqual(
      s.battle.props.map((p) => p.id),
      [perto],
    );
  });

  it("fica em cada cena, vai no arquivo de sessão e Limpar campo tira", async () => {
    const { g } = await setup();
    idsOf(await act(g, "prop:add", { kind: "pillar", col: 4, row: 4, size: 1.5, rotation: 45, seed: 9 }));
    const before = structuredClone(props());
    const [cena] = idsOf(await act(g, "scene:add", { name: "Floresta" }));
    const first = ctx.server.store.game.sceneId;
    await act(g, "scene:switch", { id: cena });
    assert.equal(props().length, 0, "cena nova sem objetos");
    await act(g, "scene:switch", { id: first });
    assert.deepEqual(props(), before);
    const master = [...ctx.server.store.players.values()].find((p) => p.role === "gm")!;
    importSession(ctx.server.store, master, JSON.parse(JSON.stringify(exportSession(ctx.server.store))));
    assert.deepEqual(props(), before);
    await act(g, "battle:clear", { keepTemplates: true });
    assert.equal(props().length, 0);
  });
});
