import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { describe, it } from "node:test";
import {
  BIOMES,
  generateWorld,
  LIMITS,
  parseWorldGenOptions,
  readGround,
  readRiver,
  WORLD_COLS,
  WORLD_ROWS,
  WORLD_SHAPES,
  type WorldGenOptions,
  type WorldGround,
  type WorldLayers,
} from "@rpg/shared";
import { exportSession, importSession } from "../src/session-file";
import { act, join, stateWhere, useServer, type Client } from "./helpers";

const { ctx, client } = useServer();
const game = () => ctx.server.store.game;

const options: WorldGenOptions = { shape: "continents", sea: "normal", mountains: "normal", climate: "temperate", names: "pt-BR", seed: 42 };
const request = { ...options, name: "Eldora", style: "parchment" } as const;

function layersOf(ground: WorldGround): WorldLayers {
  const layers = readGround(ground);
  assert.ok(layers, "camadas legíveis");
  return layers;
}

const landShare = ({ land }: WorldLayers) => land.reduce((total, value) => total + value, 0) / land.length;

async function setup(): Promise<Client> {
  const gm = await client();
  await join(gm, "Mestre");
  return gm;
}

/** A próxima terra que chega (o servidor manda ao entrar e ao trocar de cena). */
function nextGround(socket: Client): Promise<WorldGround | null> {
  return new Promise((resolve) => socket.once("world", resolve));
}

describe("gerador de mundo", () => {
  it("a mesma semente dá o mesmo mundo, em qualquer sistema", () => {
    const world = generateWorld(options);
    assert.deepEqual(generateWorld(options), world);
    // Muda só quando a receita muda de propósito: aí é trocar o valor. Diferente só no CI = conta que varia entre motores.
    assert.equal(createHash("sha256").update(JSON.stringify(world)).digest("hex").slice(0, 16), "882164cdf8627cb5");
    assert.notEqual(generateWorld({ ...options, seed: 43 }).ground.elevation, world.ground.elevation);
  });

  for (const shape of WORLD_SHAPES) {
    it(`${shape}: cidades na terra, rios até o mar, nomes sem repetir e dentro dos limites`, () => {
      for (const seed of [3, 2 ** 31 - 1]) {
        const { ground, labels, places } = generateWorld({ ...options, shape, seed });
        const layers = layersOf(ground);
        const at = (x: number, y: number) => Math.min(WORLD_ROWS - 1, Math.floor(y)) * WORLD_COLS + Math.min(WORLD_COLS - 1, Math.floor(x));
        assert.ok(places.length >= 5, "tem cidades");
        for (const place of places) assert.equal(layers.land[at(place.x, place.y)], 1, `${place.text} na terra`);
        const mouths = ground.rivers.filter((river) => river.mouth);
        assert.ok(mouths.length > 0, "tem rio");
        for (const river of mouths) {
          const end = readRiver(river).at(-1);
          assert.ok(end && layers.coast[at(end.x, end.y)] < 3, "o rio chega ao mar");
        }
        const names = [...labels, ...places].map((item) => item.text);
        assert.equal(new Set(names).size, names.length, "nomes sem repetir");
        assert.ok(labels.length <= LIMITS.worldLabels && places.length <= LIMITS.worldPlaces && ground.rivers.length <= LIMITS.worldRivers);
        assert.ok(ground.rivers.every((river) => river.points.length <= LIMITS.worldRiverNumbers));
        assert.ok(labels.every((label) => label.text.length <= LIMITS.worldText && (label.path?.length ?? 0) <= LIMITS.worldPathNumbers));
      }
    });
  }

  it("as opções fazem o que dizem", () => {
    const layers = (change: Partial<WorldGenOptions>) => layersOf(generateWorld({ ...options, ...change }).ground);
    assert.ok(landShare(layers({ sea: "low" })) > landShare(layers({ sea: "high" })) + 0.1, "mais mar, menos terra");
    const peaks = ({ mountain }: WorldLayers) => mountain.filter((value) => value > 0.4).length;
    assert.ok(peaks(layers({ mountains: "high" })) > peaks(layers({ mountains: "low" })), "mais montanha");
    const ice = ({ biomes }: WorldLayers) => biomes.filter((biome) => BIOMES[biome] === "ice" || BIOMES[biome] === "tundra").length;
    assert.ok(ice(layers({ climate: "cold" })) > ice(layers({ climate: "hot" })), "frio tem mais gelo");
  });

  it("o idioma traduz os nomes sem mudar o mundo; sem nomes, sobram as cidades em branco", () => {
    const portuguese = generateWorld(options);
    const english = generateWorld({ ...options, names: "en" });
    const nameless = generateWorld({ ...options, names: "none" });
    assert.deepEqual(english.ground, portuguese.ground);
    assert.deepEqual(english.places, portuguese.places, "cidade é palavra inventada, igual em todo idioma");
    assert.ok(portuguese.labels.some((label) => /^(Mar|Oceano) /.test(label.text)));
    assert.ok(english.labels.every((label) => !/^(Mar|Serra|Floresta|Ilha) /.test(label.text)));
    assert.deepEqual(nameless.labels, []);
    assert.deepEqual(
      nameless.places,
      portuguese.places.map((place) => ({ ...place, text: "" })),
    );
  });

  it("recusa opção desconhecida e semente fora da faixa", () => {
    for (const change of [{ shape: "x" }, { sea: "x" }, { mountains: 1 }, { climate: null }, { names: "fr" }]) {
      assert.equal(parseWorldGenOptions({ ...options, ...change }), "Opção de mundo inválida.");
    }
    for (const seed of [-1, 1.5, 2 ** 31, "1"]) assert.equal(parseWorldGenOptions({ ...options, seed }), "Semente inválida.");
    assert.equal(parseWorldGenOptions(null), "Opção de mundo inválida.");
  });
});

