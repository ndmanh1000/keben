"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRoom } from "@/lib/client/useRoom";
import { captureFrame, useAttach, useCamera } from "@/lib/client/media";
import { usePeer } from "@/lib/client/rtc";
import { DEFAULT_PREFS, errorText, loadMe, loadPrefs, saveMe, savePrefs, type Prefs } from "@/lib/client/api";
import { hasBeauty } from "@/lib/client/beauty";
import { photoUrl, shotTime, type ResultStyle, type RoomState, type Slot } from "@/lib/shared";
import { Icon, Logo, Spinner, btn, INPUT, STATUS_ACTIONS, STATUS, STATUS_TITLE, PAGE, TOPBAR } from "../ui";
import { Modal, type RoomCtx } from "./shared";
import Lobby from "./Lobby";
import Shooting from "./Shooting";
import Result from "./Result";

/* Thông báo nổi giữa màn hình: lời nhắn ngắn, báo mất kết nối, nút mở tiếng. */
/** Phần trạng thái phòng được đổi ngay trên máy khi bấm, không chờ máy chủ trả lời. */
type Patch = Partial<Pick<RoomState, "frame" | "shots" | "countdown" | "swapped">> & { style?: Partial<ResultStyle> };

function guessPatch(body: Record<string, unknown>, s: RoomState): Patch | null {
  const pick = (keys: string[]) => Object.fromEntries(keys.filter(k => body[k] !== undefined && body[k] !== null).map(k => [k, body[k]]));
  if (body.type === "settings" && s.phase !== "shooting") return pick(s.phase === "lobby" ? ["frame", "shots", "countdown"] : ["frame"]) as Patch;
  if (body.type === "swap") return { swapped: !s.swapped };
  if (body.type === "style") { const style = pick(["filter", "layout", "effects", "stickers"]); return Object.keys(style).length ? { style } as Patch : null; }
  return null;
}

const FLOATY = "fixed left-1/2 z-60 flex max-w-[calc(100vw-32px)] items-center gap-[10px] rounded-[4px] px-4 py-[11px] text-[0.94rem] text-white [transform:translateX(-50%)]";
const FIELD = "mb-1.5 block text-[0.9rem] font-semibold";

