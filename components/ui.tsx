import HomeLink from "./HomeLink";
import type { CSSProperties, ReactNode } from "react";

const PATHS: Record<string, ReactNode> = {
  cam: <><rect x="2.5" y="6" width="13" height="12" rx="2.5" /><path d="M15.5 10.5 21 7.5v9l-5.500-3" /></>,
  camOff: <><rect x="2.5" y="6" width="13" height="12" rx="2.5" /><path d="M15.5 10.5 21 7.5v9l-5.500-3M3 3l18 18" /></>,
  mic: <><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5.5 11a6.500 6.500 0 0 0 13 0M12 17.500V21M9 21h6" /></>,
  micOff: <><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5.5 11a6.500 6.500 0 0 0 13 0M12 17.500V21M9 21h6M3 3l18 18" /></>,
  star: <path d="m12 3.500 2.600 5.300 5.900.900-4.300 4.100 1 5.800L12 16.900l-5.200 2.700 1-5.800L3.500 9.700l5.900-.900z" />,
  image: <><rect x="3" y="4.500" width="18" height="15" rx="2.500" /><circle cx="8.500" cy="10" r="1.600" /><path d="m4 17 4.500-4.200 3.500 3 3-2.600 5 4.300" /></>,
  clock: <><circle cx="12" cy="12" r="8.500" /><path d="M12 7.500V12l3 2" /></>,
  swap: <path d="M4 8.500h15l-3.500-3.500M20 15.500H5l3.500 3.500" />,
  heart: <path d="M12 20s-7.500-4.600-7.500-10A4.300 4.300 0 0 1 12 7.300 4.300 4.300 0 0 1 19.500 10c0 5.400-7.500 10-7.500 10z" />,
  bulb: <path d="M9 18h6M10 21h4M8.200 14.500A6 6 0 1 1 15.800 14.500c-.700.600-1 1.200-1 2H9.200c0-.800-.300-1.400-1-2z" />,
  download: <path d="M12 4v11m0 0-4.500-4.500M12 15l4.500-4.500M5 20h14" />,
  copy: <><rect x="8.500" y="8.500" width="11" height="11" rx="2.200" /><path d="M5.500 15.500h-1a1.500 1.500 0 0 1-1.500-1.500v-9A1.500 1.500 0 0 1 4.500 3.500h9A1.500 1.500 0 0 1 15 5v1" /></>,
  check: <path d="m5 12.500 4.500 4.500L19 7.500" />,
  x: <path d="M6 6l12 12M18 6 6 18" />,
  edit: <path d="M4 20h4L19 9l-4-4L4 16v4zM13.500 6.500l4 4" />,
  link: <path d="M10 14a4 4 0 0 0 5.700 0l3-3a4 4 0 0 0-5.700-5.700l-1 1M14 10a4 4 0 0 0-5.700 0l-3 3a4 4 0 0 0 5.700 5.700l1-1" />,
  alert: <><circle cx="12" cy="12" r="8.500" /><path d="M12 8v4.500M12 16h.01" /></>,
  arrow: <path d="M5 12h14m0 0-5-5m5 5-5 5" />,
};

export type IconName = keyof typeof PATHS;

export function Icon({ name, size = 22, style }: { name: IconName; size?: number; style?: CSSProperties }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden style={{ flexShrink: 0, ...style }}>
      {PATHS[name]}
    </svg>
  );
}

/* ── Class Tailwind dùng chung ── */

type BtnKind = "ink" | "red" | "outline" | "white" | "ghost";
type BtnSize = "sm" | "md" | "lg" | "xl";

const BTN_KIND: Record<BtnKind, string> = {
  // Nút có "độ dày" như nút bấm thật trên máy chụp ảnh: rê chuột thì nhô lên, nhấn xuống thì lún.
  ink: "bg-ink text-white border-ink shadow-[0_3px_0_var(--color-azure)] not-disabled:hover:-translate-y-px not-disabled:hover:shadow-[0_4px_0_var(--color-azure)] not-disabled:active:shadow-[0_1px_0_var(--color-azure)]",
  red: "bg-lime text-ink border-ink shadow-[0_3px_0_var(--color-ink)] not-disabled:hover:-translate-y-px not-disabled:hover:shadow-[0_4px_0_var(--color-ink),0_16px_30px_-12px_rgba(21,88,201,0.55)] not-disabled:active:shadow-[0_1px_0_var(--color-ink)]",
  outline: "bg-transparent text-ink border-ink not-disabled:hover:bg-ink not-disabled:hover:text-white",
  white: "bg-white text-ink border-transparent",
  ghost: "bg-transparent text-ink border-transparent not-disabled:hover:bg-paper",
};
const BTN_SIZE: Record<BtnSize, string> = {
  sm: "px-3 py-[7px] text-[0.86rem] font-semibold leading-tight pointer-coarse:min-h-[38px]",
  md: "px-[18px] py-[11px] text-[0.97rem] font-semibold leading-tight",
  lg: "px-[22px] py-[14px] text-base font-semibold leading-tight",
  // Nút chụp: chữ lớn, có vệt sáng lướt qua khi bấm được.
  xl: "relative overflow-hidden w-full px-5 py-[14px] font-display font-bold tracking-[0.005em] text-[1.3rem] leading-[1.35] after:absolute after:inset-y-0 after:left-[-40%] after:w-[30%] after:bg-[linear-gradient(100deg,transparent,rgba(255,255,255,0.7),transparent)] after:content-[''] not-disabled:after:animate-[shine_2.8s_ease-in-out_infinite] disabled:after:hidden",
};

