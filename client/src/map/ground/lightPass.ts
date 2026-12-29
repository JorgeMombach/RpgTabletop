import type { TorchFlicker } from "../torchModels";
import type { TorchDraw } from "./torchPass";
import {
  blockersNear,
  lightPolygon,
  stopAtWall,
  sunShadows,
  triangulate,
  volumesAround,
  windowSunPatches,
  lightBand,
  smallClockStep,
  type Segment,
  type SightVolumes,
  type FrameClip,
} from "@rpg/shared";
import { bindTextures, cellRectOnScreen, createTexture, linkProgram, uniformOf, useVertices, vertexBuffer, type GroundView, type Program } from "./glKit";
import {
  AMBIENT_FRAGMENT,
  AREA_DARK_FRAGMENT,
  AREA_LIGHT_FRAGMENT,
  FLAME_FRAGMENT,
  GEOMETRY_VERTEX,
  HEIGHT_SUN_FRAGMENT,
  LIGHT_OUT_FRAGMENT,
  SHADOW_BLUR_FRAGMENT,
  SHADOW_FRAGMENT,
  TORCH_FRAGMENT,
  TORCH_SHADE_FRAGMENT,
} from "./lightShader";
import type { AreaLight } from "../effects/effectPass";
import type { HeightMap } from "./heightPass";
import { type MinimumLight, blendSceneLight, INDOOR_SUN, SCENE_BLEND_SECONDS, SCENE_LIGHT, sceneLightAt, type SceneLight } from "./sceneLight";
import { FULLSCREEN_VERTEX } from "./terrainShader";

/**
 * Passo da luz no renderizador do chão (docs/design/luz.md). A geometria (recorte de cada tocha pelas paredes, sombra
 * de cada parede) é feita só quando paredes, tochas ou a luz da cena mudam; a cada quadro, os triângulos guardados são
 * desenhados de novo com a tremulação e a chama do instante.
 */

/** De onde sai luz, em casas: tocha fixa (`fixed`, com a base da chama) ou tocha de token (`held`, alcance da borda). */
export interface LightSource {
  id: string;
  x: number;
  y: number;
  reach: number;
  kind: "fixed" | "held";
  /** Tocha fixa: onde fica a base da chama (o corpo é desenhado no Konva). */
  flame?: { x: number; y: number };
  /** Altura da chama (casas), para a sombra de objetos e tokens (docs/design/sombras.md). */
  height: number;
  /** Raio do portador (casas): a tocha do token não faz sombra dele mesmo. Fixa: 0. */
  skip: number;
  /** Cor da luz (docs/design/luzes.md); `null` = a chama de sempre, entre laranja e amarelo. */
  color: [number, number, number] | null;
  flicker: TorchFlicker;
  /** Fonte fixa: o desenho dela (o passo das fontes de luz desenha corpo e chama; aqui sai só a luz). */
  model?: Omit<TorchDraw, "seed" | "out">;
  /** Tocha do mapa apagada: só o corpo aparece. */
  out?: true;
}

export interface LightingInput {
  blockers: Segment[];
  /** Casas de telhado que tapam: a luz acende o telhado e para do outro lado. */
  volumes: SightVolumes;
  sources: LightSource[];
  /** Hora do dia da cena (minutos desde a meia-noite) e a lua (B-31): a luz é contínua por elas. */
  minutes: number;
  moon: boolean;
  /** Brilho mínimo (mestre); `null` = escuridão de verdade. */
  floor: MinimumLight | null;
  /** Cômodos fechados (`wallRooms`): o telhado invisível (docs/design/paredes.md). */
  rooms: number[][];
  /** Janelas abertas: o sol entra por elas no cômodo. */
  windows: Segment[];
  /**
   * Moldura da cena (docs/design/moldura.md): fora dela (a mesa e a própria moldura) fica só a luz geral da cena, sem
   * sombra nem luz de tocha (a sombra do relevo e a poça da tocha não passam para a mesa).
   */
  frame: FrameClip | null;
}

/** Origens deslocadas de cada tocha (a chama tem tamanho: a sombra sai macia). */
const SOFT_ORIGINS: [number, number][] = [
  [0.15, 0],
  [-0.15, 0],
  [0, 0.15],
  [0, -0.15],
];
/**
 * Até onde a luz de alcance `reach` (casas) chega de fato: o tremor da chama estica a queda em até 2%, as origens
 * macias andam 0,15 casa, e sobra uma casa de folga. Tudo o que a marcha da sombra lê fica dentro disso (B-08).
 */
function lightReachWithSlack(reach: number): number {
  return reach * 1.05 + 1;
}

/** Algo que faz sombra no mapa de alturas (objeto ou token) chega a menos de `radius` casas do ponto (x, y). */
export type ShadowsNear = (x: number, y: number, radius: number) => boolean;

/** Sombras do sol um pouco diferentes (borda macia), como no teste: ângulo e comprimento. */
const SUN_SAMPLES = 5;
/**
 * Maciez da borda da sombra do sol (casas): a máscara é desfocada por esta largura (paredes, relevo, objetos e tokens
 * juntos), acompanhando o zoom; o desfoque tem teto em pixels da máscara (meia resolução) para o afastado não pesar.
 */
const SHADOW_SOFT_CELLS = 0.18;
const SHADOW_SOFT_MAX_PX = 10;
/**
 * Maciez da sombra de objetos e tokens das tochas (B-44), em casas: a marcha começa um pouco diferente em cada pixel, e
 * sem desfoque a borda saía serrilhada e pontilhada. Mesmo teto em pixels da do sol.
 */
const TORCH_SHADE_SOFT_CELLS = 0.18;
/** Raio do quadrado em volta da chama (casas): chama, brilho e faíscas cabem. */
const FLAME_BOX = 1.1;
/** Tremor da luz no shader: chama, pouco, pulso. */
const FLICKER_CODE: Record<TorchFlicker, number> = { fire: 0, soft: 1, pulse: 2 };

