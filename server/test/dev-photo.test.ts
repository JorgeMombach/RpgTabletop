import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, describe, it } from "node:test";
import { createApp } from "../src/app";

// Foto do mapa no desenvolvimento (skill teste-visual): o client manda o PNG e o servidor grava em `.dev/fotos/`, para o
// agente ler a imagem inteira. Só existe com a pasta configurada (modo dev); fora dele a rota nem existe.
const PNG = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";

async function listen(devPhotos?: string) {
  const server = createApp({ port: 0, maxPlayers: 6, devPhotos });
  await new Promise<void>((resolve) => server.httpServer.listen(0, resolve));
  const url = `http://localhost:${(server.httpServer.address() as AddressInfo).port}`;
  return { server, url };
}

function send(url: string, body: unknown) {
  return fetch(`${url}/__dev/foto`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
}

describe("foto do mapa (só em dev)", () => {
  const folder = mkdtempSync(join(tmpdir(), "rpg-fotos-"));
  after(() => rmSync(folder, { recursive: true, force: true }));

  it("grava o PNG com o nome pedido e devolve o caminho", async () => {
    const { server, url } = await listen(folder);
    try {
      const res = await send(url, { name: "ponte-antes", dataUrl: PNG });
      assert.equal(res.status, 200);
      const body = (await res.json()) as { path: string };
      assert.equal(body.path, join(folder, "ponte-antes.png"));
      assert.deepEqual(readFileSync(body.path), Buffer.from(PNG.split(",")[1], "base64"));
    } finally {
      await server.close();
    }
  });

  it("nome com caminho ou caractere estranho é recusado (nada sai da pasta)", async () => {
    const { server, url } = await listen(folder);
    try {
      assert.equal((await send(url, { name: "../fora", dataUrl: PNG })).status, 400);
      assert.equal((await send(url, { name: "ok", dataUrl: "data:text/plain;base64,AAAA" })).status, 400);
    } finally {
      await server.close();
    }
  });

  it("fora do modo dev a rota não existe", async () => {
    const { server, url } = await listen();
    try {
      assert.equal((await send(url, { name: "x", dataUrl: PNG })).status, 404);
    } finally {
      await server.close();
    }
  });
});