export default function Room({ code }: { code: string }) {
  const room = useRoom(code);
  const camera = useCamera();
  const { slot } = room;

  /* Lựa chọn vừa bấm hiện ngay; máy chủ xác nhận sau. */
  const [patch, setPatch] = useState<Patch | null>(null);
  const state = useMemo(
    () => (room.state && patch ? { ...room.state, ...patch, style: { ...room.state.style, ...patch.style } } : room.state),
    [room.state, patch],
  );
  const stateRef = useRef(state);
  stateRef.current = state;
  const inflight = useRef(0);
  const patchTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [prefs, setPrefsState] = useState<Prefs>(DEFAULT_PREFS);
  const prefsLoaded = useRef(false);
  useEffect(() => { setPrefsState(loadPrefs()); prefsLoaded.current = true; }, []);
  const setPrefs = useCallback((p: Partial<Prefs>) => setPrefsState(prev => ({ ...prev, ...p })), []);
  // Ghi xuống máy sau khi ngừng chỉnh, để kéo thanh trượt không bị khựng.
  useEffect(() => {
    if (!prefsLoaded.current) return;
    const timer = setTimeout(() => savePrefs(prefs), 250);
    return () => clearTimeout(timer);
  }, [prefs]);

  const me = state?.members.find(m => m.slot === slot);
  const partner = state?.members.find(m => m.slot !== slot);

  /* Thông báo ngắn ở cuối màn hình */
  const [toast, setToast] = useState("");
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const notify = useCallback((text: string) => {
    setToast(text);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(""), 3200);
  }, []);

  /* Thả tim: tim của mình bay lên ngay khi bấm, tim của người kia tới qua máy chủ. */
  const [hearts, setHearts] = useState<{ id: number; x: number; from: Slot }[]>([]);
  const addHeart = useCallback((from: Slot) => {
    const id = Date.now() + Math.random();
    setHearts(h => [...h.slice(-20), { id, x: 20 + Math.random() * 60, from }]);
    setTimeout(() => setHearts(h => h.filter(x => x.id !== id)), 1900);
  }, []);
  useEffect(() => room.listen("heart", data => {
    const from = ((data as { from?: Slot })?.from ?? 0) as Slot;
    if (from !== slot) addHeart(from);
  }), [room.listen, slot, addHeart]);

  const act = useCallback(async (body: Record<string, unknown>) => {
    if (body.type === "heart") addHeart(slot);
    const guess = stateRef.current ? guessPatch(body, stateRef.current) : null;
    if (guess) {
      inflight.current++;
      if (patchTimer.current) clearTimeout(patchTimer.current);
      setPatch(p => ({ ...p, ...guess, style: { ...p?.style, ...guess.style } }));
    }
    let ok = true;
    try { await room.action(body); }
    catch (e) { notify(errorText(e)); ok = false; }
    if (guess && --inflight.current === 0) {
      // Thành công: giữ thêm một nhịp cho tới khi trạng thái mới từ máy chủ về tới nơi.
      if (ok) patchTimer.current = setTimeout(() => setPatch(null), 500);
      else setPatch(null);
    }
    return ok;
  }, [room.action, notify, addHeart, slot]);

  /* Bật/tắt micro và camera */
  useEffect(() => {
    camera.stream?.getAudioTracks().forEach(t => { t.enabled = prefs.mic; });
    camera.stream?.getVideoTracks().forEach(t => { t.enabled = prefs.cam; });
  }, [camera.stream, prefs.mic, prefs.cam]);

  /* Báo cho người kia biết mình đã sẵn sàng chưa */
  const ready = camera.state === "live" && prefs.cam;
  const touched = hasBeauty(prefs.look);
  const micOn = prefs.mic && camera.hasMic;
  useEffect(() => {
    if (room.status !== "ok" || !room.connected) return;
    room.action({ type: "ready", ready, beauty: touched, mic: micOn }).catch(() => {});
  }, [ready, touched, micOn, room.status, room.connected, room.action]);

  /* Video trực tiếp giữa hai người */
  const sendSignal = useCallback((data: unknown) => { room.action({ type: "signal", data }).catch(() => {}); }, [room.action]);
  const listenSignal = useCallback((fn: (data: unknown) => void) => room.listen("signal", fn), [room.listen]);
  // Kênh báo tin với máy chủ thỉnh thoảng rớt rồi tự nối lại trong vài giây. Đường hình giữa hai máy không đi
  // qua kênh đó, nên đừng dựng lại nó mỗi lần như vậy (hình sẽ đứng vài giây): chỉ ngắt khi người kia vắng hẳn.
  const wantPeer = room.status === "ok" && room.connected && !!partner?.online;
  const hasPartner = room.status === "ok" && !!partner;
  const [peerOn, setPeerOn] = useState(false);
  useEffect(() => {
    if (wantPeer) { setPeerOn(true); return; }
    if (!hasPartner) { setPeerOn(false); return; }
    const timer = setTimeout(() => setPeerOn(false), 12_000);
    return () => clearTimeout(timer);
  }, [wantPeer, hasPartner]);
  const peer = usePeer({
    enabled: peerOn,
    offerer: slot === 0, local: camera.stream, ice: room.ice, send: sendSignal, listen: listenSignal,
  });

  /*
   * Hình dự phòng: hai máy ở sau mạng chặn kết nối trực tiếp (nhiều mạng 4G, mạng công ty) thì không
   * thấy được nhau. Chờ vài giây mà chưa nối được thì gửi ảnh nhỏ của mình qua máy chủ, vài khung mỗi giây,
   * để hai người vẫn nhìn thấy nhau mà tạo dáng. Nối trực tiếp được thì tự dừng.
   */
  const relaying = room.status === "ok" && room.connected && !!partner?.online && peer.state !== "connected" && camera.state === "live" && prefs.cam;
  useEffect(() => {
    if (!relaying) return;
    const canvas = document.createElement("canvas");
    let busy = false;
    let timer: ReturnType<typeof setInterval> | null = null;
    const start = setTimeout(() => {
      timer = setInterval(() => {
        const video = captureRef.current;
        if (busy || document.hidden || !video?.videoWidth) return;
        const scale = 320 / Math.max(video.videoWidth, video.videoHeight);
        canvas.width = Math.round(video.videoWidth * scale);
        canvas.height = Math.round(video.videoHeight * scale);
        canvas.getContext("2d")!.drawImage(video, 0, 0, canvas.width, canvas.height);
        const data = canvas.toDataURL("image/jpeg", 0.5).split(",")[1] || "";
        if (!data || data.length > 38_000) return;
        busy = true;
        room.action({ type: "frame", data }).catch(() => {}).finally(() => { busy = false; });
      }, 200);
    }, 4000);
    return () => { clearTimeout(start); if (timer) clearInterval(timer); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [relaying, room.action]);
  const onFrame = useCallback((fn: (jpegBase64: string) => void) => room.listen("frame", data => { if (typeof data === "string") fn(data); }), [room.listen]);

  /* Tiếng của người kia phát qua một thẻ audio riêng, vì trình duyệt có thể chặn tự phát tiếng. */
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [soundBlocked, setSoundBlocked] = useState(false);
  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;
    // Chỉ đưa phần tiếng vào thẻ audio, và chỉ gắn lại khi đường tiếng thật sự đổi: gắn lại giữa chừng
    // (lúc hình tới sau tiếng) làm iPhone ngắt tiếng đang phát.
    const track = peer.remote?.getAudioTracks()[0] || null;
    const current = (el.srcObject as MediaStream | null)?.getAudioTracks()[0] || null;
    if (track !== current) el.srcObject = track ? new MediaStream([track]) : null;
    if (!track) { setSoundBlocked(false); return; }
    el.muted = false; el.volume = 1;
    el.play().then(() => setSoundBlocked(false)).catch(e => { if ((e as DOMException)?.name !== "AbortError") setSoundBlocked(true); });
  }, [peer.remote]);
  /* Hai máy không nối trực tiếp được thì chỉ có hình dự phòng, không có tiếng: nói rõ để khỏi tưởng micro hỏng. */
  const voiceWaiting = room.status === "ok" && room.connected && !!partner?.online && peer.state !== "connected";
  const [noVoice, setNoVoice] = useState(false);
  useEffect(() => {
    if (!voiceWaiting) { setNoVoice(false); return; }
    const timer = setTimeout(() => setNoVoice(true), 12_000);
    return () => clearTimeout(timer);
  }, [voiceWaiting]);
  /* Bị chặn tự phát tiếng thì lần chạm đầu tiên vào trang sẽ mở tiếng luôn, không cần tìm đúng nút. */
  useEffect(() => {
    if (!soundBlocked) return;
    const unlock = () => { audioRef.current?.play().then(() => setSoundBlocked(false)).catch(() => {}); };
    window.addEventListener("pointerdown", unlock);
    window.addEventListener("keydown", unlock);
    return () => { window.removeEventListener("pointerdown", unlock); window.removeEventListener("keydown", unlock); };
  }, [soundBlocked]);

  /* Chụp theo lịch của máy chủ. Thẻ video ẩn này luôn chạy để lấy khung hình ở bất kỳ màn nào. */
  const captureRef = useAttach(camera.stream);
  const [mine, setMine] = useState<Record<string, string>>({});
  const taken = useRef<Set<string>>(new Set());
  const session = state?.session || null;
  const sessionRef = useRef(session);
  sessionRef.current = session;
  const lookRef = useRef(prefs.look);
  lookRef.current = prefs.look;

  useEffect(() => {
    if (!session || state?.phase !== "shooting") return;
    const timer = setInterval(() => {
      const s = sessionRef.current;
      const video = captureRef.current;
      if (!s || !video) return;
      const now = room.serverNow();
      for (let k = 0; k < s.shots; k++) {
        const key = `${s.id}-${k}`;
        const late = now - shotTime(s, k);
        // Bỏ qua kiểu đã có ảnh trên máy chủ (ví dụ vừa tải lại trang ngay sau khi chụp).
        if (late < 0 || late > 1500 || taken.current.has(key) || s.up[slot][k] || (s.solo !== undefined && s.solo !== slot)) continue;
        taken.current.add(key);
        captureFrame(video, lookRef.current)
          .then(blob => {
            setMine(prev => ({ ...prev, [key]: URL.createObjectURL(blob) }));
            return room.uploadShot(k, blob);
          })
          .catch(() => notify(`Không lưu được kiểu ${k + 1} của bạn`));
      }
    }, 40);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.id, state?.phase]);

  const shotSrc = useCallback((who: Slot, i: number): string | null => {
    if (!state?.session) return null;
    const s = state.session;
    if (who === slot && mine[`${s.id}-${i}`]) return mine[`${s.id}-${i}`];
    return s.up[who][i] ? photoUrl(state.shareId, s.id, who, i) : null;
  }, [state, slot, mine]);

  /* Tên và nơi ở */
  const [profileOpen, setProfileOpen] = useState(false);
  const askedProfile = useRef(false);
  useEffect(() => {
    if (room.status === "ok" && state && !askedProfile.current) {
      askedProfile.current = true;
      if (!loadMe().name) setProfileOpen(true);
    }
  }, [room.status, state]);

  const ctx: RoomCtx | null = useMemo(() => (state ? {
    code, state, slot, me, partner, camera, remote: peer.remote, peerConnecting: peer.state === "connecting", peerConnected: peer.state === "connected", onFrame,
    prefs, setPrefs, act, notify, serverNow: room.serverNow, shotSrc, editProfile: () => setProfileOpen(true),
  } : null), [code, state, slot, me, partner, camera, peer.remote, peer.state, onFrame, prefs, setPrefs, act, notify, room.serverNow, shotSrc]);

  // Thẻ video dùng để chụp và thẻ audio phải có mặt ngay từ đầu, kể cả khi còn đang vào phòng:
  // camera có thể sẵn sàng trước khi máy chủ trả lời.
  const media = (
    <>
      <video ref={captureRef} className="capture-video pointer-events-none fixed bottom-0 left-0 size-0.5 opacity-0" playsInline muted autoPlay aria-hidden />
      <audio ref={audioRef} autoPlay playsInline />
    </>
  );
  if (room.status !== "ok") return <>{media}<StatusScreen status={room.status} message={room.message} /></>;
  if (!ctx) return <>{media}<StatusScreen status="joining" message="" /></>;

  return (
    <>
      {media}

      {ctx.state.phase === "lobby" && <Lobby ctx={ctx} />}
      {ctx.state.phase === "shooting" && <Shooting ctx={ctx} />}
      {ctx.state.phase === "done" && <Result ctx={ctx} />}

      {!room.connected && <div className={`banner ${FLOATY} top-[14px] bg-ink`} role="status"><Spinner /> Mất kết nối, đang nối lại…</div>}
      {noVoice && !soundBlocked && room.connected && (
        <div className={`banner ${FLOATY} top-16 bg-ink`} role="status"><Icon name="micOff" size={18} /> Mạng của hai máy chưa cho nối tiếng trực tiếp. Thử đổi sang Wi-Fi.</div>
      )}
      {soundBlocked && (
        <button type="button" className={`banner banner-btn ${FLOATY} top-16 bg-red font-bold`} onClick={() => audioRef.current?.play().then(() => setSoundBlocked(false)).catch(() => {})}>
          <Icon name="mic" size={18} /> Nhấn để nghe tiếng {partner?.name || "người ấy"}
        </button>
      )}
      <div className="hearts pointer-events-none fixed inset-0 z-40 overflow-hidden" aria-hidden>
        {hearts.map(h => <span key={h.id} className={`absolute bottom-[12%] text-[2.6rem] animate-[float_1.9s_ease-out_both] ${h.from === 0 ? "is-a text-red" : "is-b text-blue"}`} style={{ left: `${h.x}%` }}>♥</span>)}
      </div>
      {toast && <div className={`toast ${FLOATY} bottom-6 bg-ink dock:bottom-[124px] animate-[rise_0.2s_ease-out]`} role="status">{toast}</div>}
      {profileOpen && <ProfileModal ctx={ctx} onClose={() => setProfileOpen(false)} />}
    </>
  );
}

