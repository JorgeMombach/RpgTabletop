// Gera os ícones do app do mestre: assets/icon.ico (Windows), assets/icon.png 512 px (macOS/Linux) e
// assets/splash.bmp (aparece enquanto o .exe portátil do Windows extrai o app) e assets/instalador-lateral.bmp (faixa das
// telas de começo e fim do instalador do Windows).
// Desenho aprovado no B-33 (docs/design/logo-teste.html, bateria 5, D1): quadrado escuro liso com o escudo em
// contorno que vira a cabeça do dragão e o J em MedievalSharp. Os caminhos vêm de assets/logo.svg e, de 32 px para
// baixo, de assets/logo-pequeno.svg (traço mais grosso, sem o olho), os dois gerados por scripts/make-logo.mjs.
// Desenhado no canvas do Electron. Rodar: npm run icon (depois de npm run logo, se o logo mudou).
const { app, BrowserWindow } = require("electron");
const { mkdirSync, readFileSync, writeFileSync } = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const SIZES = [16, 24, 32, 48, 64, 128, 256];

/** Os `<path>` de um SVG do logo, com o preenchimento e o traço de cada um (o SVG é gerado: atributos fixos). */
function logoShapes(file) {
  const svg = readFileSync(path.join(root, "assets", file), "utf8");
  return [...svg.matchAll(/<path ([^>]*?)\/>/g)].map(([, attributes]) => {
    const attribute = (name) => attributes.match(new RegExp(`(?:^| )${name}="([^"]*)"`))?.[1];
    return {
      d: attribute("d"),
      fill: attribute("fill"),
      stroke: attribute("stroke"),
      strokeWidth: Number(attribute("stroke-width") ?? 0),
    };
  });
}

/** Roda na página: desenha o ícone em `n` px num canvas. Coordenadas do desenho em 256 × 256. */
function pageCode(shapes) {
  /** O ícone em `n` px, desenhado a partir de (x, y) num contexto já existente. */
  function icon(ctx, n, x = 0, y = 0) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(n / 256, n / 256);
    ctx.beginPath();
    ctx.roundRect(4, 4, 248, 248, 52);
    ctx.fillStyle = "#1b161f";
    ctx.fill();
    ctx.lineJoin = "round";
    for (const shape of n <= 32 ? shapes.small : shapes.full) {
      const outline = new Path2D(shape.d);
      if (shape.fill && shape.fill !== "none") {
        ctx.fillStyle = shape.fill;
        ctx.fill(outline);
      }
      if (shape.stroke && shape.strokeWidth > 0) {
        ctx.strokeStyle = shape.stroke;
        ctx.lineWidth = shape.strokeWidth;
        ctx.stroke(outline);
      }
    }
    ctx.restore();
  }

  window.iconPixels = (n) => {
    const c = document.createElement("canvas");
    c.width = c.height = n;
    const ctx = c.getContext("2d");
    icon(ctx, n);
    return Array.from(ctx.getImageData(0, 0, n, n).data);
  };

  // Tela de abertura do .exe portátil e faixa do instalador: o ícone no fundo tinta, com o brilho de bronze da tela de entrada.
  window.splashPixels = (w, h, size) => {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#141218";
    ctx.fillRect(0, 0, w, h);
    const glow = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, Math.max(w, h) * 0.45);
    glow.addColorStop(0, "rgba(169, 132, 79, 0.18)");
    glow.addColorStop(1, "rgba(169, 132, 79, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);
    icon(ctx, size, Math.round((w - size) / 2), Math.round((h - size) / 2));
    return Array.from(ctx.getImageData(0, 0, w, h).data);
  };
}

/** Bitmap 32 bpp (BGRA, de baixo para cima) + máscara AND, no formato que o ICO espera. */
function bitmap(size, px) {
  const header = Buffer.alloc(40);
  header.writeUInt32LE(40, 0);
  header.writeInt32LE(size, 4);
  header.writeInt32LE(size * 2, 8); // altura dobrada: cor + máscara
  header.writeUInt16LE(1, 12);
  header.writeUInt16LE(32, 14);
  const pixels = Buffer.alloc(size * size * 4);
  for (let row = 0; row < size; row++) {
    for (let col = 0; col < size; col++) {
      const i = (row * size + col) * 4;
      const o = ((size - 1 - row) * size + col) * 4;
      pixels[o] = px[i + 2];
      pixels[o + 1] = px[i + 1];
      pixels[o + 2] = px[i];
      pixels[o + 3] = px[i + 3];
    }
  }
  const maskRow = Math.ceil(size / 32) * 4;
  return Buffer.concat([header, pixels, Buffer.alloc(maskRow * size)]);
}

