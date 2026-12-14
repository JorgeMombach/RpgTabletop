// Efeitos de pegar, arrastar e largar o token (B-29), em Canvas 2D: o mesmo desenho que vai para o app
// (client/src/map/tokenMove.ts), para passar sem reescrever. Tudo em unidades do mapa; `r` é o raio do token.
//
// - Pegar: `lift` vai de 0 a 1; o token cresce um pouco e ganha uma sombra macia no chão, embaixo dele, um pouco
//   para baixo e à direita (a mesma direção da sombra de quem voa, `drawGroundShadow`).
// - Arrastar: a sombra vai junto, solta (não encaixa no grid). Sem rastro e sem marca de casa: o dono achou
//   ruído (rastro) e a marca pulava entre casas com o token no canto e o contorno claro destoava (2026-12-14).
// - Largar: o token desce até a casa e, no toque, o chão reage (anel de poeira na terra, areia com grãos, pouca
//   poeira e fiapos na grama, ondas e gotas na água, nada no piso), com um quique curto.
// Partículas: sprites prontos (gradiente desenhado uma vez), sem `filter: blur`; no máximo MAX_PARTICLES vivas.
window.TokenMoverFx = (() => {
  const MAX_PARTICLES = 160;
  /** Direção da sombra no chão (a luz das sombras do cenário vem do alto à esquerda). */
  const SHADOW_DIR = { x: 0.53, y: 0.85 };

  /** Pouso de cada chão. `null`: nada. */
  const GROUND_FX = {
    grama: { kind: "dust", color: [196, 186, 136], amount: 0.6, alpha: 0.24, blades: true },
    terra: { kind: "dust", color: [150, 124, 94], amount: 1, alpha: 0.3 },
    areia: { kind: "dust", color: [250, 238, 208], amount: 1.15, alpha: 0.42, grains: true },
    agua: { kind: "water" },
    piso: null,
  };

  // --- Sprites (feitos uma vez por cor) ---
  const spriteCache = new Map();
  /** Mancha redonda e macia (gradiente) de uma cor: a poeira e a sombra. */
  function softSprite(rgb) {
    const key = rgb.join(" ");
    let sprite = spriteCache.get(key);
    if (sprite) return sprite;
    sprite = document.createElement("canvas");
    sprite.width = sprite.height = 64;
    const spriteCtx = sprite.getContext("2d");
    const gradient = spriteCtx.createRadialGradient(32, 32, 0, 32, 32, 32);
    gradient.addColorStop(0, `rgb(${key} / 1)`);
    gradient.addColorStop(0.45, `rgb(${key} / 0.7)`);
    gradient.addColorStop(1, `rgb(${key} / 0)`);
    spriteCtx.fillStyle = gradient;
    spriteCtx.fillRect(0, 0, 64, 64);
    spriteCache.set(key, sprite);
    return sprite;
  }

  let shadowCanvas = null;
  /** A sombra de quem foi pego: miolo cheio e borda macia (a mancha da poeira é macia demais e some sob o token). */
  function shadowSprite() {
    if (shadowCanvas) return shadowCanvas;
    shadowCanvas = document.createElement("canvas");
    shadowCanvas.width = shadowCanvas.height = 96;
    const spriteCtx = shadowCanvas.getContext("2d");
    const gradient = spriteCtx.createRadialGradient(48, 48, 0, 48, 48, 48);
    gradient.addColorStop(0, "rgb(10 6 14 / 1)");
    gradient.addColorStop(0.62, "rgb(10 6 14 / 0.85)");
    gradient.addColorStop(1, "rgb(10 6 14 / 0)");
    spriteCtx.fillStyle = gradient;
    spriteCtx.fillRect(0, 0, 96, 96);
    return shadowCanvas;
  }

  // --- Pegar e largar ---
  const easeOutCubic = (k) => 1 - (1 - k) ** 3;
  const easeInQuad = (k) => k * k;
  const easeInOutCubic = (k) => (k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2);

  /** Tamanho do token: cresce até 9% no alto; ao pousar, um quique curto (amassa e volta) por `sinceLanding` s. */
  function tokenScale(lift, sinceLanding) {
    let bounce = 0;
    if (sinceLanding >= 0 && sinceLanding < 0.35) bounce = -0.055 * Math.exp(-sinceLanding * 11) * Math.cos(sinceLanding * 30);
    return 1 + 0.09 * lift + bounce;
  }

  /**
   * Sombra de quem foi pego (desenhada antes do token, com `ctx` no centro dele): com `lift` 0 fica escondida
   * embaixo da sombrinha da arte; subindo, sai um pouco de baixo dele e cresce, sem se descolar (fica "por baixo").
   */
  function drawLiftShadow(ctx, r, lift) {
    if (lift <= 0.01) return;
    const away = r * (0.12 + 0.38 * lift);
    const size = r * (2.5 + 0.3 * lift);
    ctx.save();
    ctx.globalAlpha = Math.min(1, lift * 3) * (0.62 - 0.08 * lift);
    ctx.drawImage(shadowSprite(), SHADOW_DIR.x * away - size / 2, SHADOW_DIR.y * away - size / 2, size, size);
    ctx.restore();
  }

  // --- Partículas ---
  /** Uma partícula: posição, velocidade (unidades/s), idade e vida (s), e o que desenhar. */
  function push(list, particle) {
    if (list.length >= MAX_PARTICLES) list.shift();
    list.push({ age: 0, ...particle });
  }
  const jitter = (amount) => (Math.random() - 0.5) * 2 * amount;

  function grain(list, x, y, vx, vy, r, color) {
    push(list, { type: "grain", x, y, vx, vy, drag: 5, life: 0.45 + Math.random() * 0.25, size: r * 0.035, alpha: 0.85, color });
  }
  function blade(list, x, y, vx, vy, r) {
    const green = Math.random() < 0.5 ? [92, 120, 52] : [128, 140, 66];
    push(list, { type: "blade", x, y, vx, vy, drag: 4, life: 0.55, size: r * 0.12, angle: Math.random() * Math.PI, spin: jitter(9), alpha: 0.9, color: green });
  }
  /** Gotas que pulam e caem (sobem em `z`, a sombra delas fica no chão). */
  function dropletBurst(list, x, y, r, count, power, start = 0) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = r * (0.8 + Math.random() * 1.2) * power;
      push(list, { type: "drop", x: x + Math.cos(angle) * start, y: y + Math.sin(angle) * start, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed * 0.8, drag: 1.5, vz: r * (2.4 + Math.random() * 1.2) * power, z: 0, life: 0.6, size: r * 0.06, alpha: 0.9 });
    }
  }

  /** O toque no chão ao largar: anel de poeira, ou ondas e gotas na água. Nada no piso. */
  function emitLanding(list, ground, x, y, r) {
    const fx = GROUND_FX[ground];
    if (!fx) return;
    if (fx.kind === "water") {
      push(list, { type: "ripple", x, y, life: 0.9, r0: r * 0.85, r1: r * 2.2, alpha: 0.8 });
      push(list, { type: "ripple", x, y, life: 0.9, delay: 0.12, r0: r * 0.75, r1: r * 1.7, alpha: 0.6 });
      dropletBurst(list, x, y, r, 12, 1, r * 0.95);
      return;
    }
    const count = Math.round(12 * Math.max(0.5, fx.amount));
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + jitter(0.2);
      const dirX = Math.cos(angle);
      const dirY = Math.sin(angle);
      push(list, {
        type: "puff",
        x: x + dirX * r * 1.0,
        y: y + dirY * r * 1.0,
        vx: dirX * r * (2.6 + Math.random() * 0.8),
        vy: dirY * r * (2.6 + Math.random() * 0.8),
        drag: 3.5,
        life: 0.65 + Math.random() * 0.25,
        s0: r * 0.3,
        s1: r * 0.7,
        alpha: fx.alpha * 1.6,
        color: fx.color,
      });
      if (fx.grains) grain(list, x + dirX * r * 0.8, y + dirY * r * 0.8, dirX * r * 2.2, dirY * r * 2.2, r, [140, 110, 70]);
      if (fx.blades && i % 2 === 0) blade(list, x + dirX * r * 0.8, y + dirY * r * 0.8, dirX * r * 1.6, dirY * r * 1.6, r);
    }
  }

  /** Avança `dt` segundos e tira as que acabaram. */
  function stepParticles(list, dt) {
    let alive = 0;
    for (const particle of list) {
      if (particle.delay > 0) {
        particle.delay -= dt;
        list[alive++] = particle;
        continue;
      }
      particle.age += dt;
      if (particle.age >= particle.life) continue;
      if (particle.vx !== undefined) {
        const slow = Math.exp(-particle.drag * dt);
        particle.vx *= slow;
        particle.vy *= slow;
        particle.x += particle.vx * dt;
        particle.y += particle.vy * dt;
      }
      if (particle.type === "drop") {
        particle.vz -= 9 * particle.size * 40 * dt;
        particle.z = Math.max(0, particle.z + particle.vz * dt);
      }
      if (particle.type === "blade") particle.angle += particle.spin * dt;
      list[alive++] = particle;
    }
    list.length = alive;
  }

  /** Desenha as partículas (embaixo do token). */
  function drawParticles(ctx, list) {
    ctx.save();
    for (const particle of list) {
      if (particle.delay > 0) continue;
      const k = particle.age / particle.life;
      const fade = (1 - k) ** 1.5;
      if (particle.type === "puff") {
        const size = particle.s0 + (particle.s1 - particle.s0) * easeOutCubic(k);
        ctx.globalAlpha = particle.alpha * fade * Math.min(1, k * 8);
        ctx.drawImage(softSprite(particle.color), particle.x - size, particle.y - size, size * 2, size * 2);
      } else if (particle.type === "ripple") {
        const radius = particle.r0 + (particle.r1 - particle.r0) * easeOutCubic(k);
        ctx.globalAlpha = particle.alpha * fade;
        ctx.strokeStyle = "rgb(225 240 250)";
        ctx.lineWidth = particle.r0 * 0.12 * (1 - k * 0.6);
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
      } else if (particle.type === "blade") {
        ctx.globalAlpha = particle.alpha * fade;
        ctx.strokeStyle = `rgb(${particle.color.join(" ")})`;
        ctx.lineWidth = particle.size * 0.28;
        ctx.lineCap = "round";
        const dx = Math.cos(particle.angle) * particle.size * 0.5;
        const dy = Math.sin(particle.angle) * particle.size * 0.5;
        ctx.beginPath();
        ctx.moveTo(particle.x - dx, particle.y - dy);
        ctx.lineTo(particle.x + dx, particle.y + dy);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  /**
   * Para quem não arrastou: o token desliza da casa antiga para a nova, já no alto (sem rastro), e pousa igual. Duração pela
   * distância (em casas). Devolve posição, `lift` e se acabou, para o tempo `t` (s) desde o começo.
   */
  function slideDuration(cells) {
    return Math.min(0.52, Math.max(0.22, 0.16 + cells * 0.045));
  }
  function slideAt(from, to, t, duration) {
    const k = Math.min(1, t / duration);
    const moved = easeInOutCubic(k);
    const up = Math.min(1, t / 0.09);
    const down = 1 - easeInQuad(Math.max(0, (t - (duration - 0.11)) / 0.11));
    return { x: from.x + (to.x - from.x) * moved, y: from.y + (to.y - from.y) * moved, lift: 0.75 * up * Math.max(0, down), done: k >= 1 };
  }

  /** Ao largar: o token vai do ponto solto até o centro da casa e desce (0.12 s). */
  const DROP_TIME = 0.12;
  function dropAt(from, to, fromLift, t) {
    const k = Math.min(1, t / DROP_TIME);
    const moved = easeOutCubic(k);
    return { x: from.x + (to.x - from.x) * moved, y: from.y + (to.y - from.y) * moved, lift: fromLift * (1 - easeInQuad(k)), done: k >= 1 };
  }

  return { GROUND_FX, tokenScale, drawLiftShadow, emitLanding, stepParticles, drawParticles, slideDuration, slideAt, dropAt, DROP_TIME };
})();
