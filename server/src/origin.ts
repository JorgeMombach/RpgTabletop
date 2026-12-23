import type { IncomingHttpHeaders } from "node:http";
import { isIPv4 } from "node:net";

// De onde veio a página que fala com o servidor. O navegador deixa qualquer site abrir um WebSocket para `localhost`,
// e a conexão chega como se fosse do mestre (ADR-09); quem diz de que site ela partiu é o cabeçalho `Origin`, que a
// página não consegue trocar.

function parseUrl(text: string): URL | null {
  try {
    return new URL(text);
  } catch {
    return null;
  }
}

/** Endereços pelos quais o pedido diz ter chegado: o `Host` e, atrás de proxy, o original em `X-Forwarded-Host`. */
function requestHosts(headers: IncomingHttpHeaders): string[] {
  const forwarded = headers["x-forwarded-host"];
  const original = typeof forwarded === "string" ? forwarded.split(",")[0].trim() : "";
  return [headers.host ?? "", original].filter(Boolean);
}

/**
 * A página é da própria mesa? Vale a origem igual ao endereço do pedido ou a um dos `PUBLIC_URLS`.
 * O protocolo não entra na comparação com o `Host`: atrás de proxy ou túnel a página é https e o servidor fala http.
 * Sem `Origin` aceita: não é página de outro site (programas, testes e o GET da própria página não mandam).
 */
export function isTableOrigin(headers: IncomingHttpHeaders, publicUrls: string[] = []): boolean {
  if (headers.origin === undefined) return true;
  const origin = parseUrl(headers.origin);
  if (!origin) return false;
  if (publicUrls.some((publicUrl) => parseUrl(publicUrl)?.origin === origin.origin)) return true;
  // o protocolo da origem na frente do Host tira a porta padrão dos dois lados (`mesa.example:443` = `mesa.example`)
  return requestHosts(headers).some((host) => parseUrl(`${origin.protocol}//${host}`)?.host === origin.host);
}

function isLocalName(url: URL | null): boolean {
  if (!url) return false;
  const { hostname } = url;
  return hostname === "localhost" || hostname === "[::1]" || (isIPv4(hostname) && hostname.startsWith("127."));
}

/**
 * A mesa foi aberta por um endereço desta máquina (`localhost`, `127.x.x.x`, `::1`)? Conexão de loopback não basta: um
 * site pode apontar o próprio domínio para `127.0.0.1`, e aí `Origin` e `Host` são iguais, mas com o nome dele.
 */
export function usesLocalAddress(headers: IncomingHttpHeaders): boolean {
  const hosts = requestHosts(headers);
  if (!hosts.length || !hosts.every((host) => isLocalName(parseUrl(`http://${host}`)))) return false;
  return headers.origin === undefined || isLocalName(parseUrl(headers.origin));
}
