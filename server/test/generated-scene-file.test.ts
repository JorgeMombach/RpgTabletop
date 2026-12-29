import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { KIND_LEVELS, SCENE_KINDS } from "@rpg/shared";
import { applyAction } from "../src/actions/apply";
import { exportSession, importSession } from "../src/session-file";
import { Store } from "../src/store";
import { entryStorey } from "../src/storey";

// Campo e deserto têm cerca e muro baixo como parede padrão. A leitura do arquivo recusava as duas, e a sessão salva não abria.
describe("cena gerada no arquivo de sessão", () => {
  for (const kind of SCENE_KINDS)
    it(`${kind}: salva e abre igual`, () => {
      const store = new Store(6);
      const gm = store.createPlayer("Mestre", "gm");
      const made = applyAction(store, gm, "scene:generate", {
        name: "Cena",
        kind,
        size: "small",
        levels: KIND_LEVELS[kind].map(() => 1),
        seed: 77,
        fog: false,
      });
      assert.ok(made.ok && made.ids);
      assert.ok(applyAction(store, gm, "scene:switch", { id: made.ids[0] }).ok);
      const saved = structuredClone(entryStorey(store.game.battle));
      importSession(store, gm, JSON.parse(JSON.stringify(exportSession(store))));
      const opened = entryStorey(store.game.battle);
      assert.equal(opened.map.wallStyle ?? "stone", saved.map.wallStyle ?? "stone");
      assert.deepEqual(opened.walls, saved.walls);
    });

  it("estilo que não existe continua recusado", () => {
    const store = new Store(6);
    const gm = store.createPlayer("Mestre", "gm");
    const file = JSON.parse(JSON.stringify(exportSession(store)));
    file.game.battle.storeys[0].map.wallStyle = "vidro";
    assert.throws(() => importSession(store, gm, file), /Estilo de parede inválido/);
  });
});
