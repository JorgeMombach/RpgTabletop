import type Konva from "konva";

/**
 * Corpo de cada token no mapa (o grupo que treme no dano), para o efeito de ataque (B-30) fazer o token avançar,
 * tremer ou desviar sem passar pelo React. O Token registra ao montar e tira ao desmontar.
 */
const bodies = new Map<string, Konva.Group>();

export function registerPoseBody(id: string, body: Konva.Group): () => void {
  bodies.set(id, body);
  return () => {
    if (bodies.get(id) === body) bodies.delete(id);
  };
}

export function poseBody(id: string): Konva.Group | undefined {
  return bodies.get(id);
}
