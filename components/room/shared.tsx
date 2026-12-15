"use client";
import { memo, useEffect, useRef, useState, type ReactNode } from "react";
import type { PublicMember, RoomState, Slot } from "@/lib/shared";
import type { Camera } from "@/lib/client/media";
import { drawMirrored, useAttach } from "@/lib/client/media";
import { applyBeauty, detectFaces, hasBeauty, needsFace, type Beauty, type Face } from "@/lib/client/beauty";
import type { Prefs } from "@/lib/client/api";
import { useSpeaking } from "@/lib/client/voice";
import { composeStrip, fontsReady, loadImage, type StripInput } from "@/lib/client/compose";
import { FRAMES, type EffectId, type FilterId, type FrameId, type LayoutId, type Sticker } from "@/lib/shared";
import FrameThumb, { type FrameSample } from "../FrameThumb";
import { drawStickers, loadDecors } from "@/lib/client/decor";
import { Icon, PersonArt, Spinner, btn, ICON_BTN, roundBtn } from "../ui";

/** Mọi thứ các màn hình trong phòng cần dùng chung. */
export interface RoomCtx {
  code: string;
  state: RoomState;
  slot: Slot;
  me: PublicMember | undefined;
  partner: PublicMember | undefined;
  camera: Camera;
  remote: MediaStream | null;
  peerConnecting: boolean;
  peerConnected: boolean;
  /** Nhận hình dự phòng của người kia (JPEG dạng base64) khi hai máy không nối trực tiếp được. */
  onFrame: (fn: (jpegBase64: string) => void) => () => void;
  prefs: Prefs;
  setPrefs: (p: Partial<Prefs>) => void;
  act: (body: Record<string, unknown>) => Promise<boolean>;
  notify: (text: string) => void;
  serverNow: () => number;
  /** Đường dẫn ảnh của một người ở kiểu thứ i, hoặc null nếu chưa có. */
  shotSrc: (slot: Slot, i: number) => string | null;
  editProfile: () => void;
}

/** Ai đứng bên trái, ai bên phải. Hai máy luôn thấy cùng một thứ tự, giống trên dải ảnh. */
/** Nút bật/tắt micro dùng ở màn chụp và màn dải ảnh. */
export function MicButton({ ctx, className = "" }: { ctx: RoomCtx; className?: string }) {
  const { prefs, setPrefs, camera } = ctx;
  const on = prefs.mic && camera.hasMic;
  const label = !camera.hasMic ? "Chưa có quyền dùng micro" : on ? "Tắt micro" : "Bật micro";
  return (
    <button type="button" className={roundBtn(on ? "plain" : "off", `is-mic ${className}`)} disabled={!camera.hasMic} aria-pressed={on} aria-label={label} title={label}
      onClick={() => setPrefs({ mic: !prefs.mic })}>
      <Icon name={on ? "mic" : "micOff"} />
    </button>
  );
}

export const sides = (swapped: boolean): [Slot, Slot] => (swapped ? [1, 0] : [0, 1]);

export function memberLabel(m: PublicMember | undefined, isMe: boolean): string {
  const name = isMe ? "Bạn" : m?.name || "Người ấy";
  return m?.place ? `${name} · ${m.place}` : name;
}

/** Ô hình của một người: video trực tiếp, hoặc hình minh họa khi chưa có. */
/** Khung chung của một ô hình; viền vàng (::after) sáng lên khi người đó đang nói. */
export const TILE = "tile relative isolate overflow-hidden after:pointer-events-none after:absolute after:inset-0 after:z-2 after:rounded-[inherit] after:border-[3px] after:border-yellow after:transition-opacity after:duration-150 after:content-['']";
export const TILE_SHAPE = {
  lobby: "aspect-square rounded-[6px] animate-[pop-in_0.35s_ease-out_both]",
  stage: "aspect-square rounded-none",
  solo: "aspect-[4/3] rounded-none",
};
export const TILE_NOTE = "tile-note inline-flex max-w-[280px] flex-col items-center gap-[10px] rounded-[4px] bg-[rgba(20,20,20,0.86)] px-[14px] py-[10px] text-center text-[0.9rem] text-[#fff] max-md:px-[10px] max-md:py-2 max-md:text-[0.78rem]";
const LABEL_AT = {
  "bottom-left": "bottom-3 left-3 max-md:bottom-1.5 max-md:left-1.5",
  "top-left": "top-3 left-3 max-md:top-1.5 max-md:left-1.5",
  "top-right": "top-3 right-3 max-md:top-1.5 max-md:right-1.5",
};

