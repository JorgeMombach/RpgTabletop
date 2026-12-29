import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { LIGHT_PRESETS, lightBand, smallClockStep, type ActionResult } from "@rpg/shared";
import { exportSession, importSession } from "../src/session-file";
import { entryScene } from "../src/storey";
import { act, join, stateWhere, useServer, type Client } from "./helpers";

// Passo 15: calendário e hora do jogo. Relógio único (B-32): ela sempre existe e manda na luz de todas as cenas.
const { ctx, client } = useServer();
const game = () => ctx.server.store.game;

function errorOf(res: ActionResult): string {
  assert.equal(res.ok, false, "deveria recusar");
  return res.ok ? "" : res.error;
}

describe("troca suave da luz (B-38)", () => {
  it("passo pequeno do relógio troca na hora; salto grande, suave; conta a volta da meia-noite", () => {
    assert.equal(smallClockStep(15 * 60, 15 * 60 + 15), true, "15 min");
    assert.equal(smallClockStep(15 * 60, 15 * 60 + 45), true, "45 min");
    assert.equal(smallClockStep(15 * 60, 16 * 60), false, "1 h");
    assert.equal(smallClockStep(15 * 60, 23 * 60), false, "Passar 8 h");
    assert.equal(smallClockStep(23 * 60 + 50, 10), true, "23h50 → 0h10");
    assert.equal(smallClockStep(10, 23 * 60 + 50), true, "0h10 → 23h50");
  });
});

