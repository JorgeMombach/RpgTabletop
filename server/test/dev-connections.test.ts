import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { join, useServer } from "./helpers";

// Conexões na mesa (B-01): o teste de desempenho pergunta quantas há, porque outra aba do app aberta (o `npm run dev`
// abre uma sozinho) redesenha a cena pesada junto e piora a medição. Só no modo dev, como a foto do mapa.
async function connections(url: string): Promise<number> {
  const response = await fetch(`${url}/__dev/conexoes`);
  assert.equal(response.status, 200);
  const body = (await response.json()) as { connections: number };
  return body.connections;
}

describe("conexões na mesa (só em dev)", () => {
  const { client, url } = useServer({ devPhotos: "nao-usada" });

  it("conta quem entrou na mesa, inclusive o mesmo mestre em duas abas", async () => {
    assert.equal(await connections(url()), 0);
    const firstTab = await client();
    const joined = await join(firstTab, "Mestre");
    assert.ok(joined.ok);
    assert.equal(await connections(url()), 1);
    // conectado sem entrar (tela de entrada) não conta
    await client();
    assert.equal(await connections(url()), 1);
    const secondTab = await client();
    assert.ok((await join(secondTab, "Mestre", joined.sessionToken)).ok);
    assert.equal(await connections(url()), 2);
  });
});

describe("conexões na mesa fora do modo dev", () => {
  const { url } = useServer();

  it("a rota não existe", async () => {
    assert.equal((await fetch(`${url()}/__dev/conexoes`)).status, 404);
  });
});