export function PersonTile({ ctx, slot, side, labelAt = "bottom-left", shape = "lobby", children }: {
  ctx: RoomCtx; slot: Slot; side: 0 | 1; labelAt?: "bottom-left" | "top-left" | "top-right"; shape?: keyof typeof TILE_SHAPE; children?: ReactNode;
}) {
  const isMe = slot === ctx.slot;
  const member = isMe ? ctx.me : ctx.partner;
  const stream = isMe ? ctx.camera.stream : ctx.remote;
  const showVideo = isMe ? ctx.camera.state === "live" && ctx.prefs.cam : !!stream && !!member?.ready;
  const ref = useAttach(showVideo ? stream : null);
  const micOn = isMe ? ctx.prefs.mic && ctx.camera.hasMic : !!member?.online && member.mic;
  const speaking = useSpeaking(stream, micOn);
  // Chưa nối trực tiếp được thì hiện hình dự phòng đi qua máy chủ.
  const [relayed, setRelayed] = useState(false);
  const relayRef = useRef<HTMLImageElement | null>(null);
  const wantRelay = !isMe && !ctx.peerConnected && !!member?.online && !!member.ready;
  useEffect(() => {
    if (!wantRelay) { setRelayed(false); return; }
    let stale: ReturnType<typeof setTimeout> | null = null;
    const stop = ctx.onFrame(data => {
      if (relayRef.current) relayRef.current.src = `data:image/jpeg;base64,${data}`;
      setRelayed(true);
      if (stale) clearTimeout(stale);
      stale = setTimeout(() => setRelayed(false), 3000);
    });
    return () => { stop(); if (stale) clearTimeout(stale); };
  }, [wantRelay, ctx.onFrame]);
  const showMicOff = !micOn && (isMe ? ctx.camera.state === "live" : !!member?.online);

  let note: ReactNode = null;
  if (isMe && ctx.camera.state !== "live") note = <CameraNote camera={ctx.camera} />;
  else if (isMe && !ctx.prefs.cam) note = <span className={TILE_NOTE}>Camera đang tắt</span>;
  else if (!isMe && member && !member.online) note = <span className={TILE_NOTE}>{member.name || "Người ấy"} đang mất kết nối…</span>;
  else if (!isMe && member && !member.ready) note = <span className={TILE_NOTE}>{member.name || "Người ấy"} chưa bật camera</span>;
  else if (!isMe && member?.ready && !ctx.peerConnected && !relayed) note = <span className={TILE_NOTE}><Spinner /> Đang nối hình…</span>;

  return (
    <div className={`${TILE} ${TILE_SHAPE[shape]} ${side === 0 ? "is-a bg-[#e3e8f3]" : "is-b bg-[#d6ddec]"} ${speaking ? "is-speaking after:opacity-100" : "after:opacity-0"}`}
      style={shape === "lobby" && side === 1 ? { animationDelay: "0.08s" } : undefined}>
      <PersonArt side={side} className="tile-art absolute inset-0" />
      <video ref={ref} className={`tile-video absolute inset-0 size-full -scale-x-100 bg-black object-cover transition-opacity duration-250 ${shape === "solo" ? "object-[center_38%]" : ""}`} playsInline muted autoPlay style={{ opacity: showVideo ? 1 : 0 }} />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {wantRelay && <img ref={relayRef} alt="" className={`tile-video tile-relay absolute inset-0 size-full -scale-x-100 bg-black object-cover ${shape === "solo" ? "object-[center_38%]" : ""}`} style={{ opacity: relayed ? 1 : 0 }} />}
      {isMe && showVideo && hasBeauty(ctx.prefs.look) && <BeautyPreview videoRef={ref} look={ctx.prefs.look} className={shape === "solo" ? "object-[center_38%]" : ""} />}
      {note && <div className="absolute inset-0 z-2 flex items-center justify-center p-5">{note}</div>}
      <span className={`tile-label at-${labelAt} absolute z-3 inline-flex max-w-[calc(100%-24px)] items-center gap-1.5 overflow-hidden rounded-[2px] bg-ink px-[10px] py-1 text-[0.84rem] font-medium text-ellipsis whitespace-nowrap text-white max-md:px-[7px] max-md:py-[3px] max-md:text-[0.74rem] [&>svg]:flex-none [&>svg]:text-[#ff8d7e] ${LABEL_AT[labelAt]}`} title={showMicOff ? "Đang tắt micro" : undefined}>
        {showMicOff && <Icon name="micOff" size={14} />}
        {speaking && <i className="tile-voice inline-flex h-3 flex-none items-center gap-0.5" aria-hidden>
          {["0s", "-0.2s", "-0.4s"].map(d => <b key={d} className="h-full w-[3px] origin-center rounded-[1px] bg-yellow animate-[voice_0.6s_ease-in-out_infinite]" style={{ animationDelay: d }} />)}
        </i>}
        <span className="min-w-0 overflow-hidden text-ellipsis">{memberLabel(member, isMe)}</span>
      </span>
      {children}
    </div>
  );
}

