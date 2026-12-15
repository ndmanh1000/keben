"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { errorText, loadMe, post, saveToken } from "@/lib/client/api";
import { formatDate } from "@/lib/client/compose";
import { FRAMES, LAYOUTS, type FrameId, type LayoutId } from "@/lib/shared";
import { Chips, Icon, Spinner, btn, DISPLAY, roundBtn, RESULT_LOADING, ACTION_BTN, FORM_ERROR } from "./ui";
import FrameThumb from "./FrameThumb";
import { Modal, useStrip } from "./room/shared";

const EMPTY = [null, null, null, null];

/** Các mẫu khung kẹp trên dây: kéo chuột qua lại để xem, bấm vào một mẫu để xem trước. */
/* Mỗi tấm đung đưa một nhịp riêng cho giống gió thật. */
const SWING = [
  undefined,
  { animationDuration: "8.2s", animationDelay: "-2.1s" },
  { animationDuration: "6.1s", animationDelay: "-4.4s" },
  { animationDuration: "9s", animationDelay: "-1.2s" },
];

export default function FrameWall() {
  const wallRef = useRef<HTMLDivElement | null>(null);
  const drag = useRef({ down: false, moved: false, startX: 0, startScroll: 0 });
  const [dragging, setDragging] = useState(false);
  const [preview, setPreview] = useState<FrameId | null>(null);

  // Dây bị kéo đi thì các dải ảnh văng nhẹ theo quán tính rồi tự về chỗ cũ.
  useEffect(() => {
    const wall = wallRef.current;
    if (!wall) return;
    let last = wall.scrollLeft;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const onScroll = () => {
      const delta = wall.scrollLeft - last;
      last = wall.scrollLeft;
      wall.style.setProperty("--push", String(Math.max(-9, Math.min(9, -delta * 0.6))));
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => wall.style.setProperty("--push", "0"), 90);
    };
    wall.addEventListener("scroll", onScroll, { passive: true });
    return () => { wall.removeEventListener("scroll", onScroll); if (timer) clearTimeout(timer); };
  }, []);

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== "mouse" || e.button !== 0) return;      // cảm ứng đã cuộn được sẵn
    drag.current = { down: true, moved: false, startX: e.clientX, startScroll: e.currentTarget.scrollLeft };
  };
  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d.down) return;
    const dx = e.clientX - d.startX;
    if (!d.moved && Math.abs(dx) > 5) {
      d.moved = true;
      setDragging(true);
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    if (d.moved) e.currentTarget.scrollLeft = d.startScroll - dx;
  };
  const endDrag = () => { drag.current.down = false; setDragging(false); };

  const step = (dir: 1 | -1) => wallRef.current?.scrollBy({ left: dir * 280, behavior: "smooth" });
  const open = (id: FrameId) => { if (!drag.current.moved) setPreview(id); };

  return (
    <>
      <div className="wall-head reveal flex items-end justify-between gap-4">
        <div>
          <h2 className={`${DISPLAY} text-[clamp(1.7rem,3.2vw,2.4rem)] leading-[1.15]`}>Mẫu khung</h2>
          <p className="mt-0.5 text-muted">Kéo qua lại để xem. Bấm vào một mẫu để xem trước dải ảnh.</p>
        </div>
        <div className="flex shrink-0 gap-2 max-md:hidden">
          <button type="button" className={roundBtn()} onClick={() => step(-1)} aria-label="Mẫu trước"><Icon name="arrow" style={{ transform: "scaleX(-1)" }} /></button>
          <button type="button" className={roundBtn()} onClick={() => step(1)} aria-label="Mẫu sau"><Icon name="arrow" /></button>
        </div>
      </div>

      <div ref={wallRef} className={`wall -mx-9 mt-[14px] overflow-x-auto overflow-y-hidden px-9 select-none [--push:0] [scrollbar-width:none] max-md:-mx-[18px] max-md:px-[18px] max-xs:-mx-[14px] max-xs:px-[14px] [&::-webkit-scrollbar]:hidden ${dragging ? "is-dragging cursor-grabbing" : "cursor-grab"}`}
        onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={endDrag} onPointerCancel={endDrag}
        onDragStart={e => e.preventDefault()}>
        <div className="flex w-max min-w-full gap-[34px] bg-[linear-gradient(var(--color-ink),var(--color-ink))] bg-[length:100%_2px] bg-[position:0_14px] bg-no-repeat px-[14px] pt-10 pb-11 max-md:gap-6">
          {FRAMES.map((f, i) => (
            <button type="button" key={f.id} className={`wall-item group relative w-[236px] flex-none origin-[50%_-26px] cursor-[inherit] p-0 text-center [transform:rotate(calc(var(--push)*1deg))] transition-transform ease-[cubic-bezier(0.2,1.4,0.4,1)] before:absolute before:top-[-38px] before:left-1/2 before:z-1 before:-ml-1.5 before:h-8 before:w-3 before:rounded-[2px] before:bg-ink before:content-[''] max-md:w-[190px] ${dragging ? "duration-[180ms]" : "duration-700"}`} onClick={() => open(f.id)} aria-label={`Xem trước mẫu ${f.name}`}>
              <span className="block origin-[50%_-26px] animate-[breeze_7s_ease-in-out_infinite] group-hover:[animation-play-state:paused] group-focus-visible:[animation-play-state:paused]" style={SWING[i % 4]}>
                <FrameThumb frame={f.id} className="h-auto min-h-[200px] w-full bg-paper shadow-[0_0_0_1px_rgba(0,0,0,0.08),0_16px_22px_-18px_rgba(0,0,0,0.55)]" />
                <span className="mt-3 inline-block border-b-2 border-transparent font-semibold group-hover:border-ink">{f.name}</span>
              </span>
            </button>
          ))}
        </div>
      </div>

      {preview && <Preview frame={preview} onPick={setPreview} onClose={() => setPreview(null)} />}
    </>
  );
}