/** Class cho nút bấm. Các tên `btn`, `btn-*` chỉ để nhận diện, không mang kiểu dáng. */
export function btn(kind: BtnKind, size: BtnSize = "md", extra = ""): string {
  return `btn btn-${kind} btn-${size} inline-flex items-center justify-center gap-[9px] rounded-[3px] border-[1.5px] whitespace-nowrap transition-[color,background-color,border-color,box-shadow,transform] duration-150 not-disabled:active:translate-y-[2px] disabled:opacity-40 ${BTN_KIND[kind]} ${BTN_SIZE[size]} ${extra}`.trim();
}

/** Nút tròn chỉ có biểu tượng. */
export function roundBtn(kind: "plain" | "heart" | "off" = "plain", extra = ""): string {
  const look = {
    plain: "border-ink bg-white hover:bg-ink hover:text-white",
    heart: "is-heart border-ink bg-white text-red hover:border-red hover:bg-red hover:text-white",
    off: "is-off border-red-dark bg-red-dark text-white",
  }[kind];
  return `round-btn grid size-[46px] place-items-center rounded-full border transition-[color,background-color,border-color,transform] duration-150 not-disabled:hover:-translate-y-0.5 disabled:opacity-45 ${look} ${extra}`.trim();
}

/** Chữ tiêu đề: Bricolage Grotesque đậm, khít chữ. */
export const DISPLAY = "font-display font-extrabold tracking-[-0.025em]";

export const PAGE = "page mx-auto flex min-h-(--vh) max-w-[1180px] flex-col px-9 pb-12 max-md:px-[18px] max-md:pb-9 max-xs:px-[14px] max-xs:pb-8 short:pb-5!";
export const PAGE_SHOOT = "page mx-auto flex min-h-(--vh) max-w-[1180px] flex-col px-9 pb-7 max-md:px-[18px] max-md:pb-9 max-xs:px-[14px] max-xs:pb-8 short:pb-5!";
export const TOPBAR = "topbar sticky top-0 z-30 mb-7 flex items-center justify-between gap-4 border-b-[1.5px] border-ink bg-white py-4 max-md:mb-5 max-md:py-[14px] short:mb-3! short:py-2!";
export const PRESENCE = "presence min-w-0 text-right text-[0.92rem] text-muted max-md:text-[0.8rem] max-xs:text-[0.74rem]";

export const INPUT = "input w-full rounded-[3px] border-[1.5px] border-ink bg-white px-[14px] py-3 text-base placeholder:text-faint focus:outline-none focus:shadow-[0_0_0_3px_var(--color-lime)]";
export const INPUT_CODE = `${INPUT} tracking-[0.06em] uppercase placeholder:tracking-normal placeholder:normal-case`;
export const LINK_BTN = "link-btn bg-transparent px-[10px] py-3 font-semibold underline underline-offset-4";
export const ICON_BTN = "icon-btn inline-flex rounded-[4px] bg-transparent p-1.5 hover:bg-paper";
export const LEAD = "lead max-w-[33em] text-[1.08rem] leading-[1.7] text-muted";
export const FORM_ERROR = "form-error mt-3 flex items-center gap-2 text-[0.92rem] font-semibold text-red-dark";
export const OPTION_TITLE = "mb-2 text-[0.92rem] font-bold";
export const STATUS = "status flex max-w-[34em] flex-1 flex-col items-start justify-center gap-[10px] py-[60px]";
export const STATUS_TITLE = `${DISPLAY} text-[clamp(1.7rem,3.6vw,2.3rem)] leading-[1.15]`;
export const STATUS_ACTIONS = "status-actions mt-3 flex flex-wrap gap-2";