function ProfileModal({ ctx, onClose }: { ctx: RoomCtx; onClose: () => void }) {
  const [name, setName] = useState(ctx.me?.name || "");
  const [place, setPlace] = useState(ctx.me?.place || "");
  useEffect(() => { const saved = loadMe(); setName(n => n || saved.name); setPlace(p => p || saved.place); }, []);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const me = { name: name.trim().slice(0, 24), place: place.trim().slice(0, 24) };
    saveMe(me);
    await ctx.act({ type: "profile", ...me });
    onClose();
  };

  return (
    <Modal title="Bạn là ai, đang ở đâu?" onClose={onClose}>
      <form className="flex flex-col gap-[14px]" onSubmit={save}>
        <p className="text-muted">Tên và nơi ở hiện trên khung hình và dòng chữ dưới dải ảnh.</p>
        <label><span className={FIELD}>Tên của bạn</span>
          <input className={INPUT} value={name} onChange={e => setName(e.target.value)} maxLength={24} placeholder="VD: Minh" autoFocus />
        </label>
        <label><span className={FIELD}>Bạn đang ở đâu?</span>
          <input className={INPUT} value={place} onChange={e => setPlace(e.target.value)} maxLength={24} placeholder="VD: Hà Nội" />
        </label>
        <div className="mt-1.5 flex justify-end gap-2">
          <button type="button" className={btn("ghost")} onClick={onClose}>Để sau</button>
          <button type="submit" className={btn("ink")}>Lưu</button>
        </div>
      </form>
    </Modal>
  );
}

