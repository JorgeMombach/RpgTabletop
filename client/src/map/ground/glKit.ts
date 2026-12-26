/**
 * Ajudantes do renderizador do chão (docs/design/renderizador-chao.md): programas, uniformes e texturas WebGL 2,
 * compartilhados pelos passos (terreno e água). Sem Konva nem React.
 */

import { CompileQueue, frontLanesFor, PendingPrograms, type CompileFor } from "./compileQueue";

/** Como o mapa está na tela: o grid (casa em px do mapa) e o palco (mapa -> tela), mais o tamanho e a densidade. */
export interface GroundView {
  offsetX: number;
  offsetY: number;
  cellPx: number;
  stageX: number;
  stageY: number;
  scale: number;
  width: number;
  height: number;
  pixelRatio: number;
}

/** Um retângulo do mapa (em casas) aparece na tela. */
export function cellRectOnScreen(view: GroundView, col: number, row: number, cols: number, rows: number): boolean {
  const left = (view.offsetX + col * view.cellPx) * view.scale + view.stageX;
  const top = (view.offsetY + row * view.cellPx) * view.scale + view.stageY;
  const right = left + cols * view.cellPx * view.scale;
  const bottom = top + rows * view.cellPx * view.scale;
  return right > 0 && bottom > 0 && left < view.width && top < view.height;
}

export interface Program {
  program: WebGLProgram;
  uniforms: Map<string, WebGLUniformLocation | null>;
}

/** Atributo de vértice de todos os programas do chão (fica sempre no lugar 0). */
export const VERTEX_ATTRIBUTE = 0;

// num arquivo sem tipos do navegador: os testes do servidor importam os shaders dos objetos
export { NO_UNROLL } from "./noUnroll";

// Programa grande do chão escreve numa saída só (B-45). Com duas (`layout(location = 1) out`, desenhado com
// `drawBuffers` de dois alvos), o ANGLE (Direct3D) monta o shader para a primeira saída ao compilar, em paralelo, e o
// monta de novo no primeiro desenho, na linha principal da placa: a tela para pelo tempo de uma compilação inteira
// (assado da água ~4 s, ponte de pedra ~4 a 8 s na integrada). Duas texturas: dois programas, um desenho para cada.

export function linkProgram(gl: WebGL2RenderingContext, vertexSource: string, fragmentSource: string, attribute: string): Program {
  const compile = (type: number, source: string) => {
    const shader = gl.createShader(type);
    if (!shader) throw new Error("shader");
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) ?? "shader");
    return shader;
  };
  const program = gl.createProgram();
  if (!program) throw new Error("programa");
  const vertex = compile(gl.VERTEX_SHADER, vertexSource);
  const fragment = compile(gl.FRAGMENT_SHADER, fragmentSource);
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.bindAttribLocation(program, VERTEX_ATTRIBUTE, attribute);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? "programa");
  releaseShaders(gl, program, vertex, fragment);
  return { program, uniforms: new Map() };
}

export function uniformOf(gl: WebGL2RenderingContext, target: Program, name: string): WebGLUniformLocation | null {
  if (!target.uniforms.has(name)) target.uniforms.set(name, gl.getUniformLocation(target.program, name));
  return target.uniforms.get(name) ?? null;
}

/** Textura nova, ligada, com o filtro e a repetição dados; `setup` envia os dados. */
export function createTexture(gl: WebGL2RenderingContext, setup: () => void, filter: number, wrap: number): WebGLTexture {
  const texture = gl.createTexture();
  if (!texture) throw new Error("textura");
  gl.bindTexture(gl.TEXTURE_2D, texture);
  setup();
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter === gl.NEAREST ? gl.NEAREST : gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
  return texture;
}

/** Imagem (aquarela, detalhe) como textura que repete, com mipmap. */
export function imageTexture(gl: WebGL2RenderingContext, image: TexImageSource): WebGLTexture {
  return createTexture(
    gl,
    () => {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
      gl.generateMipmap(gl.TEXTURE_2D);
    },
    gl.LINEAR_MIPMAP_LINEAR,
    gl.REPEAT,
  );
}

