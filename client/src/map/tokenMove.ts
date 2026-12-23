import { bridgeAt, floorAt, TERRAIN_FINE, terrainAt, type SceneContent, type TerrainId } from "@rpg/shared";

/**
 * Pegar, arrastar e largar o token (B-29, docs/design/tokens-movimento.md), com o desenho aprovado na página de teste
 * (docs/design/token-mover-fx.js). Unidades do mapa; `r` é o raio do token.
 *
 * - Pegar: `lift` vai de 0 a 1; o token cresce até 9% e ganha uma sombra macia embaixo dele, um pouco para baixo e à
 *   direita (a direção da sombra de quem voa, `drawGroundShadow`). A sombra vai junto no arraste, solta.
 * - Largar: o token desce na casa e, no toque, o chão reage (poeira, areia, grama, água; nada no piso) com um quique.
 * Só desenho: nada disso vai para o servidor (ADR-06). Com *Reduzir efeitos*, nada acontece.
 */

/** Direção da sombra no chão (a luz das sombras do cenário vem do alto à esquerda). */
const SHADOW_DIR = { x: 0.53, y: 0.85 };
/** Quanto leva para subir ao pegar e para descer ao largar (s). */
export const LIFT_TIME = 0.09;
export const DROP_TIME = 0.12;
/** Duração do quique depois do toque (s). */
export const BOUNCE_TIME = 0.35;
const MAX_PARTICLES = 160;

/** Tamanho do token: cresce até 9% no alto; ao pousar, amassa e volta por `sinceLanding` s (negativo: sem quique). */
export function tokenScale(lift: number, sinceLanding: number): number {
  let bounce = 0;
  if (sinceLanding >= 0 && sinceLanding < BOUNCE_TIME) bounce = -0.055 * Math.exp(-sinceLanding * 11) * Math.cos(sinceLanding * 30);
  return 1 + 0.09 * lift + bounce;
}

export const easeInQuad = (k: number) => k * k;
const easeInOutCubic = (k: number) => (k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2);

/** Quanto dura o deslize que os outros veem (s), pela distância em casas: perto é rápido, longe não demora. */
export function slideDuration(cells: number): number {
  return Math.min(0.52, Math.max(0.22, 0.16 + cells * 0.045));
}

/**
 * O deslize de quem não arrastou, `t` s depois de começar: o token sobe (até 0,75), vai da casa antiga à nova e
 * desce no fim. Posições em pixels do mapa.
 */
export function slideAt(from: { x: number; y: number }, to: { x: number; y: number }, t: number, duration: number) {
  const k = Math.min(1, t / duration);
  const moved = easeInOutCubic(k);
  const up = Math.min(1, t / LIFT_TIME);
  const down = 1 - easeInQuad(Math.max(0, (t - (duration - 0.11)) / 0.11));
  return { x: from.x + (to.x - from.x) * moved, y: from.y + (to.y - from.y) * moved, lift: 0.75 * up * Math.max(0, down), done: k >= 1 };
}

interface ShadowSprite {
  canvas: HTMLCanvasElement;
  /** Meia largura da imagem, em pixels do mapa (o centro do token fica no meio). */
  half: number;
}
const shadowSprites = new Map<string, ShadowSprite>();
/**
 * A sombra de quem foi pego: o contorno do próprio token (redondo, quadrado, chefe), desfocado. Feita uma vez por
 * contorno e raio (o desfoque do canvas pesa; por quadro, só um `drawImage`). Desenha o contorno fora da imagem e
 * deixa só a sombra cair dentro, que é o desfoque que funciona em todo navegador.
 */
function shadowSprite(key: string, r: number, outline: () => Path2D): ShadowSprite {
  const cacheKey = `${key} ${r.toFixed(2)}`;
  const cached = shadowSprites.get(cacheKey);
  if (cached) return cached;
  const blur = r * 0.45;
  const half = r * 1.5 + blur * 2;
  // 2x: o mapa aproxima, e a sombra fica do tamanho do token na tela
  const density = 2;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = Math.ceil(half * 2 * density);
  const spriteCtx = canvas.getContext("2d");
  if (spriteCtx) {
    const away = canvas.width * 2;
    spriteCtx.shadowColor = "rgb(10 6 14 / 0.92)";
    spriteCtx.shadowBlur = blur * density;
    spriteCtx.shadowOffsetX = away;
    spriteCtx.setTransform(density, 0, 0, density, half * density - away, half * density);
    spriteCtx.fill(outline());
  }
  const sprite = { canvas, half };
  shadowSprites.set(cacheKey, sprite);
  return sprite;
}

