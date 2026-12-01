/**
 * Qual placa de vídeo desenha o mapa (B-06): o nome que o contexto WebGL do chão informa. Num PC com duas placas
 * (integrada do processador + dedicada), o navegador pode escolher a integrada, e o fps cai sem nada no app mudar.
 * O medidor de fps e o teste de desempenho mostram o nome para isso aparecer.
 */

/** Pedido de placa para todo contexto WebGL do mapa: a dedicada, quando houver. */
export const GPU_PREFERENCE: WebGLPowerPreference = "high-performance";

let rendererName: string | null = null;

/** Anota a placa do contexto do chão (o nome sem máscara, quando o navegador deixa ler). */
export function rememberGpu(gl: WebGL2RenderingContext): void {
  // O Firefox já devolve o nome real em RENDERER e avisa que a extensão está obsoleta: ela só entra onde existe.
  const debugInfo = gl.getExtension("WEBGL_debug_renderer_info");
  const name: unknown = gl.getParameter(debugInfo ? debugInfo.UNMASKED_RENDERER_WEBGL : gl.RENDERER);
  rendererName = typeof name === "string" && name.trim() ? name.trim() : null;
}

/** O nome completo da placa do mapa, como o navegador informa; `null` antes do chão abrir ou se não deu para ler. */
export function gpuName(): string | null {
  return rendererName;
}
