import { randomBytes } from "node:crypto";
import type { Scene } from "@rpg/shared";
import type { Store } from "../store";
import { sameKey } from "../net";
import { sceneArea } from "./ground";
import { drawPlan } from "./plan";
import { contentOf } from "./scenes";

/**
 * A prévia que o mestre vê no programa de IA dele (B-69, "A prévia fica na conversa"): uma pequena página que o programa
 * desenha na conversa (MCP Apps) ou, onde isso não existe, um link que abre no navegador e se atualiza sozinho.
 */

/** Caminho do link; o que vem depois é o código da cena. */
export const PREVIEW_PATH = "/previa/";
/** A página da conversa (MCP Apps): o endereço que a ferramenta cita e o tipo que o protocolo pede. */
export const PREVIEW_APP = { uri: "ui://jamals-tabletop/previa.html", mimeType: "text/html;profile=mcp-app" } as const;
const POLL_MS = 1500;

export interface PreviewReply {
  status: number;
  headers: Record<string, string>;
  body: string | Buffer;
}

interface SceneLink {
  code: string;
  /** Sobe a cada mudança da cena e a cada foto nova: é o que a página do link acompanha. */
  version: number;
  /** A última foto da cena inteira; `revision` é a da mesa quando ela foi tirada. */
  photo?: { jpeg: Buffer; revision: number };
}

/** Os links de prévia. Vivem enquanto o MCP está ligado com a mesma chave: trocar a chave corta também os links. */
export class Previews {
  private readonly links = new WeakMap<Scene, SceneLink>();

  private linkOf(scene: Scene): SceneLink {
    let link = this.links.get(scene);
    if (!link) this.links.set(scene, (link = { code: randomBytes(16).toString("base64url"), version: 0 }));
    return link;
  }

  /** O caminho da prévia de uma cena da IA, com o código sorteado. */
  pathOf(scene: Scene): string {
    return PREVIEW_PATH + this.linkOf(scene).code;
  }

  /** A IA mudou a cena: quem está com o link aberto vê a nova. */
  changed(scene: Scene) {
    const link = this.linkOf(scene);
    link.version++;
    link.photo = undefined;
  }

  versionOf(scene: Scene): number {
    return this.linkOf(scene).version;
  }

  /** Guarda a foto para o link, se a cena não mudou enquanto ela era tirada. */
  keepPhoto(scene: Scene, version: number, jpeg: Buffer, revision: number) {
    const link = this.linkOf(scene);
    if (link.version !== version) return;
    link.photo = { jpeg, revision };
    link.version++;
  }

  /** A foto ainda vale? Cena aberta na mesa o mestre pode ter mudado à mão, e disso a IA não é avisada. */
  private photoOf(store: Store, scene: Scene): Buffer | null {
    const { photo } = this.linkOf(scene);
    return photo && (scene.stored || photo.revision === store.revision) ? photo.jpeg : null;
  }

  /** Só o desenho de uma cena da IA, e só com o código dela. */
  answer(store: Store, path: string): PreviewReply {
    const [code, part] = path.slice(PREVIEW_PATH.length).split("/");
    const scene = store.game.scenes.find((candidate) => candidate.ai && sameKey(code, this.links.get(candidate)?.code ?? ""));
    if (!scene) return page(404, gonePage());
    if (part === undefined) return page(200, linkPage(scene.name, code));
    if (part === "versao") return { status: 200, headers: headers("text/plain; charset=utf-8"), body: String(this.linkOf(scene).version) };
    if (part !== "imagem") return page(404, gonePage());
    const photo = this.photoOf(store, scene);
    if (photo) return { status: 200, headers: headers("image/jpeg"), body: photo };
    const content = contentOf(store, scene);
    return { status: 200, headers: headers("image/png"), body: drawPlan(content, sceneArea(content)).png };
  }
}

function headers(type: string): Record<string, string> {
  return {
    "content-type": type,
    "cache-control": "no-store",
    "x-content-type-options": "nosniff",
    "referrer-policy": "no-referrer",
    "cross-origin-resource-policy": "same-origin",
  };
}

