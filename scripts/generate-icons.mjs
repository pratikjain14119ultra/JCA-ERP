import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');

// Architectural Cube Palette
const COLOR_SLATE_TOP = [36, 51, 51];      // #243333
const COLOR_SLATE_BOTTOM = [26, 38, 38];   // #1A2626
const COLOR_COPPER_LIGHT = [212, 136, 83]; // #D48853
const COLOR_COPPER_MAIN = [200, 125, 75];  // #C87D4B
const COLOR_COPPER_DARK = [166, 98, 56];   // #A66238
const COLOR_PLATINUM = [216, 220, 221];    // #D8DCDD
const COLOR_PLATINUM_HI = [245, 247, 247]; // #F5F7F7

// Vector helpers in normalized [0, 1] x [0, 1] space
function pointInPoly(x, y, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0], yi = poly[i][1];
    const xj = poly[j][0], yj = poly[j][1];
    const intersect = (yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function pointInRoundRect(x, y, rx, ry, rw, rh, rad) {
  if (x < rx || x > rx + rw || y < ry || y > ry + rh) return false;
  const cx = Math.max(rx + rad, Math.min(x, rx + rw - rad));
  const cy = Math.max(ry + rad, Math.min(y, ry + rh - rad));
  const dx = x - cx;
  const dy = y - cy;
  return dx * dx + dy * dy <= rad * rad;
}

function blend(bg, fg, alpha) {
  const a = Math.max(0, Math.min(1, alpha));
  return [
    bg[0] * (1 - a) + fg[0] * a,
    bg[1] * (1 - a) + fg[1] * a,
    bg[2] * (1 - a) + fg[2] * a,
    255,
  ];
}

// Isometric Cube Geometry (normalized coords)
const TOP_FACE = [
  [0.50, 0.14],
  [0.82, 0.32],
  [0.50, 0.50],
  [0.18, 0.32],
];

const LEFT_FACE = [
  [0.18, 0.34],
  [0.49, 0.515],
  [0.49, 0.87],
  [0.18, 0.695],
];

const RIGHT_FACE = [
  [0.51, 0.515],
  [0.82, 0.34],
  [0.82, 0.695],
  [0.51, 0.87],
];

// Geometric "J" carved cleanly inside the Top + Left Copper Faces
const J_TOP_BAR = [
  [0.37, 0.27],
  [0.61, 0.27],
  [0.52, 0.34],
  [0.37, 0.34],
];
const J_LEFT_STEM = [
  [0.36, 0.48],
  [0.435, 0.52],
  [0.435, 0.78],
  [0.255, 0.68],
  [0.255, 0.57],
  [0.315, 0.605],
  [0.315, 0.66],
  [0.36, 0.685],
];

// Three crisp isometric horizontal bars forming an "E" (3-tier ledger architecture) on Right Platinum face
// Right face spans x: 0.51 -> 0.82, sloped upward by dy/dx = -0.175/0.31
function makeRightBar(yStartAtLeft, height) {
  const x0 = 0.56;
  const x1 = 0.78;
  const slope = (0.34 - 0.515) / (0.82 - 0.51); // ~ -0.5645
  const dy = slope * (x1 - x0);
  const yL0 = yStartAtLeft;
  const yL1 = yStartAtLeft + height;
  const yR0 = yL0 + dy;
  const yR1 = yL1 + dy;
  return [
    [x0, yL0],
    [x1, yR0],
    [x1, yR1],
    [x0, yL1],
  ];
}

const E_SPINE = [
  [0.555, 0.525],
  [0.615, 0.491],
  [0.615, 0.775],
  [0.555, 0.809],
];
const E_BAR_TOP = makeRightBar(0.525, 0.062);
const E_BAR_MID = makeRightBar(0.635, 0.058);
const E_BAR_BOT = makeRightBar(0.745, 0.064);

function samplePixel(nx, ny) {
  const outer = pointInRoundRect(nx, ny, 0.03, 0.03, 0.94, 0.94, 0.21);
  if (!outer) return [0, 0, 0, 0];

  // Tile gradient background
  const t = Math.max(0, Math.min(1, (nx + ny) * 0.5));
  let rgba = [
    COLOR_SLATE_TOP[0] * (1 - t) + COLOR_SLATE_BOTTOM[0] * t,
    COLOR_SLATE_TOP[1] * (1 - t) + COLOR_SLATE_BOTTOM[1] * t,
    COLOR_SLATE_TOP[2] * (1 - t) + COLOR_SLATE_BOTTOM[2] * t,
    255,
  ];

  // Crisp subtle copper outer rim inside rounded rect
  const innerBg = pointInRoundRect(nx, ny, 0.058, 0.058, 0.884, 0.884, 0.185);
  if (!innerBg) {
    return blend(rgba, COLOR_COPPER_MAIN, 0.85);
  }

  // Subtle architectural inner bezel line
  const innerRimOuter = pointInRoundRect(nx, ny, 0.078, 0.078, 0.844, 0.844, 0.17);
  const innerRimInner = pointInRoundRect(nx, ny, 0.088, 0.088, 0.824, 0.824, 0.16);
  if (innerRimOuter && !innerRimInner) {
    rgba = blend(rgba, COLOR_PLATINUM, 0.18);
  }

  // Cube Top Face (Warm Copper-Terracotta light face)
  if (pointInPoly(nx, ny, TOP_FACE)) {
    const shade = [
      COLOR_COPPER_LIGHT[0] * (1 - t * 0.25) + COLOR_COPPER_MAIN[0] * (t * 0.25),
      COLOR_COPPER_LIGHT[1] * (1 - t * 0.25) + COLOR_COPPER_MAIN[1] * (t * 0.25),
      COLOR_COPPER_LIGHT[2] * (1 - t * 0.25) + COLOR_COPPER_MAIN[2] * (t * 0.25),
    ];
    rgba = [shade[0], shade[1], shade[2], 255];
    if (pointInPoly(nx, ny, J_TOP_BAR)) {
      rgba = [COLOR_SLATE_BOTTOM[0], COLOR_SLATE_BOTTOM[1], COLOR_SLATE_BOTTOM[2], 255];
    }
    return rgba;
  }

  // Cube Left Face (Warm Copper-Terracotta framing bold geometric "J")
  if (pointInPoly(nx, ny, LEFT_FACE)) {
    const shade = [
      COLOR_COPPER_MAIN[0] * (1 - t * 0.2) + COLOR_COPPER_DARK[0] * (t * 0.2),
      COLOR_COPPER_MAIN[1] * (1 - t * 0.2) + COLOR_COPPER_DARK[1] * (t * 0.2),
      COLOR_COPPER_MAIN[2] * (1 - t * 0.2) + COLOR_COPPER_DARK[2] * (t * 0.2),
    ];
    rgba = [shade[0], shade[1], shade[2], 255];
    if (pointInPoly(nx, ny, J_LEFT_STEM)) {
      rgba = [COLOR_SLATE_BOTTOM[0], COLOR_SLATE_BOTTOM[1], COLOR_SLATE_BOTTOM[2], 255];
    }
    return rgba;
  }

  // Cube Right Face (Crisp Platinum Silver with 3 parallel bars forming "E")
  if (pointInPoly(nx, ny, RIGHT_FACE)) {
    const shade = [
      COLOR_PLATINUM_HI[0] * (1 - t * 0.3) + COLOR_PLATINUM[0] * (t * 0.3),
      COLOR_PLATINUM_HI[1] * (1 - t * 0.3) + COLOR_PLATINUM[1] * (t * 0.3),
      COLOR_PLATINUM_HI[2] * (1 - t * 0.3) + COLOR_PLATINUM[2] * (t * 0.3),
    ];
    rgba = [shade[0], shade[1], shade[2], 255];
    if (
      pointInPoly(nx, ny, E_SPINE) ||
      pointInPoly(nx, ny, E_BAR_TOP) ||
      pointInPoly(nx, ny, E_BAR_MID) ||
      pointInPoly(nx, ny, E_BAR_BOT)
    ) {
      rgba = [COLOR_SLATE_TOP[0], COLOR_SLATE_TOP[1], COLOR_SLATE_TOP[2], 255];
    }
    return rgba;
  }

  return rgba;
}

function renderRGBA(size, supersample = 3) {
  const buf = Buffer.alloc(size * size * 4);
  const ss = size >= 128 ? 2 : supersample;
  const inv = 1 / (ss * ss);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let sy = 0; sy < ss; sy++) {
        for (let sx = 0; sx < ss; sx++) {
          const nx = (x + (sx + 0.5) / ss) / size;
          const ny = (y + (sy + 0.5) / ss) / size;
          const p = samplePixel(nx, ny);
          const pa = p[3] / 255;
          r += p[0] * pa;
          g += p[1] * pa;
          b += p[2] * pa;
          a += p[3];
        }
      }
      const outA = a * inv;
      const idx = (y * size + x) * 4;
      if (outA > 0.5) {
        const unpremul = 255 / outA;
        buf[idx] = Math.max(0, Math.min(255, Math.round(r * inv * unpremul)));
        buf[idx + 1] = Math.max(0, Math.min(255, Math.round(g * inv * unpremul)));
        buf[idx + 2] = Math.max(0, Math.min(255, Math.round(b * inv * unpremul)));
        buf[idx + 3] = Math.max(0, Math.min(255, Math.round(outA)));
      } else {
        buf[idx] = 0;
        buf[idx + 1] = 0;
        buf[idx + 2] = 0;
        buf[idx + 3] = 0;
      }
    }
  }
  return buf;
}

