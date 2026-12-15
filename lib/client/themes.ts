/* Các mẫu khung có bố cục riêng: nền, hình dáng ô ảnh, chữ và hình trang trí. */
import type { FrameId } from "../shared";
import * as S from "./stickers";

type C = CanvasRenderingContext2D;
export type Shape = "rect" | "round" | "arch" | "dome" | "ellipse" | "blob" | "leaf";

export interface Box { x: number; y: number; w: number; h: number; }

/** Kích thước đã tính xong của một dải ảnh, tính bằng px. */
export interface Geo {
  W: number; H: number; u: number; grid: boolean;
  pad: number; top: number; bottom: number;
  cells: Box[];
}

export interface CellLook {
  shape: Shape;
  /** Bán kính bo góc, theo đơn vị thiết kế. */
  r?: number;
  /** Độ nghiêng của ô, tính bằng độ. */
  tilt?: number;
  /** Nền lót dưới ảnh (kiểu khung giấy). */
  mat?: string;
  matLine?: string;
  shadow?: boolean;
  /** Các đường viền quanh ảnh: màu, độ dày, khoảng cách tính từ mép ảnh. */
  rings?: { color: string; w: number; off: number }[];
  seam?: string;
}

export interface ThemeSpec {
  bg: string;
  pad: number; top: number; bottom: number; rowGap: number; colGap: number;
  /** Khoảng dành cho nền lót hoặc viền quanh ảnh. */
  mat: number;
  seam: number;
  look: (i: number, col: number, row: number) => CellLook;
  back?: (c: C, g: Geo) => void;
  front: (c: C, g: Geo, caption: string, date: string) => void;
}

export interface Theme {
  /** Chữ cần nạp phông trước khi vẽ: [khai báo phông, chữ mẫu]. */
  fonts: [string, string][];
  spec: (grid: boolean) => ThemeSpec;
}

const SANS = '"Be Vietnam Pro", system-ui, sans-serif';
const DISPLAY = '"Bricolage Grotesque", "Be Vietnam Pro", sans-serif';
const SCRIPT = '"Dancing Script", "Be Vietnam Pro", cursive';
const SERIF = '"Playfair Display", Georgia, serif';
const CHUNKY = '"Lilita One", "Bricolage Grotesque", sans-serif';

interface TextOpt { align?: CanvasTextAlign; spacing?: number; shadow?: string; shadowY?: number; max?: number; }

function text(c: C, str: string, x: number, y: number, font: string, color: string, o: TextOpt = {}) {
  c.save();
  c.font = font;
  c.textAlign = o.align || "center";
  c.textBaseline = "middle";
  const ls = c as unknown as { letterSpacing?: string };
  if (o.spacing && "letterSpacing" in c) ls.letterSpacing = `${o.spacing}px`;
  // Không cho chữ tràn ra ngoài dải ảnh: chưa giới hạn riêng thì lấy khoảng trống tới mép gần nhất.
  let max = o.max;
  const m = c.getTransform(), W = c.canvas.width;
  if (m.a === 1 && m.d === 1 && !m.b && !m.c && !m.e && !m.f) {
    const edge = W * 0.035;
    const room = c.textAlign === "center" ? Math.min(x, W - x) * 2 - edge * 2 : c.textAlign === "right" ? x - edge : W - x - edge;
    max = Math.min(max ?? room, room);
  }
  if (max && max > 0) {
    const w = c.measureText(str).width;
    if (w > max) { c.translate(x, y); c.scale(max / w, max / w); x = 0; y = 0; }
  }
  if (o.shadow) { c.fillStyle = o.shadow; c.fillText(str, x + (o.shadowY || 0) * 0.5, y + (o.shadowY || 0)); }
  c.fillStyle = color;
  c.fillText(str, x, y);
  c.restore();
}

/** Dòng chữ của hai người và ngày chụp, đặt sát mép dưới. */
function capLine(c: C, g: Geo, caption: string, date: string, color: string, alpha = 0.85) {
  const str = caption ? `${caption}  ·  ${date}` : date;
  c.save();
  c.globalAlpha = alpha;
  text(c, str, g.W / 2, g.H - 36 * g.u, `500 ${Math.round(27 * g.u)}px ${SANS}`, color, { max: g.W - g.pad * 2 });
  c.restore();
}

const px = (n: number, g: Geo) => Math.round(n * g.u);
const footMid = (g: Geo) => g.H - g.bottom / 2;
const headMid = (g: Geo) => g.top / 2;

