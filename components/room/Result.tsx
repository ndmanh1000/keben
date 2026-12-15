"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { EFFECTS, FILTERS, LAYOUTS, MAX_STICKERS, defaultCaption, formatCode, type EffectId, type FilterId, type LayoutId, type Sticker } from "@/lib/shared";
import { canvasToPng, composeGifFrames, composeStrip, downloadBlob, formatDate } from "@/lib/client/compose";
import type { FrameSample } from "../FrameThumb";
import { DECORS, DECOR_GROUPS, decorOf, hitSticker, type Decor, type DecorGroup } from "@/lib/client/decor";
import { encodeGif } from "@/lib/client/gif";
import { Chips, Icon, Logo, Spinner, btn, chip, INPUT, LINK_BTN, LEAD, PAGE, TOPBAR, PRESENCE, OPTION_TITLE, result, resultStrip, resultCanvas, RESULT_LOADING, RESULT_SIDE, RESULT_TITLE, RESULT_ACTIONS, ACTION_BTN } from "../ui";
import { FramePicker, MicButton, sides, useStrip, type RoomCtx } from "./shared";

export default function Result({ ctx }: { ctx: RoomCtx }) {
  const { state, partner, act, notify } = ctx;
  const session = state.session!;
  const [left, right] = sides(state.swapped);
  const solo = session.solo;
  const grid = state.style.layout === "grid";
  const auto = defaultCaption(solo !== undefined ? state.members.filter(m => m.slot === solo) : state.members, state.swapped);

  // Dòng chữ: gõ tới đâu hiện tới đó, gửi cho người kia sau khi ngừng gõ.
  const [caption, setCaption] = useState(state.style.caption ?? auto);
  const editing = useRef(false);
  const sendTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => { if (!editing.current) setCaption(state.style.caption ?? auto); }, [state.style.caption, auto]);
  const onCaption = (value: string) => {
    setCaption(value);
    if (sendTimer.current) clearTimeout(sendTimer.current);
    sendTimer.current = setTimeout(() => { act({ type: "style", caption: value }); }, 450);
  };

  /* Nhãn dán: chạm để chọn, kéo để đặt chỗ. Lúc đang kéo chỉ vẽ lại trên máy này, thả tay mới gửi đi. */
  const list = state.style.stickers;
  const listRef = useRef(list);
  listRef.current = list;
  const [selected, setSelected] = useState<string | null>(null);
  const selectedRef = useRef(selected);
  selectedRef.current = selected;
  const [drag, setDrag] = useState<{ id: string; x: number; y: number; s: number; r: number } | null>(null);
  const dragRef = useRef<{ id: string; dx: number; dy: number; x: number; y: number; s: number; r: number; moved: boolean } | null>(null);
  const stickers = useMemo(() => (drag ? list.map(s => (s.id === drag.id ? { ...s, x: drag.x, y: drag.y, s: drag.s, r: drag.r } : s)) : list), [list, drag]);
  const stickersRef = useRef(stickers);
  stickersRef.current = stickers;
  const chosen = stickers.find(s => s.id === selected) || null;
  const sendStickers = (next: Sticker[]) => { act({ type: "style", stickers: next }); };

  const indexes = Array.from({ length: session.shots }, (_, i) => i);
  const { canvasRef, input } = useStrip({
    frame: state.frame, layout: state.style.layout, filter: state.style.filter, caption,
    effects: state.style.effects, stickers, selected,
    date: formatDate(session.startAt),
    left: indexes.map(i => ctx.shotSrc(solo ?? left, i)),
    right: solo !== undefined ? [] : indexes.map(i => ctx.shotSrc(right, i)),
    solo: solo !== undefined,
  });

  // Ảnh vừa chụp để ướm vào từng mẫu khung; chỉ dựng lại khi ảnh, bộ lọc, hiệu ứng hay lời đề đổi (kéo nhãn thì không).
  const sampleLeft = input?.left, sampleRight = input?.right, sampleEffects = state.style.effects.join(","), sampleDate = input?.date || "";
  const sample = useMemo<FrameSample | undefined>(() => (sampleLeft && sampleRight
    ? { left: sampleLeft, right: sampleRight, filter: state.style.filter, effects: sampleEffects ? (sampleEffects.split(",") as EffectId[]) : [], solo: solo !== undefined, caption, date: sampleDate }
    : undefined), [sampleLeft, sampleRight, state.style.filter, sampleEffects, solo, caption, sampleDate]);

  const unit = (v: number) => Math.min(1, Math.max(0, v));
  const point = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const el = e.currentTarget;
    return { x: e.nativeEvent.offsetX / el.clientWidth, y: e.nativeEvent.offsetY / el.clientHeight };
  };
  /* Một ngón: kéo nhãn. Hai ngón: chụm / xoè để thu phóng, vặn để xoay nhãn đang chọn (ngón thứ hai đặt đâu trên dải ảnh cũng được). */
  const pts = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ d0: number; a0: number; s0: number; r0: number } | null>(null);
  const missed = useRef(false);
  const span = () => {
    const [a, b] = [...pts.current.values()];
    return { d: Math.hypot(b.x - a.x, b.y - a.y), a: (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI };
  };
  const onDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const el = e.currentTarget, p = point(e);
    pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.current.size === 1) {
      pinch.current = null;
      const hit = hitSticker(stickersRef.current, p.x, p.y, el.width, el.height);
      missed.current = !hit;                 // chạm ra ngoài: nhấc tay mới bỏ chọn, để còn kịp đặt ngón thứ hai
      if (!hit) { dragRef.current = null; return; }
      setSelected(hit.id);
      el.setPointerCapture(e.pointerId);
      dragRef.current = { id: hit.id, dx: p.x - hit.x, dy: p.y - hit.y, x: hit.x, y: hit.y, s: hit.s, r: hit.r, moved: false };
    } else if (pts.current.size === 2) {
      const cur = dragRef.current || stickersRef.current.find(s => s.id === selectedRef.current);
      if (!cur) return;
      for (const id of pts.current.keys()) { try { el.setPointerCapture(id); } catch { /* ngón kia đã nhấc */ } }
      const d = dragRef.current || (dragRef.current = { id: cur.id, dx: 0, dy: 0, x: cur.x, y: cur.y, s: cur.s, r: cur.r, moved: false });
      const g = span();
      pinch.current = { d0: Math.max(8, g.d), a0: g.a, s0: d.s, r0: d.r };
      missed.current = false;
    }
  };
  const onMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (pts.current.has(e.pointerId)) pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const d = dragRef.current;
    if (!d) return;
    const z = pinch.current;
    if (z) {
      if (pts.current.size < 2) return;      // còn một ngón sau khi chụm: đứng yên, khỏi giật nhãn
      const g = span();
      d.s = Math.min(1, Math.max(0.05, (z.s0 * g.d) / z.d0));
      d.r = ((((z.r0 + g.a - z.a0 + 180) % 360) + 360) % 360) - 180;
    } else {
      const p = point(e);
      d.x = unit(p.x - d.dx); d.y = unit(p.y - d.dy);
    }
    d.moved = true;
    setDrag({ id: d.id, x: d.x, y: d.y, s: d.s, r: d.r });
  };
  const onUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    pts.current.delete(e.pointerId);
    if (pts.current.size) return;
    const d = dragRef.current;
    dragRef.current = null;
    pinch.current = null;
    if (d?.moved) sendStickers(listRef.current.map(s => (s.id === d.id ? { ...s, x: d.x, y: d.y, s: d.s, r: d.r } : s)));
    else if (missed.current) setSelected(null);
    missed.current = false;
    setDrag(null);
  };
  // Ngón tay đặt trúng một nhãn (hoặc đặt hai ngón khi đang chọn nhãn) thì giữ trang đứng yên; còn lại vẫn cuộn trang như thường.
  useEffect(() => {
    const el = canvasRef.current;
    if (!el) return;
    const onTouch = (e: TouchEvent) => {
      const t = e.touches[0], r = el.getBoundingClientRect();
      if (!e.cancelable) return;
      if (e.touches.length >= 2 && selectedRef.current) e.preventDefault();
      else if (t && hitSticker(stickersRef.current, (t.clientX - r.left) / r.width, (t.clientY - r.top) / r.height, el.width, el.height)) e.preventDefault();
    };
    const onTouchMove = (e: TouchEvent) => { if (e.touches.length >= 2 && selectedRef.current && e.cancelable) e.preventDefault(); };
    el.addEventListener("touchstart", onTouch, { passive: false });
    el.addEventListener("touchmove", onTouchMove, { passive: false });
    return () => { el.removeEventListener("touchstart", onTouch); el.removeEventListener("touchmove", onTouchMove); };
  }, [canvasRef]);

  const [group, setGroup] = useState<DecorGroup>("meme");
  const sizeOf = (d: Decor) => d.size * (grid ? 0.6 : 1);
  const placeSticker = (d: Decor, x: number, y: number) => {
    if (list.length >= MAX_STICKERS) { notify(`Mỗi dải ảnh dán được tối đa ${MAX_STICKERS} nhãn.`); return; }
    const id = Math.random().toString(36).slice(2, 10) || "s";
    const fresh: Sticker = { id, k: d.k, x: unit(x), y: unit(y), s: sizeOf(d), r: 0 };
    setSelected(id);
    sendStickers([...list, fresh]);
  };
  // Chạm vào nhãn trong khay: nhãn rơi so le lên dải ảnh để không chồng khít lên nhãn trước.
  const addSticker = (d: Decor) => placeSticker(d, 0.3 + (list.length % 3) * 0.2, 0.14 + ((list.length * 0.17) % 0.66));

  /* Kéo nhãn từ khay thả vào dải ảnh. Khay cuộn ngang, nên trên điện thoại kéo dọc là nhấc nhãn lên. */
  const [ghost, setGhost] = useState<{ d: Decor; x: number; y: number } | null>(null);
  const pull = useRef<{ d: Decor; x0: number; y0: number; on: boolean } | null>(null);
  const dropped = useRef(false);
  const onTrayDown = (e: React.PointerEvent<HTMLButtonElement>, d: Decor) => {
    if (e.button) return;
    dropped.current = false;
    pull.current = { d, x0: e.clientX, y0: e.clientY, on: false };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onTrayMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const p = pull.current;
    if (!p || (!p.on && Math.hypot(e.clientX - p.x0, e.clientY - p.y0) < 10)) return;
    p.on = true;
    setGhost({ d: p.d, x: e.clientX, y: e.clientY });
  };
  const onTrayUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    const p = pull.current;
    pull.current = null;
    setGhost(null);
    if (!p?.on) return;
    dropped.current = true;            // lần nhấp ngay sau khi thả không tính là "chạm để dán"
    const r = canvasRef.current?.getBoundingClientRect();
    if (r && e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) placeSticker(p.d, (e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
  };
  const onTrayCancel = () => { pull.current = null; setGhost(null); };
  const tweak = (change: (s: Sticker) => Sticker) => sendStickers(list.map(s => (s.id === selected ? change(s) : s)));
  const toggleEffect = (id: EffectId) => {
    const on = state.style.effects.includes(id);
    act({ type: "style", effects: on ? state.style.effects.filter(e => e !== id) : [...state.style.effects, id] });
  };

  const [busy, setBusy] = useState<"" | "png" | "gif">("");
  const fileName = `ke-ben-${formatCode(state.code).toLowerCase()}`;

  const savePng = async () => {
    if (!input) return;
    setBusy("png");
    try { downloadBlob(await canvasToPng(composeStrip(input, 1200)), `${fileName}.png`); }
    catch { notify("Không tạo được ảnh, vui lòng thử lại."); }
    setBusy("");
  };

  const saveGif = async () => {
    if (!input) return;
    setBusy("gif");
    await new Promise(r => setTimeout(r, 30));       // để nút kịp hiện trạng thái đang xử lý
    try { downloadBlob(encodeGif(composeGifFrames(input)), `${fileName}.gif`); }
    catch { notify("Không tạo được ảnh GIF, vui lòng thử lại."); }
    setBusy("");
  };

  const share = async () => {
    const url = `${window.location.origin}/s/${state.shareId}`;
    if (window.matchMedia("(pointer: coarse)").matches && navigator.share) {
      try { await navigator.share({ title: "Dải ảnh Kề Bên", url }); return; }
      catch (e) { if ((e as DOMException)?.name === "AbortError") return; }
    }
    try { await navigator.clipboard.writeText(url); notify("Đã sao chép link dải ảnh. Link dùng được trong 24 giờ."); }
    catch { window.prompt("Sao chép link dải ảnh:", url); }
  };

  const missing = session.up.some(list => list.some(done => !done));

  return (
    <div className={PAGE}>
      <header className={`${TOPBAR} dock:static! dock:mb-1!`}>
        <Logo />
        <div className="flex min-w-0 items-center gap-3">
          <span className={PRESENCE}>{partner?.online ? `${partner.name || "Người ấy"} cũng đang xem dải ảnh này` : partner ? `${partner.name || "Người ấy"} đã rời trang` : ""}</span>
          <MicButton ctx={ctx} className="size-10! flex-none" />
        </div>
      </header>

      <main className={result(grid)}>
        {/* Trên điện thoại dải ảnh ghim ở đầu màn hình, để chỉnh gì cũng thấy ngay kết quả. */}
        <div className={`result-stage short:self-start! dock:sticky dock:top-0 dock:z-20 dock:-mx-[14px] dock:border-b dock:border-line dock:bg-white dock:px-[14px] dock:py-3 ${grid ? "self-center" : ""}`}>
          <div className={resultStrip(grid, !input)}>
            <canvas ref={canvasRef} aria-label="Dải ảnh" className={`${resultCanvas(grid)} dock:max-h-[46dvh]! ${drag ? "cursor-grabbing" : chosen ? "cursor-grab" : ""}`}
              onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} />
            {!input && <div className={RESULT_LOADING}><Spinner size={26} /></div>}
          </div>
        </div>

        <div className={RESULT_SIDE}>
          <h1 className={RESULT_TITLE}>{solo !== undefined ? "Xong rồi! Dải ảnh của bạn đây." : "Xong rồi! Dải ảnh của hai bạn đây."}</h1>
          <p className={LEAD}>{solo !== undefined ? "Tải về hoặc gửi link cho bạn bè." : "Cả hai đều có thể tải về."} Ảnh được lưu trong phòng 24 giờ rồi tự xoá.</p>
          {missing && <p className="notice mt-4 flex items-start gap-2 rounded-[2px] bg-yellow px-3 py-[10px] text-[0.92rem]"><Icon name="alert" size={18} /> Có kiểu chưa nhận được ảnh của một người. Ô đó sẽ tự hiện khi ảnh tới; nếu không, hãy chụp lại.</p>}

          <div className="result-options mt-[30px] flex max-w-[600px] flex-col gap-5 border-t-2 border-ink pt-6 short:mt-[14px]! short:gap-[14px]! short:pt-[14px]!">
            <div className="option min-w-0">
              <h3 className={OPTION_TITLE}>Khung ảnh <span className="font-normal text-muted">· ướm sẵn ảnh của bạn vào từng mẫu để so, chạm là đổi</span></h3>
              <FramePicker frame={state.frame} act={act} sample={sample} className="pb-1!" />
            </div>
            <div className="option">
              <h3 className={OPTION_TITLE}>Bộ lọc</h3>
              <Chips<FilterId> label="Bộ lọc" value={state.style.filter} onChange={v => act({ type: "style", filter: v })}
                options={FILTERS.map(f => ({ value: f.id, label: f.name }))} />
            </div>
            <div className="option">
              <h3 className={OPTION_TITLE}>Hiệu ứng <span className="font-normal text-muted">· bật nhiều cái cùng lúc được</span></h3>
              <div className="flex flex-wrap gap-2" role="group" aria-label="Hiệu ứng">
                {EFFECTS.map(e => {
                  const on = state.style.effects.includes(e.id);
                  return <button key={e.id} type="button" aria-pressed={on} className={chip(on)} onClick={() => toggleEffect(e.id)}>{e.name}</button>;
                })}
              </div>
            </div>
            <div className="option">
              <h3 className={OPTION_TITLE}>Nhãn dán <span className="font-normal text-muted">· kéo thả vào dải ảnh, hoặc chạm để dán · chụm hai ngón để phóng to, thu nhỏ, xoay</span></h3>
              <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1.5" role="radiogroup" aria-label="Nhóm nhãn dán">
                {DECOR_GROUPS.map(g => (
                  <button key={g.id} type="button" role="radio" aria-checked={group === g.id} className={`${chip(group === g.id, "small")} flex-none whitespace-nowrap`} onClick={() => setGroup(g.id)}>{g.name}</button>
                ))}
              </div>
              <div className="mt-1.5 grid auto-cols-max grid-flow-col grid-rows-2 gap-1.5 overflow-x-auto rounded-[4px] border border-line bg-[#8d8a99] p-2" role="group" aria-label="Nhãn dán">
                {DECORS.filter(d => d.group === group).map(d => (
                  <button key={d.k} type="button" className="grid h-[68px] min-w-[68px] touch-pan-x place-items-center rounded-[4px] px-2 select-none hover:bg-white/20 active:cursor-grabbing"
                    onPointerDown={e => onTrayDown(e, d)} onPointerMove={onTrayMove} onPointerUp={onTrayUp} onPointerCancel={onTrayCancel}
                    onClick={() => { if (dropped.current) { dropped.current = false; return; } addSticker(d); }} aria-label={`Dán ${d.name}`} title={d.name}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={d.src} alt="" draggable={false} loading="lazy" className="pointer-events-none max-h-[54px] w-auto max-w-[150px]" />
                  </button>
                ))}
              </div>
              {list.length > 0 && (
                <div className="mt-2 flex flex-wrap items-center gap-1.5" role="group" aria-label="Chỉnh nhãn đang chọn">
                  {chosen ? (
                    <>
                      <span className="mr-1 text-[0.86rem] text-muted">{decorOf(chosen.k)?.name}:</span>
                      <button type="button" className={chip(false, "small")} onClick={() => tweak(s => ({ ...s, s: Math.max(0.06, s.s / 1.2) }))}>Nhỏ hơn</button>
                      <button type="button" className={chip(false, "small")} onClick={() => tweak(s => ({ ...s, s: Math.min(1, s.s * 1.2) }))}>To hơn</button>
                      <button type="button" className={chip(false, "small")} onClick={() => tweak(s => ({ ...s, r: s.r - 15 < -180 ? s.r + 345 : s.r - 15 }))} aria-label="Xoay sang trái">↺ Xoay</button>
                      <button type="button" className={chip(false, "small")} onClick={() => tweak(s => ({ ...s, r: s.r + 15 > 180 ? s.r - 345 : s.r + 15 }))} aria-label="Xoay sang phải">↻ Xoay</button>
                      <button type="button" className={`${chip(false, "small")} text-red-dark`} onClick={() => { sendStickers(list.filter(s => s.id !== selected)); setSelected(null); }}>Gỡ nhãn</button>
                    </>
                  ) : <span className="text-[0.86rem] text-muted">Chạm vào một nhãn trên dải ảnh để đổi cỡ, xoay hoặc gỡ.</span>}
                  <button type="button" className="ml-auto px-1 py-1.5 text-[0.86rem] font-semibold underline underline-offset-4" onClick={() => { if (window.confirm("Gỡ hết nhãn dán trên dải ảnh?")) { sendStickers([]); setSelected(null); } }}>Gỡ hết</button>
                </div>
              )}
            </div>
            <div className="option">
              <h3 className={OPTION_TITLE}>Bố cục</h3>
              <Chips<LayoutId> label="Bố cục" value={state.style.layout} onChange={v => act({ type: "style", layout: v })}
                options={LAYOUTS.map(l => ({ value: l.id, label: l.name }))} />
            </div>
            <label className="option">
              <h3 className={OPTION_TITLE}>Dòng chữ dưới ảnh</h3>
              <input className={INPUT} value={caption} maxLength={60} placeholder={auto || "VD: Hà Nội ♡ Melbourne"}
                onFocus={() => { editing.current = true; }} onBlur={() => { editing.current = false; }} onChange={e => onCaption(e.target.value)} />
            </label>
          </div>

          <div className={RESULT_ACTIONS}>
            <button type="button" className={btn("ink", "lg", ACTION_BTN)} onClick={savePng} disabled={!input || !!busy}>
              {busy === "png" ? <Spinner /> : <Icon name="download" />} Tải ảnh PNG
            </button>
            <button type="button" className={btn("outline", "lg", ACTION_BTN)} onClick={saveGif} disabled={!input || !!busy}>
              {busy === "gif" && <Spinner />} Tải GIF chuyển động
            </button>
            <button type="button" className={btn("outline", "lg", ACTION_BTN)} onClick={share}>Chia sẻ link</button>
            <button type="button" className={LINK_BTN} onClick={() => act({ type: "retake" })}>Chụp lại</button>
          </div>
        </div>
      </main>

      {ghost && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={ghost.d.src} alt="" className="pointer-events-none fixed z-70 -translate-x-1/2 -translate-y-1/2 opacity-90 drop-shadow-[0_6px_10px_rgba(0,0,0,0.35)]"
          style={{ left: ghost.x, top: ghost.y, width: Math.max(44, sizeOf(ghost.d) * (canvasRef.current?.clientWidth || 200)) }} />
      )}
    </div>
  );
}
