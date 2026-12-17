/**
 * Trava do gerador na 2.18 (B-50 tira): o B-35 sobe sem ter sido testado pelo dono, então a varinha e a busca ficam
 * escondidas para todo mundo. O dono libera neste aparelho abrindo o app uma vez com `?gerador=liberar` (fica guardado;
 * `?gerador=travar` desfaz). Só esconde a entrada: o servidor continua aceitando `scene:generate` do mestre.
 */
const UNLOCK_STORAGE_KEY = "rpg.sceneGenUnlocked";

function readSceneGenUnlock(): boolean {
  try {
    const choice = new URLSearchParams(location.search).get("gerador");
    if (choice === "liberar") localStorage.setItem(UNLOCK_STORAGE_KEY, "1");
    if (choice === "travar") localStorage.removeItem(UNLOCK_STORAGE_KEY);
    return localStorage.getItem(UNLOCK_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

export const sceneGenUnlocked = readSceneGenUnlock();
