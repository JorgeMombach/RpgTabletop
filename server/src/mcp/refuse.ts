import { ActionError } from "../validate";

/**
 * Recusa de uma ferramenta do MCP. É lida só pela IA do mestre, nunca pela tela do app: por isso não passa pelo `fail`,
 * cujas mensagens têm tradução obrigatória.
 */
export function refuse(message: string): never {
  throw new ActionError(message);
}
