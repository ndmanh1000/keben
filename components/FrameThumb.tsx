"use client";
import { useEffect, useRef } from "react";
import { composeStrip, fontsReady } from "@/lib/client/compose";
import type { FrameId, LayoutId } from "@/lib/shared";

/** Ảnh thu nhỏ của một mẫu khung, vẽ bằng đúng bộ ghép dải ảnh nên giống hệt lúc in ra. */
export default function FrameThumb({ frame, shots = 3, layout = "strip", width = 480, className = "" }: {
  frame: FrameId; shots?: number; layout?: LayoutId; width?: number; className?: string;
}) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    let cancelled = false;
    fontsReady(frame).then(() => {
      const target = ref.current;
      if (cancelled || !target) return;
      const empty = Array.from({ length: shots }, () => null);
      const drawn = composeStrip({ frame, layout, filter: "none", caption: "Hà Nội ♡ Melbourne", date: "", left: empty, right: empty }, width);
      target.width = drawn.width;
      target.height = drawn.height;
      target.getContext("2d")!.drawImage(drawn, 0, 0);
    });
    return () => { cancelled = true; };
  }, [frame, shots, layout, width]);
  return <canvas ref={ref} className={`frame-canvas ${className}`} aria-hidden />;
}
