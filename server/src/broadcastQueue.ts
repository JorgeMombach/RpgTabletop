/**
 * Junta os envios do estado de uma rajada num só (B-70). Várias ações que chegam juntas (16 curas aplicadas de uma
 * vez, vários jogadores no mesmo instante) mandavam um `state:full` cada; no client cada um custa de 10 a 90 ms de
 * React numa cena pesada. Agora a ação pede o envio para logo depois (`setImmediate`: depois das outras mensagens
 * que já chegaram) e a resposta dela espera esse envio, para o client continuar recebendo o estado antes da resposta.
 */
export interface BroadcastQueue {
  /** Pede um envio para logo depois; `reply` (a resposta da ação) sai depois dele, na ordem em que chegou. */
  soon(reply?: () => void): void;
  /** Resposta que não muda o estado (ação recusada): sai agora, ou na fila se há envio pedido (mantém a ordem). */
  reply(reply: () => void): void;
  /** Envia agora (e responde quem estava esperando), cancelando o envio pedido. */
  now(): void;
}

export function createBroadcastQueue(send: () => void): BroadcastQueue {
  let scheduled: NodeJS.Immediate | null = null;
  const replies: (() => void)[] = [];

  function now() {
    if (scheduled) {
      clearImmediate(scheduled);
      scheduled = null;
    }
    try {
      send();
    } finally {
      // As respostas que esperavam: o estado que acabou de sair já tem o que elas fizeram.
      for (const waiting of replies.splice(0)) waiting();
    }
  }

  function soon(reply?: () => void) {
    if (reply) replies.push(reply);
    if (!scheduled) scheduled = setImmediate(now);
  }

  function reply(answer: () => void) {
    if (scheduled) replies.push(answer);
    else answer();
  }

  return { soon, reply, now };
}