/* ── Giáng sinh ── */

const noelDo: Theme = {
  fonts: [[`800 40px ${SANS}`, "KỀ BÊN PHOTOBOOTH"], [`400 40px ${CHUNKY}`, "Merry Christmas"]],
  spec: grid => ({
    bg: "#7f1520", pad: 78, top: 170, bottom: 300, rowGap: 46, colGap: 46, mat: 0, seam: 8,
    look: () => ({ shape: "round", r: 54 }),
    front: (c, g, caption, date) => {
      const u = g.u;
      text(c, "KỀ BÊN PHOTOBOOTH", g.W / 2, headMid(g) + 6 * u, `800 ${px(46, g)}px ${SANS}`, "#f3e6d3", { spacing: 6 * u });
      text(c, "Merry Christmas", g.W / 2, footMid(g) - 26 * u, `400 ${px(grid ? 130 : 118, g)}px ${CHUNKY}`, "#ffffff", { shadow: "#4a0a12", shadowY: 9 * u, max: g.W - g.pad * 2 });
      const first = g.cells[0], last = g.cells[g.cells.length - 1];
      if (grid) {
        S.bell(c, g.W / 2, first.y + 6 * u, 120 * u);
        S.tree(c, 44 * u, first.y + first.h + 70 * u, 150 * u);
        S.snowman(c, g.W - 46 * u, first.y + first.h + 70 * u, 140 * u);
        S.house(c, g.W - 90 * u, footMid(g) + 30 * u, 170 * u);
      } else {
        S.bell(c, first.x + 50 * u, first.y - 4 * u, 110 * u);
        S.gift(c, 46 * u, (g.cells[1] || first).y + (g.cells[1] || first).h + 22 * u, 110 * u);
        S.gingerbread(c, g.W - 46 * u, last.y - 20 * u, 120 * u);
        S.snowman(c, 60 * u, last.y + last.h + 40 * u, 130 * u);
      }
      capLine(c, g, caption, date, "#f3e6d3");
    },
  }),
};

function tartan(c: C, g: Geo) {
  const u = g.u, P = 268 * u;
  c.save();
  for (const horizontal of [false, true]) {
    const span = horizontal ? g.H : g.W;
    for (let o = -P * 0.1; o < span; o += P) {
      c.fillStyle = "rgba(42, 44, 36, 0.72)";
      if (horizontal) c.fillRect(0, o, g.W, 46 * u); else c.fillRect(o, 0, 46 * u, g.H);
      c.fillStyle = "rgba(196, 138, 84, 0.78)";
      if (horizontal) c.fillRect(0, o + 150 * u, g.W, 11 * u); else c.fillRect(o + 150 * u, 0, 11 * u, g.H);
    }
  }
  c.restore();
}

const noelCaro: Theme = {
  fonts: [[`700 40px ${SCRIPT}`, "Kề Bên Merry Christmas"]],
  spec: grid => ({
    bg: "#7a1520", pad: 92, top: 240, bottom: 330, rowGap: 78, colGap: 78, mat: 46, seam: 8,
    look: () => ({ shape: "rect", mat: "#f3eadf", seam: "#f3eadf" }),
    back: tartan,
    front: (c, g, caption, date) => {
      const u = g.u, gold = "#e6bd66";
      text(c, "Kề Bên", g.W / 2, headMid(g) + 8 * u, `700 ${px(124, g)}px ${SCRIPT}`, gold, { shadow: "#3a0d12", shadowY: 5 * u });
      S.ornament(c, g.W - 110 * u, headMid(g) + 16 * u, 130 * u);
      text(c, "Merry Christmas", g.W / 2, footMid(g) - 22 * u, `700 ${px(grid ? 170 : 150, g)}px ${SCRIPT}`, gold, { shadow: "#3a0d12", shadowY: 7 * u, max: g.W - g.pad * 2 });
      capLine(c, g, caption, date, "#f3eadf");
    },
  }),
};

function tape(c: C, x: number, y: number, str: string, rot: number, g: Geo) {
  const u = g.u;
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  c.font = `700 ${px(74, g)}px ${SCRIPT}`;
  const w = c.measureText(str).width + 110 * u;
  c.fillStyle = "#f4ebdd";
  c.fillRect(-w / 2, 0, w, 38 * u);
  text(c, str, 0, -6 * u, `700 ${px(74, g)}px ${SCRIPT}`, "#3a2418");
  c.restore();
}

