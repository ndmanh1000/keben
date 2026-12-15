/* Kiểu dữ liệu và hằng số dùng chung cho máy chủ và trình duyệt. */

export type Slot = 0 | 1;
export type FrameId = 'film' | 'white' | 'pink' | 'xmas'
  | 'noel-do' | 'noel-caro' | 'noel-thu' | 'noel-gau'
  | 'tet-do' | 'xuan-sang' | 'phu-quy' | 'mui' | 'gom-lam' | 'giao-thua';
export type FilterId = 'none' | 'old' | 'bw' | 'warm' | 'cool' | 'pink' | 'vivid' | 'fade';
export type EffectId = 'glow' | 'vignette' | 'grain' | 'leak' | 'sparkle';
export type LayoutId = 'strip' | 'grid';
export type Phase = 'lobby' | 'shooting' | 'done';

export const SHOT_OPTIONS = [3, 4, 6] as const;
export const COUNTDOWN_OPTIONS = [3, 5, 10] as const;

/** `bg` và `ink` là màu chủ đạo, dùng cho ảnh GIF và chỗ cần một màu đại diện. */
export const FRAMES: { id: FrameId; name: string; bg: string; ink: string; gap: string }[] = [
  { id: 'film', name: 'Dải phim', bg: '#141414', ink: '#ffffff', gap: '#141414' },
  { id: 'white', name: 'Trắng cổ điển', bg: '#ffffff', ink: '#141414', gap: '#ffffff' },
  { id: 'pink', name: 'Tim hồng', bg: '#ffb3c8', ink: '#7a1f3d', gap: '#ffb3c8' },
  { id: 'xmas', name: 'Tuyết rơi', bg: '#1f6b4a', ink: '#ffffff', gap: '#1f6b4a' },
  { id: 'noel-do', name: 'Noel đỏ', bg: '#7f1520', ink: '#f3e6d3', gap: '#7f1520' },
  { id: 'noel-caro', name: 'Noel caro', bg: '#7a1520', ink: '#e6bd66', gap: '#7a1520' },
  { id: 'noel-thu', name: 'Thư gửi Santa', bg: '#bdb09b', ink: '#3a2418', gap: '#bdb09b' },
  { id: 'noel-gau', name: 'Gấu Noel', bg: '#ffffff', ink: '#d92b34', gap: '#ffffff' },
  { id: 'tet-do', name: 'Tết đỏ', bg: '#c9302a', ink: '#faf3ea', gap: '#c9302a' },
  { id: 'xuan-sang', name: 'Xuân sang', bg: '#f6d6d5', ink: '#6b2a3c', gap: '#f6d6d5' },
  { id: 'phu-quy', name: 'Phú Quý', bg: '#125c5b', ink: '#f2b631', gap: '#125c5b' },
  { id: 'mui', name: 'Mùi Mùi', bg: '#f46c5e', ink: '#ffffff', gap: '#f46c5e' },
  { id: 'gom-lam', name: 'Gốm lam', bg: '#2050a4', ink: '#ffffff', gap: '#2050a4' },
  { id: 'giao-thua', name: 'Giao thừa', bg: '#1d1f4b', ink: '#ffc94a', gap: '#1d1f4b' },
];

export const FILTERS: { id: FilterId; name: string }[] = [
  { id: 'none', name: 'Gốc' },
  { id: 'old', name: 'Phim cũ' },
  { id: 'bw', name: 'Trắng đen' },
  { id: 'warm', name: 'Ấm áp' },
  { id: 'cool', name: 'Mát lạnh' },
  { id: 'pink', name: 'Hồng mơ' },
  { id: 'vivid', name: 'Rực rỡ' },
  { id: 'fade', name: 'Nhạt màu' },
];

/** Hiệu ứng phủ lên từng tấm ảnh; bật nhiều cái cùng lúc được. */
export const EFFECTS: { id: EffectId; name: string }[] = [
  { id: 'glow', name: 'Mờ ảo' },
  { id: 'vignette', name: 'Tối góc' },
  { id: 'grain', name: 'Hạt phim' },
  { id: 'leak', name: 'Vệt nắng' },
  { id: 'sparkle', name: 'Lấp lánh' },
];

/** Một nhãn dán trên dải ảnh. Vị trí và cỡ tính theo tỉ lệ nên giống nhau ở mọi cỡ ảnh xuất ra. */
export interface Sticker {
  id: string;
  k: string;   // mã hình trong bộ nhãn dán
  x: number;   // tâm, 0..1 theo bề ngang dải ảnh
  y: number;   // tâm, 0..1 theo chiều cao dải ảnh
  s: number;   // bề ngang nhãn so với bề ngang dải ảnh
  r: number;   // góc xoay (độ)
}
export const MAX_STICKERS = 30;

