import type { Server } from "node:http";

/** Escuta numa porta só; ocupada, rejeita. */
export function listenOnce(server: Server, port: number, host?: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const onError = (err: Error) => {
      server.off("listening", onListening);
      reject(err);
    };
    const onListening = () => {
      server.off("error", onError);
      resolve();
    };
    server.once("error", onError);
    server.once("listening", onListening);
    // Sem host explícito o Node escuta em IPv4 e IPv6 (localhost pode resolver para ::1).
    server.listen(port, host);
  });
}

/** A porta em que o servidor está escutando. */
export function portOf(server: Server): number {
  const address = server.address();
  if (address === null || typeof address === "string") throw new Error("O servidor não está escutando numa porta.");
  return address.port;
}

/**
 * Escuta na porta pedida; se estiver ocupada, tenta as seguintes.
 * No Windows, portas reservadas pelo sistema dão EACCES: também pula.
 */
export async function listenWithFallback(server: Server, start: number, attempts = 20): Promise<number> {
  for (let i = 0; ; i++) {
    try {
      await listenOnce(server, start === 0 ? 0 : start + i);
      return portOf(server);
    } catch (err) {
      const code = (err as NodeJS.ErrnoException).code;
      if ((code !== "EADDRINUSE" && code !== "EACCES") || i >= attempts - 1 || start === 0) throw err;
    }
  }
}
