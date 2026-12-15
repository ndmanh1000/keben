/* Chỉnh ảnh ngay trên máy người dùng: thon mặt, làm sáng, làm mịn da, trang điểm nhẹ. */

/** Mức của từng hiệu ứng, từ 0 (tắt) đến 100. */
export interface Beauty { slim: number; bright: number; smooth: number; makeup: number; }
export const NO_BEAUTY: Beauty = { slim: 0, bright: 0, smooth: 0, makeup: 0 };
export const hasBeauty = (b: Beauty) => b.slim > 0 || b.bright > 0 || b.smooth > 0 || b.makeup > 0;
/** Thon mặt và trang điểm cần biết khuôn mặt nằm ở đâu. */
export const needsFace = (b: Beauty) => b.slim > 0 || b.makeup > 0;

export interface Pt { x: number; y: number; }
/** Các điểm mốc của một khuôn mặt, tính bằng px trên ảnh đang xử lý. */
export type Face = Pt[];

/* ── Nhận diện khuôn mặt ── */

interface Landmarker {
  detectForVideo(source: TexImageSource, timestamp: number): { faceLandmarks: { x: number; y: number }[][] };
}

let loading: Promise<Landmarker | null> | null = null;
let lastStamp = 0;

async function create(delegate: "GPU" | "CPU"): Promise<Landmarker> {
  const vision = await import("@mediapipe/tasks-vision");
  const files = await vision.FilesetResolver.forVisionTasks("/mediapipe/wasm");
  return vision.FaceLandmarker.createFromOptions(files, {
    baseOptions: { modelAssetPath: "/mediapipe/face_landmarker.task", delegate },
    runningMode: "VIDEO",
    numFaces: 2,
  }) as unknown as Promise<Landmarker>;
}

/** Nạp bộ nhận diện (khoảng 4 MB, chỉ nạp khi cần). Trả về false nếu máy không chạy được. */
export function loadFaceModel(): Promise<boolean> {
  if (!loading) {
    loading = create("GPU").catch(() => create("CPU")).catch(() => null);
  }
  return loading.then(m => !!m);
}

/** Tìm khuôn mặt trong một canvas. Không tìm được hoặc chưa nạp xong thì trả về mảng rỗng. */
export async function detectFaces(source: HTMLCanvasElement): Promise<Face[]> {
  await loadFaceModel();
  const model = await loading;
  if (!model) return [];
  try {
    lastStamp = Math.max(lastStamp + 1, performance.now());
    const found = model.detectForVideo(source, lastStamp);
    return found.faceLandmarks.map(face => face.map(p => ({ x: p.x * source.width, y: p.y * source.height })));
  } catch {
    return [];
  }
}

/* ── Các điểm mốc dùng tới ── */

const JAW_LEFT = [93, 132, 58, 172, 136, 150];
const JAW_RIGHT = [323, 361, 288, 397, 365, 379];
const LIPS_OUTER = [61, 146, 91, 181, 84, 17, 314, 405, 321, 375, 291, 409, 270, 269, 267, 0, 37, 39, 40, 185];
const LIPS_INNER = [78, 95, 88, 178, 87, 14, 317, 402, 318, 324, 308, 415, 310, 311, 312, 13, 82, 81, 80, 191];
const CHEEK_LEFT = 50, CHEEK_RIGHT = 280, FACE_LEFT = 234, FACE_RIGHT = 454, NOSE = 1, CHIN = 152;

const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);

/* ── Bóp mặt: chỉ thu hai góc quai hàm vào trong; má, gò má và cằm giữ nguyên ── */

interface Pull { x: number; y: number; vx: number; vy: number; }

/**
 * Dịch chuyển mượt: mỗi điểm kéo ảnh quanh nó theo một véc-tơ, ảnh hưởng giảm dần tới bán kính r.
 * Mọi điểm kéo được cộng lại rồi lấy mẫu một lần, nên không tạo nếp gãy ở chỗ các vùng chồng nhau.
 */