/**
 * Desenha num alvo do tamanho dado e copia o resultado para uma imagem (ícones dos objetos, amostras do painel
 * Construir). `draw` devolve `false` quando algum programa ainda compila: aí nada é copiado e sai `null` (quem pede
 * tenta de novo). A cor sai da pré-multiplicação e as linhas, de baixo para cima (WebGL), viram de cima para baixo.
 */
export function drawToImage(gl: WebGL2RenderingContext, width: number, height: number, draw: () => boolean): HTMLCanvasElement | null {
  let pixels: Uint8Array | null = null;
  const drawn = drawToTarget(gl, width, height, draw, () => {
    pixels = new Uint8Array(width * height * 4);
    gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
  });
  return drawn && pixels ? pixelsToCanvas(pixels, width, height) : null;
}

/** Imagem pedida à placa sem esperar por ela (`startImageRead`): a cópia vai para um buffer e a cerca diz quando chegou. */
export interface PendingImage {
  buffer: WebGLBuffer;
  fence: WebGLSync;
  width: number;
  height: number;
}

/**
 * Como `drawToImage`, sem parar a página esperando a placa (B-23): o `readPixels` direto espera a placa terminar tudo
 * o que tem na fila (o mapa inclusive; 200 a 800 ms por ícone logo depois de entrar, na placa integrada). Aqui a cópia
 * vai para um buffer da placa e a imagem é pega depois, com `finishImageRead`, quando a cerca passar. `null` quando
 * algum programa ainda compila (nada foi pedido).
 */
export function startImageRead(gl: WebGL2RenderingContext, width: number, height: number, draw: () => boolean): PendingImage | null {
  let pending: PendingImage | null = null;
  drawToTarget(gl, width, height, draw, () => {
    const buffer = gl.createBuffer();
    if (!buffer) return;
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, buffer);
    gl.bufferData(gl.PIXEL_PACK_BUFFER, width * height * 4, gl.STREAM_READ);
    gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, 0);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    if (!fence) {
      gl.deleteBuffer(buffer);
      return;
    }
    gl.flush();
    pending = { buffer, fence, width, height };
  });
  return pending;
}

/** A imagem pedida por `startImageRead`: `undefined` = a placa ainda não chegou lá; `null` = perdeu-se (pedir de novo). */
export function finishImageRead(gl: WebGL2RenderingContext, pending: PendingImage): HTMLCanvasElement | null | undefined {
  if (gl.isContextLost()) return null;
  const status = gl.clientWaitSync(pending.fence, 0, 0);
  if (status === gl.TIMEOUT_EXPIRED) return undefined;
  let pixels: Uint8Array | null = null;
  if (status !== gl.WAIT_FAILED) {
    pixels = new Uint8Array(pending.width * pending.height * 4);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, pending.buffer);
    gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, pixels);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
  }
  forgetImageRead(gl, pending);
  return pixels ? pixelsToCanvas(pixels, pending.width, pending.height) : null;
}

/** Desiste de uma imagem pedida (motor sendo desfeito). */
export function forgetImageRead(gl: WebGL2RenderingContext, pending: PendingImage) {
  gl.deleteSync(pending.fence);
  gl.deleteBuffer(pending.buffer);
}

/** Desenha num alvo do tamanho dado e, se `draw` desenhou, chama `read` com o alvo ainda ligado. */
function drawToTarget(gl: WebGL2RenderingContext, width: number, height: number, draw: () => boolean, read: () => void): boolean {
  const target = gl.createTexture();
  const framebuffer = gl.createFramebuffer();
  if (!target || !framebuffer) return false;
  gl.bindTexture(gl.TEXTURE_2D, target);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, width, height);
  gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, target, 0);
  gl.viewport(0, 0, width, height);
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT);
  const drawn = draw();
  if (drawn) read();
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.deleteFramebuffer(framebuffer);
  gl.deleteTexture(target);
  return drawn;
}