// CRC32 Table for valid PNG chunks
const CRC_TABLE = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) {
    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  CRC_TABLE[n] = c >>> 0;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function encodePNG(size, rgba) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = size * 4 + 1;
  const raw = Buffer.alloc(stride * size);
  for (let y = 0; y < size; y++) {
    raw[y * stride] = 0; // Filter type 0 (None)
    rgba.copy(raw, y * stride + 1, y * size * 4, (y + 1) * size * 4);
  }
  const idat = zlib.deflateSync(raw, { level: 9 });

  return Buffer.concat([
    sig,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', idat),
    makeChunk('IEND', Buffer.alloc(0)),
  ]);
}

// 32-bit BGRA BMP DIB for small ICO frames (16, 32, 48) for maximum Windows Installer/Control Panel compatibility
function encodeBmpDibForIco(size, rgba) {
  const headerSize = 40;
  const xorSize = size * size * 4;
  const rowAndBytes = Math.ceil(size / 32) * 4;
  const andSize = rowAndBytes * size;
  const buf = Buffer.alloc(headerSize + xorSize + andSize);

  buf.writeUInt32LE(headerSize, 0);
  buf.writeInt32LE(size, 4);
  buf.writeInt32LE(size * 2, 8); // ICO BMP height includes AND mask
  buf.writeUInt16LE(1, 12);      // planes
  buf.writeUInt16LE(32, 14);     // 32bpp
  buf.writeUInt32LE(0, 16);      // BI_RGB
  buf.writeUInt32LE(xorSize + andSize, 20);

  // Bottom-up BGRA pixels
  let offset = headerSize;
  for (let y = size - 1; y >= 0; y--) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      buf[offset++] = rgba[idx + 2]; // B
      buf[offset++] = rgba[idx + 1]; // G
      buf[offset++] = rgba[idx];     // R
      buf[offset++] = rgba[idx + 3]; // A
    }
  }

  // AND mask (1 = transparent when alpha == 0)
  for (let y = size - 1; y >= 0; y--) {
    const rowStart = headerSize + xorSize + (size - 1 - y) * rowAndBytes;
    for (let x = 0; x < size; x++) {
      const alpha = rgba[(y * size + x) * 4 + 3];
      if (alpha < 128) {
        buf[rowStart + (x >> 3)] |= 1 << (7 - (x & 7));
      }
    }
  }

  return buf;
}