/**
 * Sombra de quem foi pego, com `ctx` no centro do token (desenhar antes dele). Com `lift` 0, nada. `outline` é o
 * contorno do token no raio `r` e `key` o identifica (tipo e chefe), para guardar a imagem pronta.
 */
export function drawLiftShadow(ctx: CanvasRenderingContext2D, r: number, lift: number, key: string, outline: () => Path2D) {
  if (lift <= 0.01) return;
  const sprite = shadowSprite(key, r, outline);
  // Mais longe que na página de teste: embaixo do token ficam a barra de vida e a placa do nome, que a cobririam.
  const away = r * (0.15 + 0.7 * lift);
  // Quanto mais alto, maior e mais fraca (a luz espalha).
  const half = sprite.half * (1.18 + 0.1 * lift);
  ctx.save();
  ctx.globalAlpha = Math.min(1, lift * 3) * (0.9 - 0.08 * lift);
  ctx.drawImage(sprite.canvas, SHADOW_DIR.x * away - half, SHADOW_DIR.y * away - half, half * 2, half * 2);
  ctx.restore();
}

// --- Chão embaixo do token ---

/** O que o chão faz no pouso. */
type LandingGround = "grass" | "dirt" | "sand" | "snow" | "water";
interface DustLook {
  color: [number, number, number];
  amount: number;
  alpha: number;
  grains?: boolean;
  blades?: boolean;
}
const DUST: Record<Exclude<LandingGround, "water">, DustLook> = {
  grass: { color: [196, 186, 136], amount: 0.6, alpha: 0.24, blades: true },
  dirt: { color: [150, 124, 94], amount: 1, alpha: 0.3 },
  sand: { color: [250, 238, 208], amount: 1.15, alpha: 0.42, grains: true },
  // Neve: não estava na página de teste; poeira branca, como a da areia sem os grãos.
  snow: { color: [244, 248, 255], amount: 1, alpha: 0.4 },
};
/** Terreno pintado → chão do pouso. Pedra fica como piso (nada). */
const GROUND_OF: Partial<Record<TerrainId, LandingGround>> = {
  grass: "grass",
  grassDry: "grass",
  dirt: "dirt",
  dirtDark: "dirt",
  packedEarth: "dirt",
  sand: "sand",
  snow: "snow",
  water: "water",
  waterDark: "water",
  sea: "water",
};

/**
 * O chão no ponto (`x`, `y` em casas): ponte e piso por cima ganham (nada no pouso); senão, o terreno pintado mais
 * forte ali. Sem nada pintado, `null`.
 */
export function landingGroundAt(scene: Pick<SceneContent, "terrain" | "floors" | "bridges">, x: number, y: number): LandingGround | null {
  if (bridgeAt(scene.bridges, { x, y })) return null;
  if (scene.floors && floorAt(scene.floors, Math.round(x * TERRAIN_FINE), Math.round(y * TERRAIN_FINE)).material) return null;
  if (!scene.terrain) return null;
  let strongest: TerrainId | null = null;
  let strongestValue = 0;
  for (const [terrain, value] of Object.entries(terrainAt(scene.terrain, x, y)) as [TerrainId, number][]) {
    if (value > strongestValue) {
      strongest = terrain;
      strongestValue = value;
    }
  }
  return strongest ? (GROUND_OF[strongest] ?? null) : null;
}

// --- Partículas do pouso ---

type Rgb = [number, number, number];
interface ParticleBase {
  x: number;
  y: number;
  age: number;
  life: number;
  alpha: number;
  /** Espera antes de começar (s). */
  delay: number;
}
interface MovingParticle extends ParticleBase {
  vx: number;
  vy: number;
  drag: number;
}
type Particle =
  | (MovingParticle & { type: "puff"; startSize: number; endSize: number; color: Rgb })
  | (ParticleBase & { type: "ripple"; startRadius: number; endRadius: number })
  | (MovingParticle & { type: "drop"; vz: number; z: number; size: number })
  | (MovingParticle & { type: "grain"; size: number; color: Rgb })
  | (MovingParticle & { type: "blade"; size: number; angle: number; spin: number; color: Rgb });

