"use client";
import { useEffect, useState } from "react";
import { POSE_HINTS, sessionEnd, shotTime } from "@/lib/shared";
import { Icon, btn, PAGE_SHOOT, DISPLAY, roundBtn } from "../ui";
import { MicButton, PersonTile, sides, type RoomCtx } from "./shared";

interface Tick {
  stage: "lead" | "count" | "flash" | "pause" | "finished";
  shot: number;       // kiểu đang chụp, tính từ 0
  number: number;     // số đếm ngược đang hiện
}

function tickOf(ctx: RoomCtx): Tick {
  const s = ctx.state.session!;
  const now = ctx.serverNow();
  if (now >= sessionEnd(s)) return { stage: "finished", shot: s.shots - 1, number: 0 };
  for (let k = 0; k < s.shots; k++) {
    const t = shotTime(s, k);
    if (now < t) {
      const left = Math.ceil((t - now) / 1000);
      if (left > s.countdown) return { stage: k === 0 ? "lead" : "pause", shot: k, number: left - s.countdown };
      return { stage: "count", shot: k, number: left };
    }
    if (now < t + 280) return { stage: "flash", shot: k, number: 0 };
  }
  return { stage: "pause", shot: s.shots - 1, number: 0 };
}

const COUNT = `count pointer-events-none absolute inset-0 z-5 grid place-items-center ${DISPLAY} leading-none text-white [text-shadow:0_4px_30px_rgba(0,0,0,0.55)]`;
const SHOT = "size-full min-h-0 object-cover";

