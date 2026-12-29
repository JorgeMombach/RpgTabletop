import type { HandlerMap } from "./types";
import { combatantHandlers } from "./combatants";
import { conditionHandlers } from "./conditions";
import { diceHandlers } from "./dice";
import { drawingHandlers } from "./drawings";
import { currentHandlers } from "./currents";
import { effectHandlers } from "./effects";
import { hazardHandlers } from "./hazards";
import { initiativeHandlers } from "./initiative";
import { magicHandlers } from "./magic";
import { mapHandlers } from "./map";
import { sheetHandlers } from "./sheet";
import { sheetFileHandlers } from "./sheetFiles";
import { catalogHandlers } from "./catalog";
import { soundHandlers } from "./sound";
import { fogHandlers } from "./fog";
import { groupHandlers } from "./groups";
import { handoutHandlers } from "./handout";
import { ruleHandlers } from "./rules";
import { sceneHandlers } from "./scenes";
import { storeyHandlers } from "./storeys";
import { kitHandlers } from "./kits";
import { sceneFileHandlers } from "./sceneFiles";
import { wallHandlers } from "./walls";
import { mapTorchHandlers } from "./mapTorches";
import { markerHandlers } from "./markers";
import { zoneHandlers } from "./zones";
import { chestHandlers } from "./chests";
import { propHandlers } from "./props";
import { bridgeHandlers } from "./bridges";
import { houseHandlers } from "./houses";
import { shipHandlers } from "./ships";
import { stairHandlers } from "./stairs";
import { weatherHandlers } from "./weather";
import { tableHandlers } from "./tables";
import { clockHandlers } from "./clock";
import { journalHandlers } from "./journal";
import { floorHandlers } from "./floor";
import { reliefHandlers } from "./relief";
import { terrainHandlers } from "./terrain";
import { worldHandlers } from "./world";

export const handlers: HandlerMap = {
  ...terrainHandlers,
  ...reliefHandlers,
  ...floorHandlers,
  ...combatantHandlers,
  ...diceHandlers,
  ...mapHandlers,
  ...initiativeHandlers,
  ...magicHandlers,
  ...conditionHandlers,
  ...groupHandlers,
  ...effectHandlers,
  ...hazardHandlers,
  ...drawingHandlers,
  ...currentHandlers,
  ...wallHandlers,
  ...sceneHandlers,
  ...sceneFileHandlers,
  ...storeyHandlers,
  ...kitHandlers,
  ...handoutHandlers,
  ...fogHandlers,
  ...mapTorchHandlers,
  ...markerHandlers,
  ...zoneHandlers,
  ...chestHandlers,
  ...propHandlers,
  ...bridgeHandlers,
  ...shipHandlers,
  ...houseHandlers,
  ...stairHandlers,
  ...ruleHandlers,
  ...soundHandlers,
  ...sheetHandlers,
  ...sheetFileHandlers,
  ...catalogHandlers,
  ...weatherHandlers,
  ...tableHandlers,
  ...clockHandlers,
  ...journalHandlers,
  ...worldHandlers,
};