/** As partículas vivas de todos os tokens (no mapa, em pixels do mapa), e quem desenha avisado quando chega uma. */
const particles: Particle[] = [];
const drawers = new Set<() => void>();
/** Quando as partículas avançaram pela última vez (ms; -1 = paradas). */
let lastStepAt = -1;

/**
 * O desenhista das partículas (`LandingDust`) se registra aqui para acordar quando houver pouso. Devolve o
 * cancelamento (um conjunto, não um só: ao trocar o mapa do celular pelo do computador, os dois se cruzam).
 */
export function onLandingParticles(wake: () => void): () => void {
  drawers.add(wake);
  return () => {
    drawers.delete(wake);
  };
}
export function hasLandingParticles(): boolean {
  return particles.length > 0;
}

function push(particle: Particle) {
  // Vinham paradas: o relógio recomeça (senão o primeiro passo pularia o tempo em que não houve poeira).
  if (particles.length === 0) lastStepAt = -1;
  if (particles.length >= MAX_PARTICLES) particles.shift();
  particles.push(particle);
}
const jitter = (amount: number) => (Math.random() - 0.5) * 2 * amount;

function grain(x: number, y: number, vx: number, vy: number, r: number) {
  push({ type: "grain", x, y, vx, vy, drag: 5, age: 0, delay: 0, life: 0.45 + Math.random() * 0.25, size: r * 0.035, alpha: 0.85, color: [140, 110, 70] });
}
function blade(x: number, y: number, vx: number, vy: number, r: number) {
  const color: Rgb = Math.random() < 0.5 ? [92, 120, 52] : [128, 140, 66];
  push({
    type: "blade",
    x,
    y,
    vx,
    vy,
    drag: 4,
    age: 0,
    delay: 0,
    life: 0.55,
    size: r * 0.12,
    angle: Math.random() * Math.PI,
    spin: jitter(9),
    alpha: 0.9,
    color,
  });
}

/** O toque no chão ao largar o token de raio `r` com centro em `x`, `y` (pixels do mapa). */
export function emitLanding(ground: LandingGround | null, x: number, y: number, r: number) {
  if (!ground) return;
  if (ground === "water") {
    push({ type: "ripple", x, y, age: 0, delay: 0, life: 0.9, startRadius: r * 0.85, endRadius: r * 2.2, alpha: 0.8 });
    push({ type: "ripple", x, y, age: 0, delay: 0.12, life: 0.9, startRadius: r * 0.75, endRadius: r * 1.7, alpha: 0.6 });
    for (let i = 0; i < 12; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = r * (0.8 + Math.random() * 1.2);
      push({
        type: "drop",
        x: x + Math.cos(angle) * r * 0.95,
        y: y + Math.sin(angle) * r * 0.95,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed * 0.8,
        drag: 1.5,
        vz: r * (2.4 + Math.random() * 1.2),
        z: 0,
        age: 0,
        delay: 0,
        life: 0.6,
        size: r * 0.06,
        alpha: 0.9,
      });
    }
  } else {
    const look = DUST[ground];
    const count = Math.round(12 * Math.max(0.5, look.amount));
    for (let i = 0; i < count; i++) {
      // Anel que nasce na borda do token (embaixo dele não apareceria) e se abre.
      const angle = (i / count) * Math.PI * 2 + jitter(0.2);
      const dirX = Math.cos(angle);
      const dirY = Math.sin(angle);
      push({
        type: "puff",
        x: x + dirX * r,
        y: y + dirY * r,
        vx: dirX * r * (2.6 + Math.random() * 0.8),
        vy: dirY * r * (2.6 + Math.random() * 0.8),
        drag: 3.5,
        age: 0,
        delay: 0,
        life: 0.65 + Math.random() * 0.25,
        startSize: r * 0.3,
        endSize: r * 0.7,
        alpha: look.alpha * 1.6,
        color: look.color,
      });
      if (look.grains) grain(x + dirX * r * 0.8, y + dirY * r * 0.8, dirX * r * 2.2, dirY * r * 2.2, r);
      if (look.blades && i % 2 === 0) blade(x + dirX * r * 0.8, y + dirY * r * 0.8, dirX * r * 1.6, dirY * r * 1.6, r);
    }
  }
  for (const wake of drawers) wake();
}

/**
 * Avança até o instante `now` (ms, o relógio da animação) e tira as que acabaram. Pelo relógio, e não por quadro:
 * dois desenhistas no mesmo quadro não fazem a poeira andar em dobro.
 */