export const LAYOUTS: { id: LayoutId; name: string }[] = [
  { id: 'strip', name: 'Dải dọc' },
  { id: 'grid', name: 'Lưới 2×2' },
];

export const POSE_HINTS = [
  'cùng cười thật tươi',
  'cùng nhìn về một phía',
  'ghép nửa trái tim bằng tay',
  'chạm tay vào mép khung',
  'làm mặt xấu nhất có thể',
  'giơ hai ngón tay chào nhau',
  'nháy mắt một cái',
  'chống cằm nhìn nhau',
  'giả vờ thì thầm với người ấy',
  'tạo dáng y hệt nhau',
];

/** Thời gian (ms) giữa hai kiểu: đèn nháy và xem lại ảnh vừa chụp. */
export const SHOT_GAP_MS = 1600;
/** Thời gian chuẩn bị trước khi bắt đầu đếm kiểu đầu tiên. */
export const LEAD_MS = 3000;
/** Cạnh ảnh chụp của mỗi người (ảnh vuông). */
export const SHOT_SIZE = 720;
export const MAX_SHOT_BYTES = 1_500_000;

export interface PublicMember {
  slot: Slot;
  name: string;
  place: string;
  online: boolean;
  ready: boolean;   // camera đang bật
  beauty: boolean;
  mic: boolean;      // micro đang mở
}

export interface Session {
  id: string;
  startAt: number;        // giờ máy chủ (ms)
  shots: number;
  countdown: number;
  up: [boolean[], boolean[]];  // ảnh của từng người đã lên máy chủ chưa
  solo?: Slot;            // có giá trị khi chỉ một người chụp: chỗ của người đó
}

export interface ResultStyle {
  filter: FilterId;
  layout: LayoutId;
  caption: string | null;  // null = tự ghép từ nơi ở của hai người
  effects: EffectId[];
  stickers: Sticker[];
}

export interface RoomState {
  code: string;
  shareId: string;
  phase: Phase;
  frame: FrameId;
  shots: number;
  countdown: number;
  swapped: boolean;
  members: PublicMember[];
  session: Session | null;
  style: ResultStyle;
  expiresAt: number;
  now: number;
}

/** Dữ liệu trang xem dải ảnh qua link chia sẻ. */
export interface ShareData {
  shareId: string;
  frame: FrameId;
  swapped: boolean;
  style: ResultStyle;
  session: Pick<Session, 'id' | 'shots' | 'up' | 'startAt' | 'solo'>;
  members: { slot: Slot; name: string; place: string }[];
  expiresAt: number;
}

/** Thời điểm (giờ máy chủ) chụp kiểu thứ k, k tính từ 0. */
export const shotTime = (s: Pick<Session, 'startAt' | 'countdown'>, k: number) =>
  s.startAt + (k + 1) * s.countdown * 1000 + k * SHOT_GAP_MS;

export const sessionEnd = (s: Pick<Session, 'startAt' | 'countdown' | 'shots'>) => shotTime(s, s.shots - 1) + 900;

export const photoUrl = (shareId: string, sessionId: string, slot: Slot, i: number) =>
  `/api/photo/${shareId}/${sessionId}-${slot}-${i}`;

export function defaultCaption(members: { slot: Slot; name: string; place: string }[], swapped: boolean): string {
  const ordered = [...members].sort((a, b) => a.slot - b.slot);
  if (ordered.length === 1) return ordered[0].place && ordered[0].name ? `${ordered[0].name} · ${ordered[0].place}` : ordered[0].place || ordered[0].name;
  if (swapped) ordered.reverse();
  const labels = ordered.map(m => m.place || m.name).filter(Boolean);
  return labels.join(' ♡ ');
}

export const formatCode = (code: string) => `KB-${code}`;

/** Chấp nhận "kb-7q2m", "KB7Q2M", "7q2m" hoặc cả đường link có /r/7q2m. */
export function parseCode(input: string): string | null {
  let s = input.trim();
  const m = s.match(/\/r\/([A-Za-z0-9-]+)/);
  if (m) s = m[1];
  s = s.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (s.length === 6 && s.startsWith('KB')) s = s.slice(2);
  return /^[A-Z0-9]{4}$/.test(s) ? s : null;
}
