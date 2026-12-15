import fs from 'fs';
import os from 'os';
import path from 'path';
import { randomBytes, randomInt, createHash, timingSafeEqual } from 'crypto';
import {
  Slot, FrameId, FilterId, LayoutId, Phase, Session, ResultStyle, RoomState, ShareData, Sticker,
  FRAMES, FILTERS, EFFECTS, LAYOUTS, MAX_STICKERS, SHOT_OPTIONS, COUNTDOWN_OPTIONS, LEAD_MS, MAX_SHOT_BYTES, shotTime, sessionEnd,
} from '../shared';

/* ── Lưu trữ ──
 * Mỗi phòng là một thư mục data/rooms/<mã>/ gồm room.json và các ảnh đã chụp.
 * Trạng thái kết nối (ai đang mở trang) chỉ nằm trong bộ nhớ.
 */

// Trên Vercel / Netlify / Lambda thư mục chứa mã nguồn chỉ đọc được, chỉ thư mục tạm là ghi được.
const SERVERLESS = !!(process.env.VERCEL || process.env.NETLIFY || process.env.AWS_LAMBDA_FUNCTION_NAME);
const DATA_DIR = process.env.DATA_DIR || (SERVERLESS ? path.join(os.tmpdir(), 'ke-ben') : path.join(process.cwd(), 'data'));
/** Ảnh không ghi được xuống đĩa thì giữ tạm trong bộ nhớ, để một ổ đĩa hỏng hay chỉ-đọc không làm mất ảnh vừa chụp. */
const memoryPhotos = (): Map<string, Buffer> => ((globalThis as { __keBenPhotos?: Map<string, Buffer> }).__keBenPhotos ||= new Map());
const MISSING_PHOTO = 'Không tìm thấy ảnh';
function keepPhoto(key: string, data: Buffer) {
  const m = memoryPhotos();
  m.set(key, data);
  while (m.size > 240) m.delete(m.keys().next().value as string);      // máy sống lâu không giữ ảnh mãi
}
const dropMemoryPhotos = (code: string) => { const m = memoryPhotos(); for (const k of [...m.keys()]) if (k.startsWith(code + '/')) m.delete(k); };
const ROOMS_DIR = path.join(DATA_DIR, 'rooms');

const PHOTO_TTL_MS = 24 * 60 * 60 * 1000;   // ảnh tự xóa sau 24 giờ
const IDLE_TTL_MS = 6 * 60 * 60 * 1000;     // phòng chưa chụp gì tự xóa sau 6 giờ không ai vào
const OFFLINE_GRACE_MS = 4000;              // chờ một chút khi người dùng tải lại trang
const MAX_ROOMS = 2000;
const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

interface Member {
  slot: Slot;
  tokenHash: string;
  name: string;
  place: string;
  ready: boolean;
  beauty: boolean;
  mic?: boolean;
}

interface Room {
  code: string;
  shareId: string;
  createdAt: number;
  touchedAt: number;
  lastShotAt: number | null;
  phase: Phase;
  frame: FrameId;
  shots: number;
  countdown: number;
  swapped: boolean;
  members: Member[];
  session: Session | null;
  style: ResultStyle;
}

type Send = (event: string, data: unknown) => void;
interface Live {
  streams: [Set<Send>, Set<Send>];
  offlineTimers: [ReturnType<typeof setTimeout> | null, ReturnType<typeof setTimeout> | null];
}

interface Store {
  rooms: Map<string, Room>;
  live: Map<string, Live>;
  byShare: Map<string, string>;
  buckets: Map<string, { count: number; resetAt: number }>;
  loaded: boolean;
  sweeper: ReturnType<typeof setInterval> | null;
}

declare global {
  // eslint-disable-next-line no-var
  var __keBen: Store | undefined;
}

export class HttpError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

function store(): Store {
  if (!globalThis.__keBen) {
    globalThis.__keBen = { rooms: new Map(), live: new Map(), byShare: new Map(), buckets: new Map(), loaded: false, sweeper: null };
  }
  const s = globalThis.__keBen;
  if (!s.loaded) {
    s.loaded = true;
    if (!SHARED) loadFromDisk(s);
    s.sweeper = setInterval(sweep, 5 * 60 * 1000);
    s.sweeper.unref?.();
  }
  return s;
}

const roomDir = (code: string) => path.join(ROOMS_DIR, code);

/* ── Kho chung (Redis qua REST, ví dụ Upstash) ──
 * Trên Vercel / Netlify mỗi yêu cầu có thể rơi vào một máy khác nhau, nên phòng không thể chỉ nằm trong bộ nhớ một máy.
 * Có khoá Redis thì phòng, ảnh, trạng thái "đang mở trang" và các sự kiện gửi cho nhau đều đi qua kho chung;
 * không có thì mọi thứ chạy trong một máy như trước.
 */