/* Màn dải ảnh (trong phòng và trang chia sẻ dùng chung) */
export const result = (grid: boolean) =>
  `result grid items-start gap-[68px] pt-[10px] pl-[10px] max-lg:grid-cols-1 max-lg:gap-9 max-lg:pl-0 short:grid-cols-[auto_minmax(0,1fr)]! short:gap-7! short:pl-1.5! ${grid ? "grid-cols-[minmax(0,460px)_minmax(0,1fr)]" : "grid-cols-[minmax(0,330px)_minmax(0,1fr)]"}`;
export const resultStrip = (grid: boolean, loading: boolean) =>
  `result-strip relative min-h-60 bg-paper shadow-[0_1px_2px_rgba(0,0,0,0.25),0_26px_34px_-24px_rgba(0,0,0,0.55)] [transform:rotate(var(--tilt))] animate-[print_1.1s_cubic-bezier(0.2,0.8,0.2,1)_both] max-lg:mx-auto max-lg:w-fit max-lg:max-w-full short:m-0! short:max-w-[46vw]! short:self-start! ${grid ? "is-grid self-center [--tilt:0.8deg]" : "[--tilt:-1.2deg]"} ${loading ? "max-lg:min-w-[180px]" : ""}`;
export const resultCanvas = (grid: boolean) =>
  `h-auto w-full max-lg:block max-lg:max-h-[68dvh] max-lg:w-auto short:max-h-[calc(var(--vh)-96px)]! ${grid ? "max-lg:max-w-[min(100%,500px)] short:max-w-full!" : "max-lg:max-w-full"}`;
export const RESULT_LOADING = "result-loading absolute inset-0 grid place-items-center text-muted";
export const RESULT_SIDE = "result-side *:animate-[up_0.5s_cubic-bezier(0.2,0.7,0.2,1)_0.35s_both]";
export const RESULT_TITLE = `${DISPLAY} mb-[10px] text-[clamp(1.9rem,4vw,3rem)] leading-[1.1] [overflow-wrap:anywhere] short:text-[1.5rem]!`;
export const RESULT_ACTIONS = "result-actions mt-[30px] flex flex-wrap items-center gap-[10px] short:mt-[18px]!";
/** Nút trong hàng thao tác: trên điện thoại mỗi nút một hàng. */
export const ACTION_BTN = "max-md:flex-[1_1_100%] short:flex-[0_1_auto]!";

export function Logo({ href = "/", small = false }: { href?: string | null; small?: boolean }) {
  const bar = small ? "h-[17px] w-[7px]" : "h-[22px] w-[9px]";
  const cls = `logo inline-flex shrink-0 items-center gap-[9px] ${DISPLAY} leading-tight whitespace-nowrap pointer-coarse:py-1.5 ${small ? "text-[1.15rem] text-ink" : "text-[1.4rem]"}`;
  const inner = (
    <>
      <span className="inline-flex gap-[3px]" aria-hidden><i className={`${bar} bg-azure`} /><i className={`${bar} bg-lime`} /></span>
      <span>Kề Bên</span>
    </>
  );
  return href ? <HomeLink className={cls}>{inner}</HomeLink> : <span className={cls}>{inner}</span>;
}

/* Màu nền và màu hình người: [nhạt | đậm][bên trái | bên phải] */
const ART = [
  ["is-a bg-[#e3e8f3] [--figure:#aeb8cd]", "is-b bg-[#d6ddec] [--figure:#9aa6bf]"],
  ["is-a bg-azure [--figure:#fbfcff]", "is-b bg-lime [--figure:#030407]"],
];

/** Hình người cách điệu, dùng khi chưa có hình thật. `pose` đổi dáng để các ô không giống hệt nhau. */
export function PersonArt({ side, pose = 0, bold = false, className = "" }: { side: 0 | 1; pose?: number; bold?: boolean; className?: string }) {
  const lean = side === 0 ? 1 : -1;
  const transforms = [
    "",
    `translate(${lean * 9} 4) rotate(${lean * 9} 50 80)`,
    `translate(${lean * -5} 16) scale(1.08)`,
    `translate(${lean * 12} -2) rotate(${lean * -6} 50 80)`,
  ];
  const p = pose % transforms.length;
  return (
    <div className={`person-art overflow-hidden ${/\b(absolute|relative)\b/.test(className) ? "" : "relative"} ${ART[bold ? 1 : 0][side]} ${className}`} aria-hidden>
      <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMax slice" className="absolute inset-0 size-full fill-(--figure)">
        <g transform={transforms[p]}>
          <circle cx="50" cy="47" r="15" />
          <path d="M15 106c0-23 14-36 35-36s35 13 35 36z" />
          {p === 1 && <circle cx={side === 0 ? 20 : 80} cy="62" r="6.500" />}
        </g>
      </svg>
    </div>
  );
}

const SHOT = [
  "animate-[shot-1_10s_linear_infinite]", "animate-[shot-2_10s_linear_infinite]",
  "animate-[shot-3_10s_linear_infinite]", "animate-[shot-4_10s_linear_infinite]",
];

