import { create } from "zustand";
import { openGmPanel } from "./gmMode";

/** Pedido para abrir o *Pedir rolagem*: o painel *Dados* pode ainda não estar na tela (outra aba, barra recolhida). */
export const useAskRoll = create<{ asked: boolean }>(() => ({ asked: false }));

/** *Pedir rolagem* pela busca (B-106): leva aos dados com o pedido já aberto. */
export function askRoll() {
  useAskRoll.setState({ asked: true });
  openGmPanel("dice");
}
