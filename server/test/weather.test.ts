import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { LIGHT_PRESETS, type ActionResult, type SoundChannel } from "@rpg/shared";
import { exportSession, importSession } from "../src/session-file";
import { defaultWeather } from "../src/weather";
import { entryScene } from "../src/storey";
import { act, join, stateWhere, useServer, type Client } from "./helpers";

// E26 — clima e luz do mapa: só o mestre muda; todos veem igual.
const { ctx, client } = useServer();
const weather = () => entryScene(ctx.server.store.game.battle).weather;

function errorOf(res: ActionResult): string {
  assert.equal(res.ok, false);
  return res.ok ? "" : res.error;
}

async function gm(): Promise<Client> {
  const s = await client();
  await join(s, "Mestre");
  return s;
}

let ipSeq = 1;
async function player(name: string): Promise<Client> {
  const s = await client(`10.26.0.${ipSeq++}`);
  await join(s, name);
  return s;
}

describe("clima (E26)", () => {
  it("começa sem clima, de dia; o mestre liga e o jogador recebe igual", async () => {
    const g = await gm();
    const ana = await player("Ana");
    assert.equal(weather().kind, null);
    assert.equal(weather().light, "day");
    const seen = stateWhere(ana, (s) => s.battle.weather.kind === "storm");
    assert.ok((await act(g, "weather:set", { kind: "storm", intensity: 0.8, wind: 20, light: "night" })).ok);
    const s = await seen;
    assert.deepEqual(s.battle.weather, weather());
    assert.equal(s.battle.weather.light, "night");
    assert.ok(weather().startedAt > 0);
  });

  it("só os campos enviados mudam; a semente dos relâmpagos só muda com outro clima", async () => {
    const g = await gm();
    await act(g, "weather:set", { kind: "rain" });
    const seed = weather().startedAt;
    await act(g, "weather:set", { intensity: 1, wind: -15 });
    assert.equal(weather().kind, "rain");
    assert.equal(weather().startedAt, seed);
    assert.equal(weather().wind, -15);
    await new Promise((r) => setTimeout(r, 5));
    await act(g, "weather:set", { kind: "snow" });
    assert.notEqual(weather().startedAt, seed);
    await act(g, "weather:set", { kind: null });
    assert.equal(weather().kind, null);
    assert.equal(weather().intensity, 1, "intensidade fica para o próximo clima");
  });

  it("só o mestre muda; valores fora do permitido são recusados sem mudar nada", async () => {
    const g = await gm();
    const ana = await player("Ana");
    assert.match(errorOf(await act(ana, "weather:set", { kind: "rain" })), /Sem permissão/);
    assert.match(errorOf(await act(g, "weather:set", { kind: "tornado" as never })), /Clima desconhecido/);
    assert.equal(errorOf(await act(g, "weather:set", { kind: "rain", intensity: 5 })).length > 0, true);
    assert.equal(errorOf(await act(g, "weather:set", { wind: 90 })).length > 0, true);
    assert.match(errorOf(await act(g, "weather:set", { light: "eclipse" as never })), /Luz desconhecida/);
    assert.equal(weather().kind, null, "nada mudou pela metade");
  });

  it("limpar o campo volta para sem clima e sem lua, na hora do jogo (relógio único)", async () => {
    const g = await gm();
    await act(g, "weather:set", { kind: "fog", light: "moon" });
    await act(g, "battle:clear", { keepTemplates: true });
    assert.equal(weather().kind, null);
    assert.equal(weather().minutes, LIGHT_PRESETS.moon.minutes, "a hora do jogo não volta");
    assert.equal(weather().light, "night", "lua é da cena: volta a sem lua");
  });

  it("hora do dia (B-31): a hora e a lua dão a faixa de luz", async () => {
    const g = await gm();
    assert.ok((await act(g, "weather:set", { minutes: 12 * 60 })).ok);
    assert.equal(weather().minutes, 12 * 60);
    assert.equal(weather().light, "day");
    await act(g, "weather:set", { minutes: 18 * 60 + 30 });
    assert.equal(weather().light, "dusk");
    await act(g, "weather:set", { minutes: 22 * 60, moon: false });
    assert.equal(weather().light, "night");
    await act(g, "weather:set", { moon: true });
    assert.equal(weather().moon, true);
    assert.equal(weather().light, "moon");
    await act(g, "weather:set", { minutes: 9 * 60 });
    assert.equal(weather().light, "day", "a lua só conta de noite");
  });

  it("hora do dia: a luz de antes vira a hora em que a luz é a mesma", async () => {
    const g = await gm();
    await act(g, "weather:set", { light: "dusk" });
    assert.deepEqual([weather().minutes, weather().moon, weather().light], [LIGHT_PRESETS.dusk.minutes, false, "dusk"]);
    await act(g, "weather:set", { light: "moon" });
    assert.deepEqual([weather().minutes, weather().moon, weather().light], [LIGHT_PRESETS.moon.minutes, true, "moon"]);
  });

  it("hora do dia: só o mestre muda; hora e lua fora do permitido são recusadas", async () => {
    const g = await gm();
    const ana = await player("Ana");
    assert.match(errorOf(await act(ana, "weather:set", { minutes: 600 })), /Sem permissão/);
    assert.match(errorOf(await act(g, "weather:set", { minutes: 24 * 60 })), /Hora/);
    assert.match(errorOf(await act(g, "weather:set", { kind: "rain", moon: "sim" as never })), /Lua desconhecida/);
    assert.equal(weather().minutes, defaultWeather().minutes);
    assert.equal(weather().kind, null, "nada mudou pela metade");
    await act(g, "weather:set", { minutes: 600.5 });
    assert.equal(weather().minutes, 600, "minuto quebrado vira o inteiro (como os outros números)");
  });

  it("relógio único: girar o relógio do céu move a hora do jogo (mesmo dia)", async () => {
    const g = await gm();
    await act(g, "clock:set", { clock: { day: 3, minutes: 10 * 60, shown: false } });
    assert.equal(weather().minutes, 10 * 60);
    await act(g, "weather:set", { minutes: 2 * 60 });
    assert.deepEqual(ctx.server.store.game.clock, { day: 3, minutes: 2 * 60, shown: false });
    await act(g, "weather:set", { light: "dusk" });
    assert.equal(ctx.server.store.game.clock.minutes, LIGHT_PRESETS.dusk.minutes, "o atalho de luz também move a hora");
    await act(g, "weather:set", { kind: "rain" });
    assert.equal(ctx.server.store.game.clock.minutes, LIGHT_PRESETS.dusk.minutes, "mudar só o clima não mexe na hora");
  });

  it("cena fechada: a hora anda, mas a luz é a da noite sem lua; abrir volta à luz da hora", async () => {
    const g = await gm();
    const ana = await player("Ana");
    assert.match(errorOf(await act(ana, "weather:set", { indoor: true })), /Sem permissão/);
    assert.match(errorOf(await act(g, "weather:set", { indoor: "sim" as never })), /Cena fechada/);
    await act(g, "clock:set", { clock: { day: 1, minutes: 12 * 60, shown: false } });
    await act(g, "weather:set", { indoor: true, moon: true });
    assert.deepEqual([weather().indoor, weather().light, weather().minutes], [true, "night", 12 * 60]);
    await act(g, "clock:advance", { minutes: 60 });
    assert.deepEqual([weather().light, weather().minutes], ["night", 13 * 60], "avançar a hora não acende a cena fechada");
    await act(g, "weather:set", { indoor: false });
    assert.equal(weather().indoor, undefined, "aberta não guarda o campo");
    assert.equal(weather().light, "day");
  });

  it("cena fechada: vai no arquivo de sessão; arquivo antigo abre aberta", async () => {
    const g = await gm();
    await act(g, "weather:set", { indoor: true });
    const file = JSON.parse(JSON.stringify(exportSession(ctx.server.store)));
    await act(g, "weather:set", { indoor: false });
    importSession(ctx.server.store, ctx.server.store.findGm()!, file);
    assert.deepEqual([weather().indoor, weather().light], [true, "night"]);
    delete file.game.battle.storeys[0].indoor;
    importSession(ctx.server.store, ctx.server.store.findGm()!, file);
    assert.equal(weather().indoor, undefined);
  });

  it("hora do dia: vai no arquivo de sessão; arquivo antigo, só com a luz, ganha a hora dela", async () => {
    const g = await gm();
    await act(g, "weather:set", { minutes: 5 * 60 + 45, moon: true });
    const file = JSON.parse(JSON.stringify(exportSession(ctx.server.store)));
    await act(g, "weather:set", { minutes: 12 * 60, moon: false });
    importSession(ctx.server.store, ctx.server.store.findGm()!, file);
    assert.deepEqual([weather().minutes, weather().moon, weather().light], [5 * 60 + 45, true, "dusk"]);
    // Arquivo de antes do relógio único, sem hora do jogo: ela começa na hora da cena.
    delete file.game.clock;
    delete file.game.battle.weather.minutes;
    delete file.game.battle.weather.moon;
    file.game.battle.weather.light = "moon";
    importSession(ctx.server.store, ctx.server.store.findGm()!, file);
    assert.deepEqual([weather().minutes, weather().moon, weather().light], [LIGHT_PRESETS.moon.minutes, true, "moon"]);
  });

  it("vai no arquivo de sessão; arquivo antigo, sem clima, abre sem clima", async () => {
    const g = await gm();
    await act(g, "weather:set", { kind: "embers", intensity: 0.4, light: "dusk" });
    const file = JSON.parse(JSON.stringify(exportSession(ctx.server.store)));
    await act(g, "weather:set", { kind: null, light: "day" });
    importSession(ctx.server.store, ctx.server.store.findGm()!, file);
    assert.equal(weather().kind, "embers");
    assert.equal(weather().light, "dusk");
    delete file.game.battle.weather;
    importSession(ctx.server.store, ctx.server.store.findGm()!, file);
    assert.equal(weather().kind, null);
  });
});

