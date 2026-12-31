import { create } from "zustand";
import { openGmPanel } from "./gmMode";

/** Pedido para abrir o cadastro de personagem do mestre: o painel *Aliados* pode ainda não estar na tela (outra aba, gaveta fechada). */
export const useNewAlly = create<{ asked: boolean }>(() => ({ asked: false }));

/** *Ou crie você um personagem* (B-71): leva ao painel *Aliados* com o cadastro já aberto. */
export function askNewAlly() {
  useNewAlly.setState({ asked: true });
  openGmPanel("allies");
}
