import { create } from "zustand";
import { NO_FOLLOWERS } from "./groupDrag";

/**
 * Token sendo arrastado e quanto já andou (pixels do mapa): o que segue o token (efeito fixo, aura) anda
 * junto durante o arraste, não só quando ele é solto. Store à parte para só quem segue redesenhar.
 */
export const useTokenDrag = create<{ id: string | null; dx: number; dy: number; followers: readonly string[] }>(() => ({
  id: null,
  dx: 0,
  dy: 0,
  followers: NO_FOLLOWERS,
}));

/** `id` é o token na mão ou um dos que vão com ele (B-86). */
export function isDragged(drag: { id: string | null; followers: readonly string[] }, id: string): boolean {
  return drag.id === id || (drag.followers.length > 0 && drag.followers.includes(id));
}

/** Deslocamento do arraste para quem segue `id` (zero se não for ele). */
export function useDragOffset(id: string | undefined): { dx: number; dy: number } {
  const dx = useTokenDrag((s) => (id && isDragged(s, id) ? s.dx : 0));
  const dy = useTokenDrag((s) => (id && isDragged(s, id) ? s.dy : 0));
  return { dx, dy };
}

/**
 * Efeito sendo arrastado pela alça (B-60) e quanto já andou (pixels do mapa): o desenho anda junto sem refazer a forma;
 * o servidor só recebe a origem nova ao soltar.
 */
export const useEffectDrag = create<{ id: string | null; dx: number; dy: number }>(() => ({ id: null, dx: 0, dy: 0 }));

/** Deslocamento do efeito no arraste: o da alça, se é ele; senão, o do token que ele acompanha. */
export function useEffectOffset(effectId: string, followId: string | undefined): { dx: number; dy: number } {
  const follow = useDragOffset(followId);
  const dx = useEffectDrag((s) => (s.id === effectId ? s.dx : 0));
  const dy = useEffectDrag((s) => (s.id === effectId ? s.dy : 0));
  return { dx: dx + follow.dx, dy: dy + follow.dy };
}

export function endTokenDrag(id: string) {
  if (useTokenDrag.getState().id === id) useTokenDrag.setState({ id: null, dx: 0, dy: 0, followers: NO_FOLLOWERS });
}
