import type { WorldGround, WorldPicture } from "@rpg/shared";
import { useEffect, useState } from "react";
import { socket } from "./socket";
import { useApp } from "./store";

// A terra dos mundos (B-36): pesada, vem fora do estado. A da cena do mapa o servidor manda sozinho (evento `world`); a dos
// outros mundos, só quando alguém abre a janela *Mapa do mundo*.

/** Terras já pedidas, por cena. Um arquivo aberto ou outra cena pode trocar a terra: recomeça a cada `world`. */
const lands = new Map<string, Promise<WorldGround | WorldPicture | null>>();

export function receiveWorld(world: WorldGround | WorldPicture | null) {
  lands.clear();
  useApp.setState({ world });
}

function fetchLand(sceneId: string): Promise<WorldGround | WorldPicture | null> {
  let pending = lands.get(sceneId);
  if (!pending) {
    pending = socket
      .timeout(20_000)
      .emitWithAck("world:ground", sceneId)
      .then(
        (answer) => (answer.ok ? answer.ground : null),
        () => null,
      );
    lands.set(sceneId, pending);
    // não veio: a próxima vez pede de novo
    void pending.then((ground) => {
      if (!ground && lands.get(sceneId) === pending) lands.delete(sceneId);
    });
  }
  return pending;
}

/** A terra do mundo de uma cena: `undefined` enquanto vem, `null` se não veio. Sem cena, não pede nada. */
export function useWorldLand(sceneId: string | null): WorldGround | WorldPicture | null | undefined {
  const onMap = useApp((s) => (s.state?.sceneId === sceneId ? s.world : null));
  const [answer, setAnswer] = useState<{ sceneId: string; ground: WorldGround | WorldPicture | null } | null>(null);
  useEffect(() => {
    if (!sceneId || onMap) return;
    let alive = true;
    setAnswer(null);
    void fetchLand(sceneId).then((ground) => alive && setAnswer({ sceneId, ground }));
    return () => {
      alive = false;
    };
  }, [sceneId, onMap]);
  if (onMap) return onMap;
  return answer && answer.sceneId === sceneId ? answer.ground : undefined;
}
