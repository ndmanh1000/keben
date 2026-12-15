"use client";
import { useEffect, useState } from "react";

let shared: AudioContext | null = null;

function context(): AudioContext | null {
  if (shared) return shared;
  const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  try { shared = new Ctor(); } catch { return null; }
  // Trình duyệt chỉ cho chạy âm thanh sau khi người dùng chạm vào trang.
  const wake = () => { if (shared && shared.state === "suspended") shared.resume().catch(() => {}); };
  window.addEventListener("pointerdown", wake, { passive: true });
  window.addEventListener("keydown", wake);
  return shared;
}

/** Cho biết luồng tiếng này có đang phát ra tiếng nói hay không. */
export function useSpeaking(stream: MediaStream | null, enabled = true): boolean {
  const [speaking, setSpeaking] = useState(false);
  const track = stream?.getAudioTracks()[0] || null;

  useEffect(() => {
    if (!track || !enabled) { setSpeaking(false); return; }
    const ctx = context();
    if (!ctx) return;
    let source: MediaStreamAudioSourceNode;
    try { source = ctx.createMediaStreamSource(new MediaStream([track])); } catch { return; }
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 512;
    source.connect(analyser);
    const data = new Uint8Array(analyser.fftSize);
    let lastLoud = 0;
    const timer = setInterval(() => {
      analyser.getByteTimeDomainData(data);
      let sum = 0;
      for (let i = 0; i < data.length; i++) { const v = (data[i] - 128) / 128; sum += v * v; }
      const now = Date.now();
      if (Math.sqrt(sum / data.length) > 0.02) lastLoud = now;
      setSpeaking(now - lastLoud < 450);
    }, 120);
    return () => { clearInterval(timer); source.disconnect(); setSpeaking(false); };
  }, [track, enabled]);

  return speaking;
}
