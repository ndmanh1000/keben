"use client";
import { useEffect, useRef, useState } from "react";

export type PeerState = "idle" | "connecting" | "connected" | "failed";

interface Options {
  /** Chỉ kết nối khi người kia đang ở trong phòng. */
  enabled: boolean;
  /** Người giữ chỗ số 0 luôn là bên mở lời; bên kia chỉ trả lời. Nhờ vậy không bao giờ hai bên cùng mời một lúc. */
  offerer: boolean;
  local: MediaStream | null;
  ice: RTCIceServer[];
  send: (data: unknown) => void;
  listen: (fn: (data: unknown) => void) => () => void;
}

interface Signal {
  hello?: true;
  sid?: string;
  description?: RTCSessionDescriptionInit;
  candidate?: RTCIceCandidateInit;
}

/** Kết nối video trực tiếp giữa hai trình duyệt (WebRTC), tín hiệu đi qua máy chủ. */
export function usePeer({ enabled, offerer, local, ice, send, listen }: Options) {
  const [remote, setRemote] = useState<MediaStream | null>(null);
  const [state, setState] = useState<PeerState>("idle");
  const localRef = useRef(local);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const sendRef = useRef(send);
  sendRef.current = send;

  // Đổi camera/micro không cần thương lượng lại: chỉ thay track đang gửi.
  useEffect(() => {
    localRef.current = local;
    const pc = pcRef.current;
    if (pc) attachTracks(pc, local);
  }, [local]);

  useEffect(() => {
    if (!enabled) { setState("idle"); setRemote(null); return; }

    let closed = false;
    let pc: RTCPeerConnection | null = null;
    let sid = "";
    let madeAt = 0;
    let pending: RTCIceCandidateInit[] = [];
    let helloTimer: ReturnType<typeof setInterval> | null = null;
    let restartTimer: ReturnType<typeof setTimeout> | null = null;

    const out = (s: Signal) => sendRef.current(s);

    const destroy = () => {
      if (pc) { pc.onicecandidate = pc.ontrack = pc.onconnectionstatechange = null; pc.close(); }
      pc = null; pcRef.current = null; pending = [];
    };

    const create = (session: string) => {
      destroy();
      sid = session;
      madeAt = Date.now();
      const conn = new RTCPeerConnection({ iceServers: ice });
      pc = conn; pcRef.current = conn;
      setState("connecting");
      const stream = new MediaStream();
      conn.ontrack = e => {
        if (!stream.getTracks().includes(e.track)) stream.addTrack(e.track);
        // Tạo đối tượng mới để giao diện nhận ra có thêm hình hoặc tiếng.
        setRemote(new MediaStream(stream.getTracks()));
      };
      conn.onicecandidate = e => { if (e.candidate) out({ sid, candidate: e.candidate.toJSON() }); };
      conn.onconnectionstatechange = () => {
        if (closed || conn !== pc) return;
        const st = conn.connectionState;
        if (st === "connected") { setState("connected"); tuneVideo(conn); }
        else if (st === "failed" || st === "disconnected") {
          setState(st === "failed" ? "failed" : "connecting");
          if (restartTimer) clearTimeout(restartTimer);
          restartTimer = setTimeout(() => {
            if (closed || conn !== pc || conn.connectionState === "connected") return;
            if (offerer) startOffer(); else out({ hello: true });
          }, st === "failed" ? 300 : 4000);
        }
      };
      return conn;
    };

    const startOffer = async () => {
      const conn = create(Math.random().toString(36).slice(2, 10));
      conn.addTransceiver("video", { direction: "sendrecv" });
      conn.addTransceiver("audio", { direction: "sendrecv" });
      attachTracks(conn, localRef.current);
      try {
        await conn.setLocalDescription(await conn.createOffer());
        if (conn === pc && conn.localDescription) out({ sid, description: conn.localDescription.toJSON() });
      } catch { /* sẽ thử lại khi bên kia gửi lời chào */ }
    };

    const onSignal = async (raw: unknown) => {
      const s = (raw || {}) as Signal;
      try {
        if (s.hello) {
          // Lời chào được nhắc lại vài giây một lần; lời mời vừa gửi còn đang trên đường thì đừng dựng lại từ đầu.
          const fresh = pc && Date.now() - madeAt < 4000 && (pc.connectionState === "new" || pc.connectionState === "connecting");
          if (offerer && !fresh) await startOffer();
          return;
        }
        if (offerer) {
          if (!pc || s.sid !== sid) return;                    // tín hiệu của phiên cũ
          if (s.description?.type === "answer" && pc.signalingState === "have-local-offer") {
            await pc.setRemoteDescription(s.description);
            tuneVideo(pc);
            for (const c of pending.splice(0)) await pc.addIceCandidate(c).catch(() => {});
          } else if (s.candidate) {
            if (pc.remoteDescription) await pc.addIceCandidate(s.candidate).catch(() => {}); else pending.push(s.candidate);
          }
          return;
        }
        // Bên trả lời
        if (s.description?.type === "offer" && s.sid) {
          const conn = create(s.sid);
          await conn.setRemoteDescription(s.description);
          conn.getTransceivers().forEach(t => { t.direction = "sendrecv"; });
          attachTracks(conn, localRef.current);
          await conn.setLocalDescription(await conn.createAnswer());
          tuneVideo(conn);
          if (conn === pc && conn.localDescription) out({ sid, description: conn.localDescription.toJSON() });
          for (const c of pending.splice(0)) await conn.addIceCandidate(c).catch(() => {});
        } else if (s.candidate && s.sid) {
          if (pc && s.sid === sid && pc.remoteDescription) await pc.addIceCandidate(s.candidate).catch(() => {});
          else if (!pc || s.sid !== sid) { /* ứng viên đến trước lời mời: bỏ, bên kia sẽ gửi lại khi kết nối lại */ }
          else pending.push(s.candidate);
        }
      } catch (e) {
        console.warn("Lỗi tín hiệu kết nối video", e);
      }
    };

    const stop = listen(onSignal);
    if (offerer) startOffer();
    else {
      out({ hello: true });
      // Lời chào có thể đến khi bên kia chưa kịp nghe: nhắc lại cho tới khi có lời mời.
      helloTimer = setInterval(() => { if (!pc) out({ hello: true }); }, 3000);
    }

    return () => {
      closed = true;
      stop();
      if (helloTimer) clearInterval(helloTimer);
      if (restartTimer) clearTimeout(restartTimer);
      destroy();
      setRemote(null);
      setState("idle");
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, offerer, listen, JSON.stringify(ice)]);

  return { remote, state };
}

/** Đưa hình và tiếng của mình vào đúng "làn" gửi đi. */
function attachTracks(pc: RTCPeerConnection, local: MediaStream | null) {
  const video = local?.getVideoTracks()[0] || null;
  const audio = local?.getAudioTracks()[0] || null;
  for (const t of pc.getTransceivers()) {
    const kind = t.receiver.track?.kind;
    const want = kind === "video" ? video : kind === "audio" ? audio : undefined;
    if (want !== undefined && t.sender.track !== want) t.sender.replaceTrack(want).catch(() => {});
  }
  tuneVideo(pc);
}

/** Cạnh ngắn của hình gửi đi. Ô hình của người kia trên màn hình nhỏ hơn mức này nên không thấy khác biệt. */
const SEND_SHORT_SIDE = 480;

/**
 * Hình gửi cho người kia chỉ để nhìn nhau tạo dáng (ảnh chụp lấy từ camera của chính mỗi máy, vẫn nét như cũ),
 * nên gửi vừa đủ: hình nhỏ hơn, giới hạn băng thông, và khi mạng yếu thì giảm độ nét chứ không giảm độ mượt.
 * Nhờ vậy điện thoại đỡ nóng, mạng 4G và máy chủ trung gian không bị nghẽn.
 */
function tuneVideo(pc: RTCPeerConnection) {
  for (const t of pc.getTransceivers()) {
    const sender = t.sender, track = sender.track;
    if (!track || track.kind !== "video") continue;
    try {
      const size = track.getSettings();
      const short = Math.min(size.width || 0, size.height || 0);
      const p = sender.getParameters();
      if (!p.encodings?.length) continue;               // chưa thương lượng xong: sẽ gọi lại khi nối được
      const enc = p.encodings[0];
      const scale = short > SEND_SHORT_SIDE ? short / SEND_SHORT_SIDE : 1;
      if (enc.maxBitrate === 700_000 && enc.maxFramerate === 24 && enc.scaleResolutionDownBy === scale && p.degradationPreference === "maintain-framerate") continue;
      enc.maxBitrate = 700_000;
      enc.maxFramerate = 24;
      enc.scaleResolutionDownBy = scale;
      p.degradationPreference = "maintain-framerate";
      sender.setParameters(p).catch(() => {});
    } catch { /* trình duyệt không cho chỉnh: giữ mặc định */ }
  }
}
