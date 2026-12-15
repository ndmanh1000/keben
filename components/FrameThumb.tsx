"use client";
import { useEffect, useRef } from "react";
import { composeStrip, fontsReady, type StripInput } from "@/lib/client/compose";
import type { FrameId, LayoutId } from "@/lib/shared";

/** Ảnh thật để ướm vào mẫu khung: đúng ảnh, bộ lọc, hiệu ứng và lời đề đang dùng. */
export type FrameSample = Pick<StripInput, "left" | "right" | "filter" | "effects" | "solo" | "caption" | "date">;

/** Ảnh thu nhỏ của một mẫu khung, vẽ bằng đúng bộ ghép dải ảnh nên giống hệt lúc in ra. Có `sample` thì ướm ảnh thật vào. */
export default function FrameThumb({ frame, shots = 3, layout = "strip", width = 480, className = "", sample }: {
  frame: FrameId; shots?: number; layout?: LayoutId; width?: number; className?: string; sample?: FrameSample;
}) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    let cancelled = false;
    fontsReady(frame).then(() => {
      const target = ref.current;
      if (cancelled || !target) return;
      const empty = Array.from({ length: shots }, () => null);
      const drawn = sample
        ? composeStrip({ ...sample, frame, layout, stickers: [], left: sample.left.slice(0, shots), right: sample.right.slice(0, shots) }, width)
        : composeStrip({ frame, layout, filter: "none", caption: "Hà Nội ♡ Melbourne", date: "", left: empty, right: empty }, width);
      target.width = drawn.width;
      target.height = drawn.height;
      target.getContext("2d")!.drawImage(drawn, 0, 0);
    });
    return () => { cancelled = true; };
  }, [frame, shots, layout, width, sample]);
  return <canvas ref={ref} className={`frame-canvas ${className}`} aria-hidden />;
}
