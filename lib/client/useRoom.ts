"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { RoomState, Slot } from "../shared";
import { ApiError, clearToken, errorText, loadMe, loadToken, openEvents, post, saveToken } from "./api";

export type RoomEvent = "signal" | "heart" | "frame";
export type RoomStatus = "joining" | "ok" | "full" | "missing" | "removed" | "error";

interface Joined { token: string; slot: Slot; ice: RTCIceServer[]; }

export interface RoomApi {
  status: RoomStatus;
  message: string;
  state: RoomState | null;
  slot: Slot;
  ice: RTCIceServer[];
  connected: boolean;
  /** Giờ máy chủ hiện tại (ms), đã bù độ lệch đồng hồ của máy này. */
  serverNow: () => number;
  action: (body: Record<string, unknown>) => Promise<unknown>;
  uploadShot: (index: number, blob: Blob) => Promise<void>;
  /** Đăng ký nhận tín hiệu kết nối video, thả tim và hình dự phòng. */
  listen: (event: RoomEvent, fn: (data: unknown) => void) => () => void;
}

/**
 * Một lượt vào phòng đang chạy cho mỗi mã. Trang có thể gọi vào phòng hai lần liền nhau (React chạy lại
 * hiệu ứng khi phát triển, hoặc người dùng mở lại nhanh); nếu gửi hai yêu cầu thì người mới sẽ chiếm
 * luôn cả chỗ còn lại của chính mình và bị báo "phòng đã đủ hai người".
 */
const joining = new Map<string, Promise<Joined & { code: string }>>();

function joinOnce(code: string): Promise<Joined & { code: string }> {
  let pending = joining.get(code);
  if (!pending) {
    pending = post<Joined & { code: string }>(`/api/rooms/${code}/join`, loadMe(), loadToken(code))
      .then(res => { saveToken(code, res.token); return res; })
      .finally(() => { joining.delete(code); });
    joining.set(code, pending);
  }
  return pending;
}

export function useRoom(code: string): RoomApi {
  const [status, setStatus] = useState<RoomStatus>("joining");
  const [message, setMessage] = useState("");
  const [state, setState] = useState<RoomState | null>(null);
  const [joined, setJoined] = useState<Joined | null>(null);
  const [connected, setConnected] = useState(false);
  const offset = useRef(0);
  const bestRtt = useRef(Infinity);
  const listeners = useRef<Record<string, Set<(data: unknown) => void>>>({ signal: new Set(), heart: new Set(), frame: new Set() });
  const tokenRef = useRef<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    let close = () => {};
    let pingTimer: ReturnType<typeof setInterval> | null = null;

    const syncClock = async (token: string) => {
      const t0 = Date.now();
      try {
        const { now } = await post<{ now: number }>(`/api/rooms/${code}/action`, { type: "ping" }, token);
        const t1 = Date.now();
        const rtt = t1 - t0;
        // Giữ lần đo có độ trễ nhỏ nhất: ước lượng độ lệch chính xác nhất.
        if (rtt <= bestRtt.current + 30) { bestRtt.current = Math.min(bestRtt.current, rtt); offset.current = now - (t0 + t1) / 2; }
      } catch { /* thử lại ở lần sau */ }
    };

    (async () => {
      try {
        const res = await joinOnce(code);
        if (cancelled) return;
        tokenRef.current = res.token;
        setJoined({ token: res.token, slot: res.slot, ice: res.ice });
        setStatus("ok");
        close = openEvents(code, res.token, (event, data) => {
          if (event === "state") {
            const s = data as RoomState;
            if (bestRtt.current === Infinity) offset.current = s.now - Date.now();
            setState(s);
          } else if (event === "removed") {
            clearToken(code);
            setStatus("removed");
          } else if (event === "closed") {
            setStatus("missing");
            setMessage("Phòng này đã đóng.");
          } else {
            listeners.current[event]?.forEach(fn => fn(data));
          }
        }, setConnected);
        for (let i = 0; i < 3; i++) await syncClock(res.token);
        pingTimer = setInterval(() => syncClock(res.token), 20_000);
      } catch (e) {
        if (cancelled) return;
        const st = e instanceof ApiError ? e.status : 0;
        setStatus(st === 409 ? "full" : st === 404 ? "missing" : "error");
        setMessage(errorText(e));
      }
    })();

    return () => { cancelled = true; close(); if (pingTimer) clearInterval(pingTimer); };
  }, [code]);

  const action = useCallback((body: Record<string, unknown>) => {
    if (!tokenRef.current) return Promise.reject(new Error("Chưa vào phòng"));
    return post(`/api/rooms/${code}/action`, body, tokenRef.current);
  }, [code]);

  const uploadShot = useCallback(async (index: number, blob: Blob) => {
    let lastError: unknown = null;
    for (let attempt = 0; attempt < 4; attempt++) {
      try {
        const res = await fetch(`/api/rooms/${code}/shots?i=${index}`, {
          method: "POST", headers: { "Content-Type": "image/jpeg", "x-kb-token": tokenRef.current || "" }, body: blob,
        });
        if (res.ok || res.status === 409) return;          // 409: ảnh này đã lên rồi
        if (res.status >= 400 && res.status < 500) throw new ApiError(res.status, "Không gửi được ảnh");
        lastError = new Error("upload");
      } catch (e) {
        if (e instanceof ApiError) throw e;
        lastError = e;
      }
      await new Promise(r => setTimeout(r, 600 * (attempt + 1)));
    }
    throw lastError;
  }, [code]);

  const listen = useCallback((event: RoomEvent, fn: (data: unknown) => void) => {
    listeners.current[event].add(fn);
    return () => { listeners.current[event].delete(fn); };
  }, []);

  const serverNow = useCallback(() => Date.now() + offset.current, []);

  return { status, message, state, slot: joined?.slot ?? 0, ice: joined?.ice ?? [], connected, serverNow, action, uploadShot, listen };
}