interface TorchMesh {
  source: LightSource;
  seed: number;
  buffer: WebGLBuffer;
  /** Vértices de cada leque (um por origem), em sequência no buffer. */
  fans: { first: number; count: number }[];
  flameBox: WebGLBuffer;
  /** Quadrado em volta da tocha, do alcance com folga: onde a sombra dela é calculada (B-39). */
  shadeBox: WebGLBuffer;
}

/** Semente estável pela identidade da luz (cada tocha tremula do seu jeito). */
function seedOf(id: string): number {
  let hash = 0;
  for (let index = 0; index < id.length; index++) hash = (hash * 31 + id.charCodeAt(index)) | 0;
  return (Math.abs(hash) % 1000) / 37;
}

/** Leque de triângulos (centro + borda do polígono), em pares x, y. */
function fan(center: [number, number], polygon: number[]): number[] {
  const out: number[] = [];
  const count = polygon.length / 2;
  for (let index = 0; index < count; index++) {
    const next = (index + 1) % count;
    out.push(center[0], center[1], polygon[index * 2], polygon[index * 2 + 1], polygon[next * 2], polygon[next * 2 + 1]);
  }
  return out;
}

export class LightPass {
  private readonly ambient: Program;
  private readonly shadow: Program;
  private readonly torch: Program;
  /** Só a sombra de objetos e tokens de uma tocha (B-39), lida depois pelos leques dela. */
  private readonly torchShade: Program;
  private readonly lightOut: Program;
  private readonly flame: Program;
  /** Sombra do sol e da lua de objetos e tokens, pelo mapa de alturas (docs/design/sombras.md). */
  private readonly heightSun: Program;
  private readonly shadowBlur: Program;
  /** O mesmo desfoque, só no quadrado da sombra de uma tocha (B-44). */
  private readonly torchShadeBlur: Program;
  /** Luz e escuridão dos efeitos de área (docs/design/efeitos.md). */
  private readonly areaLight: Program;
  private readonly areaDark: Program;
  /** Leque de cada luz de área (meio, alcance): refeito só quando as paredes mudam. */
  private areaFans = new Map<string, { buffer: WebGLBuffer; count: number }>();
  private readonly boxBuffer: WebGLBuffer;
  /** Textura vazia (1 × 1) para o mapa de alturas quando não há (o sampler não pode ficar sem textura). */
  private readonly blank: WebGLTexture;
  private readonly triangle: WebGLBuffer;
  private readonly framebuffer: WebGLFramebuffer | null;
  private lightTexture: WebGLTexture | null = null;
  /** Sombra de objetos e tokens da tocha da vez (B-39), no tamanho do mapa de luz; com alvo próprio. */
  private shadeTexture: WebGLTexture | null = null;
  private readonly shadeFramebuffer: WebGLFramebuffer | null;
  private shadowTexture: WebGLTexture | null = null;
  /** Meio do desfoque da sombra (a passada de lado; a de cima volta para `shadowTexture`). */
  private shadowBlurTexture: WebGLTexture | null = null;
  /** Máscara do telhado invisível: 1 dentro dos cômodos, 0 fora e onde o sol entra pela janela. */
  private roofTexture: WebGLTexture | null = null;
  private roofs: { rooms: { buffer: WebGLBuffer; count: number } | null; patches: { buffer: WebGLBuffer; count: number } | null } = {
    rooms: null,
    patches: null,
  };
  private roomsJson = "";
  private roofVersion = 0;
  private size = { width: 0, height: 0 };
  private input: LightingInput | null = null;
  private torches: TorchMesh[] = [];
  /** Tochas do mapa apagadas: sem luz nem chama, só o corpo. */
  private unlit: TorchMesh[] = [];
  /**
   * Recortes já feitos, por tocha: a tocha (posição, alcance) e as paredes ao alcance dela. Abrir uma porta só refaz as
   * tochas perto dela.
   */
  private meshes = new Map<string, { source: string; blockersVersion: number; near: string; mesh: TorchMesh }>();
  private blockersJson = "";
  /** Sobe quando as paredes mudam de fato (e não só a lista ser outra com o mesmo conteúdo). */
  private blockersVersion = 0;
  /** Sombras do sol: um buffer com as 5 versões (cada uma, um bloco de triângulos). */
  private shadows: { buffer: WebGLBuffer; count: number } | null = null;
  private shadowsFor = "";
  private current: SceneLight = SCENE_LIGHT.day;
  /** Troca da luz da cena: de onde partiu e quando (ms); termina meio segundo depois. */
  private fadeFrom: SceneLight = SCENE_LIGHT.day;
  /** Luz da hora pedida (para onde a troca suave vai). */
  private goal: SceneLight = SCENE_LIGHT.day;
  private fadeStart = -Infinity;
  /**
   * Teste de desempenho (B-08): marca o começo de cada parte do mapa de luz (o `GroundRenderer` liga no passo medido
   * dele; fora do teste não faz nada).
   */
  mark: (label: string) => void = () => {};