function warp(img: ImageData, pulls: Pull[], r: number) {
  const { width: W, height: H, data } = img;
  let minX = W, minY = H, maxX = 0, maxY = 0;
  for (const p of pulls) { minX = Math.min(minX, p.x - r); minY = Math.min(minY, p.y - r); maxX = Math.max(maxX, p.x + r); maxY = Math.max(maxY, p.y + r); }
  const x0 = Math.max(0, Math.floor(minX)), x1 = Math.min(W - 1, Math.ceil(maxX));
  const y0 = Math.max(0, Math.floor(minY)), y1 = Math.min(H - 1, Math.ceil(maxY));
  if (x1 <= x0 || y1 <= y0) return;
  const bw = x1 - x0 + 1, bh = y1 - y0 + 1;
  const src = new Uint8ClampedArray(bw * bh * 4);
  for (let y = 0; y < bh; y++) src.set(data.subarray(((y0 + y) * W + x0) * 4, ((y0 + y) * W + x0 + bw) * 4), y * bw * 4);
  const r2 = r * r;
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      let sumX = 0, sumY = 0, sumW = 0;
      for (const p of pulls) {
        const dx = x - p.x, dy = y - p.y, d2 = dx * dx + dy * dy;
        if (d2 >= r2) continue;
        let w = 1 - d2 / r2;
        w *= w;
        sumX += w * p.vx; sumY += w * p.vy; sumW += w;
      }
      if (sumW === 0) continue;
      const norm = Math.max(1, sumW);
      const sx = Math.min(bw - 1.001, Math.max(0, x - sumX / norm - x0));
      const sy = Math.min(bh - 1.001, Math.max(0, y - sumY / norm - y0));
      const ix = sx | 0, iy = sy | 0, fx = sx - ix, fy = sy - iy;
      const a = (iy * bw + ix) * 4, b = a + 4, c = a + bw * 4, d = c + 4;
      const o = (y * W + x) * 4;
      for (let ch = 0; ch < 3; ch++) {
        data[o + ch] = (src[a + ch] * (1 - fx) + src[b + ch] * fx) * (1 - fy) + (src[c + ch] * (1 - fx) + src[d + ch] * fx) * fy;
      }
    }
  }
}

function slimFace(img: ImageData, face: Face, amount: number) {
  if (face.length < 455) return;
  const width = dist(face[FACE_LEFT], face[FACE_RIGHT]);
  // Trục dọc của mặt đi từ sống mũi xuống cằm; hai góc quai hàm được kéo vuông góc về phía trục này.
  const top = face[NOSE], bottom = face[CHIN];
  const ax = bottom.x - top.x, ay = bottom.y - top.y, len2 = ax * ax + ay * ay || 1;
  const move = width * 0.07 * amount;
  const pulls: Pull[] = [];
  // Mạnh nhất ở góc hàm, nhẹ dần về hai đầu; bỏ điểm sát tai (gò má) và điểm sát cằm.
  const JAW_WEIGHT = [0, 0.45, 1, 1, 0.55, 0];
  for (const [n, i] of [...JAW_LEFT, ...JAW_RIGHT].entries()) {
    const k = JAW_WEIGHT[n % JAW_WEIGHT.length];
    if (!k) continue;
    const p = face[i];
    const t = ((p.x - top.x) * ax + (p.y - top.y) * ay) / len2;
    const qx = top.x + ax * t, qy = top.y + ay * t;
    const d = Math.hypot(qx - p.x, qy - p.y) || 1;
    pulls.push({ x: p.x, y: p.y, vx: ((qx - p.x) / d) * move * k, vy: ((qy - p.y) / d) * move * k });
  }
  warp(img, pulls, width * 0.26);
}

/* ── Làm mịn: trộn với bản mờ ở vùng da, giữ lại các đường nét ── */

let scratchSmall: HTMLCanvasElement | null = null;
let scratchFull: HTMLCanvasElement | null = null;

function blurred(canvas: HTMLCanvasElement): ImageData {
  const W = canvas.width, H = canvas.height;
  scratchSmall ||= document.createElement("canvas");
  scratchFull ||= document.createElement("canvas");
  const sw = Math.max(8, Math.round(W / 7)), sh = Math.max(8, Math.round(H / 7));
  scratchSmall.width = sw; scratchSmall.height = sh;
  const sctx = scratchSmall.getContext("2d")!;
  sctx.imageSmoothingQuality = "high";
  sctx.drawImage(canvas, 0, 0, sw, sh);
  if (scratchFull.width !== W || scratchFull.height !== H) { scratchFull.width = W; scratchFull.height = H; }
  const fctx = scratchFull.getContext("2d", { willReadFrequently: true })!;
  fctx.imageSmoothingQuality = "high";
  fctx.drawImage(scratchSmall, 0, 0, W, H);
  return fctx.getImageData(0, 0, W, H);
}

function smoothSkin(img: ImageData, soft: ImageData, amount: number) {
  const d = img.data, b = soft.data;
  const strength = 0.9 * amount;
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i], g = d[i + 1], bl = d[i + 2];
    // Vùng da nhận theo sắc độ (Cb, Cr) nên dùng được cho nhiều tông da.
    const cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * bl;
    const cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * bl;
    const skin = Math.min(1, Math.max(0, Math.min(cb - 73, 131 - cb, cr - 129, 177 - cr) / 8));
    if (skin <= 0) continue;
    const diff = Math.abs(0.299 * (r - b[i]) + 0.587 * (g - b[i + 1]) + 0.114 * (bl - b[i + 2]));
    const keep = Math.max(0, 1 - diff / 26);
    const w = strength * skin * keep;
    d[i] = r + (b[i] - r) * w;
    d[i + 1] = g + (b[i + 1] - g) * w;
    d[i + 2] = bl + (b[i + 2] - bl) * w;
  }
}

