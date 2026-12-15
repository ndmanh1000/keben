/* Tạo ảnh GIF động từ các canvas, không dùng thư viện ngoài. */

// Bảng 256 màu cố định: khối 6×6×6 mức màu và 40 mức xám, kết hợp khuếch tán sai số để ảnh mịn.
const LEVELS = [0, 51, 102, 153, 204, 255];
const PALETTE = new Uint8Array(256 * 3);
for (let r = 0; r < 6; r++) for (let g = 0; g < 6; g++) for (let b = 0; b < 6; b++) {
  const i = (r * 36 + g * 6 + b) * 3;
  PALETTE[i] = LEVELS[r]; PALETTE[i + 1] = LEVELS[g]; PALETTE[i + 2] = LEVELS[b];
}
for (let k = 0; k < 40; k++) {
  const v = Math.round(((k + 0.5) / 40) * 255);
  PALETTE[(216 + k) * 3] = PALETTE[(216 + k) * 3 + 1] = PALETTE[(216 + k) * 3 + 2] = v;
}

function nearest(r: number, g: number, b: number): number {
  const ri = Math.round(r / 51), gi = Math.round(g / 51), bi = Math.round(b / 51);
  const cube = ri * 36 + gi * 6 + bi;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  if (max - min > 24) return cube;
  // Gần xám: so thêm với dải xám để chuyển sắc mượt hơn.
  const lum = (r + g + b) / 3;
  const gray = 216 + Math.max(0, Math.min(39, Math.floor((lum / 255) * 40)));
  const dc = (r - LEVELS[ri]) ** 2 + (g - LEVELS[gi]) ** 2 + (b - LEVELS[bi]) ** 2;
  const gv = PALETTE[gray * 3];
  const dg = (r - gv) ** 2 + (g - gv) ** 2 + (b - gv) ** 2;
  return dg < dc ? gray : cube;
}

/** Đổi ảnh RGBA sang chỉ số bảng màu, khuếch tán sai số kiểu Floyd–Steinberg. */
function quantize(data: Uint8ClampedArray, w: number, h: number): Uint8Array {
  const out = new Uint8Array(w * h);
  const buf = new Float32Array(w * h * 3);
  for (let i = 0, j = 0; i < data.length; i += 4, j += 3) { buf[j] = data[i]; buf[j + 1] = data[i + 1]; buf[j + 2] = data[i + 2]; }
  const clamp = (v: number) => (v < 0 ? 0 : v > 255 ? 255 : v);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const p = (y * w + x) * 3;
      const r = clamp(buf[p]), g = clamp(buf[p + 1]), b = clamp(buf[p + 2]);
      const idx = nearest(r, g, b);
      out[y * w + x] = idx;
      const er = r - PALETTE[idx * 3], eg = g - PALETTE[idx * 3 + 1], eb = b - PALETTE[idx * 3 + 2];
      const spread = (dx: number, dy: number, f: number) => {
        const xx = x + dx, yy = y + dy;
        if (xx < 0 || xx >= w || yy >= h) return;
        const q = (yy * w + xx) * 3;
        buf[q] += er * f; buf[q + 1] += eg * f; buf[q + 2] += eb * f;
      };
      spread(1, 0, 7 / 16); spread(-1, 1, 3 / 16); spread(0, 1, 5 / 16); spread(1, 1, 1 / 16);
    }
  }
  return out;
}

class Bytes {
  private chunks: number[] = [];
  byte(v: number) { this.chunks.push(v & 0xff); }
  word(v: number) { this.byte(v); this.byte(v >> 8); }
  text(s: string) { for (let i = 0; i < s.length; i++) this.byte(s.charCodeAt(i)); }
  bytes(a: ArrayLike<number>) { for (let i = 0; i < a.length; i++) this.chunks.push(a[i]); }
  result() { return new Uint8Array(this.chunks); }
}

/** Nén LZW theo chuẩn GIF, trả về chuỗi byte đã chia khối con. */
function lzw(indices: Uint8Array, out: Bytes) {
  const MIN = 8;
  const CLEAR = 1 << MIN, EOI = CLEAR + 1;
  out.byte(MIN);

  let block: number[] = [];
  let acc = 0, bits = 0;
  const flushBlock = () => { if (block.length) { out.byte(block.length); out.bytes(block); block = []; } };
  const emit = (code: number, size: number) => {
    acc |= code << bits;
    bits += size;
    while (bits >= 8) {
      block.push(acc & 0xff);
      if (block.length === 255) flushBlock();
      acc >>>= 8;
      bits -= 8;
    }
  };

  let table = new Map<number, number>();
  let next = EOI + 1;
  let size = MIN + 1;
  emit(CLEAR, size);
  let prefix = indices[0];
  for (let i = 1; i < indices.length; i++) {
    const k = indices[i];
    const key = (prefix << 8) | k;
    const found = table.get(key);
    if (found !== undefined) { prefix = found; continue; }
    emit(prefix, size);
    if (next === 4096) {
      emit(CLEAR, size);
      table = new Map();
      next = EOI + 1;
      size = MIN + 1;
    } else {
      if (next >= 1 << size) size++;
      table.set(key, next++);
    }
    prefix = k;
  }
  emit(prefix, size);
  emit(EOI, size);
  if (bits > 0) { block.push(acc & 0xff); if (block.length === 255) flushBlock(); }
  flushBlock();
  out.byte(0);
}

/** Ghép các khung hình cùng kích thước thành một ảnh GIF lặp vô hạn. */
export function encodeGif(frames: HTMLCanvasElement[], delayMs = 550): Blob {
  const w = frames[0].width, h = frames[0].height;
  const out = new Bytes();
  out.text("GIF89a");
  out.word(w); out.word(h);
  out.byte(0xf7);            // có bảng màu chung 256 màu
  out.byte(0); out.byte(0);
  out.bytes(PALETTE);
  out.byte(0x21); out.byte(0xff); out.byte(11); out.text("NETSCAPE2.0");
  out.byte(3); out.byte(1); out.word(0); out.byte(0);   // lặp vô hạn

  for (const frame of frames) {
    const ctx = frame.getContext("2d", { willReadFrequently: true })!;
    const indices = quantize(ctx.getImageData(0, 0, w, h).data, w, h);
    out.byte(0x21); out.byte(0xf9); out.byte(4); out.byte(0); out.word(Math.round(delayMs / 10)); out.byte(0); out.byte(0);
    out.byte(0x2c); out.word(0); out.word(0); out.word(w); out.word(h); out.byte(0);
    lzw(indices, out);
  }
  out.byte(0x3b);
  return new Blob([out.result()], { type: "image/gif" });
}