describe("hora do jogo", () => {
  it("a luz segue a hora: dia, entardecer (amanhecer e fim de tarde) e noite ou luar; cena fechada é sempre noite", () => {
    assert.equal(lightBand(4 * 60 + 59, false), "night");
    assert.equal(lightBand(4 * 60 + 59, true), "moon");
    assert.equal(lightBand(5 * 60, true), "dusk");
    assert.equal(lightBand(6 * 60 + 59, false), "dusk");
    assert.equal(lightBand(7 * 60, true), "day");
    assert.equal(lightBand(17 * 60 + 59, false), "day");
    assert.equal(lightBand(18 * 60, false), "dusk");
    assert.equal(lightBand(19 * 60 + 59, false), "dusk");
    assert.equal(lightBand(20 * 60, false), "night");
    assert.equal(lightBand(12 * 60, true, true), "night");
  });

  it("começa no dia 1, na hora da luz Dia, sem aparecer no topo; só o mestre acerta e avança; todos recebem", async () => {
    const g: Client = await client();
    await join(g, "Mestre");
    const ana: Client = await client("10.84.0.1");
    await join(ana, "Ana");
    assert.deepEqual(game().clock, { day: 1, minutes: LIGHT_PRESETS.day.minutes, shown: false });
    assert.match(errorOf(await act(ana, "clock:set", { clock: { day: 1, minutes: 0, shown: true } })), /permissão/);

    assert.ok((await act(g, "clock:set", { clock: { day: 3, minutes: 14 * 60, shown: true } })).ok);
    await stateWhere(ana, (s) => s.clock.day === 3 && s.clock.minutes === 840 && s.clock.shown);
    assert.match(errorOf(await act(ana, "clock:advance", { minutes: 60 })), /permissão/);

    // Descanso longo: passa da meia-noite e vira o dia; o log avisa todos.
    game().clock.minutes = 20 * 60;
    assert.ok((await act(g, "clock:advance", { minutes: 8 * 60 })).ok);
    assert.deepEqual(game().clock, { day: 4, minutes: 4 * 60, shown: true });
    const last = game().log.at(-1)!;
    assert.equal(last.textKey, "Agora é dia {day}, {time}.");
    assert.deepEqual(last.textParams, { day: 4, time: "04:00" });
    assert.equal(last.hidden, undefined);

    assert.match(errorOf(await act(g, "clock:advance", { minutes: 0 })), /Minutos/);
    assert.match(errorOf(await act(g, "clock:set", { clock: { day: 0, minutes: 0, shown: true } })), /Dia/);
    assert.match(errorOf(await act(g, "clock:set", { clock: { day: 1, minutes: 1440, shown: true } })), /Hora/);
    assert.match(errorOf(await act(g, "clock:set", { clock: null as never })), /Hora do jogo/, "não se desliga mais");
    assert.match(errorOf(await act(g, "clock:set", { clock: { day: 1, minutes: 0, shown: "sim" as never } })), /Hora do jogo/);
    assert.deepEqual(game().clock, { day: 4, minutes: 4 * 60, shown: true }, "nada mudou pela metade");
  });

  it("acertar e avançar mudam a luz da cena, sempre", async () => {
    const g: Client = await client();
    await join(g, "Mestre");
    assert.ok((await act(g, "clock:set", { clock: { day: 1, minutes: 12 * 60, shown: false } })).ok);
    assert.equal(entryScene(game().battle).weather.light, "day");
    assert.equal(game().battle.weather.minutes, 12 * 60, "a hora exata vai para a cena (B-31)");
    assert.ok((await act(g, "clock:advance", { minutes: 6 * 60 + 30 })).ok);
    assert.equal(entryScene(game().battle).weather.light, "dusk");
    assert.equal(game().battle.weather.minutes, 18 * 60 + 30);
    assert.ok((await act(g, "clock:advance", { minutes: 3 * 60 })).ok);
    assert.equal(entryScene(game().battle).weather.light, "night");
  });

  it("a cena que abre fica com a hora do jogo; a lua e a cena fechada são de cada cena", async () => {
    const g: Client = await client();
    await join(g, "Mestre");
    const first = game().sceneId;
    await act(g, "weather:set", { moon: true });
    assert.ok((await act(g, "scene:add", { name: "Caverna" })).ok);
    const cave = game().scenes.find((scene) => scene.name === "Caverna")!.id;
    assert.ok((await act(g, "scene:switch", { id: cave })).ok);
    await act(g, "weather:set", { indoor: true, moon: false });
    await act(g, "clock:set", { clock: { day: 2, minutes: 23 * 60, shown: false } });
    assert.ok((await act(g, "scene:switch", { id: first })).ok);
    assert.deepEqual([game().battle.weather.minutes, entryScene(game().battle).weather.light], [23 * 60, "moon"], "a hora andou fora da cena");
    await act(g, "clock:set", { clock: { day: 2, minutes: 12 * 60, shown: false } });
    assert.ok((await act(g, "scene:switch", { id: cave })).ok);
    assert.deepEqual([game().battle.weather.minutes, entryScene(game().battle).weather.light], [12 * 60, "night"], "fechada fica escura ao meio-dia");
  });

  it("limpar o campo tira o clima, mas a cena continua na hora do jogo", async () => {
    const g: Client = await client();
    await join(g, "Mestre");
    await act(g, "clock:set", { clock: { day: 2, minutes: 22 * 60, shown: false } });
    assert.ok((await act(g, "battle:clear", { keepTemplates: true })).ok);
    assert.deepEqual([game().battle.weather.minutes, entryScene(game().battle).weather.light], [22 * 60, "night"]);
  });

  it("arquivo de sessão: a hora vai e volta; arquivo antigo desligado começa na hora da cena; ligado aparece no topo", async () => {
    const g: Client = await client();
    await join(g, "Mestre");
    await act(g, "clock:set", { clock: { day: 5, minutes: 9 * 60, shown: false } });
    const file = JSON.parse(JSON.stringify(exportSession(ctx.server.store)));
    await act(g, "clock:set", { clock: { day: 1, minutes: 0, shown: true } });
    importSession(ctx.server.store, ctx.server.store.findGm()!, file);
    assert.deepEqual(game().clock, { day: 5, minutes: 9 * 60, shown: false });

    // Antes do relógio único: hora desligada (null) e a cena com a própria hora.
    file.game.clock = null;
    file.game.battle.weather.minutes = 19 * 60;
    importSession(ctx.server.store, ctx.server.store.findGm()!, file);
    assert.deepEqual(game().clock, { day: 1, minutes: 19 * 60, shown: false });
    assert.equal(entryScene(game().battle).weather.light, "dusk");

    // Hora ligada, com "a luz acompanha" desligada e outra hora na cena: a hora do jogo vence e continua no topo.
    file.game.clock = { day: 7, minutes: 8 * 60, lightFollows: false };
    importSession(ctx.server.store, ctx.server.store.findGm()!, file);
    assert.deepEqual(game().clock, { day: 7, minutes: 8 * 60, shown: true });
    assert.deepEqual([game().battle.weather.minutes, entryScene(game().battle).weather.light], [8 * 60, "day"]);
  });
});
