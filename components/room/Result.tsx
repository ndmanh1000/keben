"use client";
import { useEffect, useRef, useState } from "react";
import { FILTERS, LAYOUTS, defaultCaption, formatCode, type FilterId, type LayoutId } from "@/lib/shared";
import { canvasToPng, composeGifFrames, composeStrip, downloadBlob, formatDate } from "@/lib/client/compose";
import { encodeGif } from "@/lib/client/gif";
import { Chips, Icon, Logo, Spinner, btn, INPUT, LINK_BTN, LEAD, PAGE, TOPBAR, PRESENCE, OPTION_TITLE, result, resultStrip, resultCanvas, RESULT_LOADING, RESULT_SIDE, RESULT_TITLE, RESULT_ACTIONS, ACTION_BTN } from "../ui";
import { MicButton, sides, useStrip, type RoomCtx } from "./shared";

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

  const indexes = Array.from({ length: session.shots }, (_, i) => i);
  const { canvasRef, input } = useStrip({
    frame: state.frame, layout: state.style.layout, filter: state.style.filter, caption,
    date: formatDate(session.startAt),
    left: indexes.map(i => ctx.shotSrc(solo ?? left, i)),
    right: solo !== undefined ? [] : indexes.map(i => ctx.shotSrc(right, i)),
    solo: solo !== undefined,
  });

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
      <header className={TOPBAR}>
        <Logo />
        <div className="flex min-w-0 items-center gap-3">
          <span className={PRESENCE}>{partner?.online ? `${partner.name || "Người ấy"} cũng đang xem dải ảnh này` : partner ? `${partner.name || "Người ấy"} đã rời trang` : ""}</span>
          <MicButton ctx={ctx} className="size-10! flex-none" />
        </div>
      </header>

      <main className={result(grid)}>
        <div className={resultStrip(grid, !input)}>
          <canvas ref={canvasRef} aria-label="Dải ảnh" className={resultCanvas(grid)} />
          {!input && <div className={RESULT_LOADING}><Spinner size={26} /></div>}
        </div>

        <div className={RESULT_SIDE}>
          <h1 className={RESULT_TITLE}>{solo !== undefined ? "Xong rồi! Dải ảnh của bạn đây." : "Xong rồi! Dải ảnh của hai bạn đây."}</h1>
          <p className={LEAD}>{solo !== undefined ? "Tải về hoặc gửi link cho bạn bè." : "Cả hai đều có thể tải về."} Ảnh được lưu trong phòng 24 giờ rồi tự xoá.</p>
          {missing && <p className="notice mt-4 flex items-start gap-2 rounded-[2px] bg-yellow px-3 py-[10px] text-[0.92rem]"><Icon name="alert" size={18} /> Có kiểu chưa nhận được ảnh của một người. Ô đó sẽ tự hiện khi ảnh tới; nếu không, hãy chụp lại.</p>}

          <div className="result-options mt-[30px] flex max-w-[600px] flex-col gap-5 border-t-2 border-ink pt-6 short:mt-[14px]! short:gap-[14px]! short:pt-[14px]!">
            <div className="option">
              <h3 className={OPTION_TITLE}>Bộ lọc</h3>
              <Chips<FilterId> label="Bộ lọc" value={state.style.filter} onChange={v => act({ type: "style", filter: v })}
                options={FILTERS.map(f => ({ value: f.id, label: f.name }))} />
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
    </div>
  );
}