const REDIS_URL = (process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL || '').replace(/\/+$/, '');
const REDIS_TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN || '';
export const SHARED = !!(REDIS_URL && REDIS_TOKEN);

type Cmd = (string | number)[];
async function redis(cmds: Cmd[]): Promise<unknown[]> {
  const res = await fetch(`${REDIS_URL}/pipeline`, {
    method: 'POST', cache: 'no-store',
    headers: { Authorization: `Bearer ${REDIS_TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(cmds),
  });
  if (!res.ok) throw new Error(`Kho chung trả về ${res.status}`);
  const out = (await res.json()) as { result?: unknown; error?: string }[];
  return out.map(o => { if (o.error) throw new Error(o.error); return o.result; });
}

const K = {
  room: (code: string) => `kb:room:${code}`,
  rev: (code: string) => `kb:rev:${code}`,
  lock: (code: string) => `kb:lock:${code}`,
  on: (code: string, slot: number) => `kb:on:${code}:${slot}`,
  ev: (code: string, slot: number) => `kb:ev:${code}:${slot}`,
  share: (id: string) => `kb:share:${id}`,
  photo: (code: string, name: string) => `kb:photo:${code}:${name}`,
};

/** Việc đang chờ ghi lên kho chung của lượt xử lý hiện tại. Mỗi máy chỉ chạy một lượt một lúc (xem `serial`). */
const pending = { dirty: new Set<string>(), gone: new Set<string>(), out: [] as Cmd[] };
const remoteOnline = new Map<string, [boolean, boolean]>();
const pulledAt = new Map<string, number>();

let chain: Promise<unknown> = Promise.resolve();
function serial<T>(fn: () => Promise<T>): Promise<T> {
  const run = chain.then(fn, fn);
  chain = run.catch(() => {});
  return run;
}

const ttlOf = (room: Room) => Math.max(60, Math.ceil((expiresAt(room) - Date.now()) / 1000));

function forgetLocal(code: string) {
  const s = store();
  const old = s.rooms.get(code);
  if (old) s.byShare.delete(old.shareId);
  s.rooms.delete(code);
  remoteOnline.delete(code);
}

/** Lấy bản mới nhất của phòng từ kho chung về máy này. */
async function pull(code: string) {
  if (!/^[A-Z0-9]{4}$/.test(code)) return;
  const [json, on0, on1] = await redis([['GET', K.room(code)], ['EXISTS', K.on(code, 0)], ['EXISTS', K.on(code, 1)]]);
  pulledAt.set(code, Date.now());
  if (typeof json !== 'string' && !(json && typeof json === 'object')) { forgetLocal(code); return; }
  const room = (typeof json === 'string' ? JSON.parse(json) : json) as Room;
  const s = store();
  s.rooms.set(code, room);
  s.byShare.set(room.shareId, code);
  remoteOnline.set(code, [!!on0, !!on1]);
}

async function flush() {
  const s = store();
  const cmds: Cmd[] = [];
  for (const code of pending.gone) cmds.push(['DEL', K.room(code)], ['INCR', K.rev(code)], ['EXPIRE', K.rev(code), 600]);
  for (const code of pending.dirty) {
    const room = s.rooms.get(code);
    if (!room || pending.gone.has(code)) continue;
    const ttl = ttlOf(room);
    cmds.push(['SET', K.room(code), JSON.stringify(room), 'EX', ttl], ['SET', K.share(room.shareId), code, 'EX', ttl], ['INCR', K.rev(code)], ['EXPIRE', K.rev(code), ttl]);
  }
  cmds.push(...pending.out);
  pending.dirty.clear(); pending.gone.clear(); pending.out = [];
  if (cmds.length) await redis(cmds);
}

const wait = (ms: number) => new Promise(r => setTimeout(r, ms));

/**
 * Chạy một việc trên phòng. Có kho chung thì: lấy bản mới nhất về, chạy, rồi ghi thay đổi lên.
 * - 'write': giữ khoá của phòng trong lúc chạy để hai máy không ghi đè lên nhau (vào phòng, bắt đầu chụp, gửi ảnh…).
 * - 'read': luôn lấy bản mới nhất, không khoá.
 * - 'light': việc lặt vặt gửi liên tục (tín hiệu video, hình dự phòng, tim): dùng lại bản vừa lấy trong vài giây.
 */
export async function withRoom<T>(code: string, fn: () => T, mode: 'write' | 'read' | 'light' = 'write'): Promise<T> {
  if (!SHARED) return fn();
  return serial(async () => {
    let locked = false;
    if (mode === 'write') {
      for (let i = 0; i < 40 && !locked; i++) {
        locked = (await redis([['SET', K.lock(code), '1', 'NX', 'PX', 4000]]))[0] === 'OK';
        if (!locked) await wait(75);
      }
    }
    try {
      if (mode !== 'light' || Date.now() - (pulledAt.get(code) || 0) > 3000) await pull(code);
      pending.dirty.clear(); pending.gone.clear(); pending.out = [];
      let out: T;
      try { out = fn(); } catch (e) {
        // Bản đang giữ có thể cũ vài giây (người kia vừa vào phòng ở máy khác): lấy bản mới rồi thử lại một lần.
        if (mode !== 'light' || !(e instanceof HttpError) || (e.status !== 401 && e.status !== 404)) throw e;
        await pull(code);
        pending.dirty.clear(); pending.gone.clear(); pending.out = [];
        out = fn();
      }
      await flush();
      return out;
    } finally {
      pending.dirty.clear(); pending.gone.clear(); pending.out = [];
      if (locked) await redis([['DEL', K.lock(code)]]).catch(() => {});
    }
  });
}

/** Tạo phòng khi có kho chung: mã phòng phải chưa có ở bất kỳ máy nào. */
export async function createRoomAnywhere(profile: Profile) {
  if (!SHARED) return createRoom(profile);
  return serial(async () => {
    for (let tries = 0; tries < 6; tries++) {
      pending.dirty.clear(); pending.gone.clear(); pending.out = [];
      const out = createRoom(profile);
      const room = store().rooms.get(out.code)!;
      const ttl = ttlOf(room);
      const [ok] = await redis([['SET', K.room(room.code), JSON.stringify(room), 'EX', ttl, 'NX']]);
      pending.dirty.clear();
      if (ok === 'OK') {
        await redis([['SET', K.share(room.shareId), room.code, 'EX', ttl], ['INCR', K.rev(room.code)], ['EXPIRE', K.rev(room.code), ttl]]);
        pulledAt.set(room.code, Date.now());
        return out;
      }
      forgetLocal(out.code);        // mã này máy khác đã dùng: thử mã khác
    }
    throw new HttpError(503, 'Hệ thống đang quá tải, vui lòng thử lại sau');
  });
}

/** Tìm mã phòng theo mã chia sẻ, kể cả khi máy này chưa từng thấy phòng đó. */
async function codeOfShare(shareId: string): Promise<string> {
  if (!SHARED || !/^[A-Za-z0-9_-]{16}$/.test(shareId)) return '';
  const [code] = await redis([['GET', K.share(shareId)]]);
  return typeof code === 'string' ? code : '';
}

export async function shareDataAnywhere(shareId: string): Promise<ShareData> {
  if (!SHARED) return shareData(shareId);
  return withRoom(await codeOfShare(shareId), () => shareData(shareId), 'read');
}

export async function readPhotoAnywhere(shareId: string, name: string): Promise<Buffer> {
  if (!SHARED) return readPhoto(shareId, name);
  const code = await codeOfShare(shareId);
  const local = await withRoom(code, () => { try { return readPhoto(shareId, name); } catch (e) { if (e instanceof HttpError && e.message === MISSING_PHOTO && store().byShare.get(shareId) === code && PHOTO_NAME.test(name)) return null; throw e; } }, 'light');
  if (local) return local;
  const room = store().rooms.get(code);
  if (!room?.session || name.slice(0, 8) !== room.session.id) throw new HttpError(404, MISSING_PHOTO);
  const [data] = await redis([['GET', K.photo(code, `${name}.jpg`)]]);
  if (typeof data !== 'string') throw new HttpError(404, MISSING_PHOTO);
  const buf = Buffer.from(data, 'base64');
  keepPhoto(`${code}/${name}.jpg`, buf);
  return buf;
}

/**
 * Kênh sự kiện khi có kho chung: mỗi giây hỏi kho xem phòng có gì mới và có gì gửi riêng cho mình không.
 * Trả về hàm dừng.
 */
export function watch(code: string, slot: Slot, send: Send): () => void {
  let stopped = false, lastRev = '', lastState = '', beatAt = 0, checkedAt = 0, first = true, frameAt = 0;
  const tick = async () => {
    if (stopped) return;
    try {
      const now = Date.now();
      const cmds: Cmd[] = [['GET', K.rev(code)], ['LPOP', K.ev(code, slot), 30]];
      if (now - beatAt > 5000) { cmds.push(['SET', K.on(code, slot), '1', 'EX', 14]); beatAt = now; }
      if (first) cmds.push(['INCR', K.rev(code)], ['EXPIRE', K.rev(code), 6 * 3600]);   // báo cho người kia biết mình vừa vào
      const [rev, events] = await redis(cmds);
      const revNow = first ? '' : String(rev ?? '');
      first = false;
      const list = Array.isArray(events) ? events : [];
      // Hình dự phòng dồn lại trong lúc chờ thì chỉ khung mới nhất còn ý nghĩa.
      let lastFrame = -1;
      const parsed = list.map((raw, i) => {
        try { const ev = (typeof raw === 'string' ? JSON.parse(raw) : raw) as { e: string; d: unknown }; if (ev.e === 'frame') lastFrame = i; return ev; } catch { return null; }
      });
      if (lastFrame >= 0) frameAt = now;
      for (const [i, ev] of parsed.entries()) {
        try {
          if (!ev || (ev.e === 'frame' && i !== lastFrame)) continue;
          send(ev.e, ev.d);
          if (ev.e === 'removed') { stopped = true; return; }
        } catch { /* gói hỏng */ }
      }
      // Phòng đổi thì gửi trạng thái mới; vài giây cũng xem lại một lần để biết người kia còn mở trang không.
      if (revNow !== lastRev || now - checkedAt > 5000) {
        checkedAt = now;
        const view = await withRoom(code, () => {
          const room = store().rooms.get(code);
          if (!room || expiresAt(room) < Date.now()) return 'closed' as const;
          if (!room.members.some(m => m.slot === slot)) return 'removed' as const;
          return publicState(room);
        }, 'read');
        if (stopped) return;
        if (view === 'closed' || view === 'removed') { stopped = true; send(view, {}); return; }
        const key = JSON.stringify({ ...view, now: 0 });
        if (key !== lastState) { lastState = key; send('state', view); }
        lastRev = revNow || String((await redis([['GET', K.rev(code)]]))[0] ?? '');
      }
    } catch (e) {
      console.error('[rooms] Không đọc được kho chung', code, e);
    }
    // Đang chuyển hình dự phòng thì hỏi kho dày hơn để hình bớt giật; bình thường mỗi giây một lần.
    if (!stopped) setTimeout(tick, Date.now() - frameAt < 3000 ? 300 : 1000);
  };
  tick();
  return () => { stopped = true; };
}
const sha = (s: string) => createHash('sha256').update(s).digest('hex');

function loadFromDisk(s: Store) {
  let dirs: string[] = [];
  try { dirs = fs.readdirSync(ROOMS_DIR); } catch { return; }
  for (const code of dirs) {
    try {
      const room = JSON.parse(fs.readFileSync(path.join(roomDir(code), 'room.json'), 'utf8')) as Room;
      if (room.code !== code) continue;
      room.members.forEach(m => { m.ready = false; });
      room.style.effects ||= [];       // phòng tạo từ bản cũ chưa có hai mục này
      room.style.stickers ||= [];
      s.rooms.set(code, room);
      s.byShare.set(room.shareId, code);
    } catch { /* thư mục hỏng sẽ được dọn ở lần quét sau */ }
  }
  sweep();
}

function persist(room: Room) {
  if (SHARED) { pending.dirty.add(room.code); return; }
  try {
    fs.mkdirSync(roomDir(room.code), { recursive: true });
    const tmp = path.join(roomDir(room.code), 'room.json.tmp');
    fs.writeFileSync(tmp, JSON.stringify(room));
    fs.renameSync(tmp, path.join(roomDir(room.code), 'room.json'));
  } catch (e) {
    console.error('[rooms] Không ghi được dữ liệu phòng', room.code, e);
  }
}

const expiresAt = (room: Room) => (room.lastShotAt ? room.lastShotAt + PHOTO_TTL_MS : room.touchedAt + IDLE_TTL_MS);

function destroy(room: Room) {
  const s = store();
  const live = s.live.get(room.code);
  if (live) {
    live.streams.forEach(set => set.forEach(send => { try { send('closed', {}); } catch { /* đã ngắt */ } }));
    live.offlineTimers.forEach(t => t && clearTimeout(t));
    s.live.delete(room.code);
  }
  s.rooms.delete(room.code);
  s.byShare.delete(room.shareId);
  dropMemoryPhotos(room.code);
  if (SHARED) { pending.gone.add(room.code); remoteOnline.delete(room.code); return; }
  try { fs.rmSync(roomDir(room.code), { recursive: true, force: true }); } catch { /* sẽ thử lại lần sau */ }
}

function sweep() {
  const s = globalThis.__keBen;
  if (!s) return;
  const now = Date.now();
  for (const room of [...s.rooms.values()]) if (expiresAt(room) < now) { if (SHARED) forgetLocal(room.code); else destroy(room); }   // kho chung tự hết hạn
  for (const [key, b] of s.buckets) if (b.resetAt < now) s.buckets.delete(key);
  if (SHARED) return;
  // Thư mục không còn phòng tương ứng (ví dụ ghi dở khi mất điện).
  try {
    for (const code of fs.readdirSync(ROOMS_DIR)) if (!s.rooms.has(code)) fs.rmSync(roomDir(code), { recursive: true, force: true });
  } catch { /* chưa có thư mục dữ liệu */ }
}

/* ── Giới hạn tần suất ── */

/** Trả về false nếu đã vượt quá `max` lần trong `windowMs`. */
export function allow(key: string, max: number, windowMs: number): boolean {
  const s = store();
  const now = Date.now();
  let b = s.buckets.get(key);
  if (!b || b.resetAt < now) { b = { count: 0, resetAt: now + windowMs }; s.buckets.set(key, b); }
  b.count++;
  return b.count <= max;
}

/* ── Phòng và thành viên ── */

export interface Profile { name: string; place: string; }

export function cleanProfile(input: unknown): Profile {
  const o = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>;
  const clean = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f<>]/g, '').trim().slice(0, max) : '');
  return { name: clean(o.name, 24), place: clean(o.place, 24) };
}

function newCode(s: Store): string {
  for (let tries = 0; tries < 200; tries++) {
    const code = Array.from({ length: 4 }, () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]).join('');
    if (!s.rooms.has(code)) return code;
  }
  throw new HttpError(503, 'Hệ thống đang quá tải, vui lòng thử lại sau');
}

function addMember(room: Room, profile: Profile): { token: string; member: Member } {
  const slot = ([0, 1] as Slot[]).find(x => !room.members.some(m => m.slot === x));
  if (slot === undefined) throw new HttpError(409, 'Phòng này đã đủ hai người');
  const token = randomBytes(24).toString('base64url');
  const member: Member = { slot, tokenHash: sha(token), name: profile.name, place: profile.place, ready: false, beauty: false, mic: false };
  room.members.push(member);
  room.members.sort((a, b) => a.slot - b.slot);
  return { token, member };
}

export function createRoom(profile: Profile) {
  const s = store();
  if (!allow('create', 60, 60_000)) throw new HttpError(429, 'Đang có quá nhiều phòng được tạo, vui lòng thử lại sau một phút');
  if (s.rooms.size >= MAX_ROOMS) throw new HttpError(503, 'Hệ thống đang quá tải, vui lòng thử lại sau');
  const now = Date.now();
  const room: Room = {
    code: newCode(s), shareId: randomBytes(12).toString('base64url'),
    createdAt: now, touchedAt: now, lastShotAt: null,
    phase: 'lobby', frame: 'film', shots: 4, countdown: 3, swapped: false,
    members: [], session: null, style: { filter: 'none', layout: 'strip', caption: null, effects: [], stickers: [] },
  };
  const { token, member } = addMember(room, profile);
  s.rooms.set(room.code, room);
  s.byShare.set(room.shareId, room.code);
  persist(room);
  return { code: room.code, token, slot: member.slot };
}

function findRoom(code: string): Room {
  const room = /^[A-Z0-9]{4}$/.test(code) ? store().rooms.get(code) : undefined;
  if (!room || expiresAt(room) < Date.now()) throw new HttpError(404, 'Không tìm thấy phòng này. Mã có thể đã hết hạn.');
  return room;
}

function memberByToken(room: Room, token: string | null | undefined): Member | undefined {
  if (!token || token.length > 100) return undefined;
  const hash = Buffer.from(sha(token));
  return room.members.find(m => timingSafeEqual(Buffer.from(m.tokenHash), hash));
}

/** Vào phòng: người cũ quay lại bằng token của mình, người mới chiếm chỗ còn trống. */
export function joinRoom(code: string, token: string | null, profile: Profile) {
  // Dò mã phòng bị chặn chung cho cả hệ thống, vì mã chỉ có 4 ký tự.
  let room: Room;
  try { room = findRoom(code); } catch (e) {
    if (!allow('join-miss', 40, 60_000)) throw new HttpError(429, 'Thử sai quá nhiều lần, vui lòng chờ một phút');
    throw e;
  }
  const existing = memberByToken(room, token);
  if (existing) {
    if (profile.name) existing.name = profile.name;
    if (profile.place) existing.place = profile.place;
    touch(room);
    return { code: room.code, token: token!, slot: existing.slot };
  }
  if (!allow(`join:${code}`, 10, 60_000)) throw new HttpError(429, 'Phòng này đang có quá nhiều lượt vào, vui lòng chờ một phút');
  const { token: fresh, member } = addMember(room, profile);
  touch(room);
  return { code: room.code, token: fresh, slot: member.slot };
}

export function authorize(code: string, token: string | null): { room: Room; member: Member } {
  const room = findRoom(code);
  const member = memberByToken(room, token);
  if (!member) throw new HttpError(401, 'Bạn không còn ở trong phòng này');
  return { room, member };
}

function liveOf(room: Room): Live {
  const s = store();
  let live = s.live.get(room.code);
  if (!live) { live = { streams: [new Set(), new Set()], offlineTimers: [null, null] }; s.live.set(room.code, live); }
  return live;
}

const isOnline = (room: Room, slot: Slot) => (SHARED ? !!remoteOnline.get(room.code)?.[slot] : (store().live.get(room.code)?.streams[slot].size || 0) > 0);
const queueEvent = (code: string, slot: Slot, event: string, data: unknown) => {
  pending.out.push(['RPUSH', K.ev(code, slot), JSON.stringify({ e: event, d: data })], ['LTRIM', K.ev(code, slot), -40, -1], ['EXPIRE', K.ev(code, slot), 30]);
};

/** Phòng tạo từ bản cũ có thể chưa có hiệu ứng và nhãn dán. */
const styleOf = (room: Room): ResultStyle => ({ ...room.style, effects: room.style.effects || [], stickers: room.style.stickers || [] });

export function publicState(room: Room): RoomState {
  return {
    code: room.code, shareId: room.shareId, phase: room.phase, frame: room.frame, shots: room.shots, countdown: room.countdown,
    swapped: room.swapped, session: room.session, style: styleOf(room), expiresAt: expiresAt(room), now: Date.now(),
    members: room.members.map(m => ({ slot: m.slot, name: m.name, place: m.place, online: isOnline(room, m.slot), ready: m.ready && isOnline(room, m.slot), beauty: m.beauty, mic: m.mic === true && isOnline(room, m.slot) })),
  };
}

function broadcast(room: Room, event = 'state', data?: unknown) {
  if (SHARED) {
    if (event === 'state') pending.dirty.add(room.code);      // các máy khác thấy phòng đổi sẽ tự gửi trạng thái mới
    else ([0, 1] as Slot[]).forEach(slot => queueEvent(room.code, slot, event, data));
    return;
  }
  const live = store().live.get(room.code);
  if (!live) return;
  const payload = event === 'state' ? publicState(room) : data;
  live.streams.forEach(set => set.forEach(send => { try { send(event, payload); } catch { /* đã ngắt */ } }));
}

function sendTo(room: Room, slot: Slot, event: string, data: unknown) {
  if (SHARED) { queueEvent(room.code, slot, event, data); return; }
  store().live.get(room.code)?.streams[slot].forEach(send => { try { send(event, data); } catch { /* đã ngắt */ } });
}

function touch(room: Room) {
  room.touchedAt = Date.now();
  persist(room);
  broadcast(room);
}

/** Mở kênh nhận sự kiện của một thành viên. Trả về hàm hủy. */
export function subscribe(room: Room, member: Member, send: Send): () => void {
  const live = liveOf(room);
  const slot = member.slot;
  const timer = live.offlineTimers[slot];
  if (timer) { clearTimeout(timer); live.offlineTimers[slot] = null; }
  live.streams[slot].add(send);
  broadcast(room);
  return () => {
    live.streams[slot].delete(send);
    if (live.streams[slot].size > 0) return;
    live.offlineTimers[slot] = setTimeout(() => {
      live.offlineTimers[slot] = null;
      if (live.streams[slot].size > 0 || !store().rooms.has(room.code)) return;
      member.ready = false;
      broadcast(room);
    }, OFFLINE_GRACE_MS);
  };
}

/* ── Thao tác trong phòng ── */

const oneOf = <T,>(list: readonly T[], v: unknown): v is T => list.includes(v as T);
const other = (slot: Slot): Slot => (slot === 0 ? 1 : 0);

function cleanSticker(input: unknown): Sticker | null {
  const o = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>;
  if (typeof o.id !== 'string' || !/^[a-z0-9]{1,12}$/.test(o.id) || typeof o.k !== 'string' || !/^[a-z0-9-]{1,24}$/.test(o.k)) return null;
  const num = (v: unknown, min: number, max: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.round(Math.min(max, Math.max(min, v)) * 10000) / 10000 : null);
  const x = num(o.x, 0, 1), y = num(o.y, 0, 1), s = num(o.s, 0.04, 1), r = num(o.r, -180, 180);
  if (x === null || y === null || s === null || r === null) return null;
  return { id: o.id, k: o.k, x, y, s, r };
}

export function act(room: Room, member: Member, body: Record<string, unknown>): unknown {
  const type = body.type;
  switch (type) {
    case 'ping':
      return { now: Date.now() };

    case 'profile': {
      const p = cleanProfile(body);
      member.name = p.name; member.place = p.place;
      touch(room);
      return;
    }
    case 'ready':
      member.ready = body.ready === true;
      if (typeof body.beauty === 'boolean') member.beauty = body.beauty;
      if (typeof body.mic === 'boolean') member.mic = body.mic;
      broadcast(room);
      return;

    case 'settings': {
      if (room.phase === 'shooting') throw new HttpError(409, 'Không đổi được khi đang chụp');
      // Khung đổi được cả sau khi chụp xong; số kiểu và thời gian đếm chỉ đổi trước khi chụp.
      if (oneOf(FRAMES.map(f => f.id), body.frame)) room.frame = body.frame;
      if (room.phase === 'lobby') {
        if (oneOf(SHOT_OPTIONS, body.shots)) room.shots = body.shots;
        if (oneOf(COUNTDOWN_OPTIONS, body.countdown)) room.countdown = body.countdown;
      }
      touch(room);
      return;
    }
    case 'swap':
      room.swapped = !room.swapped;
      touch(room);
      return;

    case 'style': {
      if (oneOf(FILTERS.map(f => f.id), body.filter)) room.style.filter = body.filter as FilterId;
      if (oneOf(LAYOUTS.map(l => l.id), body.layout)) room.style.layout = body.layout as LayoutId;
      if (body.caption === null) room.style.caption = null;
      else if (typeof body.caption === 'string') room.style.caption = body.caption.replace(/[\u0000-\u001f\u007f]/g, '').slice(0, 60);
      if (Array.isArray(body.effects)) room.style.effects = EFFECTS.map(e => e.id).filter(id => (body.effects as unknown[]).includes(id));
      if (Array.isArray(body.stickers)) room.style.stickers = body.stickers.slice(0, MAX_STICKERS).map(cleanSticker).filter((s): s is Sticker => !!s);
      touch(room);
      return;
    }
    case 'start': {
      if (room.phase === 'shooting' && room.session && Date.now() < sessionEnd(room.session)) throw new HttpError(409, 'Đang chụp rồi');
      // Người bấm chụp tự báo camera của mình đang bật: trạng thái "sẵn sàng" trên máy chủ có thể đã bị hạ
      // sau một lần rớt mạng ngắn mà máy người dùng chưa kịp báo lại.
      if (body.ready === true) member.ready = true;
      const both = room.members.length === 2 && room.members.every(m => m.ready && isOnline(room, m.slot));
      const partnerHere = room.members.some(m => m.slot !== member.slot && isOnline(room, m.slot));
      const alone = !both && body.solo === true;
      if (alone && partnerHere) throw new HttpError(409, 'Người kia đang ở trong phòng, hãy chụp cùng nhau');
      if (alone && !member.ready) throw new HttpError(409, 'Hãy bật camera trước khi chụp');
      if (!both && !alone) throw new HttpError(409, 'Cần cả hai người bật camera mới bắt đầu được');
      if (!allow(`start:${room.code}`, 20, 60_000)) throw new HttpError(429, 'Chụp lại quá nhanh, vui lòng chờ một chút');
      removePhotos(room);
      room.style.stickers = [];        // nhãn dán thuộc về lượt ảnh trước
      const flags = () => Array.from({ length: room.shots }, () => false);
      room.session = { id: randomBytes(4).toString('hex'), startAt: Date.now() + LEAD_MS, shots: room.shots, countdown: room.countdown, up: alone ? (member.slot === 0 ? [flags(), []] : [[], flags()]) : [flags(), flags()], ...(alone ? { solo: member.slot } : {}) };
      room.phase = 'shooting';
      room.lastShotAt = null;
      touch(room);
      return;
    }
    case 'view':
      if (!room.session) throw new HttpError(409, 'Chưa có ảnh nào');
      if (Date.now() < sessionEnd(room.session)) throw new HttpError(409, 'Chưa chụp xong');
      room.phase = 'done';
      touch(room);
      return;

    case 'retake':
      if (room.phase === 'shooting' && room.session && Date.now() < sessionEnd(room.session)) throw new HttpError(409, 'Đang chụp dở');
      room.phase = 'lobby';
      touch(room);
      return;

    case 'heart':
      if (allow(`heart:${room.code}:${member.slot}`, 40, 10_000)) broadcast(room, 'heart', { from: member.slot });
      return;

    case 'signal': {
      const data = JSON.stringify(body.data ?? null);
      if (data.length > 30_000) throw new HttpError(413, 'Dữ liệu quá lớn');
      sendTo(room, other(member.slot), 'signal', body.data);
      return;
    }
    case 'frame': {
      // Hình dự phòng khi hai máy không nối trực tiếp được: ảnh nhỏ chuyển tiếp qua máy chủ, không lưu lại.
      if (typeof body.data !== 'string' || body.data.length > 38_000) throw new HttpError(413, 'Dữ liệu quá lớn');
      if (allow(`frame:${room.code}:${member.slot}`, 80, 10_000)) sendTo(room, other(member.slot), 'frame', body.data);
      return;
    }
    case 'kick': {
      if (member.slot !== 0) throw new HttpError(403, 'Chỉ người tạo phòng mới mời người kia ra được');
      if (room.phase === 'shooting') throw new HttpError(409, 'Không thực hiện được khi đang chụp');
      removeMember(room, 1);
      return;
    }
    case 'leave':
      removeMember(room, member.slot);
      return;

    default:
      throw new HttpError(400, 'Yêu cầu không hợp lệ');
  }
}

function removeMember(room: Room, slot: Slot) {
  const live = store().live.get(room.code);
  room.members = room.members.filter(m => m.slot !== slot);
  if (SHARED) { queueEvent(room.code, slot, 'removed', {}); pending.out.push(['DEL', K.on(room.code, slot)]); }
  if (live) {
    live.streams[slot].forEach(send => { try { send('removed', {}); } catch { /* đã ngắt */ } });
    live.streams[slot].clear();
  }
  if (room.phase === 'shooting') room.phase = room.session && room.lastShotAt ? 'done' : 'lobby';
  if (room.members.length === 0 && !room.lastShotAt) { destroy(room); return; }
  touch(room);
}

/* ── Ảnh ── */

const PHOTO_NAME = /^([0-9a-f]{8})-([01])-(\d)$/;

function removePhotos(room: Room) {
  dropMemoryPhotos(room.code);
  try {
    for (const f of fs.readdirSync(roomDir(room.code))) if (f.endsWith('.jpg')) fs.unlinkSync(path.join(roomDir(room.code), f));
  } catch { /* chưa có ảnh */ }
}

export function saveShot(room: Room, member: Member, index: number, data: Buffer) {
  const s = room.session;
  if (!s) throw new HttpError(409, 'Chưa bắt đầu chụp');
  if (!Number.isInteger(index) || index < 0 || index >= s.shots) throw new HttpError(400, 'Số thứ tự ảnh không hợp lệ');
  const now = Date.now();
  if (now < shotTime(s, index) - 3000 || now > sessionEnd(s) + 90_000) throw new HttpError(409, 'Không đúng thời điểm chụp');
  if (s.solo !== undefined && s.solo !== member.slot) throw new HttpError(409, 'Lượt này chỉ một người chụp');
  if (s.up[member.slot][index]) throw new HttpError(409, 'Ảnh này đã được gửi');
  if (data.length < 100 || data.length > MAX_SHOT_BYTES) throw new HttpError(413, 'Ảnh quá lớn');
  if (!(data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff)) throw new HttpError(415, 'Chỉ nhận ảnh JPEG');
  const name = `${s.id}-${member.slot}-${index}.jpg`;
  if (SHARED) {
    keepPhoto(`${room.code}/${name}`, data);
    pending.out.push(['SET', K.photo(room.code, name), data.toString('base64'), 'EX', Math.ceil(PHOTO_TTL_MS / 1000)]);
  } else try {
    fs.mkdirSync(roomDir(room.code), { recursive: true });
    fs.writeFileSync(path.join(roomDir(room.code), name), data);
  } catch (e) {
    console.error('[rooms] Không ghi được ảnh xuống đĩa, giữ trong bộ nhớ', room.code, e);
    keepPhoto(`${room.code}/${name}`, data);
  }
  s.up[member.slot][index] = true;
  room.lastShotAt = now;
  touch(room);
}

function roomByShare(shareId: string): Room {
  const s = store();
  const code = /^[A-Za-z0-9_-]{16}$/.test(shareId) ? s.byShare.get(shareId) : undefined;
  const room = code ? s.rooms.get(code) : undefined;
  if (!room || expiresAt(room) < Date.now()) throw new HttpError(404, 'Dải ảnh này không còn nữa. Ảnh chỉ được lưu 24 giờ.');
  return room;
}

export function readPhoto(shareId: string, name: string): Buffer {
  const room = roomByShare(shareId);
  const m = name.match(PHOTO_NAME);
  if (!m || !room.session || m[1] !== room.session.id) throw new HttpError(404, 'Ảnh này thuộc lượt chụp cũ');
  const kept = memoryPhotos().get(`${room.code}/${name}.jpg`);
  if (kept) return kept;
  try { return fs.readFileSync(path.join(roomDir(room.code), `${name}.jpg`)); }
  catch { throw new HttpError(404, MISSING_PHOTO); }
}

export function shareData(shareId: string): ShareData {
  const room = roomByShare(shareId);
  const s = room.session;
  if (!s || !room.lastShotAt) throw new HttpError(404, 'Phòng này chưa có dải ảnh nào');
  return {
    shareId: room.shareId, frame: room.frame, swapped: room.swapped, style: styleOf(room),
    session: { id: s.id, shots: s.shots, up: s.up, startAt: s.startAt, ...(s.solo !== undefined ? { solo: s.solo } : {}) },
    members: room.members.map(m => ({ slot: m.slot, name: m.name, place: m.place })),
    expiresAt: expiresAt(room),
  };
}
