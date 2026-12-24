// Gerador de cena (B-35, docs/design/gerador.md).
import { generateCave } from "./cave";
import { generateCoast } from "./coast";
import { generateDungeon } from "./dungeon";
import { generateCity } from "./city";
import { generateClearing } from "./clearing";
import { generateDesert } from "./desert";
import { generateFarm } from "./farm";
import { generateField } from "./field";
import { generateForest } from "./forest";
import { generateGates } from "./gates";
import { generateRiver } from "./river";
import { generateSea } from "./sea";
import { generateTavern } from "./tavern";
import { KIND_LEVELS, SCENE_SIZES, type Level, type LevelKey, type SceneGenOptions } from "./options";
import type { GeneratedScene, SceneDetail } from "./scene";

export * from "./random";
export * from "./noise";
export * from "./options";
export * from "./grid";
export * from "./ground";
export * from "./placement";
export * from "./entrance";
export * from "./contour";
export * from "./scene";
export * from "./furniture";
export * from "./outdoor";
export * from "./waterGen";
export { TAVERN_LIGHT_COVER, TAVERN_LIGHT_REACH } from "./building";
export { furnishTavern, generateTavern, planTavern, type TavernLevels } from "./tavern";

/**
 * Gera a cena das opções (já validadas por `parseSceneGenOptions`). Mesmas opções, mesma cena. A prévia da janela
 * pede `"preview"`: sem a pintura do chão, o resto igual ao que o servidor cria.
 */
export function generateScene(options: SceneGenOptions, detail: SceneDetail = "full"): GeneratedScene {
  const { cols, rows } = SCENE_SIZES[options.size];
  const level = (key: LevelKey): Level => options.levels[KIND_LEVELS[options.kind].indexOf(key)] ?? 1;
  switch (options.kind) {
    case "dungeon":
      return generateDungeon(options.seed, options.size, cols, rows, { rooms: level("rooms"), clutter: level("clutter"), entrance: level("entrance") }, detail);
    case "cave":
      return generateCave(
        options.seed,
        options.size,
        cols,
        rows,
        { halls: level("halls"), water: level("water"), clutter: level("clutter"), entrance: level("entrance") },
        detail,
      );
    case "tavern":
      return generateTavern(
        options.seed,
        options.size,
        cols,
        rows,
        { chambers: level("chambers"), furniture: level("furniture"), mess: level("mess") },
        detail,
      );
    case "forest":
      return generateForest(options.seed, options.size, cols, rows, { trees: level("trees"), clutter: level("clutter") }, detail);
    case "clearing":
      return generateClearing(options.seed, options.size, cols, rows, { glade: level("glade"), trees: level("trees"), clutter: level("clutter") }, detail);
    case "field":
      return generateField(options.seed, options.size, cols, rows, { trees: level("trees"), stones: level("stones"), clutter: level("clutter") }, detail);
    case "farm":
      return generateFarm(
        options.seed,
        options.size,
        cols,
        rows,
        { crops: level("crops"), buildings: level("buildings"), trees: level("trees"), clutter: level("clutter") },
        detail,
      );
    case "gates":
      return generateGates(
        options.seed,
        options.size,
        cols,
        rows,
        { ramparts: level("ramparts"), moat: level("moat"), houses: level("houses"), clutter: level("clutter") },
        detail,
      );
    case "city":
      return generateCity(
        options.seed,
        options.size,
        cols,
        rows,
        { landmark: level("landmark"), houses: level("houses"), interiors: level("interiors"), clutter: level("clutter") },
        detail,
      );
    case "river":
      return generateRiver(
        options.seed,
        options.size,
        cols,
        rows,
        { riverWidth: level("riverWidth"), trees: level("trees"), clutter: level("clutter") },
        detail,
      );
    case "desert":
      return generateDesert(
        options.seed,
        options.size,
        cols,
        rows,
        { dunes: level("dunes"), oasis: level("oasis"), rocks: level("rocks"), clutter: level("clutter") },
        detail,
      );
    case "coast":
      return generateCoast(options.seed, options.size, cols, rows, { seaShare: level("seaShare"), rocks: level("rocks"), clutter: level("clutter") }, detail);
    case "sea":
      return generateSea(options.seed, options.size, cols, rows, { islands: level("islands"), rocks: level("rocks"), boats: level("boats") }, detail);
  }
}
