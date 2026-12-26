import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { describe, it } from "node:test";
import {
  BIOMES,
  generateWorld,
  isWorldPicture,
  LIMITS,
  pictureWorldSize,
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

const worldOf = (id: string | undefined) => game().worlds.find((world) => world.id === id);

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

describe("mapa do mundo na sessão", () => {
  it("o mestre cria um mundo igual à prévia, sem criar cena nem mexer na mesa", async () => {
    const gm = await setup();
    const { scenes, sceneId, battle } = structuredClone(game());
    const result = await act(gm, "world:generate", request);
    assert.ok(result.ok, result.ok ? "" : result.error);
    assert.deepEqual([game().scenes, game().sceneId, game().battle], [scenes, sceneId, battle]);
    const world = worldOf(result.ids?.[0]);
    assert.ok(world);
    const preview = generateWorld(options);
    assert.equal(world.name, "Eldora");
    assert.equal(world.style, "parchment");
    assert.deepEqual(world.ground, preview.ground);
    const withoutId = <Item extends { id: string }>({ id: _id, ...item }: Item) => item;
    assert.deepEqual(world.labels.map(withoutId), preview.labels);
    assert.deepEqual(world.places.map(withoutId), preview.places);
  });

  it("jogador não cria; pedido inválido e limite de mundos são recusados sem criar nada", async () => {
    const gm = await setup();
    const ana = await client("10.36.0.1");
    await join(ana, "Ana");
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
    assert.equal(game().worlds.length, 0);
    while (game().scenes.length < LIMITS.scenes) await act(gm, "scene:add", { name: "Mais" });
    assert.ok((await act(gm, "world:generate", request)).ok, "não conta como cena");
    const [world] = game().worlds;
    while (game().worlds.length < LIMITS.worlds) game().worlds.push({ ...world, id: `w${game().worlds.length}` });
    const full = await act(gm, "world:generate", request);
    assert.match(full.ok ? "" : full.error, /Limite de 10 mapas do mundo/);
    assert.equal(game().worlds.length, LIMITS.worlds);
  });

  it("renomear e apagar são só do mestre; apagar não mexe nas cenas", async () => {
    const gm = await setup();
    const ana = await client("10.36.0.2");
    await join(ana, "Ana");
    const created = await act(gm, "world:generate", request);
    const id = created.ok ? (created.ids?.[0] ?? "") : "";
    assert.equal((await act(ana, "world:rename", { id, name: "Meu" })).ok, false);
    assert.equal((await act(ana, "world:delete", { id })).ok, false);
    assert.match(await refusal(gm, "world:rename", { id, name: "  " }), /nome/);
    assert.equal(worldOf(id)?.name, "Eldora");
    assert.ok((await act(gm, "world:rename", { id, name: " Terras  do Norte " })).ok);
    assert.equal(worldOf(id)?.name, "Terras do Norte");
    await act(gm, "world:share", { id });
    const scenes = structuredClone(game().scenes);
    assert.ok((await act(gm, "world:delete", { id })).ok);
    assert.deepEqual([game().worlds, game().sharedWorldId, game().scenes], [[], null, scenes]);
    assert.match(await refusal(gm, "world:delete", { id }), /não existe mais/);
  });

  it("trocar de cena e limpar o campo não mexem no mundo", async () => {
    const gm = await setup();
    const created = await act(gm, "world:generate", request);
    const id = created.ok ? (created.ids?.[0] ?? "") : "";
    await act(gm, "world:share", { id });
    const before = structuredClone(game().worlds);
    const added = await act(gm, "scene:add", { name: "Emboscada" });
    assert.ok((await act(gm, "scene:switch", { id: added.ok ? (added.ids?.[0] ?? "") : "" })).ok);
    assert.ok((await act(gm, "battle:clear", { keepTemplates: true })).ok);
    assert.deepEqual([game().worlds, game().sharedWorldId], [before, id]);
  });

  it("vai e volta no arquivo; mundo estragado é recusado; arquivo sem mundo abre", async () => {
    const gm = await setup();
    const created = await act(gm, "world:generate", request);
    const worldId = created.ok ? (created.ids?.[0] ?? "") : "";
    const store = ctx.server.store;
    const master = store.findGm();
    assert.ok(master);
    const before = structuredClone(worldOf(worldId));
    assert.ok(before && !isWorldPicture(before.ground));
    const { ground } = before;
    const text = JSON.stringify(exportSession(store));
    importSession(store, master, JSON.parse(text));
    assert.deepEqual(worldOf(worldId), before);

    const [river] = ground.rivers;
    const [label] = before.labels;
    const [place] = before.places;
    const pin = { id: "m1", icon: "party", text: "", x: 5, y: 5 };
    const broken: Record<string, unknown>[] = [
      { ...before, style: "relevo" },
      { ...before, name: " " },
      { ...before, id: "" },
      { ...before, ground: { ...before.ground, elevation: ground.elevation.slice(4) } },
      { ...before, ground: { ...before.ground, moisture: "*".repeat(ground.moisture.length) } },
      { ...before, ground: { ...before.ground, rivers: [{ ...river, points: [1, 2] }] } },
      { ...before, ground: { ...before.ground, rivers: [{ ...river, points: [1, 2, 3, 1e9, 2, 3] }] } },
      { ...before, labels: [label, label] },
      { ...before, labels: [{ ...label, text: " " }] },
      { ...before, labels: [{ ...label, x: -5 }] },
      { ...before, places: [{ ...place, symbol: "x" }] },
      { ...before, labels: [{ ...label, turn: 90 }] },
      { ...before, pins: [{ ...pin, icon: "x" }] },
      { ...before, pins: [{ ...pin, id: place.id }] },
      { ...before, pins: [pin, { ...pin, id: "m2" }] },
      { ...before, places: Array.from({ length: LIMITS.worldPlaces + 1 }, (_, index) => ({ ...place, id: `p${index}` })) },
    ];
    for (const world of broken) {
      const file = JSON.parse(text);
      file.game.worlds = [world];
      assert.throws(() => importSession(store, master, file), /Mundo inválido|Dê um nome/);
    }
    const repeated = JSON.parse(text);
    repeated.game.worlds.push(before);
    assert.throws(() => importSession(store, master, repeated), /Mundo inválido/);
    const old = JSON.parse(text);
    delete old.game.worlds;
    importSession(store, master, old);
    assert.deepEqual(game().worlds, []);
  });
});

describe("mapa do mundo para os jogadores", () => {
  /** Um mundo criado (não liberado) e a jogadora Ana na mesa. */
  async function table() {
    const gm = await setup();
    const ana = await client("10.36.0.9");
    await join(ana, "Ana");
    const created = await act(gm, "world:generate", request);
    const id = created.ok ? created.ids?.[0] : undefined;
    assert.ok(id);
    const world = worldOf(id);
    assert.ok(world);
    return { gm, ana, id, world };
  }

  it("o jogador só recebe o mundo que o mestre mostra, sem os segredos nem o nome do mundo", async () => {
    const { gm, ana, id, world } = await table();
    const [secret] = world.labels;
    secret.hidden = true;
    const gmState = stateWhere(gm, (state) => state.worlds[0]?.name === "Terra Oculta");
    await act(gm, "world:rename", { id, name: "Terra Oculta" });
    const forGm = await gmState;
    assert.equal(forGm.worlds[0].shared, false, "nasce só do mestre");
    assert.equal((await ana.emitWithAck("world:ground", id)).ok, false, "a terra não sai antes de liberar");

    const shared = stateWhere(ana, (state) => state.worlds.length === 1);
    assert.ok((await act(gm, "world:share", { id })).ok);
    const forAna = await shared;
    assert.equal(forAna.worlds[0].labels.length, world.labels.length - 1);
    assert.ok(!JSON.stringify(forAna).includes(JSON.stringify(secret.text)), "o nome secreto não sai do servidor");
    assert.ok(!JSON.stringify(forAna).includes("Terra Oculta"), "nem o nome do mundo");
    assert.equal("ground" in forAna.worlds[0], false, "a terra vai à parte");
    const land = await ana.emitWithAck("world:ground", id);
    assert.deepEqual(land.ok && land.ground, world.ground);

    const withdrawn = stateWhere(ana, (state) => state.worlds.length === 0);
    assert.ok((await act(gm, "world:share", { id: null })).ok);
    await withdrawn;
    assert.equal((await ana.emitWithAck("world:ground", id)).ok, false);
  });

  it("um mundo de cada vez; o estilo troca sem mexer no mundo", async () => {
    const { gm, ana, id } = await table();
    const other = await act(gm, "world:generate", { ...request, seed: 7, name: "Outro" });
    const otherId = other.ok ? other.ids?.[0] : undefined;
    assert.ok(otherId);
    await act(gm, "world:share", { id });
    const second = stateWhere(ana, (state) => state.worlds[0]?.id === otherId);
    await act(gm, "world:share", { id: otherId });
    const forAna = await second;
    assert.equal(forAna.worlds.length, 1);
    const restyled = stateWhere(ana, (state) => state.worlds[0]?.style === "illustrated");
    assert.ok((await act(gm, "world:style", { id: otherId, style: "illustrated" })).ok);
    await restyled;
    assert.match(await refusal(gm, "world:style", { id: otherId, style: "relevo" }), /Mundo inválido/);
  });

  it("jogador não libera nem troca o estilo; cena não serve", async () => {
    const { gm, ana, id } = await table();
    assert.equal((await act(ana, "world:share", { id })).ok, false);
    assert.equal((await act(ana, "world:style", { id, style: "illustrated" })).ok, false);
    assert.match(await refusal(gm, "world:share", { id: game().sceneId }), /não existe mais/);
    assert.match(await refusal(gm, "world:share", { id: "x" }), /não existe mais/);
    assert.equal(game().sharedWorldId, null);
  });

  it("cidade leva a uma cena; o jogador não recebe a ligação, e cena que não existe não fica", async () => {
    const { gm, ana, id, world } = await table();
    const [place] = world.places;
    await act(gm, "world:share", { id });
    assert.ok((await act(gm, "world:put", { id, list: "places", item: { ...place, text: "Porto Novo", sceneId: game().sceneId } })).ok);
    assert.equal(world.places[0].sceneId, game().sceneId);
    const seen = stateWhere(ana, (state) => state.worlds[0]?.places.some((item) => item.text === "Porto Velho"));
    assert.ok((await act(gm, "world:put", { id, list: "places", item: { ...world.places[0], text: "Porto Velho" } })).ok);
    assert.ok((await seen).worlds[0].places.every((item) => !("sceneId" in item)));
    assert.ok((await act(gm, "world:put", { id, list: "places", item: { ...place, sceneId: "apagada" } })).ok);
    assert.equal(world.places[0].sceneId, undefined);
  });

  it("névoa da cena não esconde o mapa do mundo", async () => {
    const { gm, ana, id, world } = await table();
    await act(gm, "world:share", { id });
    const fogged = stateWhere(ana, (state) => state.battle.fog.enabled && state.worlds.length === 1);
    await act(gm, "fog:set", { enabled: true });
    const [entry] = (await fogged).worlds;
    assert.deepEqual([entry.labels.length, entry.places.length], [world.labels.length, world.places.length]);
  });

  it("o arquivo guarda qual mundo está liberado", async () => {
    const { gm, id } = await table();
    await act(gm, "world:share", { id });
    const [master] = [...ctx.server.store.players.values()].filter((player) => player.role === "gm");
    const file = JSON.parse(JSON.stringify(exportSession(ctx.server.store)));
    importSession(ctx.server.store, master, file);
    assert.equal(game().sharedWorldId, id);
    file.game.sharedWorldId = "x";
    assert.throws(() => importSession(ctx.server.store, master, file), /Mundo inválido/);
    delete file.game.sharedWorldId;
    importSession(ctx.server.store, master, file);
    assert.equal(game().sharedWorldId, null, "arquivo antigo abre sem nenhum liberado");
  });
});

describe("edição do mundo", () => {
  async function editing() {
    const gm = await setup();
    const created = await act(gm, "world:generate", request);
    const id = created.ok ? created.ids?.[0] : undefined;
    assert.ok(id);
    const world = worldOf(id);
    assert.ok(world);
    return { gm, id, world };
  }
  const pin = { icon: "battle", text: "Emboscada", x: 100, y: 90 } as const;

  it("cria, muda, apaga e traz de volta com o mesmo id", async () => {
    const { gm, id, world } = await editing();
    const { labels, places } = world;
    const [first] = labels;
    const moved = { ...first, text: "  Terra   Nova ", x: 12.5, y: 30, path: undefined, turn: -20, fixed: true } as const;
    assert.ok((await act(gm, "world:put", { id, list: "labels", item: moved })).ok);
    assert.deepEqual(labels[0], { id: first.id, kind: first.kind, size: first.size, text: "Terra Nova", x: 12.5, y: 30, turn: -20, fixed: true });

    const count = places.length;
    const added = await act(gm, "world:put", { id, list: "places", item: { symbol: "mine", text: "", x: 5, y: 6, seed: 3 } });
    assert.ok(added.ok && added.ids?.[0]);
    const place = structuredClone(places[count]);
    assert.equal(place.id, added.ids[0]);
    assert.ok((await act(gm, "world:remove", { id, itemId: place.id })).ok);
    assert.equal(places.length, count);
    assert.match(await refusal(gm, "world:remove", { id, itemId: place.id }), /já não está/);
    assert.ok((await act(gm, "world:put", { id, list: "places", item: place })).ok);
    assert.deepEqual(places[count], place, "o Desfazer traz de volta");
  });

  it("recusa inteira: jogador, item estragado, id de outra lista, limite e segundo grupo", async () => {
    const { gm, id, world } = await editing();
    const before = structuredClone(world);
    const ana = await client("10.36.0.11");
    await join(ana, "Ana");
    assert.equal((await act(ana, "world:put", { id, list: "pins", item: pin })).ok, false);
    assert.equal((await act(ana, "world:remove", { id, itemId: world.places[0].id })).ok, false);
    const bad: unknown[] = [
      { id, list: "ground", item: pin },
      { id, list: "pins", item: { ...pin, icon: "relevo" } },
      { id, list: "pins", item: { ...pin, x: 641 } },
      { id, list: "pins", item: { ...pin, id: world.places[0].id } },
      { id, list: "labels", item: { ...world.labels[0], text: " " } },
      { id, list: "labels", item: { ...world.labels[0], turn: 61 } },
    ];
    for (const payload of bad) assert.match(await refusal(gm, "world:put", payload), /Mundo inválido/);
    assert.match(await refusal(gm, "world:put", { id, list: "pins", item: { ...pin, image: "http://x/y.png" } }), /use uma imagem/);
    const heavy = `data:image/png;base64,${"A".repeat(LIMITS.worldPinChars)}`;
    assert.match(await refusal(gm, "world:put", { id, list: "pins", item: { ...pin, image: heavy } }), /grande demais/);
    assert.match(await refusal(gm, "world:put", { id: game().sceneId, list: "pins", item: pin }), /não existe mais/);
    assert.deepEqual(world, before);

    const party = await act(gm, "world:put", { id, list: "pins", item: { ...pin, icon: "party" } });
    assert.ok(party.ok);
    assert.match(await refusal(gm, "world:put", { id, list: "pins", item: { ...pin, icon: "party" } }), /grupo já está/);
    assert.ok((await act(gm, "world:put", { id, list: "pins", item: { ...pin, id: party.ids?.[0], icon: "party", x: 7 } })).ok, "mover o grupo vale");
    while (world.pins.length < LIMITS.worldPins) world.pins.push({ ...pin, id: `m${world.pins.length}` });
    assert.match(await refusal(gm, "world:put", { id, list: "pins", item: pin }), /60 marcadores/);
    assert.ok((await act(gm, "world:put", { id, list: "pins", item: { ...pin, id: world.pins[3].id } })).ok, "cheio, ainda muda os que tem");
  });

  it("o jogador não recebe marcador secreto, a cena a que ele leva nem entrada fechada do diário", async () => {
    const { gm, id } = await editing();
    const ana = await client("10.36.0.12");
    await join(ana, "Ana");
    const entry = await act(gm, "journal:upsert", { title: "A queda da ponte", tag: "session", text: "x" });
    const journalId = entry.ok ? entry.ids?.[0] : undefined;
    assert.ok(journalId);
    await act(gm, "world:put", { id, list: "pins", item: { ...pin, sceneId: game().sceneId, journalId } });
    await act(gm, "world:put", { id, list: "pins", item: { ...pin, text: "Covil do dragão", hidden: true } });
    const closed = stateWhere(ana, (state) => state.worlds.length === 1);
    await act(gm, "world:share", { id });
    const [seen] = (await closed).worlds;
    assert.equal(seen.pins.length, 1);
    assert.deepEqual(Object.keys(seen.pins[0]).sort(), ["icon", "id", "text", "x", "y"]);
    assert.ok(!JSON.stringify(seen).includes("Covil"));
    const opened = stateWhere(ana, (state) => state.worlds[0]?.pins[0]?.journalId === journalId);
    await act(gm, "journal:share", { id: journalId, shared: true });
    assert.equal((await opened).worlds[0].pins[0].sceneId, undefined);
  });

  it("cena ou entrada que não existe mais: o marcador entra sem a ligação", async () => {
    const { gm, id, world } = await editing();
    assert.ok((await act(gm, "world:put", { id, list: "pins", item: { ...pin, sceneId: "x", journalId: "y" } })).ok);
    assert.deepEqual(Object.keys(world.pins[0]).sort(), ["icon", "id", "text", "x", "y"]);
  });
});

/** A mensagem de recusa de uma ação (vazia se passou). */
async function refusal(
  socket: Client,
  name: "world:share" | "world:style" | "world:put" | "world:remove" | "world:rename" | "world:delete" | "world:image",
  payload: unknown,
): Promise<string> {
  const result = await act(socket, name, payload as never);
  return result.ok ? "" : result.error;
}

describe("mapa do mestre no lugar do mundo gerado", () => {
  const image = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=";
  const picture = { image, cols: 400, rows: 400, name: "Meu mapa", style: "parchment" } as const;

  /** Cria o mundo do mapa e devolve o id dele. */
  async function importMap(gm: Client): Promise<string> {
    const created = await act(gm, "world:import", picture);
    assert.ok(created.ok);
    return created.ids?.[0] ?? "";
  }

  it("o mundo tem o formato da imagem, em passos inteiros", () => {
    assert.deepEqual(pictureWorldSize(1600, 1000), { cols: 640, rows: 400 });
    assert.deepEqual(pictureWorldSize(1000, 1000), { cols: 400, rows: 400 });
    assert.deepEqual(pictureWorldSize(4000, 1000), { cols: 640, rows: 160 });
    assert.deepEqual(pictureWorldSize(600, 1000), { cols: 240, rows: 400 });
    assert.deepEqual(pictureWorldSize(9000, 100), { cols: 640, rows: 100 }, "tira muito comprida é cortada nas pontas");
  });

  it("vira um mundo novo; o estado leva só o tamanho, e nomes, lugares e marcadores entram por cima", async () => {
    const gm = await setup();
    const listed = stateWhere(gm, (state) => state.worlds.length === 1);
    const id = await importMap(gm);
    const [{ land, ...entry }] = (await listed).worlds;
    assert.ok(land);
    assert.deepEqual(entry, { id, name: "Meu mapa", shared: false, style: "parchment", size: { cols: 400, rows: 400 }, labels: [], places: [], pins: [] });
    assert.deepEqual(await gm.emitWithAck("world:ground", id), { ok: true, ground: { image, cols: 400, rows: 400 } });

    const pin = { icon: "battle", text: "Emboscada", x: 390, y: 20 } as const;
    assert.ok((await act(gm, "world:put", { id, list: "pins", item: pin })).ok);
    const outside = await act(gm, "world:put", { id, list: "pins", item: { ...pin, x: 410 } });
    assert.ok(!outside.ok, "fora da imagem, mesmo cabendo no mundo gerado");
    assert.equal(worldOf(id)?.pins.length, 1);
  });

  it("jogador não importa; imagem, tamanho e estilo errados são recusados sem criar nada", async () => {
    const gm = await setup();
    const player = await client("10.0.0.7");
    await join(player, "Ana");
    const count = game().worlds.length;
    assert.ok(!(await act(player, "world:import", picture)).ok);
    const wrong: object[] = [
      { image: "https://exemplo.com/mapa.png" },
      { image: "data:image/svg+xml;base64,PHN2Zz4=" },
      { cols: 405 },
      { cols: 650 },
      { rows: 90 },
      { rows: 410 },
      { style: "relevo" },
      { name: " " },
    ];
    for (const change of wrong) {
      const refused = await act(gm, "world:import", { ...picture, ...change });
      assert.ok(!refused.ok, JSON.stringify(change).slice(0, 60));
    }
    assert.equal(game().worlds.length, count);
  });

  /** O mundo do mapa com um nome em linha, um lugar na beirada e um marcador com ligações, liberado para os jogadores. */
  async function furnished() {
    const gm = await setup();
    const id = await importMap(gm);
    await act(gm, "world:put", {
      id,
      list: "labels",
      item: { kind: "range", text: "Serra", x: 200, y: 100, size: "large", path: [100, 100, 400, 120], turn: 9 },
    });
    await act(gm, "world:put", { id, list: "places", item: { symbol: "port", text: "Porto", x: 400, y: 400, seed: 3, fixed: true } });
    await act(gm, "world:put", { id, list: "pins", item: { icon: "flag", text: "Cripta", x: 100, y: 300, sceneId: game().sceneId, hidden: true } });
    await act(gm, "world:share", { id });
    const world = worldOf(id);
    assert.ok(world && world.labels.length === 1 && world.places.length === 1 && world.pins.length === 1);
    return { gm, id, world };
  }
  const redrawn = image.replace("CAQAAAC1", "CAIAAAC1");

  it("trocar a imagem pelo mesmo formato não move nada; quem tem o mapa aberto sabe que a terra mudou", async () => {
    const { gm, id, world } = await furnished();
    const ana = await client("10.36.0.20");
    const joined = stateWhere(ana, (state) => state.worlds.length === 1);
    await join(ana, "Ana");
    const { land } = (await joined).worlds[0];
    const { ground: _ground, ...before } = structuredClone(world);
    const changed = stateWhere(ana, (state) => state.worlds[0]?.land !== land);
    assert.ok((await act(gm, "world:image", { id, image: redrawn, cols: 400, rows: 400 })).ok);
    const seen = (await changed).worlds[0];
    assert.equal(seen.id, id);
    assert.ok(!JSON.stringify(seen).includes("Cripta"), "o marcador secreto continua secreto");
    const { ground, ...after } = world;
    assert.deepEqual(after, before);
    assert.deepEqual(ground, { image: redrawn, cols: 400, rows: 400 });
    assert.deepEqual(await ana.emitWithAck("world:ground", id), { ok: true, ground });
    assert.equal(game().sharedWorldId, id);
    const edited = stateWhere(ana, (state) => state.worlds[0]?.style === "illustrated");
    await act(gm, "world:style", { id, style: "illustrated" });
    assert.equal((await edited).worlds[0].land, seen.land, "mudar outra coisa não faz pedir a imagem de novo");
  });

  it("trocar por outro formato: tudo na mesma posição proporcional, dentro do mapa; voltar devolve o lugar", async () => {
    const { gm, id, world } = await furnished();
    const before = structuredClone(world);
    assert.ok((await act(gm, "world:image", { id, image: redrawn, cols: 640, rows: 200 })).ok);
    const [label] = world.labels;
    assert.deepEqual([label.x, label.y, label.path], [320, 50, [160, 50, 640, 60]]);
    assert.deepEqual([world.places[0].x, world.places[0].y], [640, 200], "o da beirada continua na beirada");
    assert.deepEqual(world.pins, [{ ...before.pins[0], x: 160, y: 150 }]);
    const { store } = ctx.server;
    const master = store.findGm();
    assert.ok(master);
    const saved = structuredClone(world);
    importSession(store, master, JSON.parse(JSON.stringify(exportSession(store))));
    assert.deepEqual(worldOf(id), saved, "abre do arquivo");
    assert.ok((await act(gm, "world:image", { id, image, cols: 400, rows: 400 })).ok);
    assert.deepEqual(worldOf(id), before);
  });

  it("trocar recusado não muda nada: jogador, imagem ou tamanho errado, mundo gerado e mundo apagado", async () => {
    const { gm, id } = await furnished();
    const generated = await act(gm, "world:generate", request);
    const generatedId = generated.ok ? generated.ids?.[0] : undefined;
    const ana = await client("10.36.0.21");
    await join(ana, "Ana");
    const before = structuredClone(game().worlds);
    const good = { id, image: redrawn, cols: 400, rows: 400 };
    assert.equal((await act(ana, "world:image", good)).ok, false);
    for (const change of [{ image: "https://exemplo.com/a.png" }, { image: undefined }, { cols: 405 }, { rows: 90 }, { cols: 650 }])
      assert.notEqual(await refusal(gm, "world:image", { ...good, ...change }), "", JSON.stringify(change));
    assert.match(await refusal(gm, "world:image", { ...good, id: generatedId }), /feito de imagem/);
    assert.match(await refusal(gm, "world:image", { ...good, id: "x" }), /não existe mais/);
    assert.deepEqual(game().worlds, before);
  });

  it("vai e volta no arquivo; imagem ou item fora do tamanho é recusado", async () => {
    const gm = await setup();
    const id = await importMap(gm);
    await act(gm, "world:put", { id, list: "labels", item: { kind: "region", text: "Vale", x: 100, y: 100, size: "normal" } });
    const { store } = ctx.server;
    const master = store.findGm();
    assert.ok(master);
    const before = structuredClone(worldOf(id));
    assert.ok(before);
    const text = JSON.stringify(exportSession(store));
    importSession(store, master, JSON.parse(text));
    assert.deepEqual(worldOf(id), before);
    const [label] = before.labels;
    for (const broken of [
      { ...before, ground: { ...before.ground, image: "texto" } },
      { ...before, ground: { ...before.ground, cols: 0 } },
      { ...before, labels: [{ ...label, x: 500 }] },
    ])
      assert.throws(() => importSession(store, master, JSON.parse(text.replace(JSON.stringify(before), JSON.stringify(broken)))));
  });
});
