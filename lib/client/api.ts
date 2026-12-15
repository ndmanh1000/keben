/* Gọi API và lưu thông tin cần giữ lại khi tải lại trang. */
import { NO_BEAUTY, type Beauty } from './beauty';

export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

export async function post<T = unknown>(path: string, body: unknown, token?: string | null): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(token ? { 'x-kb-token': token } : {}) },
      body: JSON.stringify(body ?? {}),
    });
  } catch {
    throw new ApiError(0, 'Không kết nối được tới máy chủ. Kiểm tra mạng rồi thử lại.');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, (data as { error?: string }).error || 'Có lỗi xảy ra, vui lòng thử lại');
  return data as T;
}

export const errorText = (e: unknown) => (e instanceof Error ? e.message : 'Có lỗi xảy ra, vui lòng thử lại');

/* ── Ghi nhớ trên máy ── */

export interface Me { name: string; place: string; }

const read = <T,>(key: string, fallback: T): T => {
  try { const raw = localStorage.getItem(key); return raw ? (JSON.parse(raw) as T) : fallback; } catch { return fallback; }
};
const write = (key: string, value: unknown) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* bộ nhớ đầy hoặc bị chặn */ } };

export const loadMe = (): Me => read<Me>('kb:me', { name: '', place: '' });
export const saveMe = (me: Me) => write('kb:me', me);

export interface Prefs { mic: boolean; cam: boolean; look: Beauty; }
export const DEFAULT_PREFS: Prefs = { mic: true, cam: true, look: NO_BEAUTY };
export const loadPrefs = (): Prefs => {
  const saved = read<Partial<Prefs>>('kb:prefs', {});
  const pct = (v: unknown) => (typeof v === 'number' && v >= 0 && v <= 100 ? Math.round(v) : 0);
  const look = (saved.look || {}) as Partial<Beauty>;
  return {
    mic: saved.mic !== false, cam: saved.cam !== false,
    look: { slim: pct(look.slim), bright: pct(look.bright), smooth: pct(look.smooth), makeup: pct(look.makeup) },
  };
};
export const savePrefs = (p: Prefs) => write('kb:prefs', p);

/** Token chứng minh mình là thành viên của phòng; nhờ nó tải lại trang vẫn giữ đúng chỗ. */
export const loadToken = (code: string): string | null => read<string | null>(`kb:room:${code}`, null);
export const saveToken = (code: string, token: string) => write(`kb:room:${code}`, token);
export const clearToken = (code: string) => { try { localStorage.removeItem(`kb:room:${code}`); } catch { /* bỏ qua */ } };

/* ── Kênh sự kiện từ máy chủ ── */

type Handler = (event: string, data: unknown) => void;

/**
 * Đọc luồng sự kiện bằng fetch để gửi được token trong header (EventSource không làm được).
 * Tự nối lại khi rớt mạng. Trả về hàm đóng kênh.
 */
export function openEvents(code: string, token: string, onEvent: Handler, onStatus: (online: boolean) => void): () => void {
  let stopped = false;
  let controller: AbortController | null = null;
  let retry = 0;

  const run = async () => {
    while (!stopped) {
      controller = new AbortController();
      try {
        const res = await fetch(`/api/rooms/${code}/events`, { headers: { 'x-kb-token': token }, signal: controller.signal, cache: 'no-store' });
        if (res.status === 401 || res.status === 404) { onEvent(res.status === 401 ? 'removed' : 'closed', {}); return; }
        if (!res.ok || !res.body) throw new Error('events');
        onStatus(true);
        retry = 0;
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        for (;;) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          let cut: number;
          while ((cut = buffer.indexOf('\n\n')) >= 0) {
            const chunk = buffer.slice(0, cut);
            buffer = buffer.slice(cut + 2);
            let event = 'message';
            let data = '';
            for (const line of chunk.split('\n')) {
              if (line.startsWith('event:')) event = line.slice(6).trim();
              else if (line.startsWith('data:')) data += line.slice(5).trim();
            }
            if (!data) continue;
            try { onEvent(event, JSON.parse(data)); } catch { /* bỏ qua gói hỏng */ }
            if (event === 'removed' || event === 'closed') { stopped = true; return; }
          }
        }
      } catch {
        /* rớt kết nối: thử lại bên dưới */
      }
      if (stopped) return;
      onStatus(false);
      retry = Math.min(retry + 1, 6);
      await new Promise(r => setTimeout(r, 400 * retry));
    }
  };
  run();

  return () => { stopped = true; controller?.abort(); };
}
