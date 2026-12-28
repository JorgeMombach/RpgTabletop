import { useEffect, useRef, useState } from "react";

/** Quanto esperar sem tecla antes de mandar o que foi escrito ao servidor. */
const TYPING_PAUSE_MS = 800;

/** O servidor apara os espaços: isso não é uma mudança, e quem escreve não perde o espaço que acabou de dar. */
const sameText = (first: string, second: string) => first.replace(/\s+/g, " ").trim() === second.replace(/\s+/g, " ").trim();

/**
 * Campos de texto que se salvam sozinhos (cartões do mapa): manda o que mudou depois de uma pausa, ao sair do campo e
 * ao fechar. `session` marca tudo o que se escreve com o cartão aberto uma vez: é um passo só do Desfazer.
 */
export function useTypedTexts<Texts extends Record<string, string>>(arrived: Texts, sendChanges: (changes: Partial<Texts>, session: string) => void) {
  const [written, setWritten] = useState(arrived);
  const unsent = useRef<Partial<Texts>>({});
  const timer = useRef(0);
  const [session] = useState(() => `texts-${Date.now()}`);

  const send = () => {
    window.clearTimeout(timer.current);
    if (Object.keys(unsent.current).length === 0) return;
    const changes = unsent.current;
    unsent.current = {};
    sendChanges(changes, session);
  };
  const sendLatest = useRef(send);
  sendLatest.current = send;
  useEffect(() => () => sendLatest.current(), []);
  // Mudou por fora (Desfazer, outro mestre): vale o que chegou, menos no campo que ainda não foi enviado.
  const arrivedKey = JSON.stringify(arrived);
  useEffect(() => {
    setWritten((before) => {
      const next = { ...before };
      for (const field in arrived) if (unsent.current[field] === undefined && !sameText(before[field], arrived[field])) next[field] = arrived[field];
      return next;
    });
  }, [arrivedKey]);

  const write = (changes: Partial<Texts>) => {
    setWritten((before) => ({ ...before, ...changes }));
    unsent.current = { ...unsent.current, ...changes };
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => sendLatest.current(), TYPING_PAUSE_MS);
  };
  const forget = () => {
    unsent.current = {};
  };
  return { written, write, send, forget };
}