const noelThu: Theme = {
  fonts: [[`700 40px ${SCRIPT}`, "Dear Santa Merry Christmas"]],
  spec: grid => ({
    bg: "#bdb09b", pad: 90, top: 250, bottom: 170, rowGap: 74, colGap: 96, mat: 40, seam: 8,
    look: (i, col, row) => {
      const tan = grid ? (col + row) % 2 === 1 : i === 1 || i === 2 || i === 5;
      const tilts = [-2.2, 1.6, 1.1, -1.8, -1.4, 2];
      return { shape: "rect", mat: tan ? "#e0c199" : "#ffffff", seam: tan ? "#e0c199" : "#ffffff", tilt: tilts[i % tilts.length], shadow: true };
    },
    front: (c, g, caption, date) => {
      const u = g.u;
      c.fillStyle = "#f1eef8";
      c.fillRect(0, 0, g.W, 60 * u);
      S.garland(c, 20 * u, g.W - 20 * u, 118 * u, u);
      const a = g.cells[0], last = g.cells[g.cells.length - 1];
      if (grid) {
        tape(c, a.x + a.w * 0.36, a.y - 34 * u, "Dear Santa", -0.07, g);
        const third = g.cells[2];
        if (third) tape(c, third.x + third.w * 0.46, third.y - 30 * u, "Merry Christmas", -0.05, g);
        S.bow(c, last.x + last.w - 150 * u, last.y + 30 * u, 120 * u);
        S.tree(c, last.x + last.w - 20 * u, last.y + last.h - 40 * u, 150 * u, "#2f5a40");
      } else {
        tape(c, a.x + a.w * 0.68, a.y + a.h + 6 * u, "Dear Santa", 0.06, g);
        S.bow(c, last.x + 60 * u, last.y + 70 * u, 110 * u);
        S.gift(c, last.x + 44 * u, last.y + last.h + 20 * u, 110 * u, "#e0c199");
      }
      capLine(c, g, caption, date, "#3a2418");
    },
  }),
};

const noelGau: Theme = {
  fonts: [[`800 40px ${SANS}`, "KỀ BÊN"]],
  spec: grid => ({
    bg: "#ffffff", pad: 62, top: 230, bottom: grid ? 300 : 110, rowGap: 34, colGap: 40, mat: 34, seam: 8,
    look: (i, col) => {
      const red = "#d92b34", green = "#3f9b5c";
      const color = grid ? (col === 0 ? red : green) : i % 2 === 0 ? green : red;
      const shapes: Shape[] = grid ? ["round", "ellipse", "blob", "leaf", "dome", "round"] : ["ellipse", "blob", "leaf", "dome"];
      return { shape: shapes[i % shapes.length], r: 90, seam: "#ffffff", rings: [{ color, w: 13, off: 0 }, { color, w: 6, off: 22 }] };
    },
    front: (c, g, caption, date) => {
      const u = g.u;
      S.bear(c, 130 * u, headMid(g) + 6 * u, 150 * u, true);
      text(c, "KỀ BÊN", g.W / 2, headMid(g) + 4 * u, `800 ${px(74, g)}px ${SANS}`, "#d92b34", { spacing: 3 * u });
      S.holly(c, g.W - 150 * u, headMid(g) - 4 * u, 150 * u);
      if (grid) S.bear(c, g.W - 170 * u, footMid(g) - 20 * u, 170 * u, false);
      capLine(c, g, caption, date, "#8a8794", 1);
    },
  }),
};

/* ── Tết ── */

const tetDo: Theme = {
  fonts: [[`700 40px ${SANS}`, "XUÂN ĐINH MÙI 2027 KỀ BÊN"], [`900 40px ${SERIF}`, "Tết."]],
  spec: grid => ({
    bg: "#c9302a", pad: 72, top: 220, bottom: 330, rowGap: 60, colGap: 60, mat: 26, seam: 8,
    look: () => ({ shape: "rect", mat: "#faf3ea", matLine: "#e3b35a", seam: "#faf3ea" }),
    front: (c, g, caption, date) => {
      const u = g.u, cream = "#faf3ea";
      text(c, "XUÂN ĐINH MÙI", g.pad, headMid(g) + 8 * u, `700 ${px(46, g)}px ${SANS}`, cream, { align: "left", spacing: 8 * u });
      text(c, "2027", g.W - g.pad, headMid(g) + 8 * u, `700 ${px(46, g)}px ${SANS}`, cream, { align: "right", spacing: 8 * u });
      text(c, "Tết.", g.pad - 6 * u, footMid(g) - 30 * u, `900 ${px(190, g)}px ${SERIF}`, cream, { align: "left" });
      text(c, "KỀ BÊN", g.W - g.pad, footMid(g) - 56 * u, `500 ${px(40, g)}px ${SANS}`, "#f5d9a0", { align: "right", spacing: 6 * u });
      text(c, date, g.W - g.pad, footMid(g), `500 ${px(40, g)}px ${SANS}`, "#f5d9a0", { align: "right", spacing: 6 * u });
      if (caption) { c.save(); c.globalAlpha = 0.9; text(c, caption, g.W / 2, g.H - 36 * u, `500 ${px(27, g)}px ${SANS}`, cream, { max: g.W - g.pad * 2 }); c.restore(); }
    },
  }),
};

