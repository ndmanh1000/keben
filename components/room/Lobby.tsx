"use client";
import { useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import { COUNTDOWN_OPTIONS, SHOT_OPTIONS, formatCode } from "@/lib/shared";
import { Chips, Icon, Logo, btn, PAGE, TOPBAR, OPTION_TITLE, chip } from "../ui";
import { NO_BEAUTY, hasBeauty, loadFaceModel, needsFace, type Beauty } from "@/lib/client/beauty";
import { FramePicker, Modal, PersonTile, sides, type RoomCtx } from "./shared";

async function copyText(text: string): Promise<boolean> {
  try { await navigator.clipboard.writeText(text); return true; }
  catch {
    const el = document.createElement("textarea");
    el.value = text;
    el.style.position = "fixed"; el.style.opacity = "0";
    document.body.appendChild(el);
    el.select();
    const ok = document.execCommand("copy");
    el.remove();
    return ok;
  }
}

/* Trên điện thoại: ba ô bằng nhau ngay dưới camera, dễ bấm bằng ngón cái. */
const CONTROL = "control inline-flex items-center gap-2 rounded-[4px] px-[10px] py-2 font-medium not-disabled:hover:bg-paper disabled:text-faint max-md:px-2 max-md:text-[0.9rem] max-xs:justify-start dock:min-h-11 dock:justify-center! dock:bg-paper dock:text-[0.88rem]";
const TILE_BTN = "absolute top-[10px] right-[10px] z-3 inline-flex items-center rounded-[2px] bg-white px-[9px] py-1.5 text-[0.8rem] font-semibold hover:bg-yellow pointer-coarse:min-h-[38px] pointer-coarse:min-w-[38px] pointer-coarse:justify-center";
const APP_BTN = "rounded-[4px] border-[1.5px] border-ink bg-transparent px-1 py-2 text-[0.86rem] font-semibold hover:bg-ink hover:text-white";
/* Thanh kéo: rãnh mảnh, núm tròn viền trắng. */
const RANGE = "h-[22px] w-full pointer-coarse:h-8 cursor-pointer appearance-none bg-transparent [&::-webkit-slider-runnable-track]:h-1 [&::-webkit-slider-runnable-track]:rounded-[2px] [&::-webkit-slider-runnable-track]:bg-line [&::-moz-range-track]:h-1 [&::-moz-range-track]:rounded-[2px] [&::-moz-range-track]:bg-line [&::-webkit-slider-thumb]:-mt-[7px] [&::-webkit-slider-thumb]:size-[18px] [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-[3px] [&::-webkit-slider-thumb]:border-solid [&::-webkit-slider-thumb]:border-white [&::-webkit-slider-thumb]:bg-ink [&::-webkit-slider-thumb]:shadow-[0_0_0_1.5px_var(--color-ink)] [&::-moz-range-thumb]:size-[14px] [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-[3px] [&::-moz-range-thumb]:border-solid [&::-moz-range-thumb]:border-white [&::-moz-range-thumb]:bg-ink [&::-moz-range-thumb]:shadow-[0_0_0_1.5px_var(--color-ink)]";

export default function Lobby({ ctx }: { ctx: RoomCtx }) {
  const { state, partner, prefs, setPrefs, act, notify, camera } = ctx;
  const [left, right] = sides(state.swapped);
  const [origin, setOrigin] = useState("");
  const [copied, setCopied] = useState(false);
  const [qr, setQr] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);
  const [beautyOpen, setBeautyOpen] = useState(true);     // mở sẵn: chỉnh mặt trước khi chụp là việc ai cũng muốn làm
  const [soloOpen, setSoloOpen] = useState(false);
  const beautyOn = hasBeauty(prefs.look);
  useEffect(() => { setOrigin(window.location.origin); }, []);

  const path = `/r/${state.code.toLowerCase()}`;
  const url = origin + path;
  const shown = origin ? `${origin.replace(/^https?:\/\//, "")}${path}` : path;

  const copy = async () => {
    if (await copyText(url)) { setCopied(true); setTimeout(() => setCopied(false), 1800); }
    else notify("Không sao chép được, hãy chép tay đường link.");
  };

  const shareTo = async (app: "zalo" | "messenger") => {
    const touch = window.matchMedia("(pointer: coarse)").matches;
    if (touch && navigator.share) {
      try { await navigator.share({ title: "Kề Bên", text: "Vào chụp photobooth với mình nhé!", url }); return; }
      catch (e) { if ((e as DOMException)?.name === "AbortError") return; }
    }
    await copyText(url);
    window.open(app === "zalo" ? "https://chat.zalo.me/" : "https://www.messenger.com/", "_blank", "noopener,noreferrer");
    notify("Đã sao chép link. Dán vào cuộc trò chuyện để gửi.");
  };

  const showQr = async () => {
    try { setQr(await QRCode.toDataURL(url, { margin: 1, width: 520, color: { dark: "#141414", light: "#ffffff" } })); }
    catch { notify("Không tạo được mã QR."); }
  };

  const bothReady = state.members.length === 2 && state.members.every(m => m.ready);
  const start = async (solo = false) => { setStarting(true); await act({ type: "start", ...(solo ? { solo: true } : {}), ...(camera.state === "live" && prefs.cam ? { ready: true } : {}) }); setStarting(false); };
  const canSolo = !partner?.online && camera.state === "live" && prefs.cam;

  let hint = "Nút sẽ sáng khi cả hai đã sẵn sàng";
  if (bothReady) hint = "Cả hai đã sẵn sàng. Ai bấm cũng được!";
  else if (partner && !partner.online) hint = `${partner.name || "Người ấy"} đang mất kết nối`;
  else if (!partner) hint = "Nút sẽ sáng khi người ấy vào phòng";
  else if (partner && !partner.ready) hint = `Chờ ${partner.name || "người ấy"} bật camera`;
  else if (partner && camera.state !== "live") hint = "Hãy bật camera của bạn";

  return (
    <div className={`${PAGE} dock:pb-[132px]!`}>
      <header className={`${TOPBAR} dock:static! dock:mb-2!`}>
        <Logo />
        <span className="text-[0.92rem]">Phòng {formatCode(state.code)}</span>
      </header>

      <main className="lobby grid grid-cols-[minmax(0,1fr)_330px] items-start gap-8 max-lg:flex max-lg:flex-col max-lg:items-stretch max-lg:gap-5 short:grid! short:grid-cols-[minmax(0,1fr)_minmax(230px,36%)]! short:items-start! short:gap-[18px]!">
        <section className="lobby-main max-lg:contents short:block!">
          <div className="tiles grid grid-cols-2 gap-[10px] max-lg:order-1 max-md:gap-1.5 dock:sticky dock:top-0 dock:z-20 dock:bg-white dock:py-2">
            {[left, right].map((slot, i) => {
              const isMe = slot === ctx.slot;
              if (!isMe && !partner) {
                return (
                  <div className="tile tile-waiting flex aspect-square flex-col items-center justify-center gap-1.5 rounded-[6px] border-[1.5px] border-dashed border-[#9c9a92] bg-paper p-6 text-center animate-[pop-in_0.35s_ease-out_both] max-md:p-3" key={slot}
                    style={i === 1 ? { animationDelay: "0.08s" } : undefined}>
                    <span className="mb-1 grid place-items-center text-muted animate-[tick_2.4s_steps(4)_infinite]"><Icon name="clock" size={28} /></span>
                    <strong className="text-base max-md:text-[0.86rem]">Đang chờ người ấy vào phòng…</strong>
                    <p className="max-w-[22em] text-[0.92rem] text-muted max-md:hidden">Gửi link bên phải. Khi họ vào, camera của họ sẽ hiện ở đây.</p>
                  </div>
                );
              }
              return (
                <PersonTile ctx={ctx} slot={slot} side={i as 0 | 1} key={slot}>
                  {isMe && <button type="button" className={`tile-edit ${TILE_BTN}`} onClick={ctx.editProfile} aria-label="Sửa tên và nơi ở"><Icon name="edit" size={16} /></button>}
                  {!isMe && ctx.slot === 0 && (
                    <button type="button" className={`tile-kick ${TILE_BTN}`} onClick={() => { if (window.confirm("Mời người này ra khỏi phòng?")) act({ type: "kick" }); }}>Mời ra</button>
                  )}
                </PersonTile>
              );
            })}
          </div>

          <div className="controls mt-3 mb-7 -ml-[10px] flex flex-wrap gap-x-1.5 gap-y-1 max-lg:order-2 max-lg:-mt-[10px] max-lg:-mb-1.5 max-xs:-ml-2 max-xs:grid max-xs:grid-cols-2 max-xs:gap-x-1 max-xs:gap-y-0.5 short:mt-2! short:mb-[14px]! short:-ml-2! dock:m-0! dock:-mt-3! dock:grid! dock:grid-cols-3! dock:gap-1.5!">
            <button type="button" className={`${CONTROL} ${prefs.mic && camera.hasMic ? "" : "is-off text-red-dark"}`} disabled={!camera.hasMic} aria-pressed={prefs.mic}
              onClick={() => setPrefs({ mic: !prefs.mic })} title={camera.hasMic ? undefined : "Chưa có quyền dùng micro"}>
              <Icon name={prefs.mic && camera.hasMic ? "mic" : "micOff"} /> Micro
            </button>
            <button type="button" className={`${CONTROL} ${prefs.cam ? "" : "is-off text-red-dark"}`} aria-pressed={prefs.cam} onClick={() => setPrefs({ cam: !prefs.cam })}>
              <Icon name={prefs.cam ? "cam" : "camOff"} /> Camera
            </button>
            <button type="button" className={`${CONTROL} ${beautyOn ? "is-active bg-yellow" : ""}`} aria-expanded={beautyOpen} onClick={() => setBeautyOpen(o => !o)}>
              <Icon name="star" /> Làm đẹp
            </button>
            <button type="button" className={`${CONTROL} dock:hidden!`} disabled title="Tính năng đang được hoàn thiện">
              <Icon name="image" /> Xoá phông <span className="soon rounded-[2px] border border-current px-[5px] py-px text-[0.68rem]">Sắp có</span>
            </button>
          </div>

          {beautyOpen && <BeautyPanel look={prefs.look} onChange={look => setPrefs({ look })} />}

          <div className="frames-head mb-3 flex flex-wrap items-baseline justify-between gap-3 border-t border-line pt-4 max-lg:order-4 max-lg:-mb-2 short:mb-2!">
            <h2 className="text-[1.05rem] font-bold">Chọn khung ảnh</h2>
            <span className="text-[0.88rem] text-muted">Người kia sẽ thấy lựa chọn của bạn</span>
          </div>
          <FramePicker frame={state.frame} act={act} className="max-lg:order-5" />
        </section>

        <aside className="lobby-side flex flex-col gap-5 max-lg:contents short:flex! short:gap-[14px]!">
          <div className={`invite rounded-[6px] bg-yellow text-ink animate-[up_0.45s_0.12s_cubic-bezier(0.2,0.7,0.2,1)_both] ${partner ? "max-lg:order-6 short:order-none!" : "max-lg:order-3"}`}>
            <div className="px-[22px] pt-5 pb-[14px]">
              <h2 className="mb-3 text-[1.05rem] font-bold">{partner ? `${partner.name || "Người ấy"} đã vào phòng` : "Mời người ấy"}</h2>
              <span className="block text-[0.74rem] tracking-[0.06em] uppercase">Mã phòng</span>
              <strong className="invite-code block font-display text-[2.7rem] leading-[1.15] font-extrabold tracking-[0.12em]">{state.code}</strong>
            </div>
            <div className="relative border-t-2 border-dashed border-ink px-[22px] pt-4 pb-5 before:absolute before:top-[-10px] before:left-[-9px] before:size-[18px] before:rounded-full before:bg-white before:content-[''] after:absolute after:top-[-10px] after:right-[-9px] after:size-[18px] after:rounded-full after:bg-white after:content-['']">
              <div className="invite-link flex items-center gap-2 rounded-[4px] border-[1.5px] border-ink bg-white py-1 pr-1 pl-3">
                <span title={url} className="min-w-0 flex-1 overflow-hidden text-[0.82rem] text-ellipsis whitespace-nowrap">{shown}</span>
                <button type="button" className={btn("ink", "sm", "not-disabled:hover:bg-ink-2! not-disabled:hover:text-white!")} onClick={copy}>{copied ? <><Icon name="check" size={18} /> Đã chép</> : "Sao chép"}</button>
              </div>
              <div className="mt-[10px] grid grid-cols-3 gap-1.5">
                <button type="button" className={APP_BTN} onClick={() => shareTo("zalo")}>Zalo</button>
                <button type="button" className={APP_BTN} onClick={() => shareTo("messenger")}>Messenger</button>
                <button type="button" className={APP_BTN} onClick={showQr}>Mã QR</button>
              </div>
            </div>
          </div>

          <div className="option max-lg:order-6">
            <h3 className={OPTION_TITLE}>Số kiểu ảnh</h3>
            <Chips segment label="Số kiểu ảnh" value={state.shots} onChange={v => act({ type: "settings", shots: v })}
              options={SHOT_OPTIONS.map(n => ({ value: n as number, label: `${n} kiểu` }))} />
          </div>
          <div className="option max-lg:order-6">
            <h3 className={OPTION_TITLE}>Đếm ngược mỗi kiểu</h3>
            <Chips segment label="Đếm ngược mỗi kiểu" value={state.countdown} onChange={v => act({ type: "settings", countdown: v })}
              options={COUNTDOWN_OPTIONS.map(n => ({ value: n as number, label: `${n} giây` }))} />
          </div>

          {/* Trên điện thoại cụm này ghim ở đáy màn hình: cuộn tới đâu cũng bấm chụp được. */}
          <div className="start-bar flex flex-col gap-[10px] max-lg:order-7 dock:fixed dock:inset-x-0 dock:bottom-0 dock:z-30 dock:flex-row dock:flex-wrap dock:items-stretch dock:gap-x-2 dock:gap-y-1.5 dock:border-t-2 dock:border-ink dock:bg-white dock:px-[18px] dock:pt-2 dock:pb-[max(12px,env(safe-area-inset-bottom))]">
            <button type="button" className={btn("red", "xl", "dock:w-auto dock:min-w-0 dock:flex-1 dock:px-3 dock:text-[1.1rem]")} disabled={!bothReady || starting} onClick={() => start()}>Bắt đầu chụp</button>
            <p className="start-hint text-center text-[0.88rem] text-muted dock:order-first dock:basis-full dock:text-[0.82rem]" role="status">{hint}</p>
            {!partner?.online && (
              <button type="button" className={btn("ghost", "md", "solo-btn mt-1 w-full border-ink! dock:mt-0 dock:w-auto dock:flex-none dock:px-3 dock:text-[0.9rem]")} disabled={!canSolo || starting} onClick={() => setSoloOpen(true)}
                title={canSolo ? undefined : "Hãy bật camera trước"}>
                <span className="dock:hidden">Chưa có ai? </span>Chụp một mình
              </button>
            )}
          </div>
        </aside>
      </main>

      {/* Chụp một mình: chốt khung trước, bấm bắt đầu thì máy mới đếm ngược. */}
      {soloOpen && (
        <Modal title="Chọn khung rồi mới chụp" onClose={() => setSoloOpen(false)} wide>
          <p className="mb-3 text-muted">Chọn khung cho dải ảnh của bạn. Bấm bắt đầu thì máy mới đếm ngược; chụp xong vẫn đổi khung được.</p>
          <FramePicker frame={state.frame} act={act} />
          <BeautyPanel look={prefs.look} onChange={look => setPrefs({ look })} className="mt-1! mb-3!" />
          <div className="mt-2 flex flex-wrap justify-end gap-2">
            <button type="button" className={btn("ghost")} onClick={() => setSoloOpen(false)}>Để sau</button>
            <button type="button" className={btn("red")} disabled={!canSolo || starting} onClick={async () => { await start(true); setSoloOpen(false); }}>Bắt đầu chụp</button>
          </div>
        </Modal>
      )}

      {qr && (
        <Modal title="Quét để vào phòng" onClose={() => setQr(null)}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={qr} alt={`Mã QR dẫn tới phòng ${formatCode(state.code)}`} className="qr mb-3 w-full" />
          <p className="text-center text-muted">Mở camera điện thoại và hướng vào mã này.</p>
        </Modal>
      )}
    </div>
  );
}

