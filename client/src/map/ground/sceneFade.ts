import { blendSceneLight, SCENE_BLEND_SECONDS, SCENE_LIGHT, type SceneLight } from "./sceneLight";

/** Desenhos já na luz nova antes de descansar: o que é desenhado antes do mapa de luz usa a do quadro anterior. */
const LAST_FRAMES = 3;

/**
 * Troca suave da luz da cena: anda pelo relógio, mas só termina com a luz nova desenhada. Com a aba escondida nenhum quadro
 * é desenhado; terminar pelo tempo deixaria a tela na luz antiga até algo mexer no mapa.
 */
export class SceneFade {
  /** Luz do último desenho. */
  current: SceneLight = SCENE_LIGHT.day;
  private from: SceneLight = SCENE_LIGHT.day;
  private goal: SceneLight = SCENE_LIGHT.day;
  private start = -Infinity;
  private framesLeft = 0;

  constructor(private readonly clock: () => number = () => performance.now()) {}

  /** Já nesta luz, sem troca (a primeira da tela). */
  jump(goal: SceneLight) {
    this.current = goal;
    this.turn(goal, false);
  }

  /** Vai para outra luz, a partir da que está na tela (mesmo no meio de outra troca); sem `smooth`, no próximo desenho. */
  turn(goal: SceneLight, smooth: boolean) {
    this.from = this.current;
    this.goal = goal;
    this.start = smooth ? this.clock() : -Infinity;
    this.framesLeft = smooth ? LAST_FRAMES : 0;
  }

  /** A luz deste desenho. */
  step(): SceneLight {
    const progress = Math.min(1, (this.clock() - this.start) / 1000 / SCENE_BLEND_SECONDS);
    this.current = blendSceneLight(this.from, this.goal, progress);
    if (progress >= 1 && this.framesLeft > 0) this.framesLeft--;
    return this.current;
  }

  /** Ainda precisa de mais desenhos para chegar. */
  get settling(): boolean {
    return this.framesLeft > 0;
  }
}
