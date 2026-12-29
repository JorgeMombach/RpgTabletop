// Sem tela, para o teste (B-98).
/** A tecla segue adiante mesmo que alguém no caminho a pare; `stopImmediatePropagation` continua valendo. */
export function letThrough(event: Event) {
  event.stopPropagation = () => undefined;
}
