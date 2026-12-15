/* Ghép các kiểu ảnh của hai người thành dải ảnh trên canvas. */
import { FRAMES, type EffectId, type FilterId, type FrameId, type LayoutId, type Sticker } from "../shared";
import { drawStickers } from "./decor";
import { THEMES, shapePath, type Box, type Geo, type ThemeSpec } from "./themes";

export interface StripInput {
  frame: FrameId;
  layout: LayoutId;
  filter: FilterId;
  caption: string;
  date: string;
  /** Hiệu ứng phủ lên từng tấm ảnh. */
  effects?: EffectId[];
  /** Nhãn dán đặt lên trên cùng của dải ảnh. */
  stickers?: Sticker[];
  /** Ảnh bên trái và bên phải của từng kiểu; null nếu thiếu. */
  left: (HTMLImageElement | null)[];
  right: (HTMLImageElement | null)[];
  /** Chỉ một người chụp: ảnh nằm ở `left`, mỗi ô một ảnh nguyên (ngang 4:3). */
  solo?: boolean;
}

/** Tỉ lệ cao/rộng của ô ảnh khi chụp một mình. */
const SOLO_RATIO = 0.75;

const FONT = '"Be Vietnam Pro", system-ui, sans-serif';
const PLACEHOLDER = [
  { bg: "#ebe8f2", line: "#b3adc6" },
  { bg: "#e3dfee", line: "#a8a1bd" },
];

