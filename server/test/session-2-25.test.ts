import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import type { HostInfo } from "@rpg/shared";
import { openSceneInfo } from "../../client/src/sessionFileInfo";
import { exportScene, sceneFileHandlers } from "../src/actions/sceneFiles";
import { sceneHandlers } from "../src/actions/scenes";
import { exportSession, importSession, parseSceneFile } from "../src/session-file";
import { Store, type ServerPlayer } from "../src/store";
import { emptyStorey, entryStorey } from "../src/storey";
import { viewFor } from "../src/view";

// B-88: o mapa e as peças passaram para dentro de andares. As amostras saíram da 2.25, com todos os campos preenchidos:
// o arquivo de sessão, um de cena e o que o mestre e a jogadora recebiam ao abrir, ao trocar de cena e ao voltar.
const sample = (name: string) => JSON.parse(readFileSync(path.join(import.meta.dirname, "fixtures", `2.25-${name}.json`), "utf8"));
const HOST: HostInfo = { port: 0, addresses: [], gmKey: "" };

function table() {
  const store = new Store(6);
  // a mesa em que a amostra foi aberta já tinha mostrado três imagens: a versão conta a partir daí
  entryStorey(store.game.battle).map.imageVersion = 3;
  const seat = (id: string, name: string, role: ServerPlayer["role"]): ServerPlayer => {
    const player: ServerPlayer = { id, name, role, token: id, sockets: new Set() };
    store.players.set(id, player);
    return player;
  };
  return { store, gm: seat("gm-antigo", "Mestre", "gm"), ana: seat("ana-antiga", "Ana", "player") };
}

/** Como sai do servidor, em JSON: campo `undefined` não conta. O id do andar (B-88) é novo, e a 2.25 não tinha. */
const views = ({ store, gm, ana }: ReturnType<typeof table>) => {
  const sent = [gm, ana].map((person) => {
    const { battle, ...rest } = viewFor(store, person, HOST);
    const { storeyId: _new, ...known } = battle;
    return { ...rest, battle: known };
  });
  return JSON.parse(JSON.stringify({ gm: sent[0], player: sent[1] }));
};

