import assert from "node:assert/strict";
import { request, type IncomingHttpHeaders } from "node:http";
import { afterEach, describe, it } from "node:test";
import { io as connect } from "socket.io-client";
import type { Role } from "@rpg/shared";
import { useServer, type Client } from "./helpers";

// De onde a página veio (cabeçalho `Origin`): só a própria mesa abre conexão, e só um endereço desta máquina
// (`localhost`) dá o papel de mestre sem a chave (ADR-09).
const KEY = "chave-de-teste";
const PUBLIC_URL = "https://mesa.example";
type Transport = "websocket" | "polling";
type Headers = Record<string, string>;

const { url } = useServer({ gmKey: KEY, publicUrls: [PUBLIC_URL], devPhotos: "nao-usada" });
const opened: Client[] = [];
afterEach(() => {
  for (const socket of opened.splice(0)) socket.disconnect();
});

/** Conecta com os cabeçalhos dados e devolve o papel, ou "recusado" se o servidor não aceitar. */
function roleWith(headers: Headers, transport: Transport = "websocket", gmKey?: string): Promise<Role | "recusado"> {
  const socket: Client = connect(url(), { transports: [transport], forceNew: true, reconnection: false, extraHeaders: headers });
  opened.push(socket);
  return new Promise((resolve, reject) => {
    socket.once("connect_error", () => resolve("recusado"));
    socket.once("connect", () => {
      socket
        .timeout(2000)
        .emitWithAck("session:probe", { gmKey })
        .then((answer) => resolve(answer.role), reject);
    });
  });
}

/** Página aberta em `address` (ex.: `localhost:5173`): o navegador manda o mesmo endereço em `Host` e `Origin`. */
const pageAt = (address: string, protocol = "http"): Headers => ({ host: address, origin: `${protocol}://${address}` });

/** Pedido HTTP cru: o `fetch` não deixa escolher o `Host`. */
function send(path: string, headers: IncomingHttpHeaders, method = "GET", body = ""): Promise<{ status?: number; text: string }> {
  return new Promise((resolve, reject) => {
    const outgoing = request(`${url()}${path}`, { method, headers }, (response) => {
      let text = "";
      response.on("data", (chunk) => (text += chunk));
      response.on("end", () => resolve({ status: response.statusCode, text }));
    });
    outgoing.on("error", reject);
    outgoing.end(body);
  });
}

describe("origem da conexão", () => {
  for (const transport of ["websocket", "polling"] as const) {
    it(`${transport}: página de outro site é recusada`, async () => {
      assert.equal(await roleWith({ origin: "https://outro.example" }, transport), "recusado");
    });

    it(`${transport}: a própria página é aceita`, async () => {
      assert.equal(await roleWith({ origin: url() }, transport), "gm");
    });

    it(`${transport}: sem Origin (programa que não é navegador) é aceito`, async () => {
      assert.equal(await roleWith({}, transport), "gm");
    });
  }

  it("outra porta desta máquina, origem nula e origem malformada são recusadas", async () => {
    assert.equal(await roleWith({ origin: "http://localhost:1" }), "recusado");
    assert.equal(await roleWith({ origin: "null" }), "recusado");
    assert.equal(await roleWith({ origin: "qualquer coisa" }), "recusado");
  });

  it("a conferência vale para todo pedido, não só para o primeiro", async () => {
    const opening = await send("/socket.io/?EIO=4&transport=polling", {});
    assert.equal(opening.status, 200);
    const { sid } = JSON.parse(opening.text.slice(1)) as { sid: string };
    const path = `/socket.io/?EIO=4&transport=polling&sid=${sid}`;
    assert.equal((await send(path, { origin: "https://outro.example" }, "POST", "40")).status, 400);
    assert.equal((await send(path, { origin: url() }, "POST", "40")).status, 200);
  });

  it("dev: a página do Vite (5173) chega pelo proxy com o endereço dela", async () => {
    assert.equal(await roleWith({ ...pageAt("localhost:5173"), "x-forwarded-for": "127.0.0.1" }), "gm");
    assert.equal(await roleWith({ ...pageAt("192.168.0.10:5173"), "x-forwarded-for": "192.168.0.20" }), "player");
  });

  it("jogador pela rede, VPN ou túnel é aceito", async () => {
    for (const address of ["192.168.0.10:3000", "100.64.0.5:3000", "meu-pc.tail.example:3000"]) {
      assert.equal(await roleWith({ ...pageAt(address), "x-forwarded-for": "100.64.0.9" }), "player", address);
    }
    assert.equal(await roleWith({ ...pageAt("abc.tunel.example", "https"), "x-forwarded-for": "203.0.113.7" }), "player");
  });

  it("proxy reverso que troca o Host: vale o X-Forwarded-Host ou o PUBLIC_URLS", async () => {
    const behindProxy = { host: "localhost:3000", "x-forwarded-for": "203.0.113.7" };
    assert.equal(await roleWith({ ...behindProxy, origin: "https://rpg.example", "x-forwarded-host": "rpg.example" }), "player");
    assert.equal(await roleWith({ ...behindProxy, origin: PUBLIC_URL }), "player");
    assert.equal(await roleWith({ ...behindProxy, origin: "https://rpg.example" }), "recusado");
  });
});

describe("mestre por localhost só com endereço desta máquina", () => {
  it("localhost e IP de loopback dão o papel de mestre", async () => {
    for (const address of ["localhost:3000", "127.0.0.1:3000", "[::1]:3000"]) assert.equal(await roleWith(pageAt(address)), "gm", address);
  });

  it("outro nome que aponta para esta máquina entra como jogador", async () => {
    for (const address of ["outro.example:3000", "127.outro.example:3000", "localhost.outro.example:3000"]) {
      assert.equal(await roleWith(pageAt(address)), "player", address);
      assert.equal(await roleWith({ host: address }), "player", `${address} sem Origin`);
    }
  });

  it("proxy nesta máquina que não diz o IP de quem chegou não faz de todos mestres", async () => {
    assert.equal(await roleWith({ host: "localhost:3000", origin: PUBLIC_URL }), "player");
  });

  it("a chave de mestre continua valendo em qualquer endereço da mesa", async () => {
    assert.equal(await roleWith(pageAt("outro.example:3000"), "websocket", KEY), "gm");
  });

  it("as rotas de desenvolvimento também exigem um endereço desta máquina", async () => {
    assert.equal((await send("/__dev/conexoes", { host: "localhost:5173" })).status, 200);
    assert.equal((await send("/__dev/conexoes", { host: "outro.example:3999" })).status, 403);
    const photo = await send("/__dev/foto", { host: "outro.example:3999", "content-type": "application/json" }, "POST", "{}");
    assert.equal(photo.status, 403);
  });
});