function Preview({ frame, onPick, onClose }: { frame: FrameId; onPick: (id: FrameId) => void; onClose: () => void }) {
  const router = useRouter();
  const [layout, setLayout] = useState<LayoutId>("strip");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const info = FRAMES.find(f => f.id === frame)!;
  const { canvasRef, input } = useStrip({
    frame, layout, filter: "none", caption: "Hà Nội ♡ Melbourne", date: formatDate(Date.now()), left: EMPTY, right: EMPTY,
  });

  const index = FRAMES.findIndex(f => f.id === frame);
  const go = (dir: 1 | -1) => onPick(FRAMES[(index + dir + FRAMES.length) % FRAMES.length].id);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "ArrowLeft") go(-1); else if (e.key === "ArrowRight") go(1); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const create = async () => {
    setBusy(true);
    setError("");
    try {
      const res = await post<{ code: string; token: string }>("/api/rooms", loadMe());
      saveToken(res.code, res.token);
      await post(`/api/rooms/${res.code}/action`, { type: "settings", frame }, res.token).catch(() => {});
      router.push(`/r/${res.code.toLowerCase()}`);
    } catch (e) {
      setError(errorText(e));
      setBusy(false);
    }
  };

  return (
    <Modal title={`Mẫu ${info.name}`} onClose={onClose} wide>
      <div className="preview flex items-center justify-between gap-[10px] rounded-[4px] bg-paper px-3 py-[22px] short:p-3!">
        <button type="button" className={roundBtn("plain", "max-md:size-[38px]")} onClick={() => go(-1)} aria-label="Mẫu trước"><Icon name="arrow" style={{ transform: "scaleX(-1)" }} /></button>
        <div className={`preview-strip relative min-h-40 min-w-[90px] shadow-[0_1px_2px_rgba(0,0,0,0.25),0_20px_26px_-20px_rgba(0,0,0,0.5)] animate-[print_0.7s_cubic-bezier(0.2,0.8,0.2,1)_both] ${layout === "grid" ? "is-grid [--tilt:1deg]" : "[--tilt:-1.5deg]"}`} key={`${frame}-${layout}`}>
          <canvas ref={canvasRef} aria-label={`Dải ảnh mẫu ${info.name}`}
            className={layout === "grid"
              ? "h-auto w-[min(100%,380px)] short:h-[max(130px,calc(var(--vh)-196px))]! short:w-auto!"
              : "h-[min(54vh,460px)] w-auto max-md:h-[min(48vh,380px)] short:h-[max(130px,calc(var(--vh)-196px))]!"} />
          {!input && <div className={RESULT_LOADING}><Spinner size={24} /></div>}
        </div>
        <button type="button" className={roundBtn("plain", "max-md:size-[38px]")} onClick={() => go(1)} aria-label="Mẫu sau"><Icon name="arrow" /></button>
      </div>
      <div className="preview-foot mt-4 flex flex-wrap items-center justify-between gap-3 short:mt-[10px]!">
        <Chips<LayoutId> label="Bố cục" value={layout} onChange={setLayout} options={LAYOUTS.map(l => ({ value: l.id, label: l.name }))} />
        <button type="button" className={btn("ink", "md", ACTION_BTN)} onClick={create} disabled={busy}>
          {busy && <Spinner />} Chụp với khung này
        </button>
      </div>
      {error && <p className={FORM_ERROR} role="alert"><Icon name="alert" size={18} /> {error}</p>}
    </Modal>
  );
}