const xuanSang: Theme = {
  fonts: [[`700 40px ${SCRIPT}`, "Xuân sang"], [`800 40px ${SANS}`, "ĐINH MÙI · 2027 KỀ BÊN"]],
  spec: grid => {
    const ink = grid ? "#6b2a3c" : "#ffffff";
    return {
      bg: grid ? "#f6d6d5" : "#9db39b", pad: 76, top: 240, bottom: 210, rowGap: 52, colGap: 52, mat: 0, seam: 8,
      look: i => ({ shape: grid && (i === 0 || i === 3) ? "arch" : "round", r: 62 }),
      front: (c, g, caption, date) => {
        const u = g.u;
        text(c, "Xuân sang", g.W / 2, headMid(g) + 10 * u, `700 ${px(128, g)}px ${SCRIPT}`, ink);
        if (grid) {
          S.flower(c, g.W - 130 * u, 110 * u, 120 * u, "#ffffff", "#d95d7f");
          S.flower(c, 130 * u, footMid(g) - 20 * u, 100 * u, "#f4a3b5", "#ffffff");
        }
        text(c, grid ? "ĐINH MÙI · 2027" : "KỀ BÊN", g.W / 2, footMid(g) - 22 * u, `800 ${px(48, g)}px ${SANS}`, ink, { spacing: 10 * u });
        capLine(c, g, caption, date, ink);
      },
    };
  },
};

const phuQuy: Theme = {
  fonts: [[`800 40px ${SANS}`, "KỀ BÊN XUÂN 2027"], [`900 40px ${SERIF}`, "Phú Quý Như Ý"]],
  spec: grid => {
    const teal = "#125c5b", gold = "#f2b631";
    const bg = grid ? teal : gold, accent = grid ? gold : teal;
    return {
      bg, pad: 70, top: 200, bottom: 300, rowGap: 50, colGap: 50, mat: 14, seam: 8,
      look: () => ({ shape: "round", r: 22, seam: accent, rings: [{ color: accent, w: 14, off: 0 }] }),
      front: (c, g, caption, date) => {
        const u = g.u, f = `800 ${px(50, g)}px ${SANS}`;
        if (grid) {
          text(c, "KỀ BÊN", g.pad, headMid(g) + 10 * u, f, accent, { align: "left", spacing: 9 * u });
          text(c, "2027", g.W - g.pad, headMid(g) + 10 * u, f, accent, { align: "right", spacing: 9 * u });
          S.flower(c, g.W / 2, headMid(g) + 8 * u, 96 * u, gold, teal);
          S.flower(c, g.W - 46 * u, 46 * u, 92 * u, gold, "#c9302a");
          S.flower(c, 62 * u, g.cells[g.cells.length - 1].y + 60 * u, 100 * u, "#ffd76a", "#c9302a");
        } else {
          text(c, "XUÂN 2027", g.W / 2, headMid(g) + 10 * u, f, accent, { spacing: 10 * u });
        }
        text(c, grid ? "Phú Quý" : "Như Ý", g.W / 2, footMid(g) - 26 * u, `900 ${px(150, g)}px ${SERIF}`, accent);
        capLine(c, g, caption, date, accent, 1);
      },
    };
  },
};

