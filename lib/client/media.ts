"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { SHOT_SIZE } from "../shared";
import { applyBeauty, detectFaces, hasBeauty, needsFace, type Beauty } from "./beauty";

export type CameraState = "asking" | "live" | "denied" | "missing" | "insecure" | "error";

export interface Camera {
  state: CameraState;
  stream: MediaStream | null;
  hasMic: boolean;
  retry: () => void;
}

/** Xin quyền và giữ luồng camera + micro của máy này. */
export function useCamera(): Camera {
  const [state, setState] = useState<CameraState>("asking");
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [hasMic, setHasMic] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    let current: MediaStream | null = null;

    (async () => {
      if (!navigator.mediaDevices?.getUserMedia) { setState(window.isSecureContext ? "missing" : "insecure"); return; }
      setState("asking");
      const video: MediaTrackConstraints = { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 720 } };
      const audio: MediaTrackConstraints = { echoCancellation: true, noiseSuppression: true, autoGainControl: true };
      try {
        try { current = await navigator.mediaDevices.getUserMedia({ video, audio }); }
        catch (e) {
          // Không có micro hoặc bị chặn micro: vẫn chụp được, chỉ không nói chuyện được.
          if ((e as DOMException)?.name === "NotAllowedError" && !(await micOnlyBlocked())) throw e;
          current = await navigator.mediaDevices.getUserMedia({ video });
        }
        if (cancelled) { current.getTracks().forEach(t => t.stop()); return; }
        setHasMic(current.getAudioTracks().length > 0);
        setStream(current);
        setState("live");
      } catch (e) {
        if (cancelled) return;
        const name = (e as DOMException)?.name;
        setState(name === "NotAllowedError" || name === "SecurityError" ? "denied" : name === "NotFoundError" || name === "OverconstrainedError" ? "missing" : "error");
      }
    })();

    return () => { cancelled = true; current?.getTracks().forEach(t => t.stop()); setStream(null); };
  }, [attempt]);

  const retry = useCallback(() => setAttempt(a => a + 1), []);
  return { state, stream, hasMic, retry };
}

/** Phân biệt "chặn cả hai" với "chỉ chặn micro" để còn thử lại với riêng camera. */
async function micOnlyBlocked(): Promise<boolean> {
  try {
    const cam = await navigator.permissions.query({ name: "camera" as PermissionName });
    return cam.state !== "denied";
  } catch { return true; }
}

/** Gắn một luồng video vào thẻ <video>. */
export function useAttach(stream: MediaStream | null) {
  const ref = useRef<HTMLVideoElement | null>(null);
  // Chạy sau mỗi lần vẽ: thẻ video có thể xuất hiện muộn hơn luồng hình.
  useEffect(() => {
    const el = ref.current;
    if (!el || el.srcObject === stream) return;
    el.srcObject = stream;
    if (stream) el.play().catch(() => { /* trình duyệt sẽ tự phát khi có tương tác */ });
  });
  return ref;
}

/** Vẽ khung hình hiện tại thành ảnh vuông, lật gương như người dùng đang thấy. */
export function drawMirrored(video: HTMLVideoElement, canvas: HTMLCanvasElement, size: number): boolean {
  const vw = video.videoWidth, vh = video.videoHeight;
  if (!vw || !vh) return false;
  const side = Math.min(vw, vh);
  if (canvas.width !== size || canvas.height !== size) { canvas.width = canvas.height = size; }
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.setTransform(-1, 0, 0, 1, size, 0);
  ctx.drawImage(video, (vw - side) / 2, (vh - side) / 2, side, side, 0, 0, size, size);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  return true;
}

/** Chụp một kiểu ảnh. Khung hình được lấy ngay lập tức; phần chỉnh ảnh chạy sau đó. */
export async function captureFrame(video: HTMLVideoElement, look: Beauty): Promise<Blob> {
  const canvas = document.createElement("canvas");
  if (!drawMirrored(video, canvas, SHOT_SIZE)) throw new Error("Camera chưa sẵn sàng");
  if (hasBeauty(look)) {
    try { applyBeauty(canvas, look, needsFace(look) ? await detectFaces(canvas) : []); }
    catch { /* chỉnh ảnh lỗi thì giữ ảnh gốc */ }
  }
  return new Promise((resolve, reject) => canvas.toBlob(b => (b ? resolve(b) : reject(new Error("Không tạo được ảnh"))), "image/jpeg", 0.9));
}