describe("som do clima (B-53)", () => {
  const sound = () => ctx.server.store.sound;
  /** O som gerado que toca no canal (`null` = nada; arquivo da pasta aparece pelo nome). */
  const playingIn = (channel: SoundChannel) => {
    const source = sound()[channel]?.source;
    if (!source) return null;
    return source.kind === "gen" ? source.id : source.name;
  };
  const ambientId = () => playingIn("ambient");

  it("tirar ou trocar o clima pelo relógio tira ou troca o som do clima que toca", async () => {
    const g = await gm();
    await act(g, "weather:set", { kind: "rain" });
    assert.ok((await act(g, "sound:play", { channel: "ambient", source: { kind: "gen", id: "rain" } })).ok);
    const startedAt = sound().ambient!.startedAt;

    // Chuva forte tem o mesmo som: continua tocando, sem recomeçar.
    await act(g, "weather:set", { kind: "heavyRain" });
    assert.equal(ambientId(), "rain");
    assert.equal(sound().ambient!.startedAt, startedAt);

    await act(g, "weather:set", { kind: "snow" });
    assert.equal(ambientId(), "wind", "neve: o som do vento");
    await act(g, "weather:set", { kind: "fog" });
    assert.equal(sound().ambient, null, "névoa não tem som: para");
    await act(g, "weather:set", { kind: "rain" });
    assert.equal(sound().ambient, null, "voltar a um clima com som não liga sozinho");

    await act(g, "sound:play", { channel: "ambient", source: { kind: "gen", id: "rain" } });
    await act(g, "weather:set", { kind: null });
    assert.equal(sound().ambient, null, "sem clima: para");
  });

  it("ambiente escolhido no Jogar que não é o do clima continua tocando", async () => {
    const g = await gm();
    await act(g, "weather:set", { kind: "rain" });
    await act(g, "sound:play", { channel: "ambient", source: { kind: "gen", id: "sea" } });
    await act(g, "sound:play", { channel: "ambient2", source: { kind: "gen", id: "rain" } });
    await act(g, "weather:set", { kind: null });
    assert.equal(ambientId(), "sea");
    assert.equal(playingIn("ambient2"), "rain", "o segundo ambiente é do mestre");
    // Mudar só a intensidade ou a hora não mexe no som.
    await act(g, "weather:set", { kind: "rain" });
    await act(g, "sound:stop", { channel: "ambient" });
    await act(g, "sound:play", { channel: "ambient", source: { kind: "gen", id: "rain" } });
    await act(g, "weather:set", { intensity: 0.9, minutes: 20 * 60 });
    assert.equal(ambientId(), "rain");
  });
});
