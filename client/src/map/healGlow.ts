// Brilho de cura no token (B-67), passado da página de teste aprovada (docs/design/cura-teste.html, "Só o anel").
// Toca quando a vida sobe de fato (o "+N" do `FloatNumber`): um anel verde-dourado sobe do pé à cabeça do token, com o
// contorno aceso, em ~0,8 s dos 1,1 s do número. Em Canvas 2D, só gradientes e traços (nada de `filter: blur`); nada
// roda fora dos quadros em que o número sobe. Desenho e decisões em docs/design/cura.md.

const GLOW = "110 226 130";
const GOLD = "255 236 160";
/** Duração do número (`FloatNumber`): `t` vai de 0 a 1 nesse tempo. */
const HIT_SECONDS = 1.1;
const RISE_SECONDS = 0.8;
const REDUCED_SECONDS = 0.6;

const rgba = (color: string, alpha: number) => `rgb(${color} / ${alpha})`;

/**
 * Desenha o brilho em volta de (0, 0), no tempo `t` (0 a 1) do número. `outline(R)`: o contorno do token com raio `R`
 * (círculo, quadrado ou hexágono). `reduce`: *Reduzir efeitos*, sem subir; só o contorno que acende e some em 0,6 s.
 */
export function drawHealGlow(ctx: CanvasRenderingContext2D, outline: (radius: number) => Path2D, r: number, t: number, reduce: boolean) {
  if (reduce) {
    const k = t / (REDUCED_SECONDS / HIT_SECONDS);
    if (k >= 1) return;
    ctx.save();
    ctx.globalAlpha = k < 0.2 ? k / 0.2 : 1 - (k - 0.2) / 0.8;
    ctx.strokeStyle = rgba(GLOW, 0.95);
    ctx.lineWidth = r * 0.16;
    ctx.stroke(outline(r * 1.04));
    ctx.restore();
    return;
  }
  const k = t / (RISE_SECONDS / HIT_SECONDS);
  if (k >= 1) return;
  const fade = k < 0.15 ? k / 0.15 : k > 0.7 ? 1 - (k - 0.7) / 0.3 : 1;
  const ease = 1 - (1 - k) * (1 - k);
  // Altura do anel: do pé (embaixo) à cabeça (em cima).
  const y = r * (1.05 - ease * 2.1);
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  // Luz que banha o token por dentro, mais forte na altura do anel.
  ctx.save();
  ctx.clip(outline(r));
  const wash = ctx.createLinearGradient(0, y - r * 0.9, 0, y + r * 0.9);
  wash.addColorStop(0, rgba(GLOW, 0));
  wash.addColorStop(0.5, rgba(GOLD, 0.55 * fade));
  wash.addColorStop(1, rgba(GLOW, 0));
  ctx.fillStyle = wash;
  ctx.fillRect(-r * 1.2, -r * 1.2, r * 2.4, r * 2.4);
  ctx.restore();
  // Contorno aceso.
  ctx.globalAlpha = 0.8 * fade;
  ctx.strokeStyle = rgba(GLOW, 1);
  ctx.lineWidth = r * 0.12;
  ctx.stroke(outline(r * 1.03));
  // O anel: uma elipse achatada (o token visto de cima, a luz subindo por ele), com halo largo e miolo claro.
  const ringW = r * 1.25;
  const ringH = r * 0.34;
  ctx.globalAlpha = 0.55 * fade;
  ctx.lineWidth = r * 0.34;
  ctx.beginPath();
  ctx.ellipse(0, y, ringW, ringH, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = fade;
  ctx.strokeStyle = rgba(GOLD, 1);
  ctx.lineWidth = r * 0.1;
  ctx.beginPath();
  ctx.ellipse(0, y, ringW, ringH, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}
