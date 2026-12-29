import { useLayoutEffect, useRef } from "react";

/** Diz ao mapa a altura do seletor de andares (`--storeys-h`, styles.css): os cartões e avisos ao lado abrem espaço. */
export function usePickerHeight() {
  const rootRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const [root, area] = [rootRef.current, rootRef.current?.parentElement];
    if (!root || !area) return;
    const measure = () => area.style.setProperty("--storeys-h", `${root.offsetHeight + 8}px`);
    const observer = new ResizeObserver(measure);
    observer.observe(root);
    return () => {
      observer.disconnect();
      area.style.removeProperty("--storeys-h");
    };
  }, []);
  return rootRef;
}