export function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise(resolve => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

/** Nạp sẵn phông cần cho một mẫu khung; canvas không tự chờ phông như trang web. */
export async function fontsReady(frame?: FrameId) {
  const wanted: [string, string][] = [[`600 40px ${FONT}`, "Hà Nội ♡"], [`500 40px ${FONT}`, "Hà Nội ♡"]];
  if (frame) wanted.push(...(THEMES[frame]?.fonts || []));
  try {
    await Promise.all(wanted.map(([font, sample]) => document.fonts.load(font, sample)));
  } catch { /* dùng font hệ thống */ }
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Hình người cách điệu cho ô chưa có ảnh. */
function drawPlaceholder(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, s: number, side: 0 | 1) {
  const c = PLACEHOLDER[side];
  ctx.fillStyle = c.bg;
  ctx.fillRect(x, y, w, s);
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, s);
  ctx.clip();
  x += (w - s) / 2;
  ctx.strokeStyle = c.line;
  ctx.lineWidth = Math.max(2, s * 0.012);
  ctx.beginPath();
  ctx.arc(x + s / 2, y + s * 0.56, s * 0.13, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x + s / 2, y + s * 1.0, s * 0.25, Math.PI * 1.08, Math.PI * 1.92);
  ctx.stroke();
  ctx.restore();
}

/** Bộ sinh số giả ngẫu nhiên cố định, để hạt phim giống nhau ở mọi lần vẽ và trên cả hai máy. */
function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Cách một tấm ảnh được chỉnh màu: bộ lọc và các hiệu ứng đang bật. */
type Look = { filter: FilterId; effects?: EffectId[] };

function applyFilter(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, filter: FilterId, seed: number, grainy = false) {
  if (filter === "none" && !grainy) return;
  const img = ctx.getImageData(x, y, w, h);
  const d = img.data;
  const rand = seeded(seed);
  for (let i = 0; i < d.length; i += 4) {
    let r = d[i], g = d[i + 1], b = d[i + 2];
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    if (filter === "none") {
      /* chỉ thêm hạt ở bên dưới */
    } else if (filter === "cool") {
      r = r * 0.92; g = g * 1.01 + 2; b = b * 1.1 + 8;
      r = (r - 128) * 1.06 + 128; g = (g - 128) * 1.06 + 128; b = (b - 128) * 1.06 + 128;
    } else if (filter === "pink") {
      // Hồng mơ: nâng vùng tối, ngả hồng, dịu tương phản.
      r = r * 0.9 + 34; g = g * 0.86 + 24; b = b * 0.88 + 34;
    } else if (filter === "vivid") {
      r = lum + (r - lum) * 1.4; g = lum + (g - lum) * 1.4; b = lum + (b - lum) * 1.4;
      r = (r - 128) * 1.1 + 128; g = (g - 128) * 1.1 + 128; b = (b - 128) * 1.1 + 128;
    } else if (filter === "fade") {
      r = lum + (r - lum) * 0.8; g = lum + (g - lum) * 0.8; b = lum + (b - lum) * 0.8;
      r = r * 0.82 + 30; g = g * 0.82 + 30; b = b * 0.82 + 34;
    } else if (filter === "bw") {
      const v = Math.max(0, Math.min(255, (lum - 128) * 1.15 + 128));
      r = g = b = v;
    } else if (filter === "warm") {
      r = r * 1.08 + 6; g = g * 1.02 + 2; b = b * 0.9;
      r = lum + (r - lum) * 1.12; g = lum + (g - lum) * 1.12; b = lum + (b - lum) * 1.12;
    } else {
      // Phim cũ: bớt màu, ngả nâu, nâng vùng tối, thêm hạt.
      r = lum + (r - lum) * 0.62; g = lum + (g - lum) * 0.62; b = lum + (b - lum) * 0.62;
      r = r * 1.06 + 14; g = g * 0.99 + 8; b = b * 0.86 + 6;
      const grain = (rand() - 0.5) * 26;
      r += grain; g += grain; b += grain;
    }
    if (grainy && filter !== "old") { const grain = (rand() - 0.5) * 34; r += grain; g += grain; b += grain; }
    d[i] = r < 0 ? 0 : r > 255 ? 255 : r;
    d[i + 1] = g < 0 ? 0 : g > 255 ? 255 : g;
    d[i + 2] = b < 0 ? 0 : b > 255 ? 255 : b;
  }
  ctx.putImageData(img, x, y);
}

let glowCanvas: HTMLCanvasElement | null = null;

/** Các hiệu ứng phủ lên một tấm ảnh đã vẽ xong ở ô (x, y, w, h). */
function applyEffects(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, effects: EffectId[], seed: number) {
  if (!effects.length) return;
  const rand = seeded(seed * 977 + 13);
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  if (effects.includes("glow")) {
    // Mờ ảo: phủ lên chính nó một bản mờ và sáng hơn.
    glowCanvas ||= document.createElement("canvas");
    const sw = Math.max(8, Math.round(w / 10)), sh = Math.max(8, Math.round(h / 10));
    glowCanvas.width = sw; glowCanvas.height = sh;
    const g = glowCanvas.getContext("2d")!;
    g.imageSmoothingQuality = "high";
    g.drawImage(ctx.canvas, x, y, w, h, 0, 0, sw, sh);
    ctx.imageSmoothingQuality = "high";
    ctx.globalCompositeOperation = "screen";
    ctx.globalAlpha = 0.42;
    ctx.drawImage(glowCanvas, 0, 0, sw, sh, x, y, w, h);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
  }
  if (effects.includes("leak")) {
    const fromLeft = rand() < 0.5;
    const cx = fromLeft ? x : x + w, cy = y + h * (0.15 + rand() * 0.5);
    const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(w, h) * 0.85);
    grad.addColorStop(0, "rgba(255, 170, 70, 0.6)");
    grad.addColorStop(0.45, "rgba(255, 90, 120, 0.22)");
    grad.addColorStop(1, "rgba(255, 90, 120, 0)");
    ctx.globalCompositeOperation = "screen";
    ctx.fillStyle = grad;
    ctx.fillRect(x, y, w, h);
    ctx.globalCompositeOperation = "source-over";
  }
  if (effects.includes("vignette")) {
    const r = Math.hypot(w, h) / 2;
    const grad = ctx.createRadialGradient(x + w / 2, y + h / 2, r * 0.45, x + w / 2, y + h / 2, r);
    grad.addColorStop(0, "rgba(0, 0, 0, 0)");
    grad.addColorStop(1, "rgba(0, 0, 0, 0.55)");
    ctx.fillStyle = grad;
    ctx.fillRect(x, y, w, h);
  }
  if (effects.includes("sparkle")) {
    // Lấp lánh: sao bốn cánh rải quanh mép ảnh, chừa phần mặt ở giữa.
    const unit = Math.min(w, h);
    ctx.fillStyle = "rgba(255, 255, 255, 0.95)";
    ctx.shadowColor = "rgba(255, 255, 255, 0.9)";
    ctx.shadowBlur = unit * 0.03;
    for (let i = 0; i < 9; i++) {
      const a = rand() * Math.PI * 2, d = 0.33 + rand() * 0.16;
      const sx = x + w / 2 + Math.cos(a) * w * d, sy = y + h / 2 + Math.sin(a) * h * d;
      const s = unit * (0.025 + rand() * 0.05);
      ctx.beginPath();
      for (let k = 0; k < 8; k++) {
        const rr = k % 2 === 0 ? s : s * 0.22, ang = (k * Math.PI) / 4;
        ctx.lineTo(sx + Math.cos(ang) * rr, sy + Math.sin(ang) * rr);
      }
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.restore();
}

/** Vẽ một ảnh lấp đầy ô. `w` mặc định bằng `s` (ô vuông); ô ngang thì cắt bớt trên dưới, giữ phần mặt. */
function drawCell(ctx: CanvasRenderingContext2D, img: HTMLImageElement | null, x: number, y: number, s: number, side: 0 | 1, look: Look, seed: number, w = s) {
  x = Math.round(x); y = Math.round(y); s = Math.round(s); w = Math.round(w);
  if (img) {
    const sw = Math.min(img.naturalWidth, (img.naturalHeight * w) / s);
    const sh = (sw * s) / w;
    ctx.drawImage(img, (img.naturalWidth - sw) / 2, (img.naturalHeight - sh) * (w === s ? 0.5 : 0.38), sw, sh, x, y, w, s);
    const effects = look.effects || [];
    applyFilter(ctx, x, y, w, s, look.filter, seed, effects.includes("grain"));
    applyEffects(ctx, x, y, w, s, effects, seed);
  } else {
    drawPlaceholder(ctx, x, y, w, s, side);
  }
}

function heart(ctx: CanvasRenderingContext2D, cx: number, cy: number, size: number) {
  const s = size / 2;
  ctx.beginPath();
  ctx.moveTo(cx, cy + s * 0.9);
  ctx.bezierCurveTo(cx - s * 1.6, cy - s * 0.2, cx - s * 0.7, cy - s * 1.3, cx, cy - s * 0.45);
  ctx.bezierCurveTo(cx + s * 0.7, cy - s * 1.3, cx + s * 1.6, cy - s * 0.2, cx, cy + s * 0.9);
  ctx.closePath();
  ctx.fill();
}

/** Họa tiết riêng của từng mẫu khung, vẽ ở phần lề. */
function decorate(ctx: CanvasRenderingContext2D, frame: FrameId, W: number, H: number, pad: number, footer: number) {
  const rand = seeded(frame.length * 7919 + W);
  if (frame === "pink") {
    ctx.fillStyle = "rgba(255,255,255,0.75)";
    for (let i = 0; i < 9; i++) heart(ctx, pad + rand() * (W - pad * 2), H - footer + footer * (0.12 + rand() * 0.2), pad * (0.28 + rand() * 0.22));
    for (let i = 0; i < 6; i++) heart(ctx, pad * 0.5, pad + rand() * (H - footer - pad), pad * 0.3);
    for (let i = 0; i < 6; i++) heart(ctx, W - pad * 0.5, pad + rand() * (H - footer - pad), pad * 0.3);
  } else if (frame === "xmas") {
    for (let i = 0; i < 46; i++) {
      const edge = rand();
      const x = edge < 0.3 ? rand() * pad : edge < 0.6 ? W - rand() * pad : rand() * W;
      const y = edge < 0.6 ? rand() * H : edge < 0.8 ? rand() * pad : H - rand() * footer;
      ctx.fillStyle = i % 5 === 0 ? "#e2483d" : "rgba(255,255,255,0.85)";
      ctx.beginPath();
      ctx.arc(x, y, pad * (0.05 + rand() * 0.07), 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (frame === "white") {
    ctx.strokeStyle = "#dddbd4";
    ctx.lineWidth = Math.max(2, W / 400);
    ctx.strokeRect(ctx.lineWidth / 2, ctx.lineWidth / 2, W - ctx.lineWidth, H - ctx.lineWidth);
  }
}

function fitText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let t = text;
  while (t.length > 1 && ctx.measureText(t + "…").width > maxWidth) t = t.slice(0, -1);
  return t + "…";
}

/**
 * Vẽ dải ảnh hoàn chỉnh. `width` là bề ngang ảnh xuất ra (px).
 * Dải dọc: mỗi kiểu một hàng. Lưới: hai kiểu một hàng.
 */
export function composeStrip(input: StripInput, width = 1200): HTMLCanvasElement {
  const canvas = composeBase(input, width);
  if (input.stickers?.length) drawStickers(canvas.getContext("2d")!, input.stickers, canvas.width, canvas.height);
  return canvas;
}

function composeBase(input: StripInput, width: number): HTMLCanvasElement {
  const theme = THEMES[input.frame];
  if (theme) return composeThemed(input, width, theme.spec(input.layout === "grid"));
  const frame = FRAMES.find(f => f.id === input.frame) || FRAMES[0];
  const shots = Math.max(input.left.length, input.right.length);
  const cols = input.layout === "grid" ? 2 : 1;
  const rows = Math.ceil(shots / cols);

  const W = input.layout === "grid" ? Math.round(width * 1.7) : width;
  const u = width / 1200;
  const pad = Math.round(64 * u);
  const seam = Math.round(14 * u);       // khe giữa hai người
  const colGap = Math.round(44 * u);
  const rowGap = Math.round(40 * u);
  const footer = Math.round(190 * u);
  const pairW = (W - pad * 2 - colGap * (cols - 1)) / cols;
  const cell = input.solo ? Math.round(pairW * SOLO_RATIO) : Math.floor((pairW - seam) / 2);
  const H = pad + rows * cell + (rows - 1) * rowGap + footer;

  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.fillStyle = frame.bg;
  ctx.fillRect(0, 0, W, H);
  decorate(ctx, input.frame, W, H, pad, footer);

  for (let i = 0; i < shots; i++) {
    const col = i % cols, row = Math.floor(i / cols);
    const x = pad + col * (pairW + colGap);
    const y = pad + row * (cell + rowGap);
    if (input.solo) { drawCell(ctx, input.left[i] || null, x, y, cell, 0, input, i * 2 + 1, pairW); continue; }
    drawCell(ctx, input.left[i] || null, x, y, cell, 0, input, i * 2 + 1);
    drawCell(ctx, input.right[i] || null, x + cell + seam, y, cell, 1, input, i * 2 + 2);
  }

  ctx.fillStyle = frame.ink;
  ctx.textBaseline = "middle";
  const ty = H - footer / 2 + 4 * u;
  ctx.font = `500 ${Math.round(40 * u)}px ${FONT}`;
  ctx.textAlign = "right";
  ctx.globalAlpha = 0.85;
  ctx.fillText(input.date, W - pad, ty);
  const dateW = ctx.measureText(input.date).width;
  ctx.globalAlpha = 1;
  ctx.font = `600 ${Math.round(44 * u)}px ${FONT}`;
  ctx.textAlign = "left";
  ctx.fillText(fitText(ctx, input.caption, W - pad * 2 - dateW - 40 * u), pad, ty);
  return canvas;
}

/** Dải ảnh theo một mẫu có bố cục riêng: mỗi kiểu là một ô gồm hai nửa ảnh ghép liền. */
function composeThemed(input: StripInput, width: number, t: ThemeSpec): HTMLCanvasElement {
  const grid = input.layout === "grid";
  const shots = Math.max(input.left.length, input.right.length);
  const cols = grid ? 2 : 1;
  const rows = Math.ceil(shots / cols);
  const W = grid ? Math.round(width * 1.7) : width;
  const u = width / 1200;
  const pad = t.pad * u, top = t.top * u, bottom = t.bottom * u, mat = t.mat * u;
  const seam = Math.round(t.seam * u);
  const cellW = (W - pad * 2 - t.colGap * u * (cols - 1)) / cols;
  const side = input.solo ? Math.round((cellW - mat * 2) * SOLO_RATIO) : Math.floor((cellW - mat * 2 - seam) / 2);
  const photoW = input.solo ? Math.round(cellW - mat * 2) : side * 2 + seam;
  const cellH = side + mat * 2;
  const H = Math.round(top + rows * cellH + (rows - 1) * t.rowGap * u + bottom);

  const cells: Box[] = [];
  for (let i = 0; i < shots; i++) {
    const col = i % cols, row = Math.floor(i / cols);
    cells.push({ x: pad + col * (cellW + t.colGap * u), y: top + row * (cellH + t.rowGap * u), w: cellW, h: cellH });
  }
  const g: Geo = { W, H, u, grid, pad, top, bottom, cells };

  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = t.bg;
  ctx.fillRect(0, 0, W, H);
  t.back?.(ctx, g);

  const pair = document.createElement("canvas");
  pair.width = photoW;
  pair.height = side;
  const pctx = pair.getContext("2d", { willReadFrequently: true })!;

  cells.forEach((cell, i) => {
    const look = t.look(i, i % cols, Math.floor(i / cols));
    pctx.fillStyle = look.seam || t.bg;
    pctx.fillRect(0, 0, photoW, side);
    if (input.solo) drawCell(pctx, input.left[i] || null, 0, 0, side, 0, input, i * 2 + 1, photoW);
    else {
      drawCell(pctx, input.left[i] || null, 0, 0, side, 0, input, i * 2 + 1);
      drawCell(pctx, input.right[i] || null, side + seam, 0, side, 1, input, i * 2 + 2);
    }

    ctx.save();
    ctx.translate(cell.x + cell.w / 2, cell.y + cell.h / 2);
    ctx.rotate(((look.tilt || 0) * Math.PI) / 180);
    if (look.mat) {
      ctx.save();
      if (look.shadow) { ctx.shadowColor = "rgba(60, 45, 20, 0.35)"; ctx.shadowBlur = 26 * u; ctx.shadowOffsetY = 10 * u; }
      ctx.fillStyle = look.mat;
      ctx.fillRect(-cell.w / 2, -cell.h / 2, cell.w, cell.h);
      ctx.restore();
      if (look.matLine) { ctx.strokeStyle = look.matLine; ctx.lineWidth = Math.max(2, 4 * u); ctx.strokeRect(-cell.w / 2, -cell.h / 2, cell.w, cell.h); }
    }
    const r = (look.r || 0) * u;
    ctx.save();
    shapePath(ctx, look.shape, -photoW / 2, -side / 2, photoW, side, r);
    ctx.clip();
    ctx.drawImage(pair, -photoW / 2, -side / 2);
    ctx.restore();
    for (const ring of look.rings || []) {
      const grow = (ring.off + ring.w / 2) * u;
      ctx.lineWidth = ring.w * u;
      ctx.strokeStyle = ring.color;
      shapePath(ctx, look.shape, -photoW / 2 - grow, -side / 2 - grow, photoW + grow * 2, side + grow * 2, r + grow);
      ctx.stroke();
    }
    ctx.restore();
  });

  t.front(ctx, g, input.caption, input.date);
  return canvas;
}

/** Các khung hình cho ảnh GIF: mỗi kiểu một khung, cùng viền và dòng chữ. */
export function composeGifFrames(input: StripInput, width = 520): HTMLCanvasElement[] {
  const frame = FRAMES.find(f => f.id === input.frame) || FRAMES[0];
  const shots = Math.max(input.left.length, input.right.length);
  const pad = Math.round(width * 0.04);
  const seam = Math.round(width * 0.012);
  const cell = input.solo ? Math.round((width - pad * 2) * SOLO_RATIO) : Math.floor((width - pad * 2 - seam) / 2);
  const footer = Math.round(width * 0.11);
  const H = pad + cell + footer;
  const frames: HTMLCanvasElement[] = [];
  for (let i = 0; i < shots; i++) {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = H;
    const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
    ctx.fillStyle = frame.bg;
    ctx.fillRect(0, 0, width, H);
    if (input.solo) drawCell(ctx, input.left[i] || null, pad, pad, cell, 0, input, i * 2 + 1, width - pad * 2);
    else {
      drawCell(ctx, input.left[i] || null, pad, pad, cell, 0, input, i * 2 + 1);
      drawCell(ctx, input.right[i] || null, pad + cell + seam, pad, cell, 1, input, i * 2 + 2);
    }
    ctx.fillStyle = frame.ink;
    ctx.textBaseline = "middle";
    ctx.font = `600 ${Math.round(width * 0.036)}px ${FONT}`;
    ctx.textAlign = "left";
    ctx.fillText(fitText(ctx, input.caption, width - pad * 2 - width * 0.24), pad, H - footer / 2);
    ctx.font = `500 ${Math.round(width * 0.032)}px ${FONT}`;
    ctx.textAlign = "right";
    ctx.fillText(input.date, width - pad, H - footer / 2);
    frames.push(canvas);
  }
  return frames;
}

export const formatDate = (ms: number) => {
  const d = new Date(ms);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${p(d.getDate())}.${p(d.getMonth() + 1)}.${d.getFullYear()}`;
};

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

export const canvasToPng = (canvas: HTMLCanvasElement) =>
  new Promise<Blob>((resolve, reject) => canvas.toBlob(b => (b ? resolve(b) : reject(new Error("Không tạo được ảnh"))), "image/png"));
