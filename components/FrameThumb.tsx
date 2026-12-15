"use client";
import { useEffect, useRef, useState } from "react";
import { composeStrip, fontsReady, type StripInput } from "@/lib/client/compose";
import type { FrameId, LayoutId } from "@/lib/shared";

/* Các mẫu được vẽ lần lượt, mỗi mẫu một nhịp, để trang không đứng hình khi cả hàng cùng phải vẽ lại. */
const jobs: (() => void)[] = [];
let busy = false;
function queue(job: () => void) {
  jobs.push(job);
  if (busy) return;
  busy = true;
  const step = () => {
    const next = jobs.shift();
    if (!next) { busy = false; return; }
    try { next(); } finally { setTimeout(step, 24); }
  };
  setTimeout(step, 0);
}

/** Ảnh thật để ướm vào mẫu khung: đúng ảnh, bộ lọc, hiệu ứng và lời đề đang dùng. */
export type FrameSample = Pick<StripInput, "left" | "right" | "filter" | "effects" | "solo" | "caption" | "date">;

/** Ảnh thu nhỏ của một mẫu khung, vẽ bằng đúng bộ ghép dải ảnh nên giống hệt lúc in ra. Có `sample` thì ướm ảnh thật vào. */
export default function FrameThumb({ frame, shots = 3, layout = "strip", width = 480, className = "", sample }: {
  frame: FrameId; shots?: number; layout?: LayoutId; width?: number; className?: string; sample?: FrameSample;
}) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  // Chỉ vẽ mẫu đang nằm trong tầm nhìn: hàng mẫu cuộn ngang, phần lớn mẫu chưa ai thấy.
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") { setSeen(true); return; }
    const io = new IntersectionObserver(entries => { if (entries.some(e => e.isIntersecting)) setSeen(true); }, { rootMargin: "160px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  useEffect(() => {
    if (!seen) return;
    let cancelled = false;
    // Ảnh thật nặng hơn ô trống nhiều, nên chờ người dùng ngừng đổi (gõ lời đề, bấm bộ lọc) rồi mới vẽ lại.
    const timer = setTimeout(() => {
      fontsReady(frame).then(() => queue(() => {
        const target = ref.current;
        if (cancelled || !target) return;
        const empty = Array.from({ length: shots }, () => null);
        const drawn = sample
          ? composeStrip({ ...sample, frame, layout, stickers: [], left: sample.left.slice(0, shots), right: sample.right.slice(0, shots) }, width)
          : composeStrip({ frame, layout, filter: "none", caption: "Hà Nội ♡ Melbourne", date: "", left: empty, right: empty }, width);
        target.width = drawn.width;
        target.height = drawn.height;
        target.getContext("2d")!.drawImage(drawn, 0, 0);
      }));
    }, sample ? 300 : 0);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [seen, frame, shots, layout, width, sample]);
  return <canvas ref={ref} className={`frame-canvas ${className}`} aria-hidden />;
}
