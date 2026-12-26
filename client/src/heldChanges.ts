/**
 * Mudanças que esperam o próximo estado do servidor (B-84). O chão da cena (imagem, terreno, relevo e piso) chega em
 * mensagens próprias, antes do estado, que é quem traz a névoa: aplicado na hora, o chão da cena nova aparecia com a
 * névoa da antiga por alguns quadros (ou mais, em conexão lenta). Guardado aqui, entra junto com o estado.
 */
export function createHeldChanges<App extends object>() {
  type Change = (app: App) => Partial<App>;
  let held: Change[] = [];
  return {
    hold: (change: Change) => {
      held.push(change);
    },
    waiting: () => held.length > 0,
    /** Junta o que esperava, na ordem em que chegou, e esvazia a fila. */
    release: (app: App): Partial<App> => {
      const changes = held;
      held = [];
      return changes.reduce<Partial<App>>((merged, change) => ({ ...merged, ...change({ ...app, ...merged }) }), {});
    },
  };
}