/** Os pontos lidos da placa numa imagem comum: sem a pré-multiplicação e com as linhas de cima para baixo. */
function pixelsToCanvas(pixels: Uint8Array, width: number, height: number): HTMLCanvasElement | null {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) return null;
  const image = context.createImageData(width, height);
  for (let row = 0; row < height; row++) {
    for (let col = 0; col < width; col++) {
      const from = ((height - 1 - row) * width + col) * 4;
      const to = (row * width + col) * 4;
      const alpha = pixels[from + 3];
      const scale = alpha > 0 ? 255 / alpha : 0;
      image.data[to] = Math.min(255, pixels[from] * scale);
      image.data[to + 1] = Math.min(255, pixels[from + 1] * scale);
      image.data[to + 2] = Math.min(255, pixels[from + 2] * scale);
      image.data[to + 3] = alpha;
    }
  }
  context.putImageData(image, 0, 0);
  return canvas;
}

/** Liga as texturas aos uniformes, uma unidade para cada, na ordem. */
export function bindTextures(gl: WebGL2RenderingContext, target: Program, textures: [string, WebGLTexture][]) {
  textures.forEach(([name, texture], unit) => {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.uniform1i(uniformOf(gl, target, name), unit);
  });
}

/** Um buffer de vértices (pares x, y) no atributo do chão. */
export function useVertices(gl: WebGL2RenderingContext, buffer: WebGLBuffer) {
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.enableVertexAttribArray(VERTEX_ATTRIBUTE);
  gl.vertexAttribPointer(VERTEX_ATTRIBUTE, 2, gl.FLOAT, false, 0, 0);
}

export function vertexBuffer(gl: WebGL2RenderingContext, points: number[]): WebGLBuffer {
  const buffer = gl.createBuffer();
  if (!buffer) throw new Error("buffer");
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(points), gl.STATIC_DRAW);
  return buffer;
}

/** Programa ligado: os shaders já não servem para nada (o programa guarda o resultado) e saem da memória da placa. */
function releaseShaders(gl: WebGL2RenderingContext, program: WebGLProgram, vertex: WebGLShader, fragment: WebGLShader) {
  gl.detachShader(program, vertex);
  gl.detachShader(program, fragment);
  gl.deleteShader(vertex);
  gl.deleteShader(fragment);
}

/** Programa ainda compilando em paralelo (`KHR_parallel_shader_compile`): a página não trava esperando. */
export interface PendingProgram {
  program: WebGLProgram;
  vertex: WebGLShader;
  fragment: WebGLShader;
}

/** Começa a compilar e ligar um programa, sem perguntar o resultado (perguntar antes da hora trava a página). */
export function startProgram(gl: WebGL2RenderingContext, vertexSource: string, fragmentSource: string, attribute: string): PendingProgram {
  const compile = (type: number, source: string) => {
    const shader = gl.createShader(type);
    if (!shader) throw new Error("shader");
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    return shader;
  };
  const program = gl.createProgram();
  if (!program) throw new Error("programa");
  const vertex = compile(gl.VERTEX_SHADER, vertexSource);
  const fragment = compile(gl.FRAGMENT_SHADER, fragmentSource);
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.bindAttribLocation(program, VERTEX_ATTRIBUTE, attribute);
  gl.linkProgram(program);
  return { program, vertex, fragment };
}

/**
 * O programa pronto, ou `null` enquanto compila (com a extensão de compilação em paralelo; sem ela, espera aqui). Erro
 * de compilação vira exceção, como em `linkProgram`.
 */
export function finishProgram(gl: WebGL2RenderingContext, pending: PendingProgram, parallel: KHR_parallel_shader_compile | null): Program | null {
  if (parallel && !gl.getProgramParameter(pending.program, parallel.COMPLETION_STATUS_KHR)) return null;
  if (!gl.getProgramParameter(pending.program, gl.LINK_STATUS)) {
    const log = gl.getShaderInfoLog(pending.fragment) || gl.getShaderInfoLog(pending.vertex) || gl.getProgramInfoLog(pending.program);
    throw new Error(log ?? "programa");
  }
  releaseShaders(gl, pending.program, pending.vertex, pending.fragment);
  return { program: pending.program, uniforms: new Map() };
}

