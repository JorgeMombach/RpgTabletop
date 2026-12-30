// Mede os alvos de clique da tela atual (WCAG 2.2, critério 2.5.8): menores que 24 × 24 px e sem espaço livre em volta.
// Quem coordena cola este arquivo inteiro no javascript_tool, com a tela a medir aberta. Só lê a página.
// O mapa é um desenho só (canvas): tokens e objetos dele não entram.
(() => {
  const MIN_SIZE = 24;
  const SELECTOR = "button, a[href], input, select, textarea, summary, [role=button], [role=tab], [role=menuitem], [role=switch], [role=checkbox], [role=radio], [role=option], [role=slider]";

  // Caixas de marcar e rádios costumam ficar escondidos: quem recebe o clique é o rótulo.
  const clickableOf = (element) => (element.matches("input[type=radio], input[type=checkbox]") && element.labels?.[0]) || element;

  const isReachable = (element, box) => {
    if (box.width < 1 || box.height < 1) return false;
    const centerX = box.left + box.width / 2;
    const centerY = box.top + box.height / 2;
    if (centerX < 0 || centerY < 0 || centerX >= innerWidth || centerY >= innerHeight) return false;
    const topElement = document.elementFromPoint(centerX, centerY);
    return topElement !== null && (element.contains(topElement) || topElement.contains(element));
  };

  const nameOf = (element) =>
    (element.getAttribute("aria-label") || element.innerText || element.getAttribute("title") || element.getAttribute("placeholder") || element.tagName).trim().replace(/\s+/g, " ").slice(0, 60);

  const targets = [...new Set([...document.querySelectorAll(SELECTOR)].filter((element) => !element.disabled).map(clickableOf))]
    .map((element) => ({ element, box: element.getBoundingClientRect() }))
    .filter(({ element, box }) => isReachable(element, box));

  const isSmall = ({ box }) => box.width < MIN_SIZE || box.height < MIN_SIZE;
  const centerOf = ({ box }) => ({ x: box.left + box.width / 2, y: box.top + box.height / 2 });

  // Um círculo de 24 px no centro do alvo pequeno não pode encostar em outro alvo, nem no círculo de outro pequeno.
  const isCrowdedBy = (small, other) => {
    if (small.element.contains(other.element) || other.element.contains(small.element)) return false;
    const center = centerOf(small);
    const gapX = Math.max(other.box.left - center.x, 0, center.x - other.box.right);
    const gapY = Math.max(other.box.top - center.y, 0, center.y - other.box.bottom);
    if (Math.hypot(gapX, gapY) < MIN_SIZE / 2) return true;
    if (!isSmall(other)) return false;
    const otherCenter = centerOf(other);
    return Math.hypot(otherCenter.x - center.x, otherCenter.y - center.y) < MIN_SIZE;
  };

  const small = targets.filter(isSmall).map((target) => {
    const crowdedBy = targets.find((other) => other !== target && isCrowdedBy(target, other));
    return {
      nome: nameOf(target.element),
      tamanho: `${Math.round(target.box.width)} × ${Math.round(target.box.height)}`,
      posicao: `${Math.round(target.box.left)}, ${Math.round(target.box.top)}`,
      coladoEm: crowdedBy ? nameOf(crowdedBy.element) : null,
    };
  });

  return {
    tela: `${innerWidth} × ${innerHeight}`,
    alvos: targets.length,
    pequenos: small.length,
    reprovados: small.filter((target) => target.coladoEm !== null),
    pequenosComEspaco: small.filter((target) => target.coladoEm === null),
  };
})();
