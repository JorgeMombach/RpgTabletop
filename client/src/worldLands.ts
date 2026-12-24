import type { WorldEntry, WorldGround, WorldPicture } from "@rpg/shared";
import { useEffect, useState } from "react";
import { socket } from "./socket";

type Land = WorldGround | WorldPicture;

// A terra dos mapas do mundo (B-36): pesada, vem fora do estado, só quando alguém abre a janela *Mapa do mundo*.

/** A última terra pedida: reabrir a janela não pede de novo. Só uma, porque pode ser uma imagem de 8 MB. */
let kept: { land: string; answer: Promise<Land | null> } | null = null;

function fetchLand({ id, land }: Pick<WorldEntry, "id" | "land">): Promise<Land | null> {
  if (kept?.land === land) return kept.answer;
  const asked = {
    land,
    answer: socket
      .timeout(20_000)
      .emitWithAck("world:ground", id)
      .then(
        (answer) => (answer.ok ? answer.ground : null),
        () => null,
      ),
  };
  kept = asked;
  // não veio: a próxima vez pede de novo
  void asked.answer.then((ground) => {
    if (!ground && kept === asked) kept = null;
  });
  return asked.answer;
}

/** A terra de um mundo: `undefined` enquanto vem, `null` se não veio. Pede de novo quando `land` muda. */
export function useWorldLand({ id, land }: Pick<WorldEntry, "id" | "land">): Land | null | undefined {
  const [answer, setAnswer] = useState<{ land: string; ground: Land | null } | null>(null);
  useEffect(() => {
    let alive = true;
    void fetchLand({ id, land }).then((ground) => alive && setAnswer({ land, ground }));
    return () => {
      alive = false;
    };
  }, [id, land]);
  return answer?.land === land ? answer.ground : undefined;
}

/** O mundo saiu da mesa (apagado, recolhido, outro arquivo aberto): a terra dele não fica presa na memória. */
export function forgetLandsExcept(worlds: readonly WorldEntry[]) {
  if (kept && !worlds.some(({ land }) => land === kept?.land)) kept = null;
}
