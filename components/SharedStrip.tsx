"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { defaultCaption, photoUrl, type ShareData, type Slot } from "@/lib/shared";
import { canvasToPng, composeStrip, downloadBlob, formatDate } from "@/lib/client/compose";
import { Icon, Logo, Spinner, btn, LEAD, STATUS_ACTIONS, STATUS, STATUS_TITLE, PAGE, TOPBAR, result, resultStrip, resultCanvas, RESULT_LOADING, RESULT_SIDE, RESULT_TITLE, RESULT_ACTIONS, ACTION_BTN } from "./ui";
import { useStrip } from "./room/shared";

/** Trang xem dải ảnh qua link chia sẻ: ai có link đều xem và tải được, không chỉnh sửa. */
export default function SharedStrip({ shareId }: { shareId: string }) {
  const [data, setData] = useState<ShareData | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/share/${encodeURIComponent(shareId)}`, { cache: "no-store" })
      .then(async res => {
        const body = await res.json().catch(() => ({}));
        if (cancelled) return;
        if (res.ok) setData(body as ShareData);
        else setError((body as { error?: string }).error || "Không mở được dải ảnh này.");
      })
      .catch(() => { if (!cancelled) setError("Không kết nối được tới máy chủ."); });
    return () => { cancelled = true; };
  }, [shareId]);

  return (
    <div className={PAGE}>
      <header className={TOPBAR}><Logo /></header>
      {error ? (
        <main className={STATUS}>
          <span className="inline-flex text-red"><Icon name="alert" size={28} /></span>
          <h1 className={STATUS_TITLE}>Dải ảnh không còn nữa</h1>
          <p className="text-muted">{error}</p>
          <div className={STATUS_ACTIONS}><Link href="/" className={btn("ink")}>Tạo phòng chụp mới</Link></div>
        </main>
      ) : !data ? (
        <main className={STATUS}><Spinner size={28} /></main>
      ) : <View data={data} />}
    </div>
  );
}

function View({ data }: { data: ShareData }) {
  const order: [Slot, Slot] = data.swapped ? [1, 0] : [0, 1];
  const src = (slot: Slot, i: number) => (data.session.up[slot][i] ? photoUrl(data.shareId, data.session.id, slot, i) : null);
  const indexes = Array.from({ length: data.session.shots }, (_, i) => i);
  const solo = data.session.solo;
  const caption = data.style.caption ?? defaultCaption(solo !== undefined ? data.members.filter(m => m.slot === solo) : data.members, data.swapped);
  const { canvasRef, input } = useStrip({
    frame: data.frame, layout: data.style.layout, filter: data.style.filter, effects: data.style.effects, stickers: data.style.stickers, caption,
    date: formatDate(data.session.startAt),
    left: indexes.map(i => src(solo ?? order[0], i)),
    right: solo !== undefined ? [] : indexes.map(i => src(order[1], i)),
    solo: solo !== undefined,
  });
  const [busy, setBusy] = useState(false);
  const grid = data.style.layout === "grid";
  const hoursLeft = Math.max(1, Math.round((data.expiresAt - Date.now()) / 3_600_000));

  const save = async () => {
    if (!input) return;
    setBusy(true);
    try { downloadBlob(await canvasToPng(composeStrip(input, 1200)), "ke-ben.png"); } catch { /* người dùng có thể thử lại */ }
    setBusy(false);
  };

  return (
    <main className={result(grid)}>
      <div className={resultStrip(grid, !input)}>
        <canvas ref={canvasRef} aria-label="Dải ảnh" className={resultCanvas(grid)} />
        {!input && <div className={RESULT_LOADING}><Spinner size={26} /></div>}
      </div>
      <div className={RESULT_SIDE}>
        <h1 className={RESULT_TITLE}>{caption || "Dải ảnh Kề Bên"}</h1>
        <p className={LEAD}>Chụp bằng Kề Bên, photobooth online cho hai người ở xa nhau. Dải ảnh này tự xoá sau khoảng {hoursLeft} giờ nữa.</p>
        <div className={RESULT_ACTIONS}>
          <button type="button" className={btn("ink", "lg", ACTION_BTN)} onClick={save} disabled={!input || busy}>
            {busy ? <Spinner /> : <Icon name="download" />} Tải ảnh PNG
          </button>
          <Link href="/" className={btn("outline", "lg", ACTION_BTN)}>Tạo phòng của bạn</Link>
        </div>
      </div>
    </main>
  );
}
