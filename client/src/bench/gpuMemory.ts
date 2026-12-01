/**
 * Memória das texturas do mapa (B-08, teste de desempenho): quanto a placa guarda em texturas criadas ou refeitas
 * enquanto o medidor está ligado. Envolve `texImage2D`/`texStorage2D`/`texImage3D`/`texStorage3D`/`deleteTexture` do
 * WebGL2 na primeira vez; as texturas criadas antes disso (as do começo do app) não entram, então o número é um piso.
 * Só o nível 0 conta (mipmaps somam até um terço a mais).
 */

/** Bytes por pixel dos formatos internos que o mapa usa; o resto conta como 4. */
function bytesPerPixel(gl: WebGL2RenderingContext, format: number): number {
  switch (format) {
    case gl.R8:
    case gl.R8UI:
    case gl.LUMINANCE:
    case gl.ALPHA:
      return 1;
    case gl.RG8:
    case gl.R16F:
      return 2;
    case gl.RGBA16F:
    case gl.RG32F:
      return 8;
    case gl.RGBA32F:
      return 16;
    default:
      return 4;
  }
}

const sizes = new Map<WebGLTexture, number>();
let installed = false;
let tracking = false;

const numberAt = (args: unknown[], index: number): number | null => {
  const value = args[index];
  return typeof value === "number" ? value : null;
};

/** Largura e altura de uma imagem passada ao `texImage2D` (canvas, imagem, bitmap, vídeo). */
function sourceSize(source: unknown): { width: number; height: number } | null {
  if (typeof source !== "object" || source === null) return null;
  const width = Reflect.get(source, "naturalWidth") ?? Reflect.get(source, "videoWidth") ?? Reflect.get(source, "width");
  const height = Reflect.get(source, "naturalHeight") ?? Reflect.get(source, "videoHeight") ?? Reflect.get(source, "height");
  return typeof width === "number" && typeof height === "number" ? { width, height } : null;
}

/** A textura presa ao alvo agora (2D ou camadas). */
function boundTexture(gl: WebGL2RenderingContext, target: number): WebGLTexture | null {
  const binding = target === gl.TEXTURE_2D_ARRAY ? gl.TEXTURE_BINDING_2D_ARRAY : target === gl.TEXTURE_3D ? gl.TEXTURE_BINDING_3D : gl.TEXTURE_BINDING_2D;
  const texture: unknown = gl.getParameter(binding);
  return texture instanceof WebGLTexture ? texture : null;
}

function wrap(name: "texImage2D" | "texStorage2D" | "texImage3D" | "texStorage3D", measure: (gl: WebGL2RenderingContext, args: unknown[]) => number | null) {
  const prototype = WebGL2RenderingContext.prototype;
  const original: unknown = Reflect.get(prototype, name);
  if (typeof original !== "function") return;
  Object.defineProperty(prototype, name, {
    configurable: true,
    writable: true,
    value: function (this: WebGL2RenderingContext, ...args: unknown[]) {
      if (tracking) {
        const target = numberAt(args, 0);
        const bytes = measure(this, args);
        const texture = target === null ? null : boundTexture(this, target);
        // nível 0 só: os outros são mipmaps da mesma textura (no `texStorage`, o 2º argumento é a quantidade de níveis)
        const firstLevel = name.startsWith("texStorage") || numberAt(args, 1) === 0;
        if (texture && bytes !== null && firstLevel) sizes.set(texture, bytes);
      }
      return Reflect.apply(original, this, args);
    },
  });
}

function install() {
  if (installed) return;
  installed = true;
  wrap("texImage2D", (gl, args) => {
    const format = numberAt(args, 2);
    if (format === null) return null;
    // (alvo, nível, formato, largura, altura, borda, …) ou (alvo, nível, formato, formato, tipo, imagem)
    const width = numberAt(args, 3);
    const height = numberAt(args, 4);
    if (args.length >= 8 && width !== null && height !== null) return width * height * bytesPerPixel(gl, format);
    const size = sourceSize(args[5]);
    return size ? size.width * size.height * bytesPerPixel(gl, format) : null;
  });
  wrap("texStorage2D", (gl, args) => {
    const format = numberAt(args, 2);
    const width = numberAt(args, 3);
    const height = numberAt(args, 4);
    return format !== null && width !== null && height !== null ? width * height * bytesPerPixel(gl, format) : null;
  });
  wrap("texImage3D", (gl, args) => {
    const format = numberAt(args, 2);
    const width = numberAt(args, 3);
    const height = numberAt(args, 4);
    const depth = numberAt(args, 5);
    return format !== null && width !== null && height !== null && depth !== null ? width * height * depth * bytesPerPixel(gl, format) : null;
  });
  wrap("texStorage3D", (gl, args) => {
    const format = numberAt(args, 2);
    const width = numberAt(args, 3);
    const height = numberAt(args, 4);
    const depth = numberAt(args, 5);
    return format !== null && width !== null && height !== null && depth !== null ? width * height * depth * bytesPerPixel(gl, format) : null;
  });
  const prototype = WebGL2RenderingContext.prototype;
  const deleteTexture = prototype.deleteTexture;
  prototype.deleteTexture = function (this: WebGL2RenderingContext, texture: WebGLTexture | null) {
    if (texture) sizes.delete(texture);
    deleteTexture.call(this, texture);
  };
}

/** Começa a anotar as texturas criadas ou refeitas daqui em diante. */
export function startGpuMemory() {
  install();
  tracking = true;
}

export function stopGpuMemory() {
  tracking = false;
  sizes.clear();
}

/** MB das texturas anotadas que ainda estão vivas. */
export function gpuMemoryMb(): number {
  let total = 0;
  for (const bytes of sizes.values()) total += bytes;
  return Math.round((total / 1048576) * 10) / 10;
}