describe("arquivos da 2.25", () => {
  it("a sessão abre igual para o mestre e para a jogadora, na cena aberta, na guardada e na volta", () => {
    const expected = sample("views");
    const seats = table();
    const { store, gm } = seats;
    importSession(store, gm, sample("session"));
    assert.deepEqual(views(seats), expected.open);
    store.game.battle.combat.active = false;
    sceneHandlers["scene:switch"]!(store, gm, { id: "cena-cripta" });
    assert.deepEqual(views(seats), expected.other);
    sceneHandlers["scene:switch"]!(store, gm, { id: "cena-salao" });
    assert.deepEqual(views(seats), expected.back);
  });

  it("salva de novo, abre igual, agora no formato com andares", () => {
    const first = table();
    importSession(first.store, first.gm, sample("session"));
    const file = JSON.parse(JSON.stringify(exportSession(first.store)));
    assert.equal(file.game.battle.storeys.length, 1);
    assert.equal(file.game.battle.map, undefined, "o mapa não vai duas vezes");
    const second = table();
    importSession(second.store, second.gm, file);
    assert.deepEqual(second.store.game, first.store.game);
    assert.deepEqual(views(second), sample("views").open);
  });

  it("nada do chão pintado nem da imagem se perde: vão fora do estado", () => {
    const { store, gm } = table();
    const file = sample("session");
    importSession(store, gm, file);
    const [storey] = store.game.battle.storeys;
    const [saved, savedOther] = [file.game.battle, file.game.scenes[1].stored];
    assert.deepEqual([storey.map.image, storey.terrain, storey.relief, storey.floors], [saved.map.image, saved.terrain, saved.relief, saved.floors]);
    const other = store.game.scenes[1].stored?.storeys[0];
    assert.deepEqual([other?.terrain, other?.relief, other?.floors], [savedOther.terrain, savedOther.relief, savedOther.floors]);
  });

  it("quem está no mapa ganha o andar; quem está fora, não", () => {
    const { store, gm } = table();
    importSession(store, gm, sample("session"));
    const { battle, allies, scenes } = store.game;
    const everyone = [
      ...[...allies, ...battle.mobs, ...battle.npcs].map((one) => ({ one, home: battle.storeys[0].id })),
      ...scenes.flatMap(({ stored }) => (stored ? [...stored.mobs, ...stored.npcs].map((one) => ({ one, home: stored.storeys[0].id })) : [])),
    ];
    assert.ok(everyone.some(({ one }) => one.pos));
    for (const { one, home } of everyone) assert.equal(one.storeyId, one.pos ? home : undefined, one.name);
  });

  it("a cena em arquivo abre com um andar e as mesmas peças", () => {
    const file = sample("scene");
    const { scene } = parseSceneFile(file);
    const { mobs, npcs, weather, map, ...pieces } = file.scene;
    const [{ id: _id, name: _name, indoor, map: mapRead, ...piecesRead }] = scene.storeys;
    assert.equal(scene.storeys.length, 1);
    assert.deepEqual(JSON.parse(JSON.stringify(piecesRead)), pieces);
    assert.deepEqual({ ...mapRead, imageVersion: map.imageVersion }, map);
    assert.equal(indoor, weather.indoor);
    assert.deepEqual([scene.mobs.length, scene.npcs.length], [mobs.length, npcs.length]);
  });

  it("cena com dois andares: salvar, abrir, guardar e duplicar mantêm cada um no seu", () => {
    const { store, gm } = table();
    importSession(store, gm, sample("session"));
    store.game.battle.combat.active = false;
    const { map } = entryStorey(store.game.battle);
    // cada andar tem a sua versão da imagem, também ao abrir o arquivo
    const cellar = { ...emptyStorey({ ...map, image: null, imageVersion: map.imageVersion + 1 }, "Porão"), indoor: true as const };
    store.game.battle.storeys.push(cellar);
    const mob = store.game.battle.mobs.find((one) => one.pos) ?? assert.fail();
    const ally = store.game.allies.find((one) => one.pos) ?? assert.fail();
    mob.storeyId = ally.storeyId = cellar.id;

    const second = table();
    importSession(second.store, second.gm, JSON.parse(JSON.stringify(exportSession(store))));
    assert.deepEqual(second.store.game.battle.storeys, store.game.battle.storeys);
    assert.equal(second.store.game.battle.mobs.find(({ id }) => id === mob.id)?.storeyId, cellar.id);
    assert.equal(second.store.game.allies.find(({ id }) => id === ally.id)?.storeyId, cellar.id);

    sceneFileHandlers["scene:duplicate"]!(store, gm, { id: "cena-salao" });
    const copy = store.game.scenes.find(({ stored }) => stored?.storeys.length === 2)?.stored ?? assert.fail();
    assert.deepEqual(
      copy.storeys.map(({ name }) => name),
      ["Térreo", "Porão"],
    );
    assert.ok(
      copy.storeys.every(({ id }) => !store.game.battle.storeys.some((storey) => storey.id === id)),
      "andares com id novo",
    );
    assert.equal(copy.mobs.find(({ name }) => name === mob.name)?.storeyId, copy.storeys[1].id, "a criatura segue no porão, o da cópia");

    sceneHandlers["scene:switch"]!(store, gm, { id: "cena-cripta" });
    sceneHandlers["scene:switch"]!(store, gm, { id: "cena-salao" });
    assert.equal(store.game.allies.find(({ id }) => id === ally.id)?.storeyId, cellar.id, "o aliado volta ao porão");
  });

  it("andar repetido, sem andar ou criatura num andar que não existe: o arquivo é recusado", () => {
    const { store, gm } = table();
    importSession(store, gm, sample("session"));
    const file = () => JSON.parse(JSON.stringify(exportScene(store, gm.id, "cena-salao")));
    const broken = (change: (scene: { storeys: unknown[]; mobs: { storeyId?: string }[] }) => void) => {
      const changed = file();
      change(changed.scene);
      return () => parseSceneFile(changed);
    };
    parseSceneFile(file());
    assert.throws(
      broken((scene) => scene.storeys.push(scene.storeys[0])),
      /andares/,
    );
    assert.throws(
      broken((scene) => (scene.storeys = [])),
      /andares/,
    );
    assert.throws(
      broken((scene) => (scene.mobs[0].storeyId = "outro")),
      /andar/,
    );
  });

  it("o resumo antes de carregar conta igual no arquivo antigo e no novo", () => {
    const { store, gm } = table();
    const old = sample("session");
    importSession(store, gm, old);
    const expected = { effects: old.game.battle.effects.length, hasImage: true };
    assert.deepEqual(openSceneInfo(old.game.battle), expected);
    assert.deepEqual(openSceneInfo(exportSession(store).game.battle), expected);
    assert.deepEqual(openSceneInfo(undefined), { effects: 0, hasImage: false });
  });
});