export default function Shooting({ ctx }: { ctx: RoomCtx }) {
  const { state, act } = ctx;
  const session = state.session!;
  const [left, right] = sides(state.swapped);
  const solo = session.solo;
  const [tick, setTick] = useState<Tick>(() => tickOf(ctx));

  useEffect(() => {
    let frame = 0;
    const loop = () => {
      const next = tickOf(ctx);
      setTick(prev => (prev.stage === next.stage && prev.shot === next.shot && prev.number === next.number ? prev : next));
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session.id, ctx.serverNow]);

  const finished = tick.stage === "finished";
  const shotsDone = finished ? session.shots : tick.stage === "flash" ? tick.shot + 1 : tick.shot;
  const seed = parseInt(session.id.slice(0, 4), 16) || 0;
  const hint = POSE_HINTS[(seed + tick.shot) % POSE_HINTS.length];
  const waitingUploads = finished && session.up.some(list => list.some(done => !done));

  return (
    <div className={`${PAGE_SHOOT} shooting dock:pb-[96px]! ${solo !== undefined ? "is-solo" : ""}`}>
      <header className="shoot-top flex items-center justify-between pt-5 pb-[14px] text-[0.9rem] max-xs:flex-wrap max-xs:gap-x-3 max-xs:gap-y-1 short:py-2!">
        <span className={`rec inline-flex items-center gap-[9px] tracking-[0.05em] uppercase ${finished ? "is-done" : ""}`}><i className={`size-[11px] rounded-full ${finished ? "bg-ink" : "bg-red animate-[blink_1.1s_steps(2)_infinite]"}`} /> {finished ? "Đã chụp xong" : "Đang chụp"}</span>
        <span className="progress inline-flex items-center gap-3 text-muted">
          Kiểu {Math.min(session.shots, finished ? session.shots : tick.shot + 1)} / {session.shots}
          <span className="inline-flex gap-[5px]">{Array.from({ length: session.shots }, (_, i) => <i key={i} className={`h-[10px] w-[14px] border-[1.5px] border-ink transition-colors duration-200 ${i < shotsDone ? "is-on bg-ink" : ""}`} />)}</span>
        </span>
      </header>

      {/* Trên điện thoại: camera ghim trên đầu, rồi gợi ý tạo dáng, ảnh vừa chụp; các nút ghim ở đáy. */}
      <main className="shoot-main grid grid-cols-[minmax(0,1fr)_250px] items-start gap-[26px] max-lg:grid-cols-1 short:grid-cols-[minmax(0,1fr)_minmax(150px,24%)]! short:gap-[14px]! dock:contents!">
        <div className={`stage relative overflow-hidden rounded-[6px] dock:sticky dock:top-0 dock:z-20 dock:order-1 dock:flex-none ${solo !== undefined
          ? "mx-auto w-full max-w-[min(100%,calc((var(--vh)-190px)*4/3))] max-lg:max-w-[min(100%,max(280px,calc((var(--vh)-340px)*4/3)))] short:max-w-[calc((var(--vh)-124px)*4/3)]!"
          : "short:mx-auto! short:w-full! short:max-w-[calc((var(--vh)-124px)*2+6px)]!"}`}>
          <div className={`stage-tiles grid gap-1.5 ${solo !== undefined ? "is-solo grid-cols-1" : "grid-cols-2"}`}>
            {solo !== undefined ? <PersonTile ctx={ctx} slot={solo} side={0} labelAt="top-left" shape="solo" /> : (
              <>
                <PersonTile ctx={ctx} slot={left} side={0} labelAt="top-left" shape="stage" />
                <PersonTile ctx={ctx} slot={right} side={1} labelAt="top-right" shape="stage" />
              </>
            )}
          </div>
          {tick.stage === "lead" && <div className={`${COUNT} count-lead text-[clamp(2rem,5.4vw,3.4rem)]`} aria-live="polite">Chuẩn bị…</div>}
          {tick.stage === "count" && <div className={`${COUNT} text-[clamp(7rem,24vw,15rem)] animate-[pop_0.9s_ease-out_both]`} key={`${tick.shot}-${tick.number}`} aria-live="assertive">{tick.number}</div>}
          {tick.stage === "flash" && <div className="flash pointer-events-none absolute inset-0 z-6 bg-white animate-[flash_0.28s_ease-out_both]" />}
        </div>

        <aside className="recent rounded-[6px] bg-paper p-[14px] short:p-[10px]! dock:order-3 dock:mt-3">
          <h2 className="mb-[10px] text-[0.76rem] font-medium tracking-[0.06em] text-muted uppercase">Ảnh vừa chụp</h2>
          <div className={`recent-list mb-3 gap-2 short:grid! short:grid-cols-2! short:gap-1.5! ${solo !== undefined ? "is-solo grid grid-cols-2 max-lg:flex" : "flex flex-col max-lg:flex-row"}`}>
            {Array.from({ length: session.shots }, (_, i) => {
              const a = ctx.shotSrc(solo ?? left, i), b = solo !== undefined ? null : ctx.shotSrc(right, i);
              return (
                <div key={i} className={`recent-item grid overflow-hidden max-lg:min-w-0 max-lg:flex-1 ${solo !== undefined ? "aspect-[4/3] grid-cols-1" : "aspect-[2.9] grid-cols-2 gap-0.5 max-lg:aspect-[2] short:aspect-[2]!"} ${a || b
                  ? "has-photo border-[3px] border-white bg-white shadow-[0_1px_3px_rgba(0,0,0,0.25)] animate-[rise_0.3s_ease-out]"
                  : "border-[1.5px] border-dashed border-[#b5b2aa]"}`}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {a ? <img src={a} alt="" className={SHOT} /> : <span className={SHOT} />}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {solo === undefined && (b ? <img src={b} alt="" className={SHOT} /> : <span className={SHOT} />)}
                </div>
              );
            })}
          </div>
          <button type="button" className={btn("red", "md", "w-full dock:hidden!")} disabled={!finished} onClick={() => act({ type: "view" })}>
            Xem dải ảnh
          </button>
          <button type="button" className={btn("outline", "md", "hidden! w-full dock:inline-flex!")} disabled={!finished} onClick={() => act({ type: "retake" })}>Chụp lại</button>
          {waitingUploads && <p className="mt-[10px] text-center text-[0.84rem] text-muted">Đang nhận nốt ảnh…</p>}
        </aside>
      </main>

      <footer className="shoot-bottom mt-[18px] flex flex-wrap items-center justify-between gap-4 pr-[276px] max-lg:pr-0 max-md:flex-col max-md:items-stretch short:mt-[10px]! short:flex-row! short:items-center! dock:contents!">
        <span className="hint inline-flex items-center gap-2 rounded-[2px] bg-yellow py-2 pr-[14px] pl-[10px] text-[0.96rem] max-md:text-[0.9rem] dock:order-2 dock:mt-3"><Icon name="bulb" /> <span>Gợi ý tạo dáng: <b>{hint}</b></span></span>
        <div className="shoot-actions flex items-center gap-2 max-md:justify-center dock:fixed dock:inset-x-0 dock:bottom-0 dock:z-30 dock:justify-start! dock:border-t-2 dock:border-ink dock:bg-white dock:px-[18px] dock:pt-2 dock:pb-[max(12px,env(safe-area-inset-bottom))]">
          <MicButton ctx={ctx} className="short:size-10!" />
          {solo === undefined && <button type="button" className={roundBtn("plain", "short:size-10!")} onClick={() => act({ type: "swap" })} aria-label="Đổi chỗ hai người" title="Đổi chỗ hai người"><Icon name="swap" /></button>}
          <button type="button" className={roundBtn("heart", "short:size-10!")} onClick={() => act({ type: "heart" })} aria-label="Thả tim" title="Thả tim"><Icon name="heart" /></button>
          <button type="button" className={btn("ghost", "md", "dock:hidden!")} disabled={!finished} onClick={() => act({ type: "retake" })}>Chụp lại</button>
          <button type="button" className={btn("red", "md", "hidden! min-w-0 flex-1 dock:inline-flex!")} disabled={!finished} onClick={() => act({ type: "view" })}>Xem dải ảnh</button>
        </div>
      </footer>
    </div>
  );
}