/** Phủ lên ô hình của mình bản đã chỉnh, để thấy trước kết quả khi kéo các thanh chỉnh. */
function BeautyPreview({ videoRef, look, className = "" }: { videoRef: React.RefObject<HTMLVideoElement | null>; look: Beauty; className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const lookRef = useRef(look);
  lookRef.current = look;
  const [shown, setShown] = useState(false);

  useEffect(() => {
    // Chỉnh ảnh chạy chung luồng với giao diện, nên phải nhường chỗ cho thao tác bấm:
    // máy yếu thì tự giảm cỡ ảnh xem trước, và luôn nghỉ lâu hơn thời gian vừa làm.
    const SIZES = [400, 320, 256];
    let level = window.matchMedia("(pointer: coarse)").matches ? 1 : 0;
    let slow = 0;
    let faces: Face[] = [], facesAt = 0, facesSize = 0;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const work = document.createElement("canvas");
    const tick = async () => {
      if (stopped) return;
      const started = performance.now();
      const video = videoRef.current, out = canvasRef.current;
      const size = SIZES[level];
      let drawn = false;
      try {
        if (video && out && !document.hidden && drawMirrored(video, work, size)) {
          const l = lookRef.current;
          // Dò khuôn mặt là bước nặng nhất: dùng lại kết quả cũ trong một nhịp ngắn.
          if (!needsFace(l)) faces = [];
          else if (facesSize !== size || started - facesAt > 140) { faces = await detectFaces(work); facesAt = started; facesSize = size; }
          applyBeauty(work, l, faces);
          if (stopped) return;
          if (out.width !== size) { out.width = out.height = size; }
          out.getContext("2d")!.drawImage(work, 0, 0);
          setShown(true);
          drawn = true;
        }
      } catch { /* bỏ qua khung hình lỗi */ }
      const cost = performance.now() - started;
      if (drawn) {
        slow = cost > 45 ? slow + 1 : 0;
        if (slow >= 8 && level < SIZES.length - 1) { level++; slow = 0; }
      }
      timer = setTimeout(tick, Math.min(250, Math.max(50, cost * 1.5)));
    };
    tick();
    return () => { stopped = true; if (timer) clearTimeout(timer); };
  }, [videoRef]);

  return <canvas ref={canvasRef} className={`tile-video tile-beauty absolute inset-0 size-full object-cover transition-opacity duration-250 ${className}`} style={{ opacity: shown ? 1 : 0 }} aria-hidden />;
}

function CameraNote({ camera }: { camera: Camera }) {
  const text: Record<string, string> = {
    asking: "Đang xin quyền dùng camera…",
    denied: "Trình duyệt đang chặn camera. Hãy cho phép trang này dùng camera rồi thử lại.",
    missing: "Không tìm thấy camera trên máy này.",
    insecure: "Camera chỉ dùng được khi mở trang qua https.",
    error: "Không mở được camera. Có thể ứng dụng khác đang dùng nó.",
  };
  return (
    <span className={TILE_NOTE}>
      {camera.state === "asking" && <Spinner />}
      {text[camera.state]}
      {camera.state !== "asking" && camera.state !== "insecure" && <button type="button" className={btn("white", "sm")} onClick={camera.retry}>Thử lại</button>}
    </span>
  );
}

export function Modal({ title, onClose, wide = false, children }: { title: string; onClose: () => void; wide?: boolean; children: ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="modal-back fixed inset-0 z-50 grid place-items-center bg-[rgba(3,4,7,0.62)] p-5 animate-[fade_0.15s] max-xs:p-3 short:p-[10px]!" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className={`modal max-h-[calc(var(--vh)-40px)] overflow-auto rounded-[6px] border-[1.5px] border-ink bg-white shadow-[0_40px_80px_-30px_rgba(21,88,201,0.6)] animate-[pop-in_0.2s_ease-out_both] p-[22px] max-xs:max-h-[calc(var(--vh)-24px)] max-xs:px-4 max-xs:py-[18px] short:max-h-[calc(var(--vh)-20px)]! short:px-[18px]! short:py-[14px]! ${wide ? "w-[min(100%,560px)] short:w-[min(100%,640px)]!" : "w-[min(100%,400px)]"}`} role="dialog" aria-modal="true" aria-label={title}>
        <div className="mb-[10px] flex items-center justify-between gap-3">
          <h3 className="text-[1.15rem] font-bold">{title}</h3>
          <button type="button" className={ICON_BTN} onClick={onClose} aria-label="Đóng"><Icon name="x" /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

/** Hàng mẫu khung, dùng ở phòng chờ và màn dải ảnh. Tách riêng để không phải vẽ lại khi phần khác của trang đổi. */
export const FramePicker = memo(function FramePicker({ frame, act, className = "", sample }: { frame: FrameId; act: RoomCtx["act"]; className?: string; sample?: FrameSample }) {
  return (
    <div className={`frames flex snap-x snap-proximity gap-[10px] overflow-x-auto px-0.5 pt-0.5 pb-3 ${className}`} role="radiogroup" aria-label="Khung ảnh">
      {FRAMES.map(f => (
        <button key={f.id} type="button" role="radio" aria-checked={frame === f.id}
          className={`frame-option flex ${sample ? "w-[150px]" : "w-[132px]"} flex-none snap-start flex-col items-stretch gap-2 rounded-[4px] border-[1.5px] bg-white px-[10px] pt-[10px] pb-2 text-center text-[0.9rem] hover:border-ink ${frame === f.id ? "is-on border-ink font-bold shadow-[inset_0_0_0_1.5px_var(--color-ink)]" : "border-line font-medium"}`} onClick={() => act({ type: "settings", frame: f.id })}>
          <FrameThumb frame={f.id} shots={2} width={sample ? 280 : 300} sample={sample} className={`${sample ? "h-[176px]" : "h-[132px]"} w-full rounded-[2px] bg-paper object-contain`} />
          {f.name}
        </button>
      ))}
    </div>
  );
});

/* ── Dải ảnh ── */

export interface StripSpec {
  frame: FrameId;
  layout: LayoutId;
  filter: FilterId;
  caption: string;
  date: string;
  effects?: EffectId[];
  stickers?: Sticker[];
  /** Nhãn đang được chọn để chỉnh: chỉ đánh dấu trên màn hình, không có trong ảnh tải về. */
  selected?: string | null;
  left: (string | null)[];
  right: (string | null)[];
  /** Chỉ một người chụp: ảnh nằm ở `left`, mỗi ô một ảnh nguyên. */
  solo?: boolean;
}

/** Tải ảnh và vẽ dải ảnh lên một thẻ canvas; trả về dữ liệu để xuất file. */
export function useStrip(spec: StripSpec) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [images, setImages] = useState<{ key: string; left: (HTMLImageElement | null)[]; right: (HTMLImageElement | null)[] } | null>(null);
  const key = JSON.stringify([spec.left, spec.right]);

  useEffect(() => {
    let cancelled = false;
    const load = (list: (string | null)[]) => Promise.all(list.map(src => (src ? loadImage(src) : Promise.resolve(null))));
    Promise.all([load(spec.left), load(spec.right), fontsReady()]).then(([left, right]) => {
      if (!cancelled) setImages({ key, left, right });
    });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const effects = spec.effects || [], stickers = spec.stickers || [];
  const effectsKey = effects.join(",");
  const input: StripInput | null = images && images.key === key
    ? { frame: spec.frame, layout: spec.layout, filter: spec.filter, effects, stickers, caption: spec.caption, date: spec.date, left: images.left, right: images.right, solo: !!spec.solo }
    : null;

  // Dải ảnh chưa có nhãn được vẽ một lần và giữ lại; kéo nhãn chỉ phải vẽ lại lớp nhãn bên trên.
  const baseRef = useRef<HTMLCanvasElement | null>(null);
  const [baseVersion, setBaseVersion] = useState(0);
  useEffect(() => {
    if (!input) return;
    let cancelled = false;
    fontsReady(input.frame).then(() => {
      if (cancelled) return;
      baseRef.current = composeStrip({ ...input, stickers: [] }, 900);
      setBaseVersion(v => v + 1);
    });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [images, spec.frame, spec.layout, spec.filter, effectsKey, spec.caption, spec.date]);

  // Hình của các nhãn đang dán nạp xong thì vẽ lại.
  const [decorVersion, setDecorVersion] = useState(0);
  const decorKeys = stickers.map(s => s.k).sort().join(",");
  useEffect(() => {
    if (!decorKeys) return;
    let cancelled = false;
    loadDecors(decorKeys.split(",")).then(() => { if (!cancelled) setDecorVersion(v => v + 1); });
    return () => { cancelled = true; };
  }, [decorKeys]);

  useEffect(() => {
    const base = baseRef.current, target = canvasRef.current;
    if (!base || !target) return;
    if (target.width !== base.width || target.height !== base.height) { target.width = base.width; target.height = base.height; }
    const ctx = target.getContext("2d")!;
    ctx.drawImage(base, 0, 0);
    drawStickers(ctx, stickers, base.width, base.height, spec.selected);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [baseVersion, decorVersion, spec.stickers, spec.selected]);

  return { canvasRef, input };
}
