/** Ferramentas do mapa. Arquivo só de tipo: o registro de comandos (testado no servidor) importa sem puxar telas. */
export type MapTool =
  | "move"
  | "ruler"
  | "area"
  | "calibrate"
  | "draw"
  | "walls"
  | "torches"
  | "chests"
  | "ping"
  | "fog"
  | "paint"
  | "props"
  | "terrain"
  | "relief"
  | "floor"
  | "bridge"
  | "stair";
