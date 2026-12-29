// Cena em arquivo (B-89, docs/design/biblioteca-de-cenas.md): uma cena preparada, para abrir em outra campanha.
import type { SceneContent } from "./types";

/** Versão do formato do arquivo de cena: sobe quando muda de um jeito que versões antigas não leem. 2 (2.26): andares. */
export const SCENE_FILE_FORMAT = 2;

/** Leva as notas do mestre: só ele baixa. */
export interface SceneFile {
  app: "jamals-tabletop";
  kind: "scene";
  format: number;
  appVersion: string;
  savedAt: string;
  name: string;
  scene: SceneContent;
}