function page(status: number, body: string): PreviewReply {
  const policy = "default-src 'none'; img-src 'self'; connect-src 'self'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; frame-ancestors 'none'";
  return { status, headers: { ...headers("text/html; charset=utf-8"), "content-security-policy": policy }, body };
}

const escapeHtml = (raw: string) => raw.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);

const PAGE_STYLE =
  "body{margin:0;min-height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;background:#141218;color:#ece4d4;font:16px system-ui,sans-serif}img{max-width:100vw;max-height:calc(100vh - 56px)}h1{font-size:16px;font-weight:600;margin:0}";

function linkPage(name: string, code: string): string {
  const title = escapeHtml(name);
  return `<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${title}</title><style>${PAGE_STYLE}</style>
<h1>${title}</h1><img alt="${title}" src="${PREVIEW_PATH}${code}/imagem">
<script>
const image = document.querySelector("img");
let shown = null;
setInterval(async () => {
  const answer = await fetch("${PREVIEW_PATH}${code}/versao").catch(() => null);
  if (!answer || !answer.ok) return;
  const version = await answer.text();
  if (shown !== null && shown !== version) image.src = "${PREVIEW_PATH}${code}/imagem?" + version;
  shown = version;
}, ${POLL_MS});
</script></html>`;
}

function gonePage(): string {
  return `<!doctype html><html lang="pt-BR"><meta charset="utf-8"><title>Prévia</title><style>${PAGE_STYLE}</style><h1>Esta prévia não existe mais. Peça o link de novo na conversa com a sua IA.</h1></html>`;
}

/**
 * A página da conversa. Fala com o programa de IA por `postMessage` (MCP Apps, revisão 2026-01-26), sem biblioteca:
 * apresenta-se, recebe o resultado da ferramenta e mostra a imagem que já veio nele.
 */
export function previewAppPage(version: string): string {
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Prévia da cena</title>
<style>html,body{margin:0;overflow:hidden;background:transparent;font:14px system-ui,sans-serif;color:#6b6355}img{display:block;width:100%;height:auto;border-radius:6px}p{margin:0;padding:8px}.dark{color:#cfc6b4}</style></head>
<body><img hidden alt="Prévia da cena"><p hidden>Este programa não mostrou a imagem aqui. Peça à IA o link da prévia.</p>
<script>
const send = (message) => parent.postMessage(Object.assign({ jsonrpc: "2.0" }, message), "*");
const image = document.querySelector("img");
const missing = document.querySelector("p");
const dress = (context) => { if (context && context.theme) document.documentElement.className = context.theme; };
const show = (result) => {
  const parts = (result && result.content) || [];
  const drawing = parts.find((part) => part.type === "image");
  if (drawing) image.src = "data:" + drawing.mimeType + ";base64," + drawing.data;
  image.hidden = !drawing;
  missing.hidden = !!drawing || !!(result && result.isError);
};
addEventListener("message", (event) => {
  const message = event.data;
  if (event.source !== parent || !message || message.jsonrpc !== "2.0") return;
  if (message.id === 1 && message.result) {
    dress(message.result.hostContext);
    send({ method: "ui/notifications/initialized", params: {} });
  } else if (message.method === "ui/notifications/tool-result") show(message.params);
  else if (message.method === "ui/notifications/host-context-changed") dress(message.params);
  else if (message.id !== undefined && (message.method === "ping" || message.method === "ui/resource-teardown")) send({ id: message.id, result: {} });
});
new ResizeObserver(() => {
  const box = document.body.getBoundingClientRect();
  send({ method: "ui/notifications/size-changed", params: { width: Math.ceil(box.width), height: Math.ceil(box.height) } });
}).observe(document.body);
send({ id: 1, method: "ui/initialize", params: { protocolVersion: "2026-01-26", appInfo: { name: "jamals-tabletop", version: ${JSON.stringify(version)} }, appCapabilities: {} } });
</script></body></html>`;
}