function StatusScreen({ status, message }: { status: string; message: string }) {
  const content: Record<string, { title: string; text: string }> = {
    joining: { title: "Đang vào phòng…", text: "" },
    full: { title: "Phòng đã đủ hai người", text: "Mỗi phòng chỉ dành cho hai người. Hãy nhờ người ấy tạo phòng mới và gửi lại link cho bạn." },
    missing: { title: "Không tìm thấy phòng", text: message || "Mã phòng không đúng hoặc phòng đã hết hạn." },
    removed: { title: "Bạn đã rời phòng", text: "Bạn không còn ở trong phòng này nữa." },
    error: { title: "Chưa vào được phòng", text: message },
  };
  const c = content[status] || content.error;
  return (
    <div className={PAGE}>
      <header className={TOPBAR}><Logo /></header>
      <main className={STATUS}>
        {status === "joining" ? <Spinner size={28} /> : <span className="inline-flex text-red"><Icon name="alert" size={28} /></span>}
        <h1 className={STATUS_TITLE}>{c.title}</h1>
        {c.text && <p className="text-muted">{c.text}</p>}
        {status !== "joining" && (
          <div className={STATUS_ACTIONS}>
            {status === "error" && <button type="button" className={btn("outline")} onClick={() => window.location.reload()}>Thử lại</button>}
            <Link href="/" className={btn("ink")}>Về trang chủ</Link>
          </div>
        )}
      </main>
    </div>
  );
}