const SLIDERS: { key: keyof Beauty; label: string }[] = [
  { key: "slim", label: "Bóp mặt" },
  { key: "bright", label: "Làm trắng" },
  { key: "smooth", label: "Làm mịn" },
  { key: "makeup", label: "Trang điểm" },
];
const PRESETS: { name: string; look: Beauty }[] = [
  { name: "Tắt", look: NO_BEAUTY },
  { name: "Tự nhiên", look: { slim: 25, bright: 25, smooth: 40, makeup: 25 } },
  { name: "Rạng rỡ", look: { slim: 45, bright: 45, smooth: 65, makeup: 55 } },
];

/** Bốn thanh chỉnh ảnh. Kết quả hiện ngay trên ô hình của mình và áp vào ảnh khi chụp. */
function BeautyPanel({ look: saved, onChange, className = "" }: { look: Beauty; onChange: (look: Beauty) => void; className?: string }) {
  // Thanh trượt và nút đổi ngay trên bảng này; phần còn lại của trang chỉ nhận giá trị mới vài lần mỗi giây.
  const [look, setLook] = useState(saved);
  const latest = useRef(saved);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const send = useRef(onChange);
  send.current = onChange;
  useEffect(() => { if (!timer.current) { latest.current = saved; setLook(saved); } }, [saved]);
  useEffect(() => () => { if (timer.current) { clearTimeout(timer.current); send.current(latest.current); } }, []);
  const change = (next: Beauty) => {
    setLook(next);
    latest.current = next;
    timer.current ||= setTimeout(() => { timer.current = null; send.current(latest.current); }, 100);
  };

  const wantsFace = needsFace(look);
  const [model, setModel] = useState<"idle" | "loading" | "ready" | "failed">("idle");
  useEffect(() => {
    if (!wantsFace || model === "ready" || model === "failed") return;
    let cancelled = false;
    setModel("loading");
    loadFaceModel().then(ok => { if (!cancelled) setModel(ok ? "ready" : "failed"); });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wantsFace]);

  const same = (a: Beauty, b: Beauty) => SLIDERS.every(s => a[s.key] === b[s.key]);

  return (
    <div className={`beauty -mt-3 mb-6 rounded-[6px] border-[1.5px] border-ink px-4 py-[14px] animate-[up_0.25s_ease-out_both] max-lg:order-2 max-lg:m-0 short:mb-4! dock:px-3 dock:py-3 ${className}`}>
      <h3 className="mb-2 text-[0.95rem] font-bold">Làm đẹp trước khi chụp <span className="font-normal text-muted">· xem ngay trên hình của bạn</span></h3>
      <div className="mb-3 flex flex-wrap gap-1.5" role="group" aria-label="Kiểu có sẵn">
        {PRESETS.map(p => (
          <button key={p.name} type="button" className={chip(same(look, p.look), "small")} onClick={() => change(p.look)}>{p.name}</button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-x-7 gap-y-[10px] max-md:grid-cols-1">
        {SLIDERS.map(s => (
          <label key={s.key} className="grid grid-cols-[92px_minmax(0,1fr)_30px] items-center gap-[10px] text-[0.92rem] font-medium">
            <span>{s.label}</span>
            <input type="range" className={RANGE} min={0} max={100} step={5} value={look[s.key]} onChange={e => change({ ...look, [s.key]: Number(e.target.value) })} />
            <output className="text-right text-[0.86rem] text-muted tabular-nums">{look[s.key]}</output>
          </label>
        ))}
      </div>
      <p className="mt-3 text-[0.84rem] text-muted">
        {wantsFace && model === "loading" ? "Đang tải bộ nhận diện khuôn mặt…"
          : wantsFace && model === "failed" ? "Máy này không chạy được nhận diện khuôn mặt nên chưa bóp mặt và trang điểm được. Làm trắng và làm mịn vẫn dùng bình thường."
          : "Chỉ ảnh của bạn được chỉnh. Người kia thấy kết quả trong ảnh chụp, còn hình trực tiếp vẫn là hình gốc."}
      </p>
    </div>
  );
}