function ico(images) {
  const dir = Buffer.alloc(6 + 16 * images.length);
  dir.writeUInt16LE(1, 2); // tipo: ícone
  dir.writeUInt16LE(images.length, 4);
  let offset = dir.length;
  images.forEach(({ size, data }, i) => {
    const e = 6 + i * 16;
    dir.writeUInt8(size >= 256 ? 0 : size, e); // 0 = 256
    dir.writeUInt8(size >= 256 ? 0 : size, e + 1);
    dir.writeUInt16LE(1, e + 4); // planos
    dir.writeUInt16LE(32, e + 6); // bpp
    dir.writeUInt32LE(data.length, e + 8);
    dir.writeUInt32LE(offset, e + 12);
    offset += data.length;
  });
  return Buffer.concat([dir, ...images.map((img) => img.data)]);
}

/** BMP 24 bpp (o lançador do .exe portátil só aceita BMP), de baixo para cima, BGR. */
function bmp(width, height, px) {
  const stride = Math.ceil((width * 3) / 4) * 4;
  const pixels = Buffer.alloc(stride * height);
  for (let row = 0; row < height; row++) {
    for (let col = 0; col < width; col++) {
      const i = (row * width + col) * 4;
      const o = (height - 1 - row) * stride + col * 3;
      pixels[o] = px[i + 2];
      pixels[o + 1] = px[i + 1];
      pixels[o + 2] = px[i];
    }
  }
  const header = Buffer.alloc(54);
  header.write("BM", 0);
  header.writeUInt32LE(54 + pixels.length, 2);
  header.writeUInt32LE(54, 10);
  header.writeUInt32LE(40, 14);
  header.writeInt32LE(width, 18);
  header.writeInt32LE(height, 22);
  header.writeUInt16LE(1, 26);
  header.writeUInt16LE(24, 28);
  header.writeUInt32LE(pixels.length, 34);
  return Buffer.concat([header, pixels]);
}

app.whenReady().then(async () => {
  const win = new BrowserWindow({ show: false, webPreferences: { offscreen: true } });
  await win.loadURL("data:text/html;charset=utf-8,<!doctype html><body>");
  const shapes = { full: logoShapes("logo.svg"), small: logoShapes("logo-pequeno.svg") };
  await win.webContents.executeJavaScript(`(${pageCode.toString()})(${JSON.stringify(shapes)}); true`);
  const pixels = (expr) => win.webContents.executeJavaScript(expr);

  const dir = path.join(root, "assets");
  mkdirSync(dir, { recursive: true });
  const images = [];
  for (const size of SIZES) images.push({ size, data: bitmap(size, await pixels(`iconPixels(${size})`)) });
  writeFileSync(path.join(dir, "icon.ico"), ico(images));
  console.log(`✓ assets/icon.ico (${SIZES.join(", ")} px)`);

  // PNG 512 para macOS e Linux: o canvas já codifica.
  const png = await pixels(
    `(() => { const c = document.createElement("canvas"); c.width = c.height = 512; const d = c.getContext("2d"); d.putImageData(new ImageData(new Uint8ClampedArray(iconPixels(512)), 512, 512), 0, 0); return c.toDataURL("image/png"); })()`,
  );
  writeFileSync(path.join(dir, "icon.png"), Buffer.from(png.split(",")[1], "base64"));
  console.log("✓ assets/icon.png (512 px)");

  writeFileSync(path.join(dir, "splash.bmp"), bmp(320, 200, await pixels("splashPixels(320, 200, 128)")));
  console.log("✓ assets/splash.bmp (320 × 200 px)");

  writeFileSync(path.join(dir, "instalador-lateral.bmp"), bmp(164, 314, await pixels("splashPixels(164, 314, 112)")));
  console.log("✓ assets/instalador-lateral.bmp (164 × 314 px)");
  app.quit();
});
