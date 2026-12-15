/* Bộ nhãn dán trang trí cho dải ảnh. Mỗi nhãn là một hình PNG nền trong suốt trong public/stickers/. */
import type { Sticker } from "../shared";
import { STICKER_PACK } from "./sticker-pack";

type C = CanvasRenderingContext2D;

export type DecorGroup = "meme" | "face" | "wear" | "far" | "food" | "doodle" | "tag" | "season";

export interface Decor {
  k: string;
  name: string;
  group: DecorGroup;
  src: string;
  /** Bề ngang chia chiều cao của hình. */
  ratio: number;
  /** Bề ngang lúc mới dán, so với bề ngang dải ảnh dọc. */
  size: number;
}

export const DECOR_GROUPS: { id: DecorGroup; name: string }[] = [
  { id: "meme", name: "Chữ meme" },
  { id: "face", name: "Mặt cảm xúc" },
  { id: "wear", name: "Phụ kiện" },
  { id: "far", name: "Yêu xa" },
  { id: "food", name: "Đồ ăn" },
  { id: "doodle", name: "Doodle" },
  { id: "tag", name: "Nhãn, tem" },
  { id: "season", name: "Theo mùa" },
];

export const DECORS: Decor[] = STICKER_PACK.map(([k, name, w, h]) => {
  const ratio = w / h;
  // Nhãn chữ nằm ngang cần to hơn mới đọc được; hình vuông vắn thì cỡ một khuôn mặt.
  return { k, name, group: k.slice(0, k.lastIndexOf("-")) as DecorGroup, src: `/stickers/${k}.png`, ratio, size: ratio > 3 ? 0.5 : ratio > 1.7 ? 0.38 : 0.24 };
});
const BY_KEY = new Map(DECORS.map(d => [d.k, d]));
export const decorOf = (k: string) => BY_KEY.get(k);

/* ── Nạp hình ── */

const images = new Map<string, HTMLImageElement>();
const loading = new Map<string, Promise<void>>();

/** Nạp hình của các nhãn đang dùng. Vẽ lên canvas cần hình đã nạp xong; nhãn chưa nạp sẽ bị bỏ qua. */
export function loadDecors(keys: string[]): Promise<unknown> {
  return Promise.all([...new Set(keys)].map(k => {
    const d = decorOf(k);
    if (!d || images.has(k)) return null;
    let p = loading.get(k);
    if (!p) {
      p = new Promise<void>(resolve => {
        const img = new Image();
        img.decoding = "async";
        img.onload = () => { images.set(k, img); resolve(); };
        img.onerror = () => { loading.delete(k); resolve(); };
        img.src = d.src;
      });
      loading.set(k, p);
    }
    return p;
  }));
}

/* ── Vẽ và dò nhãn trên dải ảnh ── */

/** Khung của một nhãn (px) trên dải ảnh rộng W. */
function boxOf(s: Sticker, d: Decor, W: number) {
  const w = s.s * W;
  return { w, h: w / d.ratio };
}

/** Vẽ các nhãn lên dải ảnh W × H. `selected` là nhãn đang được chọn để chỉnh: thêm khung nét đứt. */
export function drawStickers(c: C, stickers: Sticker[], W: number, H: number, selected?: string | null) {
  for (const s of stickers) {
    const d = decorOf(s.k), img = images.get(s.k);
    if (!d) continue;
    const { w, h } = boxOf(s, d, W);
    c.save();
    c.translate(s.x * W, s.y * H);
    c.rotate((s.r * Math.PI) / 180);
    if (img) {
      c.save();
      // Bóng mảnh cho nhãn nổi lên khỏi ảnh.
      c.shadowColor = "rgba(0, 0, 0, 0.28)";
      c.shadowBlur = W * 0.008;
      c.shadowOffsetY = W * 0.003;
      c.imageSmoothingQuality = "high";
      c.drawImage(img, -w / 2, -h / 2, w, h);
      c.restore();
    }
    if (s.id === selected) {
      const pad = W * 0.012, lw = Math.max(2, W * 0.004);
      c.setLineDash([lw * 3, lw * 2]);
      c.lineWidth = lw;
      c.strokeStyle = "#ffffff";
      c.strokeRect(-w / 2 - pad, -h / 2 - pad, w + pad * 2, h + pad * 2);
      c.lineDashOffset = lw * 2.5;
      c.strokeStyle = "#141414";
      c.strokeRect(-w / 2 - pad, -h / 2 - pad, w + pad * 2, h + pad * 2);
    }
    c.restore();
  }
}

/** Nhãn nằm trên cùng tại điểm (x, y) tính theo tỉ lệ 0..1, hoặc null. */
export function hitSticker(stickers: Sticker[], x: number, y: number, W: number, H: number): Sticker | null {
  for (let i = stickers.length - 1; i >= 0; i--) {
    const s = stickers[i], d = decorOf(s.k);
    if (!d) continue;
    const { w, h } = boxOf(s, d, W);
    const dx = (x - s.x) * W, dy = (y - s.y) * H, a = (-s.r * Math.PI) / 180;
    const lx = dx * Math.cos(a) - dy * Math.sin(a), ly = dx * Math.sin(a) + dy * Math.cos(a);
    // Nới vùng chạm ra một chút để ngón tay dễ bắt trúng nhãn nhỏ.
    const slack = W * 0.03;
    if (Math.abs(lx) <= w / 2 + slack && Math.abs(ly) <= h / 2 + slack) return s;
  }
  return null;
}