/**
 * As compilações de cada contexto. Mesmo "em paralelo", a placa do notebook (Direct3D) para de desenhar
 * quadros enquanto compila, e pedir todos os programas de uma vez (o mestre aquece os objetos ao abrir o mapa) travava
 * a página pela soma das compilações (~30 s, B-49). A ordem e quantos vão ao mesmo tempo são do `CompileQueue`.
 */
interface CompileSlot {
  queue: CompileQueue;
  timer: ReturnType<typeof setTimeout> | null;
}
const COMPILE_SLOTS = new WeakMap<WebGL2RenderingContext, CompileSlot>();
/** De quanto em quanto tempo a fila olha se a vaga ficou livre: o preparo e a cena (que tem gente esperando). */
const WARM_TICK_MS = 100;
const SCENE_TICK_MS = 16;

function compileSlotOf(gl: WebGL2RenderingContext): CompileSlot {
  const known = COMPILE_SLOTS.get(gl);
  if (known) return known;
  const slot: CompileSlot = { queue: new CompileQueue(frontLanesFor(navigator.hardwareConcurrency)), timer: null };
  COMPILE_SLOTS.set(gl, slot);
  return slot;
}

/** Começa o próximo da fila quando a vaga dele fica livre; volta a olhar enquanto a fila tiver trabalho. */
function pumpCompiles(slot: CompileSlot) {
  if (slot.timer !== null) clearTimeout(slot.timer);
  slot.timer = null;
  // o trabalho que não precisa mais (já começou por outro pedido) sai sem ocupar a vaga, e o laço segue
  for (let job = slot.queue.next(); job; job = slot.queue.next()) job.start();
  if (slot.queue.length > 0) slot.timer = setTimeout(() => pumpCompiles(slot), slot.queue.sceneWaiting ? SCENE_TICK_MS : WARM_TICK_MS);
}

/**
 * Desenha a cena: os programas que `draw` pedir e não achar prontos passam na frente de tudo (B-81). `partial`: só uma
 * parte dela, e o que o último desenho inteiro pediu continua valendo.
 */
export function drawSceneCompiles(gl: WebGL2RenderingContext, draw: () => void, partial = false) {
  const slot = compileSlotOf(gl);
  slot.queue.drawScene(draw, partial);
  if (slot.queue.sceneWaiting) pumpCompiles(slot);
}

/** Falta compilar algo que o último desenho da cena pediu. Sem a compilação em paralelo, nunca (o desenho espera). */
export function sceneCompiling(gl: WebGL2RenderingContext): boolean {
  return compileSlotOf(gl).queue.sceneLoading;
}

/**
 * Os programas aquecidos dentro de `request` passam na frente dos que esperam (o painel que o mestre acabou de abrir).
 * `samples`: são os das amostras que ele mostra, e compilam vários ao mesmo tempo.
 */
export function rushCompiles(gl: WebGL2RenderingContext, request: () => void, samples = false) {
  compileSlotOf(gl).queue.rush(request, samples);
}

/**
 * Desenha a amostra de um painel com os programas do mapa. O que faltar compilar não liga o `pending` deles: ele pede
 * outro desenho do mapa, e com a cena parada nada o desligaria (o chão ficava redesenhando sem parar). Quem pede a
 * amostra já tenta de novo sozinho.
 */
export function drawPanelSample<Result>(gl: WebGL2RenderingContext, draw: () => Result): Result {
  return compileSlotOf(gl).queue.drawSample(draw);
}

/** Segura os aquecimentos enquanto `held` devolver `true` (o que o desenho pede direto continua compilando). */
export function holdCompiles(gl: WebGL2RenderingContext, held: () => boolean) {
  compileSlotOf(gl).queue.held = held;
}