const mui: Theme = {
  fonts: [[`800 40px ${DISPLAY}`, "Mùi Mùi 2027"], [`800 40px ${SANS}`, "Kề Bên"]],
  spec: grid => ({
    bg: grid ? "#f46c5e" : "#7fd0b8", pad: 78, top: 270, bottom: grid ? 150 : 250, rowGap: 56, colGap: 56, mat: 20, seam: 8,
    look: () => ({ shape: "round", r: 96, seam: "#ffffff", rings: [{ color: "#ffffff", w: 20, off: 0 }] }),
    front: (c, g, caption, date) => {
      const u = g.u;
      if (grid) {
        c.font = `800 ${px(92, g)}px ${DISPLAY}`;
        const tw = c.measureText("Mùi Mùi 2027").width;
        S.goat(c, g.W / 2 - tw / 2 - 40 * u, headMid(g) + 10 * u, 150 * u);
        text(c, "Mùi Mùi 2027", g.W / 2 + 70 * u, headMid(g) + 12 * u, `800 ${px(92, g)}px ${DISPLAY}`, "#ffffff");
        const last = g.cells[g.cells.length - 1];
        S.flower(c, last.x + last.w - 30 * u, last.y + last.h - 10 * u, 110 * u, "#ffffff", "#f2b631");
      } else {
        S.goat(c, g.W / 2, headMid(g) + 12 * u, 180 * u);
        text(c, "Kề Bên", g.W / 2, footMid(g) - 30 * u, `800 ${px(86, g)}px ${SANS}`, "#ffffff");
      }
      capLine(c, g, caption, date, "#ffffff", 0.95);
    },
  }),
};

const gomLam: Theme = {
  fonts: [[`700 40px ${SERIF}`, "XUÂN ĐINH MÙI TẾT 2027"], [`italic 700 40px ${SERIF}`, "Kề Bên · 2027"]],
  spec: grid => {
    const blue = "#2050a4";
    if (!grid) {
      return {
        bg: blue, pad: 100, top: 230, bottom: 330, rowGap: 64, colGap: 64, mat: 22, seam: 8,
        look: () => ({ shape: "round", r: 36, seam: "#ffffff", rings: [{ color: "#ffffff", w: 22, off: 0 }] }),
        front: (c, g, caption, date) => {
          const u = g.u;
          text(c, "TẾT 2027", g.W / 2, headMid(g) + 10 * u, `700 ${px(84, g)}px ${SERIF}`, "#ffffff", { spacing: 8 * u });
          S.cloud(c, g.W / 2, footMid(g) - 30 * u, 320 * u, "#ffffff");
          capLine(c, g, caption, date, "#ffffff");
        },
      };
    }
    return {
      bg: "#ffffff", pad: 120, top: 400, bottom: 400, rowGap: 70, colGap: 76, mat: 34, seam: 8,
      look: (_i, _col, row) => ({ shape: row === 0 ? "dome" : "round", r: 30, seam: "#ffffff", rings: [{ color: blue, w: 8, off: 22 }] }),
      back: (c, g) => {
        const u = g.u;
        c.strokeStyle = blue;
        c.lineWidth = 22 * u;
        c.strokeRect(11 * u, 11 * u, g.W - 22 * u, g.H - 22 * u);
      },
      front: (c, g, caption, date) => {
        const u = g.u;
        S.scallops(c, g.pad, g.W - g.pad, 190 * u, 62 * u, blue, 10 * u);
        text(c, "XUÂN ĐINH MÙI", g.W / 2, 300 * u, `700 ${px(92, g)}px ${SERIF}`, blue, { spacing: 12 * u });
        text(c, "Kề Bên · 2027", g.W / 2, g.H - 280 * u, `italic 700 ${px(88, g)}px ${SERIF}`, blue);
        S.scallops(c, g.pad, g.W - g.pad, g.H - 100 * u, 62 * u, blue, 10 * u);
        capLine(c, g, caption, date, blue, 1);
      },
    };
  },
};