describe("cena do mundo", () => {
  it("o mestre cria uma cena nova igual à prévia, sem trocar para ela", async () => {
    const gm = await setup();
    const current = game().sceneId;
    const result = await act(gm, "world:generate", request);
    assert.ok(result.ok, result.ok ? "" : result.error);
    assert.equal(game().sceneId, current, "não troca");
    const scene = game().scenes.find((item) => item.id === result.ids?.[0]);
    assert.equal(scene?.name, "Eldora");
    const world = scene?.stored?.world;
    assert.ok(world);
    const preview = generateWorld(options);
    assert.equal(world.style, "parchment");
    assert.deepEqual(world.ground, preview.ground);
    const withoutId = <Item extends { id: string }>({ id: _id, ...item }: Item) => item;
    assert.deepEqual(world.labels.map(withoutId), preview.labels);
    assert.deepEqual(world.places.map(withoutId), preview.places);
    assert.deepEqual(scene?.stored?.map.frame, { cols: 64, rows: 40, style: "wood" });
    assert.equal(scene?.stored?.map.showGrid, false);
  });

  it("jogador não cria; pedido inválido e limite de cenas são recusados sem criar nada", async () => {
    const gm = await setup();
    const ana = await client("10.36.0.1");
    await join(ana, "Ana");
    const before = game().scenes.length;
    assert.equal((await act(ana, "world:generate", request)).ok, false);
    const refusals: [Record<string, unknown>, RegExp][] = [
      [{ ...request, shape: "x" }, /Opção de mundo inválida/],
      [{ ...request, seed: -1 }, /Semente inválida/],
      [{ ...request, style: "relevo" }, /Mundo inválido/],
      [{ ...request, name: " " }, /nome/],
    ];
    for (const [payload, message] of refusals) {
      const result = await act(gm, "world:generate", payload as never);
      assert.match(result.ok ? "" : result.error, message);
    }
    assert.equal(game().scenes.length, before);
    while (game().scenes.length < LIMITS.scenes) await act(gm, "scene:add", { name: "Mais" });
    const full = await act(gm, "world:generate", request);
    assert.match(full.ok ? "" : full.error, /Limite de 20 cenas/);
  });

  it("a terra vai ao abrir a cena e ao entrar, e some ao sair dela; o estado leva o resto", async () => {
    const gm = await setup();
    const home = game().sceneId;
    const ana = await client("10.36.0.2");
    const onJoin = nextGround(ana);
    await join(ana, "Ana");
    assert.equal(await onJoin, null, "cena comum");

    const created = await act(gm, "world:generate", request);
    const worldId = created.ok ? (created.ids?.[0] ?? "") : "";
    const opened = nextGround(ana);
    const view = stateWhere(ana, (state) => state.sceneId === worldId);
    assert.ok((await act(gm, "scene:switch", { id: worldId })).ok);
    assert.deepEqual(await opened, generateWorld(options).ground);
    const { battle } = await view;
    assert.equal(battle.world?.style, "parchment");
    assert.ok((battle.world?.places.length ?? 0) > 0);
    assert.equal(battle.world && "ground" in battle.world, false, "a terra não vai no estado");

    const bia = await client("10.36.0.3");
    const late = nextGround(bia);
    await join(bia, "Bia");
    assert.ok(await late, "quem entra depois recebe");

    const left = nextGround(ana);
    const plain = stateWhere(ana, (state) => state.sceneId === home);
    assert.ok((await act(gm, "scene:switch", { id: home })).ok);
    assert.equal(await left, null);
    assert.equal((await plain).battle.world, undefined);
    assert.ok(game().scenes.find((scene) => scene.id === worldId)?.stored?.world, "o mundo fica guardado na cena");
  });

  it("o jogador não recebe nome nem lugar secreto, nem o que a névoa cobre", async () => {
    const gm = await setup();
    const created = await act(gm, "world:generate", request);
    await act(gm, "scene:switch", { id: created.ok ? (created.ids?.[0] ?? "") : "" });
    const { world } = game().battle;
    assert.ok(world);
    const [secretLabel] = world.labels;
    const [secretPlace] = world.places;
    secretLabel.hidden = true;
    secretPlace.hidden = true;

    const ana = await client("10.36.0.4");
    const seen = stateWhere(ana, (state) => state.battle.world !== undefined);
    await join(ana, "Ana");
    const player = (await seen).battle.world;
    assert.equal(player?.labels.length, world.labels.length - 1);
    assert.equal(player?.places.length, world.places.length - 1);
    assert.ok(!JSON.stringify(player).includes(secretLabel.text) && !JSON.stringify(player).includes(secretPlace.text));

    const covered = stateWhere(ana, (state) => state.battle.fog.enabled);
    const master = stateWhere(gm, (state) => state.battle.fog.enabled);
    assert.ok((await act(gm, "fog:set", { enabled: true })).ok);
    assert.deepEqual((await covered).battle.world, { style: "parchment", labels: [], places: [] });
    assert.equal((await master).battle.world?.labels.length, world.labels.length, "o mestre recebe tudo");
  });

  it("limpar o campo tira o mundo da cena", async () => {
    const gm = await setup();
    const created = await act(gm, "world:generate", request);
    await act(gm, "scene:switch", { id: created.ok ? (created.ids?.[0] ?? "") : "" });
    const cleared = nextGround(gm);
    assert.ok((await act(gm, "battle:clear", { keepTemplates: true })).ok);
    assert.equal(await cleared, null);
    assert.equal(game().battle.world, undefined);
  });

  it("vai e volta no arquivo; mundo estragado é recusado; arquivo sem mundo abre", async () => {
    const gm = await setup();
    const created = await act(gm, "world:generate", request);
    const worldId = created.ok ? (created.ids?.[0] ?? "") : "";
    const store = ctx.server.store;
    const master = store.findGm();
    assert.ok(master);
    const before = structuredClone(game().scenes.find((scene) => scene.id === worldId)?.stored?.world);
    assert.ok(before);
    const text = JSON.stringify(exportSession(store));
    importSession(store, master, JSON.parse(text));
    assert.deepEqual(game().scenes.find((scene) => scene.id === worldId)?.stored?.world, before);

    const [river] = before.ground.rivers;
    const [label] = before.labels;
    const [place] = before.places;
    const broken: Record<string, unknown>[] = [
      { ...before, style: "relevo" },
      { ...before, ground: { ...before.ground, elevation: before.ground.elevation.slice(4) } },
      { ...before, ground: { ...before.ground, moisture: "*".repeat(before.ground.moisture.length) } },
      { ...before, ground: { ...before.ground, rivers: [{ ...river, points: [1, 2] }] } },
      { ...before, ground: { ...before.ground, rivers: [{ ...river, points: [1, 2, 3, 1e9, 2, 3] }] } },
      { ...before, labels: [label, label] },
      { ...before, labels: [{ ...label, text: " " }] },
      { ...before, labels: [{ ...label, x: -5 }] },
      { ...before, places: [{ ...place, symbol: "x" }] },
      { ...before, places: Array.from({ length: LIMITS.worldPlaces + 1 }, (_, index) => ({ ...place, id: `p${index}` })) },
    ];
    for (const world of broken) {
      const file = JSON.parse(text);
      file.game.battle.world = world;
      assert.throws(() => importSession(store, master, file), /Mundo inválido/);
    }
    const old = JSON.parse(text);
    for (const scene of old.game.scenes) delete scene.stored?.world;
    importSession(store, master, old);
    assert.ok(game().scenes.every((scene) => !scene.stored?.world));
  });
});