/**
 * Programas por chave, compilados em paralelo (docs/design/relevo.md): `get` devolve o pronto ou `null` enquanto
 * compila (começa na primeira vez). Sem a extensão, compila esperando, mas no máximo um programa por desenho
 * (`beginDraw` a cada desenho); `pending` diz que algum programa pedido ainda não ficou pronto (precisa de mais quadros).
 * Com a extensão, quem escolhe a hora é a fila do contexto (`CompileSlot`): o pedido da cena vai para a frente dela; o
 * de um ícone ou amostra com algo compilando tenta de novo depois.
 */
export class ProgramCache<Key> {
  private readonly entries = new Map<Key, { ready: Program } | { pending: PendingProgram }>();
  private readonly parallel: KHR_parallel_shader_compile | null;
  private readonly slot: CompileSlot;
  private compiledThisDraw = false;
  private readonly pendingPrograms: PendingPrograms;

  constructor(
    private readonly gl: WebGL2RenderingContext,
    private readonly vertexSource: string,
    /** Atributo dos vértices (o do triângulo da tela inteira, por padrão). */
    private readonly attribute = "aPos",
  ) {
    this.parallel = gl.getExtension("KHR_parallel_shader_compile");
    this.slot = compileSlotOf(gl);
    this.pendingPrograms = new PendingPrograms(this.slot.queue);
  }

  /** Algum programa pedido neste desenho do mapa ainda compilando (`drawPanelSample` não conta). */
  get pending(): boolean {
    return this.pendingPrograms.any;
  }

  beginDraw() {
    this.pendingPrograms.clear();
    this.compiledThisDraw = false;
  }

  get(key: Key, fragmentSource: () => string): Program | null {
    const known = this.entries.get(key);
    if (known && "ready" in known) return known.ready;
    if (!known && !this.parallel && this.compiledThisDraw) {
      this.pendingPrograms.mark();
      return null;
    }
    const forScene = this.slot.queue.sceneDrawing;
    if (!known && this.parallel && (forScene || !this.slot.queue.panelMayStart)) {
      if (forScene) this.enqueue(key, fragmentSource);
      this.pendingPrograms.mark();
      return null;
    }
    const pending = known?.pending ?? this.begin(fragmentSource(), "background");
    if (!this.parallel) this.compiledThisDraw = true;
    const ready = finishProgram(this.gl, pending, this.parallel);
    this.entries.set(key, ready ? { ready } : { pending });
    if (ready) return ready;
    this.pendingPrograms.mark();
    // o preparo já tinha começado este: a cena passa a esperar por ele
    if (forScene) this.slot.queue.sceneNeeds(pending.program);
    return null;
  }

  /**
   * Põe na fila um programa que vai ser usado logo (escolheu um desenho na ferramenta; o mestre abriu o mapa): compila
   * quando a vaga ficar livre, e quando for desenhado já está pronto ou quase. Só com a compilação em paralelo; sem ela,
   * compilar aqui travaria a página.
   */
  warm(key: Key, fragmentSource: () => string) {
    if (!this.parallel || this.entries.has(key)) return;
    this.enqueue(key, fragmentSource);
    if (this.slot.timer === null) pumpCompiles(this.slot);
  }

  private enqueue(key: Key, fragmentSource: () => string) {
    this.slot.queue.add(this, key, (reason) => {
      if (!this.entries.has(key)) this.entries.set(key, { pending: this.begin(fragmentSource(), reason) });
    });
  }

  /** Começa a compilar e, com a extensão, ocupa uma vaga até terminar. */
  private begin(fragmentSource: string, reason: CompileFor): PendingProgram {
    const pending = startProgram(this.gl, this.vertexSource, fragmentSource, this.attribute);
    const { gl, parallel } = this;
    if (parallel) this.slot.queue.started(pending.program, () => Boolean(gl.getProgramParameter(pending.program, parallel.COMPLETION_STATUS_KHR)), reason);
    return pending;
  }

  dispose() {
    this.slot.queue.drop(this);
    for (const entry of this.entries.values()) {
      const program = "ready" in entry ? entry.ready.program : entry.pending.program;
      this.slot.queue.release(program);
      this.gl.deleteProgram(program);
    }
    this.entries.clear();
  }
}
