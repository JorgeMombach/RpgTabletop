import type { WorldGenOptions, WorldGround } from "@rpg/shared";
import { useEffect, useState } from "react";
import type { InkBand, PreparedWorld, WorldJob, WorldJobResult, WorldRequest } from "./worldJobs";

/** Um Worker só para o app inteiro, criado no primeiro mundo. */
let worker: Worker | null = null;
let lastId = 0;
const waiting = new Map<number, { resolve: (result: WorldJobResult) => void; reject: (reason: Error) => void }>();

function send(job: WorldRequest): Promise<WorldJobResult> {
  if (!worker) {
    worker = new Worker(new URL("./worldWorker.ts", import.meta.url), { type: "module" });
    worker.onmessage = (event: MessageEvent<WorldJobResult>) => {
      waiting.get(event.data.id)?.resolve(event.data);
      waiting.delete(event.data.id);
    };
    worker.onerror = () => {
      for (const { reject } of waiting.values()) reject(new Error("O Worker do mundo falhou"));
      waiting.clear();
      worker?.terminate();
      worker = null;
    };
  }
  const id = ++lastId;
  const message: WorldJob = { id, ...job };
  const target = worker;
  return new Promise((resolve, reject) => {
    waiting.set(id, { resolve, reject });
    target.postMessage(message);
  });
}

/** Uma faixa a traço pedida ao Worker; `bitmap` fica `undefined` até chegar, e `null` se ele não puder desenhar. */
export interface InkRequest {
  bitmap: ImageBitmap | null | undefined;
  /** Quem pediu desistiu: a imagem é solta, agora ou ao chegar. */
  drop: () => void;
}

export function requestInk(ink: InkBand): InkRequest {
  let dropped = false;
  const request: InkRequest = {
    bitmap: undefined,
    drop: () => {
      dropped = true;
      request.bitmap?.close();
    },
  };
  send({ ink }).then(
    (result) => {
      request.bitmap = result.ink ?? null;
      if (dropped) request.bitmap?.close();
    },
    () => (request.bitmap = null),
  );
  return request;
}

const prepared = new WeakMap<WorldGround, Promise<PreparedWorld | null>>();

/** A mesma terra no mapa e na janela é preparada uma vez só. */
function prepare(ground: WorldGround): Promise<PreparedWorld | null> {
  let pending = prepared.get(ground);
  if (!pending) {
    pending = send({ ground }).then((result) => result.prepared);
    // falhou: a próxima vez tenta de novo
    pending.catch(() => prepared.delete(ground));
    prepared.set(ground, pending);
  }
  return pending;
}

/** O mundo pronto para desenhar; `null` enquanto prepara (ou sem mundo). */
export function usePreparedWorld(ground: WorldGround | null): PreparedWorld | null {
  const [ready, setReady] = useState<{ ground: WorldGround; world: PreparedWorld | null } | null>(null);
  useEffect(() => {
    if (!ground) return setReady(null);
    let alive = true;
    prepare(ground).then(
      (world) => alive && setReady({ ground, world }),
      () => undefined,
    );
    return () => {
      alive = false;
    };
  }, [ground]);
  return ready && ready.ground === ground ? ready.world : null;
}

export interface WorldPreviewData extends Required<Pick<WorldJobResult, "names">> {
  world: PreparedWorld;
}

/** O mundo da prévia: a mesma função e a mesma semente que o servidor usa ao criar. */
export async function generatePreview(options: WorldGenOptions): Promise<WorldPreviewData | null> {
  const { prepared: world, names } = await send({ options });
  return world && names ? { world, names } : null;
}
