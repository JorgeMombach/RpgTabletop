import { useLayoutEffect, useRef } from "react";

/** Metade do maior aviso do rodapé (440 px, do Mantine) e a folga até a lista. */
const HALF_TOAST = 220 + 12;

/**
 * Diz ao mapa a altura do seletor de andares (`--storeys-h`, styles.css): os cartões e avisos ao lado abrem espaço. E, em
 * `--toast-shift`, quanto o aviso do rodapé vai para a esquerda para não tapar a lista: sumindo na hora do clique, o
 * clique caía no botão de baixo e criava um andar. O mapa aberto põe o aviso por conta própria, com o tamanho da lista
 * (`--picker-w` e `--picker-h`, open.css).
 */
export function usePickerHeight() {
  const rootRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const [root, area] = [rootRef.current, rootRef.current?.parentElement];
    if (!root || !area) return;
    const page = document.documentElement;
    const measure = () => {
      area.style.setProperty("--storeys-h", `${root.offsetHeight + 8}px`);
      page.style.setProperty("--picker-w", `${root.offsetWidth + 12}px`);
      page.style.setProperty("--picker-h", `${root.offsetHeight + 8}px`);
      const middle = window.innerWidth / 2;
      const overlap = middle + HALF_TOAST - root.getBoundingClientRect().left;
      page.style.setProperty("--toast-shift", `${Math.max(0, Math.min(overlap, middle - HALF_TOAST))}px`);
    };
    const observer = new ResizeObserver(measure);
    observer.observe(root);
    observer.observe(area);
    return () => {
      observer.disconnect();
      area.style.removeProperty("--storeys-h");
      for (const name of ["--toast-shift", "--picker-w", "--picker-h"]) page.style.removeProperty(name);
    };
  }, []);
  return rootRef;
}