const giaoThua: Theme = {
  fonts: [[`800 40px ${DISPLAY}`, "00:00 Happy 2027 GIAO THỪA .0123456789"]],
  spec: grid => {
    const navy = "#1d1f4b", pink = "#ff4f8b", yellow = "#ffc94a";
    if (!grid) {
      return {
        bg: pink, pad: 78, top: 210, bottom: 290, rowGap: 56, colGap: 56, mat: 0, seam: 8,
        look: () => ({ shape: "round", r: 46 }),
        front: (c, g, caption, date) => {
          const u = g.u;
          text(c, "GIAO THỪA", g.W / 2, headMid(g) + 10 * u, `800 ${px(72, g)}px ${DISPLAY}`, "#ffffff", { spacing: 12 * u });
          text(c, "2027", g.W / 2, footMid(g) - 30 * u, `800 ${px(150, g)}px ${DISPLAY}`, navy);
          capLine(c, g, caption, date, "#ffffff", 1);
        },
      };
    }
    return {
      bg: navy, pad: 84, top: 210, bottom: 280, rowGap: 52, colGap: 56, mat: 10, seam: 8,
      look: (_i, col) => ({ shape: "round", r: 50, seam: navy, rings: [{ color: col === 0 ? pink : yellow, w: 10, off: 0 }] }),
      back: (c, g) => {
        c.strokeStyle = "#2d3070";
        c.lineWidth = 12 * g.u;
        c.strokeRect(6 * g.u, 6 * g.u, g.W - 12 * g.u, g.H - 12 * g.u);
      },
      front: (c, g, caption, date) => {
        const u = g.u, f = `800 ${px(58, g)}px ${DISPLAY}`;
        text(c, "00:00", g.pad, headMid(g) + 12 * u, f, pink, { align: "left", spacing: 8 * u });
        text(c, date, g.W - g.pad, headMid(g) + 12 * u, f, yellow, { align: "right", spacing: 8 * u });
        const big = `800 ${px(140, g)}px ${DISPLAY}`;
        c.font = big;
        const w1 = c.measureText("Happy ").width, w2 = c.measureText("2027").width;
        const x0 = g.W / 2 - (w1 + w2) / 2;
        text(c, "Happy ", x0, footMid(g) - 28 * u, big, "#ffffff", { align: "left" });
        text(c, "2027", x0 + w1, footMid(g) - 28 * u, big, yellow, { align: "left" });
        if (caption) { c.save(); c.globalAlpha = 0.85; text(c, caption, g.W / 2, g.H - 36 * u, `500 ${px(27, g)}px ${SANS}`, "#ffffff", { max: g.W - g.pad * 2 }); c.restore(); }
      },
    };
  },
};

export const THEMES: Partial<Record<FrameId, Theme>> = {
  "noel-do": noelDo,
  "noel-caro": noelCaro,
  "noel-thu": noelThu,
  "noel-gau": noelGau,
  "tet-do": tetDo,
  "xuan-sang": xuanSang,
  "phu-quy": phuQuy,
  mui,
  "gom-lam": gomLam,
  "giao-thua": giaoThua,
};

/** Đường bao của một ô ảnh. */
export function shapePath(c: C, shape: Shape, x: number, y: number, w: number, h: number, r: number) {
  const m = Math.min(w, h) / 2;
  const rr = (tl: number, tr: number, br: number, bl: number) => {
    c.beginPath();
    c.roundRect(x, y, w, h, [tl, tr, br, bl].map(v => Math.max(0, Math.min(v, m))));
  };
  switch (shape) {
    case "rect": c.beginPath(); c.rect(x, y, w, h); break;
    case "round": rr(r, r, r, r); break;
    case "arch": rr(m * 1.9, m * 1.9, r, r); break;
    case "leaf": rr(m * 1.5, r * 0.3, m * 1.5, r * 0.3); break;
    case "ellipse": c.beginPath(); c.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2); break;
    case "dome": {
      const rb = Math.min(r, m);
      c.beginPath();
      c.moveTo(x, y + h * 0.52);
      c.bezierCurveTo(x, y + h * 0.12, x + w * 0.22, y, x + w / 2, y);
      c.bezierCurveTo(x + w * 0.78, y, x + w, y + h * 0.12, x + w, y + h * 0.52);
      c.lineTo(x + w, y + h - rb);
      c.arcTo(x + w, y + h, x + w - rb, y + h, rb);
      c.lineTo(x + rb, y + h);
      c.arcTo(x, y + h, x, y + h - rb, rb);
      c.closePath();
      break;
    }
    case "blob": {
      c.beginPath();
      c.moveTo(x + w * 0.42, y);
      c.bezierCurveTo(x + w * 0.74, y - h * 0.02, x + w, y + h * 0.2, x + w, y + h * 0.5);
      c.bezierCurveTo(x + w, y + h * 0.82, x + w * 0.76, y + h, x + w * 0.54, y + h);
      c.bezierCurveTo(x + w * 0.24, y + h, x, y + h * 0.86, x, y + h * 0.6);
      c.bezierCurveTo(x, y + h * 0.26, x + w * 0.14, y + h * 0.02, x + w * 0.42, y);
      c.closePath();
      break;
    }
  }
}
