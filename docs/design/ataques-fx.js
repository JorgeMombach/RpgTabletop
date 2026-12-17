// Efeitos de ataque de um token no outro (B-30), em Canvas 2D: o mesmo desenho que vai para o app, para passar sem
// reescrever. Tudo em unidades do mapa; `r` é o raio do token. Desenho em docs/design/ataques.md.
//
// - Ataque: sai do atacante até o alvo (golpe, projétil, feixe ou toque) e termina num impacto neutro, que não diz se
//   acertou (`attack`).
// - Resultado marcado no log: acertou (o alvo treme e o elemento estoura nele) ou errou (o alvo desvia e o golpe
//   passa raspando) (`outcome`).
// - Dano: o impacto do elemento no alvo, maior (`damage`). Cura: luzinhas subindo, sem tremer.
// - Área: do conjurador até a área e um clarão na forma dela (`areaAttack`).
// - Reduzir efeitos: sem movimento, uma linha e um anel que somem (`reduced`).
// Partículas: sprites prontos (gradiente desenhado uma vez por cor), sem `filter: blur`; no máximo MAX_PARTICLES vivas.
// Nada roda quando a lista está vazia.
window.AttackFx = (() => {
  const MAX_PARTICLES = 700;

  /**
   * Os 13 tipos de dano do 5e mais cura. `core`: miolo (quase branco); `glow`: cor do brilho; `beam`: como o feixe de
   * magia viaja; `trail`: o que fica para trás; `impact`: o estouro no alvo; `dark`: desenha escurecendo, não brilhando.
   */
  const ELEMENTS = {
    corte: { label: "Corte", core: [240, 242, 248], glow: [170, 190, 225], physical: true, impact: "slash" },
    perfuracao: { label: "Perfuração", core: [236, 238, 244], glow: [180, 190, 210], physical: true, impact: "pierce" },
    impacto: { label: "Impacto", core: [245, 232, 210], glow: [215, 180, 130], physical: true, impact: "blunt" },
    fogo: { label: "Fogo", core: [255, 228, 140], glow: [255, 104, 24], beam: "orb", trail: "ember", impact: "fire" },
    frio: { label: "Frio", core: [235, 250, 255], glow: [110, 196, 255], beam: "orb", trail: "frost", impact: "ice" },
    relampago: { label: "Relâmpago", core: [246, 250, 255], glow: [110, 160, 255], beam: "bolt", impact: "spark" },
    acido: { label: "Ácido", core: [236, 255, 140], glow: [140, 215, 30], beam: "orb", trail: "drip", impact: "splash" },
    veneno: { label: "Veneno", core: [200, 245, 150], glow: [96, 176, 64], beam: "orb", trail: "cloud", impact: "cloud" },
    necrotico: { label: "Necrótico", core: [196, 255, 210], glow: [130, 60, 190], beam: "orb", trail: "shadow", impact: "shadow", dark: [18, 8, 26] },
    radiante: { label: "Radiante", core: [255, 252, 228], glow: [255, 206, 100], beam: "beam", impact: "rays" },
    forca: { label: "Força", core: [250, 226, 255], glow: [186, 84, 255], beam: "orb", trail: "glow", impact: "ring" },
    trovao: { label: "Trovão", core: [232, 240, 255], glow: [150, 172, 225], beam: "wave", trail: "dust", impact: "rings" },
    psiquico: { label: "Psíquico", core: [255, 220, 250], glow: [236, 86, 196], beam: "wave", trail: "glow", impact: "pulse" },
    cura: { label: "Cura", core: [236, 255, 222], glow: [110, 226, 130], beam: "orb", trail: "motes", impact: "heal" },
  };
  const FORMS = ["golpe", "projetil", "feixe", "toque"];

  /** Forma padrão quando a arma ou magia não diz: golpe ou projétil para arma, toque ou feixe para magia. */
  function autoForm(element, spell, adjacent) {
    if (spell && !ELEMENTS[element].physical) return adjacent ? "toque" : "feixe";
    return adjacent ? "golpe" : "projetil";
  }

  // --- Sprites (feitos uma vez por cor) ---
  const spriteCache = new Map();
  /** Mancha redonda e macia (gradiente) de uma cor: brilho, fumaça, poeira. */
  function softSprite(rgb) {
    const key = rgb.join(" ");
    let sprite = spriteCache.get(key);
    if (sprite) return sprite;
    sprite = document.createElement("canvas");
    sprite.width = sprite.height = 64;
    const spriteCtx = sprite.getContext("2d");
    const gradient = spriteCtx.createRadialGradient(32, 32, 0, 32, 32, 32);
    gradient.addColorStop(0, `rgb(${key} / 1)`);
    gradient.addColorStop(0.3, `rgb(${key} / 0.6)`);
    gradient.addColorStop(0.65, `rgb(${key} / 0.18)`);
    gradient.addColorStop(1, `rgb(${key} / 0)`);
    spriteCtx.fillStyle = gradient;
    spriteCtx.fillRect(0, 0, 64, 64);
    spriteCache.set(key, sprite);
    return sprite;
  }
  const rgb = (color, alpha = 1) => `rgb(${color[0]} ${color[1]} ${color[2]} / ${alpha})`;
  const mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k].map(Math.round);

  // --- Contas ---
  const easeOutCubic = (k) => 1 - (1 - k) ** 3;
  const easeInQuad = (k) => k * k;
  const jitter = (amount) => (Math.random() - 0.5) * 2 * amount;
  function direction(from, to) {
    const dx = to.x - from.x, dy = to.y - from.y;
    const length = Math.hypot(dx, dy) || 1;
    return { x: dx / length, y: dy / length, length };
  }
  /** Ponto na borda do token, do lado de onde vem o golpe. */
  const edgeOf = (target, dir, k = 0.55) => ({ x: target.x - dir.x * target.r * k, y: target.y - dir.y * target.r * k });

  function push(list, particle) {
    if (list.length >= MAX_PARTICLES) return;
    list.push({ age: 0, delay: 0, ...particle });
  }

  // --- Peças das partículas ---
  /** Mancha macia que cresce de `s0` a `s1`; `add`: brilha (soma luz); sem ele, cobre (fumaça, poeira). */
  function soft(list, at, color, s0, s1, life, extra = {}) {
    push(list, { type: "soft", x: at.x, y: at.y, color, s0, s1, life, alpha: 1, add: true, ...extra });
  }
  /** Risco rápido (faísca): anda e deixa rastro na direção do movimento. */
  function spark(list, at, angle, speed, color, size, life, extra = {}) {
    push(list, { type: "spark", x: at.x, y: at.y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, drag: 4, color, size, life, alpha: 1, ...extra });
  }
  function ring(list, at, color, r0, r1, width, life, extra = {}) {
    push(list, { type: "ring", x: at.x, y: at.y, color, r0, r1, width, life, alpha: 1, add: true, ...extra });
  }
  function shard(list, at, angle, speed, color, size, life, extra = {}) {
    push(list, { type: "shard", x: at.x, y: at.y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, drag: 5, color, size, life, alpha: 1, rot: Math.random() * 6.3, spin: jitter(12), ...extra });
  }
  /** Gota que pula e cai (sobe em `z`). */
  function drop(list, at, angle, speed, color, size, life, extra = {}) {
    push(list, { type: "drop", x: at.x, y: at.y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed * 0.8, drag: 1.6, z: 0, vz: speed * (0.7 + Math.random() * 0.6), gravity: speed * 6, color, size, life, alpha: 1, ...extra });
  }

  // --- Estouros ---
  /**
   * O estouro do elemento no alvo. `scale` 0,6 é o impacto neutro do ataque; 1 o acerto; mais que isso o dano (e o crítico).
   * `dir` é de onde veio (unidade); `{0,0}` estoura para todos os lados.
   */
  function burst(list, elementId, target, dir, scale, delay = 0) {
    const element = ELEMENTS[elementId];
    const r = target.r * 1.25;
    const at = edgeOf(target, dir, 0.35);
    const base = Math.atan2(dir.y, dir.x);
    const spread = dir.x === 0 && dir.y === 0 ? Math.PI : 1.1;
    const angle = () => base + jitter(spread);
    const d = { delay };
    const count = (n) => Math.max(2, Math.round(n * scale));
    // Um brilho de fundo em todos que brilham.
    if (!element.dark) soft(list, at, element.glow, r * 0.6 * scale, r * 1.9 * scale, 0.32, { ...d, alpha: 0.75 });
    switch (element.impact) {
      case "slash": {
        // Dois cortes cruzados em cima do alvo e faíscas de metal.
        for (const tilt of [-0.75, 0.6]) {
          push(list, { type: "slash", x: target.x, y: target.y, radius: r * 1.05 * Math.max(0.8, scale), from: base + Math.PI / 2 + tilt - 1.2, sweep: 2.4, width: r * 0.16 * scale, color: element.core, glow: element.glow, life: 0.3, alpha: 1, delay: delay + (tilt > 0 ? 0.07 : 0) });
        }
        for (let i = 0; i < count(9); i++) spark(list, at, angle(), r * (5 + Math.random() * 5), [255, 236, 190], r * 0.05, 0.28, d);
        break;
      }
      case "pierce": {
        push(list, { type: "thrust", x: at.x, y: at.y, dx: dir.x || 1, dy: dir.y, length: r * 1.8 * Math.max(0.8, scale), width: r * 0.12 * scale, color: element.core, glow: element.glow, life: 0.22, alpha: 1, delay });
        for (let i = 0; i < count(7); i++) spark(list, at, base + jitter(0.45), r * (6 + Math.random() * 4), [255, 236, 190], r * 0.045, 0.24, d);
        for (let i = 0; i < count(3); i++) soft(list, at, [150, 128, 100], r * 0.2, r * 0.6, 0.5, { ...d, add: false, alpha: 0.35, vx: Math.cos(angle()) * r * 1.5, vy: Math.sin(angle()) * r * 1.5, drag: 3 });
        break;
      }
      case "blunt": {
        ring(list, target, element.core, r * 0.7, r * 1.9 * scale, r * 0.16, 0.3, { ...d, alpha: 0.8 });
        for (let i = 0; i < count(8); i++) {
          const a = Math.random() * Math.PI * 2;
          soft(list, { x: target.x + Math.cos(a) * r * 0.8, y: target.y + Math.sin(a) * r * 0.8 }, [150, 126, 96], r * 0.25, r * 0.7, 0.6, { ...d, add: false, alpha: 0.4, vx: Math.cos(a) * r * 2.4, vy: Math.sin(a) * r * 2.4, drag: 4 });
        }
        for (let i = 0; i < count(5); i++) spark(list, at, angle(), r * 6, [255, 240, 210], r * 0.05, 0.2, d);
        break;
      }
      case "fire": {
        // Labaredas para todos os lados (mais para a frente do golpe), subindo enquanto somem.
        for (let i = 0; i < count(11); i++) {
          const a = i % 3 === 0 ? Math.random() * Math.PI * 2 : angle();
          soft(list, at, mix(element.glow, element.core, Math.random() * 0.6), r * 0.4, r * (0.9 + Math.random() * 0.6) * scale, 0.55 + Math.random() * 0.3, { ...d, vx: Math.cos(a) * r * 4.2 * scale, vy: Math.sin(a) * r * 4.2 * scale - r * 0.6, drag: 3.2, rise: r * 1.6 });
        }
        for (let i = 0; i < count(14); i++) spark(list, at, angle(), r * (3 + Math.random() * 5), [255, 190, 90], r * 0.045, 0.5 + Math.random() * 0.4, { ...d, drag: 2.2, rise: r * 2.4 });
        for (let i = 0; i < count(4); i++) soft(list, at, [52, 40, 36], r * 0.3, r * 1.1 * scale, 1, { ...d, delay: delay + 0.15, add: false, alpha: 0.4, vx: jitter(r * 0.8), vy: -r * 1.4, drag: 1 });
        break;
      }
      case "ice": {
        soft(list, at, element.core, r * 0.4, r * 1.2 * scale, 0.25, { ...d, alpha: 0.9 });
        ring(list, target, [210, 240, 255], r * 0.6, r * 1.6 * scale, r * 0.08, 0.5, { ...d, alpha: 0.7, add: false });
        for (let i = 0; i < count(12); i++) shard(list, at, angle(), r * (3 + Math.random() * 4), Math.random() < 0.5 ? [225, 245, 255] : [150, 210, 245], r * (0.1 + Math.random() * 0.08), 0.5, d);
        for (let i = 0; i < count(6); i++) soft(list, at, [220, 238, 250], r * 0.2, r * 0.6, 0.7, { ...d, add: false, alpha: 0.35, vx: Math.cos(angle()) * r * 1.5, vy: Math.sin(angle()) * r * 1.5, drag: 2.5 });
        break;
      }
      case "spark": {
        soft(list, at, element.core, r * 0.5, r * 1.4 * scale, 0.14, { ...d, alpha: 1 });
        for (let i = 0; i < count(3); i++) {
          const a = Math.random() * Math.PI * 2;
          const length = r * (1 + Math.random() * 0.8) * scale;
          push(list, { type: "bolt", ax: at.x, ay: at.y, bx: at.x + Math.cos(a) * length, by: at.y + Math.sin(a) * length, width: r * 0.05, color: element.core, glow: element.glow, life: 0.22, alpha: 1, seed: Math.random() * 1000, delay });
        }
        for (let i = 0; i < count(16); i++) spark(list, at, Math.random() * Math.PI * 2, r * (5 + Math.random() * 7), [210, 225, 255], r * 0.035, 0.3, d);
        break;
      }
      case "splash": {
        for (let i = 0; i < count(14); i++) drop(list, at, angle(), r * (1.6 + Math.random() * 2.2), Math.random() < 0.5 ? element.core : element.glow, r * 0.07, 0.6, d);
        for (let i = 0; i < count(5); i++) soft(list, { x: at.x + jitter(r * 0.6), y: at.y + jitter(r * 0.6) }, [170, 200, 120], r * 0.2, r * 0.7, 0.9, { ...d, delay: delay + 0.1 + Math.random() * 0.2, add: false, alpha: 0.3, vy: -r * 0.8, drag: 1 });
        break;
      }
      case "cloud": {
        for (let i = 0; i < count(10); i++) {
          const a = Math.random() * Math.PI * 2;
          soft(list, at, mix([74, 120, 52], element.core, Math.random() * 0.4), r * 0.4, r * (1 + Math.random() * 0.5) * scale, 1.1, { ...d, add: false, alpha: 0.42, vx: Math.cos(a) * r * 1.4, vy: Math.sin(a) * r * 1.4 - r * 0.3, drag: 2 });
        }
        for (let i = 0; i < count(6); i++) soft(list, { x: at.x + jitter(r), y: at.y + jitter(r) }, element.glow, r * 0.08, r * 0.2, 0.8, { ...d, alpha: 0.8, vy: -r * 0.9, drag: 0.5 });
        break;
      }
      case "shadow": {
        // Implode: sombra que vem de fora para dentro, com fiapos verdes subindo.
        for (let i = 0; i < count(10); i++) {
          const a = Math.random() * Math.PI * 2;
          const from = { x: target.x + Math.cos(a) * r * 1.8 * scale, y: target.y + Math.sin(a) * r * 1.8 * scale };
          soft(list, from, element.dark, r * 0.9, r * 0.3, 0.45, { ...d, add: false, alpha: 0.75, vx: -Math.cos(a) * r * 4, vy: -Math.sin(a) * r * 4, drag: 2 });
        }
        soft(list, target, element.glow, r * 2.2 * scale, r * 0.5, 0.5, { ...d, alpha: 1 });
        ring(list, target, element.glow, r * 2 * scale, r * 0.5, r * 0.14, 0.45, { ...d, alpha: 0.9 });
        // Fiapos que sobem depois (a vida saindo).
        for (let i = 0; i < count(9); i++) soft(list, { x: target.x + jitter(r * 0.7), y: target.y + jitter(r * 0.5) }, mix(element.core, element.glow, 0.4), r * 0.14, r * 0.3, 0.9, { ...d, delay: delay + 0.25 + Math.random() * 0.2, alpha: 0.85, vy: -r * 1.8, drag: 0.6 });
        break;
      }
      case "rays": {
        push(list, { type: "rays", x: at.x, y: at.y, count: 10, r0: r * 0.3, r1: r * 2 * scale, width: r * 0.12, color: element.core, glow: element.glow, life: 0.42, alpha: 1, rot: Math.random(), add: true, delay });
        ring(list, target, element.glow, r * 0.5, r * 1.7 * scale, r * 0.1, 0.4, d);
        for (let i = 0; i < count(8); i++) soft(list, { x: target.x + jitter(r), y: target.y + jitter(r) }, element.core, r * 0.08, r * 0.2, 0.7, { ...d, delay: delay + Math.random() * 0.2, alpha: 0.9, vy: -r * 1.2, drag: 0.6 });
        break;
      }
      case "ring": {
        ring(list, at, element.core, r * 0.3, r * 1.5 * scale, r * 0.12, 0.28, d);
        ring(list, at, element.glow, r * 0.3, r * 2.1 * scale, r * 0.22, 0.4, { ...d, delay: delay + 0.04, alpha: 0.7 });
        for (let i = 0; i < count(10); i++) spark(list, at, angle(), r * (4 + Math.random() * 5), element.glow, r * 0.05, 0.32, d);
        break;
      }
      case "rings": {
        for (let i = 0; i < 3; i++) ring(list, target, element.core, r * 0.6, r * (1.6 + i * 0.5) * scale, r * 0.12, 0.45, { ...d, delay: delay + i * 0.08, alpha: 0.8 - i * 0.18 });
        for (let i = 0; i < count(8); i++) {
          const a = Math.random() * Math.PI * 2;
          soft(list, { x: target.x + Math.cos(a) * r, y: target.y + Math.sin(a) * r }, [150, 136, 116], r * 0.3, r * 0.8, 0.6, { ...d, add: false, alpha: 0.35, vx: Math.cos(a) * r * 3, vy: Math.sin(a) * r * 3, drag: 4 });
        }
        break;
      }
      case "pulse": {
        // Ondas que entram na cabeça do alvo.
        for (let i = 0; i < 3; i++) ring(list, target, i === 1 ? element.core : element.glow, r * 2.2 * scale, r * 0.4, r * 0.09, 0.4, { ...d, delay: delay + i * 0.09, alpha: 0.85 });
        soft(list, target, element.glow, r * 0.5, r * 1.3 * scale, 0.5, { ...d, delay: delay + 0.2, alpha: 0.6 });
        break;
      }
      case "heal": {
        ring(list, target, element.glow, r * 0.6, r * 2, r * 0.14, 0.7, { ...d, alpha: 0.85 });
        soft(list, target, element.glow, r * 0.8, r * 2, 0.8, { ...d, alpha: 0.6 });
        for (let i = 0; i < count(16); i++) {
          const a = Math.random() * Math.PI * 2;
          const at2 = { x: target.x + Math.cos(a) * r * (0.3 + Math.random() * 0.8), y: target.y + Math.sin(a) * r * (0.3 + Math.random() * 0.6) };
          push(list, { type: "glint", x: at2.x, y: at2.y, vx: 0, vy: -r * (1 + Math.random() * 1.2), drag: 0.8, size: r * (0.22 + Math.random() * 0.16), color: i % 3 ? element.core : [255, 236, 160], glow: element.glow, life: 0.8 + Math.random() * 0.4, alpha: 1, delay: delay + Math.random() * 0.35 });
        }
        break;
      }
    }
  }

  // --- Poses (o token que ataca avança, o que leva treme ou desvia) ---
  function pose(list, id, kind, dir, amp, life, delay = 0) {
    if (id === undefined) return;
    push(list, { type: "pose", id, kind, dx: dir.x, dy: dir.y, amp, life, delay });
  }
  /** Deslocamento do token `id` agora (somando as poses vivas). */
  function poseOf(list, id) {
    let x = 0, y = 0;
    for (const particle of list) {
      if (particle.type !== "pose" || particle.id !== id || particle.delay > 0) continue;
      const k = particle.age / particle.life;
      let amount = 0;
      if (particle.kind === "lunge") amount = k < 0.35 ? easeOutCubic(k / 0.35) : 1 - easeInQuad((k - 0.35) / 0.65);
      else if (particle.kind === "shake") amount = Math.exp(-k * 5) * Math.sin(k * 42);
      else if (particle.kind === "dodge") amount = Math.sin(Math.PI * easeOutCubic(k));
      x += particle.dx * particle.amp * amount;
      y += particle.dy * particle.amp * amount;
    }
    return { x, y };
  }

  // --- Ataque ---
  /**
   * Ataque de `from` em `to` (`{x, y, r, id}`): a viagem e o impacto neutro. `see`: o que quem olha recebe (névoa):
   * sem o atacante, só o impacto; sem o alvo, só a saída. Devolve quando o golpe chega (s).
   */
  function attack(list, { form, element: elementId, from, to, crit = false, delay = 0, see = { from: true, to: true } }) {
    const element = ELEMENTS[elementId];
    const dir = direction(from, to);
    if (element.physical && form === "feixe") form = "projetil";
    let arrive = 0.16;
    if (!see.to) {
      // Só o atacante: o clarão da saída, sem direção.
      soft(list, from, element.glow, from.r * 0.4, from.r * 1.5, 0.3, { delay, alpha: 0.7 });
      return arrive;
    }
    if (!see.from) {
      burst(list, elementId, to, { x: 0, y: 0 }, crit ? 0.9 : 0.6, delay + 0.2);
      return 0.2;
    }
    if (form === "golpe" && elementId === "perfuracao") {
      // Estocada: avança mais e a ponta vai reta, da mão do atacante até atravessar o alvo.
      pose(list, from.id, "lunge", dir, Math.min(from.r * 0.9, dir.length * 0.35), 0.3, delay);
      arrive = 0.12;
      const start = { x: from.x + dir.x * from.r * 0.8, y: from.y + dir.y * from.r * 0.8 };
      const end = { x: to.x + dir.x * to.r * 0.4, y: to.y + dir.y * to.r * 0.4 };
      const length = Math.hypot(end.x - start.x, end.y - start.y);
      push(list, { type: "thrust", x: (start.x + end.x) / 2, y: (start.y + end.y) / 2, dx: dir.x, dy: dir.y, length, width: from.r * 0.2, color: element.core, glow: [200, 214, 240], life: 0.24, alpha: 1, delay: delay + 0.04 });
    } else if (form === "golpe" && elementId === "impacto") {
      // Pancada de cima para baixo: um risco largo descendo sobre o alvo; a onda no chão vem no impacto.
      pose(list, from.id, "lunge", dir, Math.min(from.r * 0.6, dir.length * 0.25), 0.34, delay);
      arrive = 0.15;
      push(list, { type: "thrust", x: to.x, y: to.y - to.r * 1.2, dx: 0, dy: 1, length: to.r * 2.2, width: to.r * 0.42, color: element.core, glow: element.glow, life: 0.2, alpha: 1, delay: delay + 0.04 });
    } else if (form === "golpe") {
      pose(list, from.id, "lunge", dir, Math.min(from.r * 0.7, dir.length * 0.3), 0.34, delay);
      arrive = 0.13;
      // O arco da arma na frente do atacante, varrendo por cima do alvo (arma encantada: na cor do elemento).
      const reach = Math.max(from.r * 1.6, dir.length - to.r * 0.2);
      const swing = Math.min(1.9, (to.r * 3.2) / reach);
      const side = Math.random() < 0.5 ? 1 : -1;
      push(list, {
        type: "slash",
        x: from.x,
        y: from.y,
        radius: reach,
        from: Math.atan2(dir.y, dir.x) - (swing / 2) * side,
        sweep: swing * side,
        width: from.r * 0.3,
        color: element.core,
        glow: element.physical ? [200, 214, 240] : element.glow,
        life: 0.26,
        alpha: 1,
        delay: delay + 0.03,
      });
    } else if (form === "projetil") {
      // Perfuração (e arma encantada): flecha. Corte: machadinha girando. Impacto: pedra de funda girando.
      const head = elementId === "corte" ? "axe" : elementId === "impacto" ? "stone" : "arrow";
      const speed = head === "arrow" ? 55 : head === "axe" ? 38 : 44;
      arrive = Math.min(0.8, 0.12 + dir.length / (from.r * speed));
      launch(list, { head, elementId, from, to, dir, duration: arrive, height: dir.length * (head === "arrow" ? 0.1 : 0.16), delay });
    } else if (form === "toque") {
      pose(list, from.id, "lunge", dir, from.r * 0.3, 0.3, delay);
      soft(list, edgeOf(from, { x: -dir.x, y: -dir.y }, 0.9), element.glow, from.r * 0.3, from.r * 1.1, 0.25, { delay, alpha: 0.9 });
      soft(list, edgeOf(from, { x: -dir.x, y: -dir.y }, 0.9), element.core, from.r * 0.1, from.r * 0.4, 0.2, { delay, alpha: 1 });
      arrive = 0.14;
    } else if (element.beam === "bolt") {
      push(list, { type: "bolt", ax: from.x + dir.x * from.r * 0.8, ay: from.y + dir.y * from.r * 0.8, bx: to.x - dir.x * to.r * 0.4, by: to.y - dir.y * to.r * 0.4, width: from.r * 0.09, color: element.core, glow: element.glow, life: 0.34, alpha: 1, seed: Math.random() * 1000, branches: 2, delay });
      soft(list, edgeOf(from, { x: -dir.x, y: -dir.y }, 0.8), element.core, from.r * 0.3, from.r * 0.9, 0.2, { delay, alpha: 0.9 });
      arrive = 0.04;
    } else if (element.beam === "beam") {
      push(list, { type: "beam", ax: from.x + dir.x * from.r * 0.8, ay: from.y + dir.y * from.r * 0.8, bx: to.x - dir.x * to.r * 0.4, by: to.y - dir.y * to.r * 0.4, width: from.r * 0.34, color: element.core, glow: element.glow, life: 0.46, alpha: 1, delay });
      for (let i = 0; i < 10; i++) {
        const k = Math.random();
        soft(list, { x: from.x + (to.x - from.x) * k + jitter(from.r * 0.2), y: from.y + (to.y - from.y) * k + jitter(from.r * 0.2) }, element.core, from.r * 0.06, from.r * 0.16, 0.6, { delay: delay + 0.05 + Math.random() * 0.15, alpha: 0.9, vy: -from.r * 0.7, drag: 0.5 });
      }
      arrive = 0.08;
    } else {
      // Orbe ou onda viajando.
      const wave = element.beam === "wave";
      arrive = Math.min(0.8, 0.14 + dir.length / (from.r * (wave ? 36 : 40)));
      launch(list, { head: wave ? "wave" : "orb", elementId, from, to, dir, duration: arrive, height: wave ? 0 : dir.length * 0.04, delay });
      soft(list, edgeOf(from, { x: -dir.x, y: -dir.y }, 0.8), element.glow, from.r * 0.3, from.r * 1.1, 0.25, { delay, alpha: 0.8 });
    }
    burst(list, elementId, to, dir, crit ? 0.9 : 0.6, delay + arrive);
    if (crit) critShine(list, to, delay + arrive + 0.05);
    return arrive;
  }

  /** 20 natural: estrela dourada que gira e some em cima do alvo. */
  function critShine(list, target, delay) {
    push(list, { type: "rays", x: target.x, y: target.y, count: 4, r0: target.r * 0.2, r1: target.r * 2.6, width: target.r * 0.1, color: [255, 250, 225], glow: [255, 200, 90], life: 0.6, alpha: 1, rot: 0.4, spinRays: 1.6, add: true, delay });
    ring(list, target, [255, 214, 120], target.r * 0.9, target.r * 2.2, target.r * 0.06, 0.55, { delay, alpha: 0.8 });
  }

  /** Projétil viajando (flecha, orbe ou onda), com rastro do elemento. */
  function launch(list, { head, elementId, from, to, dir, duration, height, delay }) {
    push(list, {
      type: "missile",
      head,
      element: elementId,
      ax: from.x + dir.x * from.r * 0.7,
      ay: from.y + dir.y * from.r * 0.7,
      bx: to.x - dir.x * to.r * 0.5,
      by: to.y - dir.y * to.r * 0.5,
      height,
      size: from.r,
      life: duration,
      emit: 0,
      alpha: 1,
      delay,
    });
  }
  function missileAt(particle, k) {
    const ease = particle.head === "orb" || particle.head === "wave" ? k ** 1.15 : k;
    return {
      x: particle.ax + (particle.bx - particle.ax) * ease,
      y: particle.ay + (particle.by - particle.ay) * ease - particle.height * Math.sin(Math.PI * ease),
    };
  }
  /** O rastro que a cabeça do projétil deixa a cada passo. */
  function trail(list, particle, at) {
    const element = ELEMENTS[particle.element];
    const r = particle.size;
    // Pela distância andada (não pelo tempo): o rastro fica contínuo mesmo com o projétil rápido.
    const last = particle.last ?? at;
    const moved = Math.hypot(at.x - last.x, at.y - last.y);
    particle.last = at;
    if (!element.trail) return;
    const spacing = r * 0.42;
    particle.emit += moved / spacing;
    const count = Math.floor(particle.emit);
    for (let i = 0; i < count; i++) {
      particle.emit -= 1;
      const k = count === 1 ? 1 : (i + 1) / count;
      const p = { x: last.x + (at.x - last.x) * k + jitter(r * 0.12), y: last.y + (at.y - last.y) * k + jitter(r * 0.12) };
      switch (element.trail) {
        case "ember":
          soft(list, p, mix(element.glow, element.core, Math.random() * 0.5), r * 0.8, r * 0.14, 0.36, { alpha: 0.85, vx: jitter(r * 0.6), vy: -r * 0.9, drag: 1 });
          if (Math.random() < 0.3) soft(list, p, [56, 44, 40], r * 0.15, r * 0.45, 0.6, { add: false, alpha: 0.3, vy: -r * 0.8, drag: 1 });
          if (Math.random() < 0.3) spark(list, p, Math.random() * 6.3, r * 1.5, [255, 190, 90], r * 0.035, 0.4, { rise: r * 1.5 });
          break;
        case "frost":
          soft(list, p, element.glow, r * 0.62, r * 0.08, 0.34, { alpha: 0.8 });
          if (Math.random() < 0.25) shard(list, p, Math.random() * 6.3, r * 0.8, [225, 245, 255], r * 0.07, 0.4);
          break;
        case "drip":
          soft(list, p, element.glow, r * 0.56, r * 0.06, 0.3, { alpha: 0.8 });
          if (Math.random() < 0.2) drop(list, p, Math.random() * 6.3, r * 0.8, element.core, r * 0.05, 0.45);
          break;
        case "cloud":
          soft(list, p, mix([74, 120, 52], element.core, Math.random() * 0.3), r * 0.3, r * 0.75, 0.6, { add: false, alpha: 0.3 });
          break;
        case "shadow":
          soft(list, p, element.dark, r * 0.5, r * 0.14, 0.45, { add: false, alpha: 0.5 });
          if (Math.random() < 0.4) soft(list, p, element.glow, r * 0.2, r * 0.05, 0.35, { alpha: 0.7 });
          break;
        case "glow":
          soft(list, p, element.glow, r * 0.66, r * 0.06, 0.32, { alpha: 0.8 });
          break;
        case "motes":
          soft(list, p, element.core, r * 0.12, r * 0.04, 0.5, { alpha: 0.9, vy: -r * 0.6, drag: 0.5 });
          break;
        case "dust": {
          // A onda empurra a poeira do chão para os lados.
          const side = Math.random() < 0.5 ? 1 : -1;
          const across = Math.atan2(particle.by - particle.ay, particle.bx - particle.ax) + side * (Math.PI / 2 + jitter(0.5));
          if (Math.random() < 0.5) soft(list, p, [150, 136, 116], r * 0.25, r * 0.7, 0.6, { add: false, alpha: 0.3, vx: Math.cos(across) * r * 3, vy: Math.sin(across) * r * 3, drag: 4 });
          break;
        }
      }
    }
  }

  // --- Resultado e dano ---
  /** Acertou: o alvo treme e o elemento estoura nele. Errou: o alvo desvia e o golpe passa raspando. */
  function outcome(list, { element: elementId, from, to, hit, delay = 0 }) {
    const element = ELEMENTS[elementId];
    const dir = from ? direction(from, to) : { x: 0, y: 0, length: 0 };
    if (hit) {
      pose(list, to.id, "shake", dir.x || dir.y ? dir : { x: 1, y: 0 }, to.r * 0.14, 0.4, delay);
      soft(list, to, element.physical ? [255, 120, 96] : element.glow, to.r * 0.8, to.r * 1.7, 0.26, { delay, alpha: 0.75 });
      burst(list, elementId, to, dir, 1, delay);
      return;
    }
    // Errou: desvio de lado e faíscas raspando, passando do alvo.
    const side = Math.random() < 0.5 ? 1 : -1;
    const across = { x: -dir.y * side, y: dir.x * side };
    pose(list, to.id, "dodge", across.x || across.y ? across : { x: 1, y: 0 }, to.r * 0.6, 0.45, delay);
    const graze = { x: to.x - across.x * to.r * 0.8, y: to.y - across.y * to.r * 0.8 };
    const base = Math.atan2(dir.y, dir.x);
    // O golpe passando ao lado, onde o alvo estava.
    push(list, { type: "thrust", x: graze.x + dir.x * to.r * 0.6, y: graze.y + dir.y * to.r * 0.6, dx: dir.x || 1, dy: dir.y, length: to.r * 3.4, width: to.r * 0.16, color: element.core, glow: element.physical ? [200, 214, 240] : element.glow, life: 0.3, alpha: 1, delay });
    for (let i = 0; i < 7; i++) spark(list, graze, base + jitter(0.25) - side * 0.25, to.r * (6 + Math.random() * 4), element.physical ? [255, 236, 190] : element.core, to.r * 0.04, 0.3, { delay });
    soft(list, { x: graze.x + dir.x * to.r * 0.6, y: graze.y + dir.y * to.r * 0.6 }, element.physical ? [220, 220, 220] : element.glow, to.r * 0.3, to.r * 0.7, 0.35, { delay, alpha: 0.5, vx: dir.x * to.r * 6, vy: dir.y * to.r * 6, drag: 4 });
  }

  /** Dano rolado: o elemento estoura grande no alvo (e o alvo treme, menos na cura). */
  function damage(list, { element: elementId, from, to, crit = false, delay = 0 }) {
    const element = ELEMENTS[elementId];
    const dir = from ? direction(from, to) : { x: 0, y: 0, length: 0 };
    if (element.impact !== "heal") {
      pose(list, to.id, "shake", dir.x || dir.y ? dir : { x: 1, y: 0 }, to.r * (crit ? 0.22 : 0.16), 0.45, delay);
      soft(list, to, element.physical ? [255, 120, 96] : element.glow, to.r * 0.8, to.r * 1.9, 0.3, { delay, alpha: 0.8 });
    }
    burst(list, elementId, to, dir, crit ? 1.7 : 1.25, delay);
    if (crit) critShine(list, to, delay + 0.04);
  }

  // --- Área ---
  /**
   * Ataque em área: `area` é `{kind: "circle", x, y, radius}`, `{kind: "cone", x, y, angle, length, half}` (sai do
   * conjurador) ou `{kind: "line", x, y, angle, length, width}`. O orbe viaja até o meio do círculo; cone e linha
   * saem do próprio conjurador. Depois, um clarão na forma da área e estouros espalhados nela.
   */
  function areaAttack(list, { element: elementId, from, area, cell, delay = 0 }) {
    const element = ELEMENTS[elementId];
    let start = delay;
    if (area.kind === "circle") {
      const center = { x: area.x, y: area.y, r: from.r };
      const dir = direction(from, center);
      const travel = Math.min(0.8, 0.16 + dir.length / (from.r * 34));
      launch(list, { head: "orb", elementId: element.physical ? "forca" : elementId, from, to: center, dir, duration: travel, height: dir.length * 0.08, delay });
      start = delay + travel;
    } else {
      soft(list, from, element.glow, from.r * 0.4, from.r * 1.4, 0.3, { delay, alpha: 0.8 });
    }
    if (area.kind === "line" && !element.physical) {
      // Linha: o raio (ou o feixe) corre a área inteira.
      const end = { x: area.x + Math.cos(area.angle) * area.length, y: area.y + Math.sin(area.angle) * area.length };
      if (element.beam === "bolt") push(list, { type: "bolt", ax: area.x, ay: area.y, bx: end.x, by: end.y, width: from.r * 0.11, color: element.core, glow: element.glow, life: 0.42, alpha: 1, seed: Math.random() * 1000, branches: 3, rough: 0.035, delay });
      else push(list, { type: "beam", ax: area.x, ay: area.y, bx: end.x, by: end.y, width: Math.min(area.width * 0.45, from.r * 0.6), color: element.core, glow: element.glow, life: 0.5, alpha: 1, delay });
    }
    push(list, { type: "area", area, color: element.glow, core: element.core, dark: element.dark, life: 0.75, alpha: 1, delay: start });
    // Pedaços leves espalhados (2 a 3 partículas cada), saindo do ponto de origem da área para fora.
    const pieces = Math.max(10, Math.min(48, Math.round(areaSize(area) / (cell * cell) * 1.2)));
    const size = area.kind === "circle" ? area.radius : area.length;
    for (let i = 0; i < pieces; i++) {
      const point = pointIn(area);
      const reach = Math.hypot(point.x - area.x, point.y - area.y);
      areaPiece(list, element, point, cell, start + (reach / size) * 0.3);
    }
    if (area.kind === "circle") ring(list, area, element.core, area.radius * 0.3, area.radius * 1.05, cell * 0.12, 0.45, { delay: start, alpha: 0.8 });
    return start;
  }
  /** Um pedaço do estouro da área: brilho que cresce e, conforme o elemento, uma labareda, um caco, uma gota ou uma faísca. */
  function areaPiece(list, element, at, cell, delay) {
    const r = cell * 0.4;
    const d = { delay };
    const a = Math.random() * Math.PI * 2;
    if (element.dark) {
      soft(list, at, element.dark, r * 0.6, r * 1.6, 0.7, { ...d, add: false, alpha: 0.55 });
      soft(list, at, element.glow, r * 0.3, r * 1, 0.5, { ...d, alpha: 0.7 });
      return;
    }
    if (element.physical) {
      soft(list, at, [150, 126, 96], r * 0.5, r * 1.4, 0.6, { ...d, add: false, alpha: 0.35, vx: Math.cos(a) * r, vy: Math.sin(a) * r, drag: 2 });
      spark(list, at, a, r * 5, [255, 236, 190], r * 0.08, 0.25, d);
      return;
    }
    soft(list, at, mix(element.glow, element.core, Math.random() * 0.4), r * 0.5, r * (1.3 + Math.random() * 0.5), 0.5 + Math.random() * 0.25, { ...d, alpha: 0.75, vy: element.impact === "fire" ? -r * 1.5 : 0, drag: 1 });
    switch (element.impact) {
      case "fire":
        spark(list, at, a, r * 2.5, [255, 190, 90], r * 0.07, 0.6, { ...d, rise: r * 2 });
        soft(list, at, [52, 40, 36], r * 0.4, r * 1.4, 0.9, { ...d, delay: delay + 0.2, add: false, alpha: 0.3, vy: -r * 1.2, drag: 1 });
        break;
      case "ice":
        shard(list, at, a, r * 3, [225, 245, 255], r * 0.22, 0.55, d);
        soft(list, at, [220, 238, 250], r * 0.4, r * 1.1, 0.8, { ...d, add: false, alpha: 0.3 });
        break;
      case "splash":
        drop(list, at, a, r * 2, element.core, r * 0.12, 0.6, d);
        break;
      case "cloud":
        soft(list, at, [74, 120, 52], r * 0.6, r * 1.6, 1, { ...d, add: false, alpha: 0.35 });
        break;
      case "heal":
        push(list, { type: "glint", x: at.x, y: at.y, vx: 0, vy: -r * 1.5, drag: 0.8, size: r * 0.3, color: element.core, glow: element.glow, life: 0.9, alpha: 1, delay });
        break;
      default:
        spark(list, at, a, r * 4, element.core, r * 0.06, 0.3, d);
    }
  }
  function areaSize(area) {
    if (area.kind === "circle") return Math.PI * area.radius ** 2;
    if (area.kind === "cone") return area.length ** 2 * Math.tan(area.half);
    return area.length * area.width;
  }
  function pointIn(area) {
    if (area.kind === "circle") {
      const a = Math.random() * Math.PI * 2, d = Math.sqrt(Math.random()) * area.radius * 0.9;
      return { x: area.x + Math.cos(a) * d, y: area.y + Math.sin(a) * d };
    }
    if (area.kind === "cone") {
      const d = Math.sqrt(0.08 + Math.random() * 0.92) * area.length * 0.95;
      const a = area.angle + jitter(area.half * 0.85);
      return { x: area.x + Math.cos(a) * d, y: area.y + Math.sin(a) * d };
    }
    const along = (0.05 + Math.random() * 0.95) * area.length, across = jitter(area.width * 0.4);
    return { x: area.x + Math.cos(area.angle) * along - Math.sin(area.angle) * across, y: area.y + Math.sin(area.angle) * along + Math.cos(area.angle) * across };
  }
  function areaPath(ctx, area) {
    ctx.beginPath();
    if (area.kind === "circle") ctx.arc(area.x, area.y, area.radius, 0, Math.PI * 2);
    else if (area.kind === "cone") {
      ctx.moveTo(area.x, area.y);
      ctx.arc(area.x, area.y, area.length, area.angle - area.half, area.angle + area.half);
      ctx.closePath();
    } else {
      const cos = Math.cos(area.angle), sin = Math.sin(area.angle), w = area.width / 2;
      ctx.moveTo(area.x - sin * w, area.y + cos * w);
      ctx.lineTo(area.x + cos * area.length - sin * w, area.y + sin * area.length + cos * w);
      ctx.lineTo(area.x + cos * area.length + sin * w, area.y + sin * area.length - cos * w);
      ctx.lineTo(area.x + sin * w, area.y - cos * w);
      ctx.closePath();
    }
  }

  // --- Reduzir efeitos ---
  /** Sem movimento: linha fina do atacante ao alvo (ou ao meio da área) e um anel parado, que somem em 0,6 s. */
  function reduced(list, { element: elementId, from, to, area }) {
    const element = ELEMENTS[elementId];
    const color = element.physical ? [240, 226, 196] : element.glow;
    if (area) {
      push(list, { type: "area", area, color, core: element.core, still: true, life: 0.6, alpha: 0.6, delay: 0 });
      if (from) push(list, { type: "line", ax: from.x, ay: from.y, bx: area.x, by: area.y, width: from.r * 0.05, color, life: 0.6, alpha: 0.8 });
      return;
    }
    if (from) push(list, { type: "line", ax: from.x, ay: from.y, bx: to.x, by: to.y, width: to.r * 0.05, color, life: 0.6, alpha: 0.8 });
    ring(list, to, color, to.r * 1.15, to.r * 1.15, to.r * 0.08, 0.6, { alpha: 0.9, add: false });
  }

  // --- Mira ---
  /** Mira no token alvo (só na tela de quem escolheu): anel fino dourado com quatro marcas, girando devagar. */
  function drawReticle(ctx, x, y, r, time) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(time * 0.6);
    const radius = r * 1.22;
    ctx.lineWidth = r * 0.06;
    ctx.strokeStyle = "rgb(20 12 4 / 0.55)";
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = "rgb(240 206 120 / 0.95)";
    ctx.lineWidth = r * 0.035;
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      ctx.beginPath();
      ctx.arc(0, 0, radius, a + 0.22, a + Math.PI / 2 - 0.22);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * radius * 0.86, Math.sin(a) * radius * 0.86);
      ctx.lineTo(Math.cos(a) * radius * 1.16, Math.sin(a) * radius * 1.16);
      ctx.stroke();
    }
    ctx.restore();
  }

  // --- Passo ---
  /** Avança `dt` segundos, solta o que os projéteis deixam e tira o que acabou. */
  function step(list, dt) {
    const count = list.length;
    let alive = 0;
    for (let i = 0; i < count; i++) {
      const particle = list[i];
      if (particle.delay > 0) {
        particle.delay -= dt;
        list[alive++] = particle;
        continue;
      }
      particle.age += dt;
      if (particle.type === "missile") {
        const k = Math.min(1, particle.age / particle.life);
        trail(list, particle, missileAt(particle, k));
      }
      if (particle.age >= particle.life) continue;
      if (particle.vx !== undefined) {
        const slow = Math.exp(-(particle.drag ?? 0) * dt);
        particle.vx *= slow;
        particle.vy *= slow;
        particle.x += particle.vx * dt;
        particle.y += particle.vy * dt;
        if (particle.rise) particle.vy -= particle.rise * dt;
      }
      if (particle.type === "drop") {
        particle.vz -= particle.gravity * dt;
        particle.z = Math.max(0, particle.z + particle.vz * dt);
      }
      if (particle.type === "shard") particle.rot += particle.spin * dt;
      list[alive++] = particle;
    }
    // O que nasceu neste passo (rastro) vem depois.
    for (let i = count; i < list.length; i++) list[alive++] = list[i];
    list.length = alive;
  }

  // --- Desenho ---
  /** Raio quebrado entre dois pontos; os pontos mudam a cada ~45 ms (tremido). */
  function boltPath(ctx, particle, ax, ay, bx, by, roughness, seedOffset) {
    let seed = Math.floor(particle.seed + seedOffset + particle.age / 0.045) * 9301;
    const random = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
    const points = [[ax, ay], [bx, by]];
    let amount = Math.hypot(bx - ax, by - ay) * roughness;
    for (let level = 0; level < 5; level++) {
      for (let i = points.length - 1; i > 0; i--) {
        const [x1, y1] = points[i - 1], [x2, y2] = points[i];
        const length = Math.hypot(x2 - x1, y2 - y1) || 1;
        const offset = (random() - 0.5) * 2 * amount;
        points.splice(i, 0, [(x1 + x2) / 2 - ((y2 - y1) / length) * offset, (y1 + y2) / 2 + ((x2 - x1) / length) * offset]);
      }
      amount *= 0.5;
    }
    ctx.beginPath();
    ctx.moveTo(points[0][0], points[0][1]);
    for (let i = 1; i < points.length; i++) ctx.lineTo(points[i][0], points[i][1]);
    return points;
  }

  /** Desenha tudo (acima dos tokens). `ctx` já na escala do mapa. */
  function draw(ctx, list) {
    if (list.length === 0) return;
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    for (const particle of list) {
      if (particle.delay > 0 || particle.type === "pose") continue;
      const k = Math.min(1, particle.age / particle.life);
      const fade = (1 - k) ** 1.4;
      ctx.globalCompositeOperation = particle.add === false || particle.type === "drop" || particle.type === "shard" ? "source-over" : "lighter";
      switch (particle.type) {
        case "soft": {
          const size = particle.s0 + (particle.s1 - particle.s0) * easeOutCubic(k);
          ctx.globalAlpha = particle.alpha * fade * Math.min(1, k * 10 + 0.2);
          ctx.drawImage(softSprite(particle.color), particle.x - size, particle.y - size, size * 2, size * 2);
          break;
        }
        case "spark": {
          ctx.globalAlpha = particle.alpha * fade;
          ctx.strokeStyle = rgb(particle.color);
          ctx.lineWidth = particle.size;
          ctx.beginPath();
          ctx.moveTo(particle.x, particle.y);
          ctx.lineTo(particle.x - particle.vx * 0.035, particle.y - particle.vy * 0.035);
          ctx.stroke();
          break;
        }
        case "ring": {
          const radius = particle.r0 + (particle.r1 - particle.r0) * easeOutCubic(k);
          ctx.globalAlpha = particle.alpha * fade;
          ctx.strokeStyle = rgb(particle.color);
          ctx.lineWidth = Math.max(0.3, particle.width * (1 - k * 0.7));
          ctx.beginPath();
          ctx.arc(particle.x, particle.y, Math.max(0.1, radius), 0, Math.PI * 2);
          ctx.stroke();
          break;
        }
        case "shard": {
          ctx.globalAlpha = particle.alpha * fade;
          ctx.fillStyle = rgb(particle.color);
          ctx.save();
          ctx.translate(particle.x, particle.y);
          ctx.rotate(particle.rot);
          ctx.beginPath();
          ctx.moveTo(particle.size, 0);
          ctx.lineTo(-particle.size * 0.5, particle.size * 0.35);
          ctx.lineTo(-particle.size * 0.3, -particle.size * 0.3);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
          break;
        }
        case "drop": {
          ctx.globalAlpha = particle.alpha * fade;
          ctx.fillStyle = "rgb(10 20 10 / 0.3)";
          ctx.beginPath();
          ctx.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = rgb(particle.color);
          ctx.beginPath();
          ctx.arc(particle.x, particle.y - particle.z, particle.size, 0, Math.PI * 2);
          ctx.fill();
          break;
        }
        case "glint": {
          // Estrelinha de 4 pontas que pisca (cura).
          const twinkle = 0.6 + 0.4 * Math.sin(particle.age * 26 + particle.size * 50);
          const size = particle.size * twinkle * (k < 0.2 ? k / 0.2 : 1);
          ctx.globalAlpha = particle.alpha * fade;
          ctx.drawImage(softSprite(particle.glow), particle.x - size * 1.6, particle.y - size * 1.6, size * 3.2, size * 3.2);
          ctx.fillStyle = rgb(particle.color);
          ctx.beginPath();
          ctx.moveTo(particle.x, particle.y - size);
          ctx.quadraticCurveTo(particle.x, particle.y, particle.x + size * 0.6, particle.y);
          ctx.quadraticCurveTo(particle.x, particle.y, particle.x, particle.y + size);
          ctx.quadraticCurveTo(particle.x, particle.y, particle.x - size * 0.6, particle.y);
          ctx.quadraticCurveTo(particle.x, particle.y, particle.x, particle.y - size);
          ctx.fill();
          break;
        }
        case "slash": {
          // Arco que varre rápido e some pela cauda: três traços, do brilho largo ao fio branco.
          const head = particle.from + particle.sweep * easeOutCubic(Math.min(1, k / 0.45));
          const tail = particle.from + particle.sweep * easeInQuad(Math.min(1, k / 0.9));
          if (Math.abs(head - tail) < 0.02) break;
          const layers = [[particle.glow, 2.6, 0.35], [particle.glow, 1.4, 0.7], [particle.color, 0.55, 1]];
          for (const [color, widthK, alphaK] of layers) {
            ctx.globalAlpha = particle.alpha * alphaK * (1 - k * 0.5);
            ctx.strokeStyle = rgb(color);
            ctx.lineWidth = particle.width * widthK * (1 - k * 0.6);
            ctx.beginPath();
            ctx.arc(particle.x, particle.y, particle.radius, tail, head, particle.sweep < 0);
            ctx.stroke();
          }
          break;
        }
        case "thrust": {
          const reach = particle.length * easeOutCubic(Math.min(1, k / 0.4));
          const back = particle.length * easeInQuad(k);
          const x1 = particle.x - particle.dx * particle.length * 0.5 + particle.dx * back, y1 = particle.y - particle.dy * particle.length * 0.5 + particle.dy * back;
          const x2 = particle.x - particle.dx * particle.length * 0.5 + particle.dx * reach, y2 = particle.y - particle.dy * particle.length * 0.5 + particle.dy * reach;
          for (const [color, widthK, alphaK] of [[particle.glow, 2.4, 0.4], [particle.color, 0.6, 1]]) {
            ctx.globalAlpha = particle.alpha * alphaK * fade;
            ctx.strokeStyle = rgb(color);
            ctx.lineWidth = particle.width * widthK;
            ctx.beginPath();
            ctx.moveTo(x1, y1);
            ctx.lineTo(x2, y2);
            ctx.stroke();
          }
          break;
        }
        case "bolt": {
          const flicker = 0.65 + 0.35 * Math.sin(particle.age * 90 + particle.seed);
          ctx.strokeStyle = rgb(particle.glow);
          const points = boltPath(ctx, particle, particle.ax, particle.ay, particle.bx, particle.by, particle.rough ?? 0.14, 0);
          // Halo largo e fraco, depois o brilho, depois o fio branco.
          ctx.globalAlpha = particle.alpha * fade * flicker * 0.2;
          ctx.lineWidth = particle.width * 10;
          ctx.stroke();
          ctx.globalAlpha = particle.alpha * fade * flicker * 0.6;
          ctx.lineWidth = particle.width * 3.5;
          ctx.stroke();
          ctx.globalAlpha = particle.alpha * fade * flicker;
          ctx.strokeStyle = rgb(particle.color);
          ctx.lineWidth = particle.width;
          ctx.stroke();
          // Galhos curtos saindo do meio.
          for (let b = 0; b < (particle.branches ?? 0); b++) {
            const [x, y] = points[Math.floor((points.length - 1) * ((b + 1) / (particle.branches + 1)))];
            const angle = Math.atan2(particle.by - particle.ay, particle.bx - particle.ax) + (b % 2 ? 0.7 : -0.7);
            const length = Math.min(Math.hypot(particle.bx - particle.ax, particle.by - particle.ay) * 0.22, particle.width * 22);
            ctx.lineWidth = particle.width * 0.6;
            boltPath(ctx, particle, x, y, x + Math.cos(angle) * length, y + Math.sin(angle) * length, 0.2, 77 + b);
            ctx.stroke();
          }
          break;
        }
        case "beam": {
          const grow = easeOutCubic(Math.min(1, k / 0.18));
          const width = particle.width * grow * (1 - easeInQuad(Math.max(0, (k - 0.4) / 0.6)));
          if (width <= 0.05) break;
          const length = Math.hypot(particle.bx - particle.ax, particle.by - particle.ay);
          const ux = (particle.bx - particle.ax) / length, uy = (particle.by - particle.ay) / length;
          // Brilho de fora em manchas que pulsam (a borda não fica reta e chapada).
          const blobs = Math.ceil(length / (particle.width * 3.2));
          for (let i = 0; i <= blobs; i++) {
            const along = i / blobs;
            const throb = 0.75 + 0.25 * Math.sin(particle.age * 34 + i * 1.7);
            const size = width * 3.2 * throb;
            ctx.globalAlpha = particle.alpha * 0.32;
            ctx.drawImage(softSprite(particle.glow), particle.ax + ux * length * along - size, particle.ay + uy * length * along - size, size * 2, size * 2);
          }
          for (const [color, widthK, alphaK] of [[particle.glow, 0.8, 0.75], [particle.color, 0.28, 1]]) {
            ctx.globalAlpha = particle.alpha * alphaK;
            ctx.strokeStyle = rgb(color);
            ctx.lineWidth = width * widthK;
            ctx.beginPath();
            ctx.moveTo(particle.ax, particle.ay);
            ctx.lineTo(particle.bx, particle.by);
            ctx.stroke();
          }
          // Dois fios que torcem em volta do feixe.
          ctx.lineWidth = width * 0.1;
          ctx.strokeStyle = rgb(particle.color);
          ctx.globalAlpha = particle.alpha * 0.8;
          for (const phase of [0, Math.PI]) {
            ctx.beginPath();
            for (let s = 0; s <= 40; s++) {
              const along = s / 40;
              const swing = Math.sin(along * length * 0.08 - particle.age * 30 + phase) * width * 0.75 * Math.min(1, along * 6, (1 - along) * 6);
              const x = particle.ax + ux * length * along - uy * swing, y = particle.ay + uy * length * along + ux * swing;
              if (s === 0) ctx.moveTo(x, y);
              else ctx.lineTo(x, y);
            }
            ctx.stroke();
          }
          break;
        }
        case "rays": {
          const length = particle.r0 + (particle.r1 - particle.r0) * easeOutCubic(k);
          const rot = particle.rot + (particle.spinRays ?? 0) * k;
          ctx.save();
          ctx.translate(particle.x, particle.y);
          ctx.rotate(rot);
          for (const [color, widthK, alphaK] of [[particle.glow, 2.2, 0.45], [particle.color, 0.7, 1]]) {
            ctx.globalAlpha = particle.alpha * alphaK * fade;
            ctx.strokeStyle = rgb(color);
            ctx.lineWidth = particle.width * widthK * (1 - k * 0.5);
            ctx.beginPath();
            for (let i = 0; i < particle.count; i++) {
              const a = (i / particle.count) * Math.PI * 2;
              const rayLength = length * (i % 2 ? 0.6 : 1);
              ctx.moveTo(Math.cos(a) * particle.r0, Math.sin(a) * particle.r0);
              ctx.lineTo(Math.cos(a) * rayLength, Math.sin(a) * rayLength);
            }
            ctx.stroke();
          }
          ctx.restore();
          break;
        }
        case "missile":
          drawMissile(ctx, particle, k);
          break;
        case "area": {
          // Clarão na forma da área: sobe rápido e some; com `still` (Reduzir efeitos), só o contorno parado.
          const strength = particle.still ? fade : Math.min(1, k / 0.12) * (1 - easeInQuad(k));
          const area = particle.area;
          areaPath(ctx, area);
          if (!particle.still) {
            // Degradê a partir da origem (meio do círculo; ponta do cone e da linha), que se espalha com o tempo.
            const size = area.kind === "circle" ? area.radius : area.length;
            const gradient = ctx.createRadialGradient(area.x, area.y, 0, area.x, area.y, size * (0.5 + 0.6 * easeOutCubic(k)));
            const fill = particle.dark ?? particle.color;
            gradient.addColorStop(0, rgb(particle.dark ? fill : particle.core, 0.9));
            gradient.addColorStop(0.45, rgb(fill, 0.6));
            gradient.addColorStop(1, rgb(fill, 0.12));
            ctx.globalAlpha = particle.alpha * strength * (particle.dark ? 0.7 : 0.55);
            ctx.globalCompositeOperation = particle.dark ? "source-over" : "lighter";
            ctx.fillStyle = gradient;
            ctx.fill();
          }
          ctx.globalCompositeOperation = particle.dark ? "source-over" : "lighter";
          ctx.globalAlpha = particle.alpha * strength * (particle.still ? 0.9 : 0.45);
          ctx.strokeStyle = rgb(particle.color);
          ctx.lineWidth = particle.still ? 1.6 : 4;
          ctx.stroke();
          break;
        }
        case "line": {
          ctx.globalAlpha = particle.alpha * fade;
          ctx.globalCompositeOperation = "source-over";
          ctx.strokeStyle = rgb(particle.color);
          ctx.lineWidth = particle.width;
          ctx.setLineDash([particle.width * 4, particle.width * 3]);
          ctx.beginPath();
          ctx.moveTo(particle.ax, particle.ay);
          ctx.lineTo(particle.bx, particle.by);
          ctx.stroke();
          ctx.setLineDash([]);
          break;
        }
      }
    }
    ctx.restore();
  }

  /** Machadinha arremessada (centro no meio do cabo): cabo de madeira e lâmina curva de aço com o fio claro. */
  function drawAxe(ctx, r) {
    ctx.strokeStyle = "rgb(112 80 46)";
    ctx.lineWidth = r * 0.075;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-r * 0.42, 0);
    ctx.lineTo(r * 0.4, 0);
    ctx.stroke();
    const blade = new Path2D();
    blade.moveTo(r * 0.24, -r * 0.03);
    blade.lineTo(r * 0.2, -r * 0.36);
    blade.quadraticCurveTo(r * 0.42, -r * 0.46, r * 0.58, -r * 0.34);
    blade.lineTo(r * 0.46, -r * 0.03);
    blade.closePath();
    ctx.fillStyle = "rgb(150 156 166)";
    ctx.fill(blade);
    ctx.strokeStyle = "rgb(236 240 246)";
    ctx.lineWidth = r * 0.035;
    ctx.beginPath();
    ctx.moveTo(r * 0.2, -r * 0.36);
    ctx.quadraticCurveTo(r * 0.42, -r * 0.46, r * 0.58, -r * 0.34);
    ctx.stroke();
  }
  /** Pedra de funda: um seixo irregular com um lado claro. */
  function drawStone(ctx, r) {
    const size = r * 0.2;
    const stone = new Path2D();
    const corners = [[1, 0.1], [0.55, 0.85], [-0.4, 0.95], [-1, 0.2], [-0.7, -0.75], [0.25, -1]];
    corners.forEach(([x, y], i) => (i ? stone.lineTo(x * size, y * size) : stone.moveTo(x * size, y * size)));
    stone.closePath();
    ctx.fillStyle = "rgb(118 112 104)";
    ctx.fill(stone);
    ctx.fillStyle = "rgb(176 170 160)";
    ctx.beginPath();
    ctx.ellipse(-size * 0.25, -size * 0.3, size * 0.45, size * 0.3, -0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgb(60 56 52)";
    ctx.lineWidth = size * 0.12;
    ctx.stroke(stone);
  }

  function drawMissile(ctx, particle, k) {
    const element = ELEMENTS[particle.element];
    const at = missileAt(particle, k);
    const ahead = missileAt(particle, Math.min(1, k + 0.02));
    const angle = Math.atan2(ahead.y - at.y, ahead.x - at.x) || Math.atan2(particle.by - particle.ay, particle.bx - particle.ax);
    const r = particle.size * (particle.head === "arrow" || particle.head === "axe" || particle.head === "stone" ? 1.4 : 1);
    if (particle.head === "axe" || particle.head === "stone" || particle.head === "arrow") {
      // Sombra no chão, embaixo do caminho (sem a altura do arco): mostra que o objeto está no ar.
      const ease = particle.head === "orb" || particle.head === "wave" ? k ** 1.15 : k;
      const groundX = particle.ax + (particle.bx - particle.ax) * ease, groundY = particle.ay + (particle.by - particle.ay) * ease;
      const lift = Math.sin(Math.PI * ease);
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 0.28 * (1 - lift * 0.5);
      ctx.fillStyle = "rgb(10 6 14)";
      ctx.beginPath();
      ctx.ellipse(groundX, groundY, r * (0.32 - lift * 0.08), r * (0.14 - lift * 0.04), angle, 0, Math.PI * 2);
      ctx.fill();
    }
    if (particle.head === "axe" || particle.head === "stone") {
      const axe = particle.head === "axe";
      const spin = particle.age * (axe ? 20 : 12);
      ctx.save();
      ctx.translate(at.x, at.y);
      // Borrão do giro: duas cópias fracas um pouco atrás no giro.
      for (const [back, alpha] of [[0.5, 0.18], [0.25, 0.35], [0, 1]]) {
        ctx.save();
        ctx.rotate(spin - back);
        ctx.globalAlpha = alpha;
        if (axe) drawAxe(ctx, r);
        else drawStone(ctx, r);
        ctx.restore();
      }
      ctx.restore();
      return;
    }
    if (particle.head === "arrow") {
      ctx.save();
      ctx.translate(at.x, at.y);
      ctx.rotate(angle);
      // Rastro de ar atrás da flecha.
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = 0.35;
      ctx.strokeStyle = rgb(element.physical ? [230, 230, 230] : element.glow);
      ctx.lineWidth = r * 0.06;
      ctx.beginPath();
      ctx.moveTo(-r * 0.6, 0);
      ctx.lineTo(-r * 2.2, 0);
      ctx.stroke();
      if (!element.physical) {
        ctx.globalAlpha = 0.9;
        ctx.drawImage(softSprite(element.glow), -r * 0.2 - r * 0.5, -r * 0.5, r, r);
      }
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 1;
      // Haste, ponta e penas.
      ctx.strokeStyle = "rgb(110 78 44)";
      ctx.lineWidth = r * 0.07;
      ctx.beginPath();
      ctx.moveTo(-r * 0.6, 0);
      ctx.lineTo(r * 0.45, 0);
      ctx.stroke();
      ctx.fillStyle = "rgb(200 204 212)";
      ctx.beginPath();
      ctx.moveTo(r * 0.62, 0);
      ctx.lineTo(r * 0.4, -r * 0.09);
      ctx.lineTo(r * 0.4, r * 0.09);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "rgb(226 220 206)";
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(-r * 0.36, 0);
        ctx.lineTo(-r * 0.62, side * r * 0.13);
        ctx.lineTo(-r * 0.68, 0);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
      return;
    }
    if (particle.head === "wave") {
      // Três crescentes empurrando o ar.
      ctx.save();
      ctx.translate(at.x, at.y);
      ctx.rotate(angle);
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = 0.5;
      ctx.drawImage(softSprite(element.glow), -r * 1.6, -r * 1.1, r * 2.2, r * 2.2);
      for (let i = 0; i < 3; i++) {
        const back = i * r * 0.35;
        const radius = r * (1.1 + i * 0.2) * (0.8 + 0.2 * Math.sin(particle.age * 30 + i));
        ctx.globalAlpha = 0.85 - i * 0.25;
        ctx.strokeStyle = rgb(i === 0 ? element.core : element.glow);
        ctx.lineWidth = r * (0.2 - i * 0.04);
        ctx.beginPath();
        ctx.arc(-back - radius * 0.6, 0, radius, -0.9, 0.9);
        ctx.stroke();
      }
      ctx.restore();
      return;
    }
    // Orbe: brilho largo, miolo claro e uma pulsação.
    const pulse = 1 + 0.12 * Math.sin(particle.age * 40);
    ctx.globalCompositeOperation = element.dark ? "source-over" : "lighter";
    if (element.dark) {
      ctx.globalAlpha = 0.85;
      ctx.drawImage(softSprite(element.dark), at.x - r * 0.8, at.y - r * 0.8, r * 1.6, r * 1.6);
      ctx.globalCompositeOperation = "lighter";
    }
    ctx.globalAlpha = 0.9;
    ctx.drawImage(softSprite(element.glow), at.x - r * 1.1 * pulse, at.y - r * 1.1 * pulse, r * 2.2 * pulse, r * 2.2 * pulse);
    ctx.globalAlpha = 1;
    ctx.drawImage(softSprite(element.core), at.x - r * 0.5, at.y - r * 0.5, r, r);
    ctx.drawImage(softSprite(element.core), at.x - r * 0.3, at.y - r * 0.3, r * 0.6, r * 0.6);
  }

  return { ELEMENTS, FORMS, autoForm, attack, outcome, damage, areaAttack, reduced, poseOf, drawReticle, step, draw, MAX_PARTICLES };
})();