/* ── Làm sáng ── */

function brighten(img: ImageData, amount: number) {
  const lut = new Uint8ClampedArray(256);
  const gamma = 1 / (1 + 0.55 * amount);
  for (let v = 0; v < 256; v++) lut[v] = 255 * Math.pow(v / 255, gamma) * (1 - 0.03 * amount) + 255 * 0.03 * amount;
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) { d[i] = lut[d[i]]; d[i + 1] = lut[d[i + 1]]; d[i + 2] = lut[d[i + 2]]; }
}

/* ── Trang điểm: son môi và má hồng ── */

let maskCanvas: HTMLCanvasElement | null = null;
let maskSmall: HTMLCanvasElement | null = null;

function makeup(canvas: HTMLCanvasElement, faces: Face[], amount: number) {
  const W = canvas.width, H = canvas.height;
  const ctx = canvas.getContext("2d")!;
  maskCanvas ||= document.createElement("canvas");
  maskSmall ||= document.createElement("canvas");
  if (maskCanvas.width !== W || maskCanvas.height !== H) { maskCanvas.width = W; maskCanvas.height = H; }
  const m = maskCanvas.getContext("2d")!;
  m.clearRect(0, 0, W, H);
  let any = false;
  for (const face of faces) {
    if (face.length < 455) continue;
    any = true;
    m.beginPath();
    for (const ring of [LIPS_OUTER, LIPS_INNER]) {
      ring.forEach((idx, k) => (k === 0 ? m.moveTo(face[idx].x, face[idx].y) : m.lineTo(face[idx].x, face[idx].y)));
      m.closePath();
    }
    m.fillStyle = "#c2314f";
    m.fill("evenodd");
  }
  if (!any) return;

  // Làm mềm mép vùng son bằng cách thu nhỏ rồi phóng lại.
  const sw = Math.max(8, Math.round(W / 3)), sh = Math.max(8, Math.round(H / 3));
  maskSmall.width = sw; maskSmall.height = sh;
  const s = maskSmall.getContext("2d")!;
  s.imageSmoothingQuality = "high";
  s.drawImage(maskCanvas, 0, 0, sw, sh);

  ctx.save();
  ctx.imageSmoothingQuality = "high";
  ctx.globalCompositeOperation = "multiply";
  ctx.globalAlpha = 0.5 * amount;
  ctx.drawImage(maskSmall, 0, 0, W, H);
  ctx.globalCompositeOperation = "source-over";
  ctx.globalAlpha = 1;
  for (const face of faces) {
    if (face.length < 455) continue;
    const r = dist(face[FACE_LEFT], face[FACE_RIGHT]) * 0.17;
    for (const idx of [CHEEK_LEFT, CHEEK_RIGHT]) {
      const p = face[idx];
      const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
      grad.addColorStop(0, `rgba(240, 96, 118, ${0.22 * amount})`);
      grad.addColorStop(1, "rgba(240, 96, 118, 0)");
      ctx.fillStyle = grad;
      ctx.fillRect(p.x - r, p.y - r, r * 2, r * 2);
    }
  }
  ctx.restore();
}

/** Áp các hiệu ứng lên canvas (sửa trực tiếp). `faces` lấy từ detectFaces trên chính canvas này. */
export function applyBeauty(canvas: HTMLCanvasElement, b: Beauty, faces: Face[]) {
  if (!hasBeauty(b)) return;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  const W = canvas.width, H = canvas.height;
  // Trang điểm trước để son và má hồng được kéo theo khi thon mặt.
  if (b.makeup > 0 && faces.length) makeup(canvas, faces, b.makeup / 100);
  let img = ctx.getImageData(0, 0, W, H);
  if (b.slim > 0 && faces.length) {
    for (const face of faces) slimFace(img, face, b.slim / 100);
    ctx.putImageData(img, 0, 0);
  }
  if (b.smooth > 0) {
    const soft = blurred(canvas);
    img = ctx.getImageData(0, 0, W, H);
    smoothSkin(img, soft, b.smooth / 100);
  }
  if (b.bright > 0) brighten(img, b.bright / 100);
  if (b.smooth > 0 || b.bright > 0) ctx.putImageData(img, 0, 0);
}