function buildMultiSizeIco(sizes) {
  const frames = sizes.map((size) => {
    const rgba = renderRGBA(size, size <= 48 ? 4 : 2);
    const data = size <= 48 ? encodeBmpDibForIco(size, rgba) : encodePNG(size, rgba);
    return { size, data };
  });

  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);             // Reserved
  header.writeUInt16LE(1, 2);             // Type 1 = ICO
  header.writeUInt16LE(frames.length, 4); // Image count

  const dirEntries = [];
  let currentOffset = 6 + frames.length * 16;

  for (const frame of frames) {
    const entry = Buffer.alloc(16);
    entry[0] = frame.size >= 256 ? 0 : frame.size;
    entry[1] = frame.size >= 256 ? 0 : frame.size;
    entry[2] = 0; // Color palette
    entry[3] = 0; // Reserved
    entry.writeUInt16LE(1, 4);  // Color planes
    entry.writeUInt16LE(32, 6); // Bits per pixel
    entry.writeUInt32LE(frame.data.length, 8);
    entry.writeUInt32LE(currentOffset, 12);
    currentOffset += frame.data.length;
    dirEntries.push(entry);
  }

  return Buffer.concat([header, ...dirEntries, ...frames.map((f) => f.data)]);
}

function main() {
  fs.mkdirSync(PUBLIC_DIR, { recursive: true });

  console.log('[generate-icons] Rendering Jainam ERP Architectural Cube 512x512 icon...');
  const rgba512 = renderRGBA(512, 2);
  const png512 = encodePNG(512, rgba512);
  fs.writeFileSync(path.join(PUBLIC_DIR, 'icon.png'), png512);

  // Also emit 192x192 & 512x512 in public/assets for PWA manifest compatibility
  const assetsDir = path.join(PUBLIC_DIR, 'assets');
  fs.mkdirSync(assetsDir, { recursive: true });
  const rgba192 = renderRGBA(192, 2);
  fs.writeFileSync(path.join(assetsDir, 'icon-192.png'), encodePNG(192, rgba192));
  fs.writeFileSync(path.join(assetsDir, 'icon-512.png'), png512);

  console.log('[generate-icons] Rendering multi-size Windows public/favicon.ico (16, 32, 48, 64, 128, 256)...');
  const icoBuffer = buildMultiSizeIco([16, 32, 48, 64, 128, 256]);
  fs.writeFileSync(path.join(PUBLIC_DIR, 'favicon.ico'), icoBuffer);

  console.log(`[generate-icons] Generated public/icon.png (${png512.length} bytes) & public/favicon.ico (${icoBuffer.length} bytes).`);
}

main();