  constructor(private readonly gl: WebGL2RenderingContext) {
    this.ambient = linkProgram(gl, FULLSCREEN_VERTEX, AMBIENT_FRAGMENT, "aPos");
    this.lightOut = linkProgram(gl, FULLSCREEN_VERTEX, LIGHT_OUT_FRAGMENT, "aPos");
    this.shadow = linkProgram(gl, GEOMETRY_VERTEX, SHADOW_FRAGMENT, "aCell");
    this.torch = linkProgram(gl, GEOMETRY_VERTEX, TORCH_FRAGMENT, "aCell");
    this.torchShade = linkProgram(gl, GEOMETRY_VERTEX, TORCH_SHADE_FRAGMENT, "aCell");
    this.flame = linkProgram(gl, GEOMETRY_VERTEX, FLAME_FRAGMENT, "aCell");
    this.heightSun = linkProgram(gl, FULLSCREEN_VERTEX, HEIGHT_SUN_FRAGMENT, "aPos");
    this.shadowBlur = linkProgram(gl, FULLSCREEN_VERTEX, SHADOW_BLUR_FRAGMENT, "aPos");
    this.torchShadeBlur = linkProgram(gl, GEOMETRY_VERTEX, SHADOW_BLUR_FRAGMENT, "aCell");
    this.areaLight = linkProgram(gl, GEOMETRY_VERTEX, AREA_LIGHT_FRAGMENT, "aCell");
    this.areaDark = linkProgram(gl, GEOMETRY_VERTEX, AREA_DARK_FRAGMENT, "aCell");
    this.boxBuffer = vertexBuffer(gl, [0, 0, 0, 0, 0, 0]);
    this.blank = createTexture(
      gl,
      () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)),
      gl.NEAREST,
      gl.CLAMP_TO_EDGE,
    );
    this.triangle = vertexBuffer(gl, [-1, -1, 3, -1, -1, 3]);
    this.framebuffer = gl.createFramebuffer();
    this.shadeFramebuffer = gl.createFramebuffer();
  }

  /**
   * Paredes, luzes e luz da cena: a geometria só é refeita se algo mudou de fato. Sem animação (`animate` falso), a
   * troca de luz da cena é na hora (não há quadros para a troca suave). Devolve se algo mudou (precisa redesenhar).
   */
  setLighting(input: LightingInput, animate: boolean): boolean {
    const previous = this.input;
    this.input = input;
    // paredes ou casas novas: os leques das luzes de área são refeitos
    if (previous?.blockers !== input.blockers || previous?.volumes !== input.volumes) this.releaseAreaFans();
    const sceneChanged = previous === null || previous.minutes !== input.minutes || previous.moon !== input.moon;
    let changed = sceneChanged || previous?.floor !== input.floor;
    if (sceneChanged) this.goal = sceneLightAt(input.minutes, input.moon);
    if (previous === null) {
      this.current = this.goal;
      this.fadeStart = -Infinity;
    } else if (sceneChanged) {
      // Parte de onde a luz está agora (mesmo no meio de outra troca). Passo pequeno do relógio troca na hora (B-38).
      const small = previous.moon === input.moon && smallClockStep(previous.minutes, input.minutes);
      this.fadeFrom = this.current;
      this.fadeStart = animate && !small ? performance.now() : -Infinity;
    }
    if (input.blockers !== previous?.blockers || input.volumes !== previous?.volumes) {
      const blockersJson = JSON.stringify([input.blockers, input.volumes]);
      if (blockersJson !== this.blockersJson) {
        this.blockersJson = blockersJson;
        this.blockersVersion++;
        changed = true;
      }
    }
    // Cômodos e janelas chegam memorizados: só compara o texto quando a lista é outra (arrastar tocha não refaz).
    if (input.rooms !== previous?.rooms || input.windows !== previous?.windows) {
      const roomsJson = JSON.stringify([input.rooms, input.windows]);
      if (roomsJson !== this.roomsJson) {
        this.roomsJson = roomsJson;
        this.roofVersion++;
        this.rebuildRooms(input.rooms);
        changed = true;
      }
    }
    if (this.rebuildTorches(input)) changed = true;
    return changed;
  }

  /** Cômodos em triângulos (`triangulate`): cada um cobre só o seu chão, e um cômodo dentro de outro continua coberto. */
  private rebuildRooms(rooms: number[][]) {
    if (this.roofs.rooms) this.gl.deleteBuffer(this.roofs.rooms.buffer);
    const vertices = rooms.flatMap((room) => triangulate(room));
    this.roofs.rooms = vertices.length > 0 ? { buffer: vertexBuffer(this.gl, vertices), count: vertices.length / 2 } : null;
  }

  private releaseMesh(mesh: TorchMesh) {
    this.gl.deleteBuffer(mesh.buffer);
    this.gl.deleteBuffer(mesh.flameBox);
    this.gl.deleteBuffer(mesh.shadeBox);
  }

  private releaseTorches() {
    for (const { mesh } of this.meshes.values()) this.releaseMesh(mesh);
    this.meshes.clear();
    this.torches = [];
    this.unlit = [];
  }

  /**
   * Refaz só os recortes das tochas que mudaram: a própria tocha ou as paredes ao alcance dela. Os outros ficam.
   * Devolve se algum recorte mudou (ou alguma tocha entrou ou saiu).
   */
  private rebuildTorches(input: LightingInput): boolean {
    let changed = input.sources.length !== this.meshes.size;
    const next = new Map<string, { source: string; blockersVersion: number; near: string; mesh: TorchMesh }>();
    for (const source of input.sources) {
      const sourceJson = JSON.stringify(source);
      const old = this.meshes.get(source.id);
      if (old && old.source === sourceJson && old.blockersVersion === this.blockersVersion) {
        next.set(source.id, old);
        this.meshes.delete(source.id);
        continue;
      }
      // Só as paredes ao alcance desta tocha entram na conta (as outras não mudam o recorte).
      const near = blockersNear(source, source.reach, input.blockers);
      const volumes = volumesAround(input.volumes, source.x, source.y, source.reach);
      const nearJson = JSON.stringify([near, volumes]);
      if (old && old.source === sourceJson && old.near === nearJson) {
        next.set(source.id, { ...old, blockersVersion: this.blockersVersion });
        this.meshes.delete(source.id);
        continue;
      }
      changed = true;
      next.set(source.id, { source: sourceJson, blockersVersion: this.blockersVersion, near: nearJson, mesh: this.buildMesh(source, near, volumes) });
    }
    for (const { mesh } of this.meshes.values()) this.releaseMesh(mesh);
    this.meshes = next;
    const meshes = [...next.values()].map((entry) => entry.mesh);
    this.torches = meshes.filter((mesh) => !mesh.source.out);
    this.unlit = meshes.filter((mesh) => mesh.source.out);
    return changed;
  }

  private buildMesh(source: LightSource, near: Segment[], volumes: SightVolumes): TorchMesh {
    const vertices: number[] = [];
    const fans: { first: number; count: number }[] = [];
    for (const [dx, dy] of SOFT_ORIGINS) {
      // A origem deslocada não passa para o outro lado de uma parede encostada na tocha.
      const shifted = stopAtWall(source, { x: source.x + dx, y: source.y + dy }, near, volumes);
      const origin: [number, number] = [shifted.x, shifted.y];
      const triangles = fan(origin, lightPolygon({ x: origin[0], y: origin[1] }, source.reach, near, volumes));
      fans.push({ first: vertices.length / 2, count: triangles.length / 2 });
      vertices.push(...triangles);
    }
    const base = source.flame ?? { x: source.x, y: source.y };
    const box = [base.x - FLAME_BOX, base.y - FLAME_BOX, base.x + FLAME_BOX, base.y - FLAME_BOX, base.x - FLAME_BOX, base.y + FLAME_BOX];
    const boxRest = [base.x - FLAME_BOX, base.y + FLAME_BOX, base.x + FLAME_BOX, base.y - FLAME_BOX, base.x + FLAME_BOX, base.y + FLAME_BOX];
    const reach = lightReachWithSlack(source.reach);
    const [left, top, right, bottom] = [source.x - reach, source.y - reach, source.x + reach, source.y + reach];
    const shadeBox = vertexBuffer(this.gl, [left, top, right, top, left, bottom, left, bottom, right, top, right, bottom]);
    return { source, seed: seedOf(source.id), buffer: vertexBuffer(this.gl, vertices), fans, flameBox: vertexBuffer(this.gl, [...box, ...boxRest]), shadeBox };
  }

  /** Sombras do sol (5 versões um pouco diferentes), refeitas quando as paredes ou a direção/comprimento mudam. */
  private ensureShadows(scene: SceneLight) {
    const input = this.input;
    if (!input) return;
    const key = `${this.blockersVersion}|${this.roofVersion}|${scene.sunDirection.map((value) => value.toFixed(3)).join(",")}|${scene.shadowCells.toFixed(3)}`;
    if (key === this.shadowsFor) return;
    this.shadowsFor = key;
    if (this.shadows) this.gl.deleteBuffer(this.shadows.buffer);
    this.shadows = null;
    if (this.roofs.patches) this.gl.deleteBuffer(this.roofs.patches.buffer);
    this.roofs.patches = null;
    if (scene.shadowCells <= 0.01) return;
    // Sol pela janela: o retângulo de cada janela aberta, do comprimento da sombra de uma parede.
    const patches = windowSunPatches(input.windows, input.rooms, { x: scene.sunDirection[0], y: scene.sunDirection[1] }, scene.shadowCells);
    const patchVertices = patches.flatMap((quad) => [
      quad[0],
      quad[1],
      quad[2],
      quad[3],
      quad[4],
      quad[5],
      quad[0],
      quad[1],
      quad[4],
      quad[5],
      quad[6],
      quad[7],
    ]);
    if (patchVertices.length > 0) this.roofs.patches = { buffer: vertexBuffer(this.gl, patchVertices), count: patchVertices.length / 2 };
    const vertices: number[] = [];
    for (let sample = 0; sample < SUN_SAMPLES; sample++) {
      const spread = (sample - (SUN_SAMPLES - 1) / 2) * 0.06;
      const [x, y] = scene.sunDirection;
      const direction = { x: x - y * spread, y: y + x * spread };
      const length = Math.hypot(direction.x, direction.y) || 1;
      for (const quad of sunShadows(input.blockers, { x: direction.x / length, y: direction.y / length }, scene.shadowCells * (0.85 + 0.075 * sample))) {
        vertices.push(quad[0], quad[1], quad[2], quad[3], quad[4], quad[5], quad[0], quad[1], quad[4], quad[5], quad[6], quad[7]);
      }
    }
    this.shadows = { buffer: vertexBuffer(this.gl, vertices), count: vertices.length / 2 };
  }

  private target(width: number, height: number) {
    const { gl } = this;
    if (
      this.size.width === width &&
      this.size.height === height &&
      this.lightTexture &&
      this.shadowTexture &&
      this.shadowBlurTexture &&
      this.roofTexture &&
      this.shadeTexture
    )
      return;
    for (const texture of [this.lightTexture, this.shadowTexture, this.shadowBlurTexture, this.roofTexture, this.shadeTexture])
      if (texture) gl.deleteTexture(texture);
    const make = () =>
      createTexture(gl, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null), gl.NEAREST, gl.CLAMP_TO_EDGE);
    // Mapa de luz em meia precisão quando o aparelho deixa desenhar nela (sem anéis na queda da luz); senão, 8 bits.
    const precise = gl.getExtension("EXT_color_buffer_float") !== null;
    this.lightTexture = precise
      ? createTexture(gl, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, width, height, 0, gl.RGBA, gl.HALF_FLOAT, null), gl.LINEAR, gl.CLAMP_TO_EDGE)
      : createTexture(gl, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null), gl.LINEAR, gl.CLAMP_TO_EDGE);
    this.shadowTexture = make();
    this.shadowBlurTexture = make();
    this.roofTexture = make();
    // a sombra da tocha é lida pixel a pixel (`texelFetch`): 8 bits bastam (a borda sai macia pelo desfoque, B-44)
    this.shadeTexture = make();
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadeFramebuffer);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.shadeTexture, 0);
    this.size = { width, height };
  }

  private setView(program: Program, view: GroundView) {
    const { gl } = this;
    gl.uniform4f(uniformOf(gl, program, "uMapGrid"), view.offsetX, view.offsetY, view.cellPx, 0);
    gl.uniform3f(uniformOf(gl, program, "uStage"), view.stageX, view.stageY, view.scale);
    gl.uniform2f(uniformOf(gl, program, "uScreen"), view.width, view.height);
  }

  /** Desfoca a máscara da sombra do sol: de lado para o meio, de cima de volta para a máscara. */
  private softenShadow(view: GroundView, width: number, height: number) {
    const { gl } = this;
    if (!this.shadowTexture || !this.shadowBlurTexture) return;
    // pixels da máscara (meia resolução) por casa na tela agora
    const cellPx = view.cellPx * view.scale * (width / view.width);
    const radius = Math.min(SHADOW_SOFT_MAX_PX, SHADOW_SOFT_CELLS * cellPx);
    if (radius < 0.75) return;
    // os pesos cobrem 4 passos de cada lado: a gaussiana chega à largura pedida
    const step = radius / 4;
    gl.disable(gl.BLEND);
    gl.useProgram(this.shadowBlur.program);
    useVertices(gl, this.triangle);
    gl.uniform2f(uniformOf(gl, this.shadowBlur, "uCanvas"), width, height);
    for (const [from, to, direction] of [
      [this.shadowTexture, this.shadowBlurTexture, [step / width, 0]],
      [this.shadowBlurTexture, this.shadowTexture, [0, step / height]],
    ] as const) {
      this.drawInto(to, width, height);
      bindTextures(gl, this.shadowBlur, [["uImage", from]]);
      gl.uniform2f(uniformOf(gl, this.shadowBlur, "uStep"), direction[0], direction[1]);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
  }

  /**
   * Desfoca a sombra de objetos e tokens de uma tocha (B-44), só no quadrado dela: de lado para o meio do desfoque do
   * sol (já livre: a sombra do sol foi desfocada antes), de cima de volta para a textura da sombra da tocha. Na borda do
   * quadrado a luz da tocha já é zero, então o que sobrou de fora não aparece.
   */
  private softenTorchShade(view: GroundView, box: WebGLBuffer, width: number, height: number) {
    const { gl } = this;
    if (!this.shadeTexture || !this.shadowBlurTexture) return;
    const cellPx = view.cellPx * view.scale * (width / view.width);
    const radius = Math.min(SHADOW_SOFT_MAX_PX, TORCH_SHADE_SOFT_CELLS * cellPx);
    if (radius < 0.75) return;
    const step = radius / 4;
    const program = this.torchShadeBlur;
    gl.useProgram(program.program);
    this.setView(program, view);
    useVertices(gl, box);
    gl.uniform2f(uniformOf(gl, program, "uCanvas"), width, height);
    // de lado: sombra da tocha -> meio do desfoque
    this.drawInto(this.shadowBlurTexture, width, height);
    bindTextures(gl, program, [["uImage", this.shadeTexture]]);
    gl.uniform2f(uniformOf(gl, program, "uStep"), step / width, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
    // de cima: de volta para a sombra da tocha
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadeFramebuffer);
    gl.viewport(0, 0, width, height);
    bindTextures(gl, program, [["uImage", this.shadowBlurTexture]]);
    gl.uniform2f(uniformOf(gl, program, "uStep"), 0, step / height);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
  }

  private drawInto(texture: WebGLTexture | null, width: number, height: number) {
    const { gl } = this;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.framebuffer);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
    gl.viewport(0, 0, width, height);
  }

  /** As luzes de área no alvo da luz (mistura de soma já ligada). */
  private drawAreaLights(view: GroundView, time: number, scene: SceneLight, heights: HeightMap | null, areas: AreaLight[], shadowsNear: ShadowsNear) {
    const { gl } = this;
    const input = this.input;
    if (!input) return;
    const program = this.areaLight;
    gl.useProgram(program.program);
    this.setView(program, view);
    gl.uniform1f(uniformOf(gl, program, "uTime"), time);
    gl.uniform1f(uniformOf(gl, program, "uScene"), scene.torch);
    // a chama da área fica a 1 casa do chão, no meio; a própria área não faz sombra dela
    if (heights) gl.uniform4f(uniformOf(gl, program, "uHeightArea"), heights.area.x, heights.area.y, heights.area.cols, heights.area.rows);
    for (const area of areas) {
      const emit = area.look.emit;
      if (!emit) continue;
      const center = { x: area.center.x + area.offset.x, y: area.center.y + area.offset.y };
      const reach = area.radius + emit.reach;
      // como nas tochas (B-08): a marcha no mapa de alturas só com algo ao alcance que possa fazer sombra
      gl.uniform1i(uniformOf(gl, program, "uUseHeights"), heights !== null && shadowsNear(center.x, center.y, lightReachWithSlack(reach)) ? 1 : 0);
      gl.uniform2f(uniformOf(gl, program, "uCenter"), center.x, center.y);
      // a chama da área fica a 1 casa do chão (do relevo, ali), no meio; a própria área não faz sombra dela
      gl.uniform1f(uniformOf(gl, program, "uTorchHeight"), this.groundHeight(center.x, center.y) + 1);
      gl.uniform2f(uniformOf(gl, program, "uOffset"), area.offset.x, area.offset.y);
      gl.uniform4f(uniformOf(gl, program, "uBox"), ...area.box);
      gl.uniform1f(uniformOf(gl, program, "uRadius"), area.radius * 0.8);
      gl.uniform1f(uniformOf(gl, program, "uReach"), emit.reach);
      gl.uniform1f(uniformOf(gl, program, "uTorchSkip"), area.radius);
      gl.uniform1f(uniformOf(gl, program, "uSeed"), area.seed);
      gl.uniform1f(uniformOf(gl, program, "uStrength"), emit.strength);
      gl.uniform3f(uniformOf(gl, program, "uColor"), ...emit.color);
      gl.uniform1i(uniformOf(gl, program, "uFlicker"), emit.flicker === "fire" ? 1 : emit.flicker === "spark" ? 2 : 0);
      bindTextures(gl, program, [
        ["uMask", area.mask],
        ["uHeights", heights ? heights.texture : this.blank],
      ]);
      const fan = this.areaFan(center, reach, input.blockers, input.volumes);
      useVertices(gl, fan.buffer);
      gl.drawArrays(gl.TRIANGLES, 0, fan.count);
    }
  }

  /** A escuridão: a caixa de cada uma multiplica a luz. */
  private drawDarkness(view: GroundView, areas: AreaLight[]) {
    const { gl } = this;
    const program = this.areaDark;
    gl.useProgram(program.program);
    this.setView(program, view);
    gl.blendFunc(gl.DST_COLOR, gl.ZERO);
    for (const area of areas) {
      const [x, y, w, h] = area.box;
      const [ox, oy] = [x + area.offset.x, y + area.offset.y];
      gl.uniform4f(uniformOf(gl, program, "uBox"), ...area.box);
      gl.uniform2f(uniformOf(gl, program, "uOffset"), area.offset.x, area.offset.y);
      bindTextures(gl, program, [["uMask", area.mask]]);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.boxBuffer);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([ox, oy, ox + w, oy, ox, oy + h, ox, oy + h, ox + w, oy, ox + w, oy + h]), gl.DYNAMIC_DRAW);
      useVertices(gl, this.boxBuffer);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    }
    gl.blendFunc(gl.ONE, gl.ONE);
  }

  /** O leque de uma luz de área (guardado por meio e alcance, até as paredes mudarem). */
  private areaFan(center: { x: number; y: number }, reach: number, blockers: Segment[], volumes: SightVolumes): { buffer: WebGLBuffer; count: number } {
    const key = [center.x.toFixed(3), center.y.toFixed(3), reach.toFixed(3)].join("|");
    const known = this.areaFans.get(key);
    if (known) return known;
    const polygon = lightPolygon(center, reach, blockersNear(center, reach, blockers), volumes);
    const points: number[] = [];
    for (let index = 0; index < polygon.length; index += 2) {
      const next = (index + 2) % polygon.length;
      points.push(center.x, center.y, polygon[index], polygon[index + 1], polygon[next], polygon[next + 1]);
    }
    const fan = { buffer: vertexBuffer(this.gl, points), count: points.length / 2 };
    // arrastando, o meio muda a cada quadro: não guarda leque de mais
    if (this.areaFans.size > 64) this.releaseAreaFans();
    this.areaFans.set(key, fan);
    return fan;
  }

  private releaseAreaFans() {
    for (const fan of this.areaFans.values()) this.gl.deleteBuffer(fan.buffer);
    this.areaFans.clear();
  }

  /**
   * Mapa de luz para um desenho de `width` × `height`: sai no canto de baixo à esquerda do canvas, na meia resolução,
   * e devolve esse tamanho (o pedaço a copiar; `null` sem luz). `time` em segundos.
   */
  renderLight(
    view: GroundView,
    time: number,
    width: number,
    height: number,
    extraShadow?: (width: number, height: number) => void,
    heights: HeightMap | null = null,
    areaLights: AreaLight[] = [],
    darkness: AreaLight[] = [],
    shadowsNear: ShadowsNear = () => true,
  ): { width: number; height: number } | null {
    const { gl } = this;
    const input = this.input;
    if (!input) return null;
    // Troca suave da luz da cena, contada desde a mudança (pelo relógio real).
    const k = Math.min(1, (performance.now() - this.fadeStart) / 1000 / SCENE_BLEND_SECONDS);
    this.current = blendSceneLight(this.fadeFrom, this.goal, k);
    const scene = this.current;
    // A luz é suave: calculada em meia resolução e esticada com filtro na saída.
    const lightWidth = Math.max(1, Math.ceil(width / 2));
    const lightHeight = Math.max(1, Math.ceil(height / 2));
    this.target(lightWidth, lightHeight);
    this.ensureShadows(scene);
    // 1. Máscara das sombras do sol.
    this.mark("lightSunShadow");
    this.drawInto(this.shadowTexture, lightWidth, lightHeight);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    if (this.shadows) {
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      gl.useProgram(this.shadow.program);
      this.setView(this.shadow, view);
      gl.uniform1f(uniformOf(gl, this.shadow, "uWeight"), 1 / SUN_SAMPLES);
      useVertices(gl, this.shadows.buffer);
      gl.drawArrays(gl.TRIANGLES, 0, this.shadows.count);
      gl.disable(gl.BLEND);
    }
    // Sombra do relevo (docs/design/relevo.md), na mesma máscara.
    this.mark("lightReliefShadow");
    extraShadow?.(lightWidth, lightHeight);
    // Sombra de objetos e tokens pelo mapa de alturas (docs/design/sombras.md), na mesma máscara, pela maior.
    this.mark("lightHeightShadow");
    if (heights && scene.shadowCells > 0.01) {
      gl.useProgram(this.heightSun.program);
      this.setView(this.heightSun, view);
      useVertices(gl, this.triangle);
      gl.uniform2f(uniformOf(gl, this.heightSun, "uCanvas"), lightWidth, lightHeight);
      gl.uniform2f(uniformOf(gl, this.heightSun, "uSunDir"), scene.sunDirection[0], scene.sunDirection[1]);
      gl.uniform1f(uniformOf(gl, this.heightSun, "uShadowCells"), scene.shadowCells);
      gl.uniform4f(uniformOf(gl, this.heightSun, "uHeightArea"), heights.area.x, heights.area.y, heights.area.cols, heights.area.rows);
      bindTextures(gl, this.heightSun, [["uHeights", heights.texture]]);
      gl.enable(gl.BLEND);
      gl.blendEquation(gl.MAX);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.blendEquation(gl.FUNC_ADD);
      gl.disable(gl.BLEND);
    }
    // Borda macia: a máscara inteira desfocada (de lado e de cima), na largura de SHADOW_SOFT_CELLS casas.
    this.mark("lightShadowBlur");
    if (scene.shadowCells > 0.01) this.softenShadow(view, lightWidth, lightHeight);
    // 1b. Telhado invisível: cômodos (1) e o sol das janelas por cima (0).
    this.mark("lightRoofAmbient");
    this.drawInto(this.roofTexture, lightWidth, lightHeight);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(this.shadow.program);
    this.setView(this.shadow, view);
    if (this.roofs.rooms) {
      gl.uniform1f(uniformOf(gl, this.shadow, "uWeight"), 1);
      useVertices(gl, this.roofs.rooms.buffer);
      gl.drawArrays(gl.TRIANGLES, 0, this.roofs.rooms.count);
    }
    if (this.roofs.patches) {
      gl.uniform1f(uniformOf(gl, this.shadow, "uWeight"), 0);
      useVertices(gl, this.roofs.patches.buffer);
      gl.drawArrays(gl.TRIANGLES, 0, this.roofs.patches.count);
    }
    // 2. Ambiente + sol fora da sombra (dentro dos cômodos, a luz de dentro).
    this.drawInto(this.lightTexture, lightWidth, lightHeight);
    gl.useProgram(this.ambient.program);
    useVertices(gl, this.triangle);
    gl.uniform2f(uniformOf(gl, this.ambient, "uCanvas"), lightWidth, lightHeight);
    gl.uniform3f(uniformOf(gl, this.ambient, "uAmbient"), ...scene.ambient);
    gl.uniform3f(uniformOf(gl, this.ambient, "uSun"), ...scene.sun);
    gl.uniform1f(uniformOf(gl, this.ambient, "uIndoor"), INDOOR_SUN);
    if (this.shadowTexture && this.roofTexture)
      bindTextures(gl, this.ambient, [
        ["uShadow", this.shadowTexture],
        ["uRoof", this.roofTexture],
      ]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    // 3. Tochas: cada recorte, somado.
    this.mark("lightTorchMap");
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.useProgram(this.torch.program);
    this.setView(this.torch, view);
    gl.uniform1f(uniformOf(gl, this.torch, "uTime"), time);
    gl.uniform1f(uniformOf(gl, this.torch, "uWeight"), 1 / SOFT_ORIGINS.length);
    // Sombra de objetos e tokens pelo mapa de alturas (docs/design/sombras.md): calculada uma vez por tocha, no quadrado
    // em volta dela, e lida pelos 4 leques (B-39); sem o mapa de alturas, a luz de antes.
    if (heights) {
      gl.useProgram(this.torchShade.program);
      this.setView(this.torchShade, view);
      gl.uniform1i(uniformOf(gl, this.torchShade, "uUseHeights"), 1);
      gl.uniform4f(uniformOf(gl, this.torchShade, "uHeightArea"), heights.area.x, heights.area.y, heights.area.cols, heights.area.rows);
      // de volta à tocha: a primeira sem sombra por perto não passa pelo `shadowed` e desenharia com o programa errado
      gl.useProgram(this.torch.program);
    }
    for (const mesh of this.torches) {
      // B-08: a marcha (16 leituras por pixel) só onde algo ao alcance pode fazer sombra; sem nada, ela não acharia
      // sombra nenhuma, e era ~80% do custo do mapa das tochas
      const shadowed = heights !== null && shadowsNear(mesh.source.x, mesh.source.y, lightReachWithSlack(mesh.source.reach));
      if (shadowed && heights) {
        this.mark("lightTorchShade");
        gl.disable(gl.BLEND);
        gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadeFramebuffer);
        gl.useProgram(this.torchShade.program);
        gl.uniform2f(uniformOf(gl, this.torchShade, "uCenter"), mesh.source.x, mesh.source.y);
        // a altura da chama conta do chão do relevo onde a luz está
        gl.uniform1f(uniformOf(gl, this.torchShade, "uTorchHeight"), mesh.source.height + this.groundHeight(mesh.source.x, mesh.source.y));
        gl.uniform1f(uniformOf(gl, this.torchShade, "uTorchSkip"), mesh.source.skip);
        bindTextures(gl, this.torchShade, [["uHeights", heights.texture]]);
        useVertices(gl, mesh.shadeBox);
        gl.drawArrays(gl.TRIANGLES, 0, 6);
        this.softenTorchShade(view, mesh.shadeBox, lightWidth, lightHeight);
        this.mark("lightTorchMap");
        this.drawInto(this.lightTexture, lightWidth, lightHeight);
        gl.enable(gl.BLEND);
        gl.useProgram(this.torch.program);
      }
      gl.uniform1i(uniformOf(gl, this.torch, "uShaded"), shadowed ? 1 : 0);
      bindTextures(gl, this.torch, [["uShade", shadowed && this.shadeTexture ? this.shadeTexture : this.blank]]);
      gl.uniform2f(uniformOf(gl, this.torch, "uCenter"), mesh.source.x, mesh.source.y);
      gl.uniform1f(uniformOf(gl, this.torch, "uReach"), mesh.source.reach);
      gl.uniform1f(uniformOf(gl, this.torch, "uSeed"), mesh.seed);
      gl.uniform1f(uniformOf(gl, this.torch, "uStrength"), scene.torch);
      const color = mesh.source.color;
      gl.uniform1f(uniformOf(gl, this.torch, "uTinted"), color ? 1 : 0);
      gl.uniform3f(uniformOf(gl, this.torch, "uColor"), ...(color ?? [1, 1, 1]));
      gl.uniform1i(uniformOf(gl, this.torch, "uFlicker"), FLICKER_CODE[mesh.source.flicker]);
      useVertices(gl, mesh.buffer);
      for (const part of mesh.fans) gl.drawArrays(gl.TRIANGLES, part.first, part.count);
    }
    // 3b. Efeitos que acendem luz (docs/design/efeitos.md): o leque parado nas paredes, somado como as tochas.
    this.mark("lightAreas");
    if (areaLights.length > 0) this.drawAreaLights(view, time, scene, heights, areaLights, shadowsNear);
    // 3c. Escuridão: multiplica a luz na caixa de cada uma.
    if (darkness.length > 0) this.drawDarkness(view, darkness);
    gl.disable(gl.BLEND);
    // 4. Para o canvas, com o brilho mínimo, na meia resolução do mapa de luz (B-08): no canto de baixo à esquerda do
    // canvas; quem chama copia só esse pedaço, e a camada da luz o estica para a tela (a luz é macia; em resolução
    // cheia, esta passada e a cópia dela custavam como um passo de tela cheia a mais na placa integrada).
    this.mark("lightOut");
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, lightWidth, lightHeight);
    gl.useProgram(this.lightOut.program);
    useVertices(gl, this.triangle);
    gl.uniform2f(uniformOf(gl, this.lightOut, "uCanvas"), lightWidth, lightHeight);
    this.setView(this.lightOut, view);
    const frame = input.frame;
    gl.uniform3f(uniformOf(gl, this.lightOut, "uFrame"), frame?.cols ?? 0, frame?.rows ?? 0, frame ? 1 : 0);
    const open = this.current;
    gl.uniform3f(uniformOf(gl, this.lightOut, "uOpen"), open.ambient[0] + open.sun[0], open.ambient[1] + open.sun[1], open.ambient[2] + open.sun[2]);
    const [red, green, blue] = input.floor?.color ?? [0, 0, 0];
    gl.uniform3f(uniformOf(gl, this.lightOut, "uFloor"), red, green, blue);
    gl.uniform1f(uniformOf(gl, this.lightOut, "uLift"), input.floor?.lifts ? 1 : 0);
    if (this.lightTexture) bindTextures(gl, this.lightOut, [["uLight", this.lightTexture]]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    return { width: lightWidth, height: lightHeight };
  }

  /** Chamas, faíscas e brilho no canvas (já ligado, limpo e do tamanho certo). */
  renderFlames(view: GroundView, time: number) {
    const { gl } = this;
    if (!this.input || this.torches.length === 0) return;
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(this.flame.program);
    this.setView(this.flame, view);
    gl.uniform1f(uniformOf(gl, this.flame, "uTime"), time);
    gl.uniform1f(uniformOf(gl, this.flame, "uTorch"), this.current.torch);
    for (const mesh of this.torches) {
      // a fonte fixa com desenho tem chama e brilho próprios (passo das fontes de luz)
      if (mesh.source.model) continue;
      const base = mesh.source.flame ?? { x: mesh.source.x, y: mesh.source.y };
      gl.uniform2f(uniformOf(gl, this.flame, "uFlame"), base.x, base.y);
      gl.uniform1f(uniformOf(gl, this.flame, "uSeed"), mesh.seed);
      useVertices(gl, mesh.flameBox);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    }
    gl.disable(gl.BLEND);
  }

  /** As fontes fixas com desenho, com a semente de tremor de cada uma (a mesma da luz no chão). */
  fixedModels(): TorchDraw[] {
    const models: TorchDraw[] = [];
    for (const mesh of this.torches) if (mesh.source.model) models.push({ ...mesh.source.model, seed: mesh.seed });
    for (const mesh of this.unlit) if (mesh.source.model) models.push({ ...mesh.source.model, seed: mesh.seed, out: true });
    return models;
  }

  /** Altura do chão do relevo (casas) num ponto, para a altura das luzes (o renderizador liga ao dos objetos). */
  groundHeight: (x: number, y: number) => number = () => 0;

  /** Luz da cena agora (no meio de uma troca, a misturada). */
  get scene(): SceneLight {
    return this.current;
  }

  get active(): boolean {
    return this.input !== null;
  }

  get hasTorches(): boolean {
    return this.torches.length > 0;
  }

  /** Luz de dia na cena: a luz da tocha quase não aparece, e a chama pode ficar parada. */
  get daylight(): boolean {
    return !!this.input && lightBand(this.input.minutes, this.input.moon) === "day";
  }

  /** Alguma tocha (a chama ou a luz até o alcance) aparece na tela: só então a tremulação pede quadros. */
  torchesOnScreen(view: GroundView): boolean {
    return this.torches.some(({ source }) => cellRectOnScreen(view, source.x - source.reach, source.y - source.reach, source.reach * 2, source.reach * 2));
  }

  /** A troca de luz da cena ainda está no meio (precisa de mais quadros para chegar). */
  get settling(): boolean {
    return this.input !== null && performance.now() - this.fadeStart < SCENE_BLEND_SECONDS * 1000 + 100;
  }

  dispose() {
    this.releaseTorches();
    this.releaseAreaFans();
    this.gl.deleteBuffer(this.boxBuffer);
    this.gl.deleteProgram(this.areaLight.program);
    this.gl.deleteProgram(this.areaDark.program);
    this.gl.deleteProgram(this.shadowBlur.program);
    this.gl.deleteProgram(this.torchShadeBlur.program);
    this.gl.deleteProgram(this.torchShade.program);
    this.gl.deleteFramebuffer(this.shadeFramebuffer);
    if (this.shadows) this.gl.deleteBuffer(this.shadows.buffer);
    for (const roof of [this.roofs.rooms, this.roofs.patches]) if (roof) this.gl.deleteBuffer(roof.buffer);
    for (const texture of [this.lightTexture, this.shadowTexture, this.shadowBlurTexture, this.roofTexture, this.shadeTexture, this.blank])
      if (texture) this.gl.deleteTexture(texture);
  }
}