export function stepLandingParticles(now: number) {
  const dt = lastStepAt < 0 ? 1 / 60 : Math.min(0.05, (now - lastStepAt) / 1000);
  lastStepAt = now;
  if (dt <= 0) return;
  let alive = 0;
  for (const particle of particles) {
    if (particle.delay > 0) {
      particle.delay -= dt;
      particles[alive++] = particle;
      continue;
    }
    particle.age += dt;
    if (particle.age >= particle.life) continue;
    if (particle.type !== "ripple") {
      const slow = Math.exp(-particle.drag * dt);
      particle.vx *= slow;
      particle.vy *= slow;
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
    }
    if (particle.type === "drop") {
      particle.vz -= 360 * particle.size * dt;
      particle.z = Math.max(0, particle.z + particle.vz * dt);
    }
    if (particle.type === "blade") particle.angle += particle.spin * dt;
    particles[alive++] = particle;
  }
  particles.length = alive;
}

const easeOutCubic = (k: number) => 1 - (1 - k) ** 3;
const spriteCache = new Map<string, HTMLCanvasElement>();
/** Mancha redonda e macia de uma cor (a poeira), feita uma vez por cor. */
function puffSprite(color: Rgb): HTMLCanvasElement {
  const key = color.join(" ");
  const cached = spriteCache.get(key);
  if (cached) return cached;
  const sprite = document.createElement("canvas");
  sprite.width = sprite.height = 64;
  const spriteCtx = sprite.getContext("2d");
  if (spriteCtx) {
    const gradient = spriteCtx.createRadialGradient(32, 32, 0, 32, 32, 32);
    gradient.addColorStop(0, `rgb(${key} / 1)`);
    gradient.addColorStop(0.45, `rgb(${key} / 0.7)`);
    gradient.addColorStop(1, `rgb(${key} / 0)`);
    spriteCtx.fillStyle = gradient;
    spriteCtx.fillRect(0, 0, 64, 64);
  }
  spriteCache.set(key, sprite);
  return sprite;
}

/** Desenha as partículas (no mapa, embaixo dos tokens). */
export function drawLandingParticles(ctx: CanvasRenderingContext2D) {
  ctx.save();
  for (const particle of particles) {
    if (particle.delay > 0) continue;
    const k = particle.age / particle.life;
    const fade = (1 - k) ** 1.5;
    if (particle.type === "puff") {
      const size = particle.startSize + (particle.endSize - particle.startSize) * easeOutCubic(k);
      ctx.globalAlpha = particle.alpha * fade * Math.min(1, k * 8);
      ctx.drawImage(puffSprite(particle.color), particle.x - size, particle.y - size, size * 2, size * 2);
    } else if (particle.type === "ripple") {
      const radius = particle.startRadius + (particle.endRadius - particle.startRadius) * easeOutCubic(k);
      ctx.globalAlpha = particle.alpha * fade;
      ctx.strokeStyle = "rgb(225 240 250)";
      ctx.lineWidth = particle.startRadius * 0.12 * (1 - k * 0.6);
      ctx.beginPath();
      ctx.ellipse(particle.x, particle.y, radius, radius * 0.92, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else if (particle.type === "drop") {
      ctx.globalAlpha = particle.alpha * fade;
      ctx.fillStyle = "rgb(20 40 60 / 0.35)";
      ctx.beginPath();
      ctx.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgb(235 246 255)";
      ctx.beginPath();
      ctx.arc(particle.x, particle.y - particle.z, particle.size, 0, Math.PI * 2);
      ctx.fill();
    } else if (particle.type === "grain") {
      ctx.globalAlpha = particle.alpha * fade;
      ctx.fillStyle = `rgb(${particle.color.join(" ")})`;
      ctx.fillRect(particle.x - particle.size / 2, particle.y - particle.size / 2, particle.size, particle.size);
    } else {
      ctx.globalAlpha = particle.alpha * fade;
      ctx.strokeStyle = `rgb(${particle.color.join(" ")})`;
      ctx.lineWidth = particle.size * 0.28;
      ctx.lineCap = "round";
      const halfX = Math.cos(particle.angle) * particle.size * 0.5;
      const halfY = Math.sin(particle.angle) * particle.size * 0.5;
      ctx.beginPath();
      ctx.moveTo(particle.x - halfX, particle.y - halfY);
      ctx.lineTo(particle.x + halfX, particle.y + halfY);
      ctx.stroke();
    }
  }
  ctx.restore();
}