/** Dải ảnh mẫu vẽ bằng HTML ở đầu trang chủ. Tấm phía trước tự "chụp" lần lượt từng kiểu. */
export function Strip({ rows, front = false, caption = "Hà Nội ♡ Melbourne", date, clips = [] }: {
  rows: number; front?: boolean; caption?: string; date?: string;
  /** Video ngắn phát trong từng ô, theo thứ tự trái → phải, trên → dưới. Ít video hơn số ô thì dùng lặp lại; không có thì vẽ hình người. */
  clips?: string[];
}) {
  const place = front
    ? "is-front top-0 left-[6%] bg-ink text-white [transform:rotate(-4deg)] shadow-[0_1px_2px_rgba(3,4,7,0.25),0_30px_50px_-26px_rgba(21,88,201,0.75)] animate-[drop-front_0.8s_0.1s_cubic-bezier(0.2,0.8,0.2,1)_both,sway-front_7s_1.2s_ease-in-out_infinite] max-md:left-[2%]"
    : "is-back top-[34px] right-0 bg-white text-ink [transform:rotate(7deg)] shadow-[inset_0_0_0_1px_var(--color-line),0_22px_30px_-20px_rgba(3,4,7,0.35)] animate-[drop-back_0.8s_0.25s_cubic-bezier(0.2,0.8,0.2,1)_both,sway-back_8s_1.4s_ease-in-out_infinite]";
  return (
    <div className={`strip-mock absolute w-[250px] px-3 pt-3 before:absolute before:-top-[13px] before:left-1/2 before:z-1 before:h-[26px] before:w-[92px] before:-translate-x-1/2 before:bg-[rgba(212,255,36,0.82)] before:content-[''] max-md:before:w-[70px] ${front ? "before:-rotate-3" : "before:rotate-2"} max-lg:w-[210px] max-md:w-[172px] max-md:px-[9px] max-md:pt-[9px] ${place}`} aria-hidden>
      {Array.from({ length: rows }, (_, i) => (
        <div className={`mb-2 grid grid-cols-2 gap-[3px] ${front ? "bg-[#1a2030]" : ""}`} key={i}>
          {([0, 1] as const).map(side => {
            const clip = clips.length ? clips[(i * 2 + side) % clips.length] : null;
            const shot = front ? SHOT[i % 4] : "";
            return clip
              ? <video key={side} src={clip} className={`aspect-[1.12] w-full bg-ink object-cover ${shot}`} autoPlay muted loop playsInline preload="metadata" disablePictureInPicture />
              : <PersonArt key={side} side={side} pose={i + side * 2} bold className={`aspect-[1.12] ${shot}`} />;
          })}
        </div>
      ))}
      <div className="flex justify-between gap-2 overflow-hidden pt-[3px] pb-3 text-[0.68rem] whitespace-nowrap max-md:text-[0.56rem]"><span>{caption}</span>{date && <span>{date}</span>}</div>
    </div>
  );
}

export function Spinner({ size = 18 }: { size?: number }) {
  return <span className="spinner inline-block shrink-0 animate-[spin_0.7s_linear_infinite] rounded-full border-[2.5px] border-current border-r-transparent" style={{ width: size, height: size }} aria-hidden />;
}

/** Kiểu dáng một lựa chọn: rời từng nút, nút nhỏ, hoặc dính liền như công tắc gạt. */
export function chip(on: boolean, look: "wrap" | "small" | "segment" = "wrap"): string {
  if (look === "segment") {
    return `chip -ml-px border border-ink px-1.5 py-[10px] font-medium first:ml-0 first:rounded-l-[2px] last:rounded-r-[2px] ${on ? "is-on bg-lime text-ink font-bold" : "bg-white not-disabled:hover:bg-paper"}`;
  }
  const size = look === "small" ? "px-3 py-1.5 text-[0.88rem]" : "px-4 py-[9px]";
  return `chip rounded-[3px] border-[1.5px] font-medium ${size} ${on ? "is-on border-ink bg-lime text-ink" : "border-line bg-white not-disabled:hover:border-ink"} transition-colors duration-150`;
}

export function Chips<T extends string | number>({ value, options, onChange, disabled, label, segment = false }: {
  value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; disabled?: boolean; label: string; segment?: boolean;
}) {
  return (
    <div className={segment ? "chips grid grid-cols-3" : "chips flex flex-wrap gap-2"} role="radiogroup" aria-label={label}>
      {options.map(o => (
        <button key={String(o.value)} type="button" role="radio" aria-checked={o.value === value} disabled={disabled}
          className={chip(o.value === value, segment ? "segment" : "wrap")} onClick={() => onChange(o.value)}>{o.label}</button>
      ))}
    </div>
  );
}
