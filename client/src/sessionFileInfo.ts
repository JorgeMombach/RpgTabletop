import type { SceneContent, StoreyContent } from "@rpg/shared";

/** Efeitos e imagem da cena aberta num arquivo de sessão. Até a 2.25 ficavam na cena; desde a 2.26, nos andares (B-88). */
export function openSceneInfo(battle: Partial<SceneContent & StoreyContent> | undefined): { effects: number; hasImage: boolean } {
  const storeys: Partial<StoreyContent>[] = Array.isArray(battle?.storeys) ? battle.storeys : battle ? [battle] : [];
  return {
    effects: storeys.reduce((sum, { effects }) => sum + (Array.isArray(effects) ? effects.length : 0), 0),
    hasImage: storeys.some(({ map }) => !!map?.image),
  };
}
