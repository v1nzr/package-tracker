// Generates icons/icon{16,48,128}.png — a package box on an indigo rounded
// square. No dependencies: hand-rolls a minimal PNG encoder via zlib.
import { deflateSync } from "node:zlib";
import { writeFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
mkdirSync(join(root, "icons"), { recursive: true });

const CRC = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return (buf) => {
    let c = 0xffffffff;
    for (let i = 0; i < buf.length; i++) c = t[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };
})();

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const typeBuf = Buffer.from(type, "ascii");
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(CRC(Buffer.concat([typeBuf, data])));
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function encodePNG(size, rgba) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // color type RGBA
  // rows prefixed with filter byte 0
  const stride = size * 4;
  const raw = Buffer.alloc((stride + 1) * size);
  for (let y = 0; y < size; y++) {
    raw[y * (stride + 1)] = 0;
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, y * stride + stride);
  }
  return Buffer.concat([
    sig,
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

const INDIGO = [79, 70, 229];
const WHITE = [255, 255, 255];

function px(buf, size, x, y, [r, g, b], a = 255) {
  if (x < 0 || y < 0 || x >= size || y >= size) return;
  const i = (y * size + x) * 4;
  const af = a / 255;
  buf[i] = Math.round(buf[i] * (1 - af) + r * af);
  buf[i + 1] = Math.round(buf[i + 1] * (1 - af) + g * af);
  buf[i + 2] = Math.round(buf[i + 2] * (1 - af) + b * af);
  buf[i + 3] = Math.max(buf[i + 3], a);
}

function drawIcon(size) {
  const buf = Buffer.alloc(size * size * 4); // transparent
  const radius = size * 0.22;
  // rounded-square indigo background
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (inRoundedRect(x + 0.5, y + 0.5, size, radius)) px(buf, size, x, y, INDIGO);
    }
  }
  // package box (centered square) drawn in white with a faint inset
  const m = size * 0.26; // margin
  const bx0 = m,
    bx1 = size - m,
    by0 = size * 0.3,
    by1 = size - m;
  const lw = Math.max(1, Math.round(size * 0.05)); // line weight
  // box body
  for (let y = Math.round(by0); y < by1; y++)
    for (let x = Math.round(bx0); x < bx1; x++) px(buf, size, x, y, WHITE, 235);
  // tape lines (indigo) — horizontal across middle + vertical flap on top half
  const midY = Math.round((by0 + by1) / 2);
  const midX = Math.round((bx0 + bx1) / 2);
  for (let y = midY - lw; y <= midY + lw; y++)
    for (let x = Math.round(bx0); x < bx1; x++) px(buf, size, x, y, INDIGO);
  for (let y = Math.round(by0); y <= midY; y++)
    for (let x = midX - lw; x <= midX + lw; x++) px(buf, size, x, y, INDIGO);
  // lid line above the box for a parcel feel
  const lidY = Math.round(by0 - size * 0.04);
  for (let y = lidY - lw; y <= lidY; y++)
    for (let x = Math.round(bx0); x < bx1; x++) px(buf, size, x, y, WHITE, 235);

  return encodePNG(size, buf);
}

function inRoundedRect(x, y, size, r) {
  const minX = r,
    maxX = size - r,
    minY = r,
    maxY = size - r;
  let cx = x,
    cy = y;
  if (x < minX) cx = minX;
  else if (x > maxX) cx = maxX;
  if (y < minY) cy = minY;
  else if (y > maxY) cy = maxY;
  const dx = x - cx,
    dy = y - cy;
  return dx * dx + dy * dy <= r * r;
}

for (const size of [16, 48, 128]) {
  writeFileSync(join(root, "icons", `icon${size}.png`), drawIcon(size));
  console.log(`icons/icon${size}.png`);
}
