import { generateWorld } from "@rpg/shared";
import { prepareWorld } from "./prepareWorld";
import { inkBitmap } from "./worldInk";
import type { WorldJob, WorldJobResult } from "./worldJobs";

/** Worker do mundo: gera a prévia, prepara a terra (juntos, mais de meio segundo) e desenha a traço, longe da tela. */
self.onmessage = (event: MessageEvent<WorldJob>) => {
  const job = event.data;
  if ("ink" in job) {
    const ink = inkBitmap(job.ink);
    const drawn: WorldJobResult = { id: job.id, prepared: null, ink };
    return self.postMessage(drawn, { transfer: ink ? [ink] : [] });
  }
  let result: WorldJobResult;
  if ("options" in job) {
    const { ground, labels, places } = generateWorld(job.options);
    result = { id: job.id, prepared: prepareWorld(ground), names: { labels, places } };
  } else result = { id: job.id, prepared: prepareWorld(job.ground) };
  const { prepared } = result;
  self.postMessage(result, { transfer: prepared ? [prepared.shape.buffer, prepared.tint.buffer, prepared.coast.buffer] : [] });
};
