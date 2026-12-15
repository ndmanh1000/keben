import fs from "node:fs";
import path from "node:path";
import LandingActions from "@/components/Landing";
import FrameWall from "@/components/FrameWall";
import { Logo, Strip, LEAD, DISPLAY, PAGE, TOPBAR } from "@/components/ui";

/** Video giới thiệu: chỉ hiện khi có file public/video/gioi-thieu.mp4. */
const NAV_LINK = "border-b-[1.5px] border-transparent hover:border-ink pointer-coarse:py-[10px]";
/* Ba bước hiện so le nhau một nhịp khi cuộn tới. */
const REVEAL_RANGE = ["entry 0% entry 45%", "entry 10% entry 55%", "entry 20% entry 65%"];
const VIDEO = "/video/gioi-thieu.mp4";
const hasVideo = fs.existsSync(path.join(process.cwd(), "public", VIDEO));
/**
 * Video ngắn cho các ô của hai dải ảnh đầu trang: thả file .mp4 / .webm vào public/video/khung/.
 * Xếp theo tên file (1.mp4, 2.mp4…): tám file đầu cho dải phía trước, các file sau cho dải phía sau.
 */
const CLIP_DIR = path.join(process.cwd(), "public", "video", "khung");
const findClips = () => fs.existsSync(CLIP_DIR)
  ? fs.readdirSync(CLIP_DIR).filter(f => /\.(mp4|webm)$/i.test(f)).sort((a, b) => a.localeCompare(b, undefined, { numeric: true })).map(f => `/video/khung/${encodeURIComponent(f)}`)
  : [];
const TICKER = ["3 · 2 · 1", "Cười lên nào", "Xích lại gần màn hình", "Đừng chớp mắt", "Thêm kiểu nữa"];

const STEPS = [
  { title: "Mở phòng", text: "Bấm Tạo phòng chụp rồi cho trình duyệt dùng camera. Không phải đăng ký gì cả." },
  { title: "Gửi mã cho người ấy", text: "Gửi link qua Zalo, Messenger, hoặc đọc mã 4 ký tự qua điện thoại. Máy tính hay điện thoại đều vào được." },
  { title: "Cùng đếm 3, 2, 1", text: "Hai máy chụp cùng một lúc, mấy kiểu liên tiếp, rồi ghép lại thành một dải ảnh chung." },
];

const FAQ = [
  { q: "Có cần cài ứng dụng không?", a: "Không. Kề Bên chạy ngay trên trình duyệt của điện thoại và máy tính. Bạn chỉ cần cho phép trang dùng camera." },
  { q: "Ảnh của chúng tôi được lưu ở đâu, bao lâu?", a: "Ảnh nằm trong phòng của hai bạn đúng 24 giờ kể từ lúc chụp rồi tự xoá. Chỉ người có link dải ảnh mới xem được." },
  { q: "Người lạ có vào phòng của tôi được không?", a: "Mỗi phòng chỉ nhận đúng hai người. Khi người ấy đã vào, phòng tự khoá. Nếu có ai vào nhầm, người tạo phòng mời họ ra được." },
  { q: "Hai người chụp có đúng cùng một lúc không?", a: "Có. Đồng hồ đếm ngược chạy theo giờ của máy chủ nên hai máy bấm chụp cùng một thời điểm, dù cách nhau nửa vòng trái đất." },
  { q: "Mạng yếu thì sao?", a: "Hình trực tiếp có thể giật, nhưng ảnh chụp được lấy thẳng từ camera của từng người nên vẫn nét." },
];

export default function Home() {
  const CLIPS = findClips();     // đọc lúc dựng trang, nên thêm video rồi tải lại là thấy
  return (
    <div className={PAGE}>
      <header className={TOPBAR}>
        <Logo />
        <nav className="topnav flex gap-[26px] text-[0.95rem] font-medium max-md:hidden" aria-label="Điều hướng">
          <a href="#cach-hoat-dong" className={NAV_LINK}>Chụp thế nào</a>
          <a href="#mau-khung" className={NAV_LINK}>Mẫu khung</a>
          <a href="#cau-hoi" className={NAV_LINK}>Hỏi đáp</a>
        </nav>
      </header>

      <main>
        <section className="hero relative grid grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)] items-center gap-10 pt-6 pb-2 max-md:grid-cols-1 max-md:pt-2 max-md:pb-0 short:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)]!">
          {/* Hai quầng sáng xanh và vàng chanh trôi chậm phía sau, cho nền đen có chiều sâu. */}
          <i className="pointer-events-none absolute -top-[18%] right-[-6%] -z-1 size-[620px] rounded-full bg-[radial-gradient(closest-side,rgba(21,88,201,0.3),transparent)] animate-[drift_14s_ease-in-out_infinite] max-md:size-[380px]" aria-hidden />
          <i className="pointer-events-none absolute bottom-[-8%] left-[30%] -z-1 size-[360px] rounded-full bg-[radial-gradient(closest-side,rgba(212,255,36,0.5),transparent)] animate-[drift-2_18s_ease-in-out_infinite] max-md:hidden" aria-hidden />
          <div className="hero-copy *:animate-[up_0.6s_cubic-bezier(0.2,0.7,0.2,1)_both] [&>:nth-child(2)]:[animation-delay:0.06s] [&>:nth-child(3)]:[animation-delay:0.14s] [&>:nth-child(4)]:[animation-delay:0.22s] [&>:nth-child(5)]:[animation-delay:0.3s]">
            <p className="inline-block -rotate-2 rounded-[3px] border-2 border-red/75 px-[10px] py-[3px] font-mono text-[0.74rem] font-bold tracking-[0.06em] text-red/85 uppercase"><i className="mr-2 inline-block size-[9px] rounded-full bg-red-dark align-[0.02em] animate-[rec_1.4s_linear_infinite]" aria-hidden />Photobooth cho hai người ở xa nhau</p>
            <h1 className={`${DISPLAY} mt-5 mb-6 text-[clamp(2.4rem,5.4vw,4.4rem)] leading-[1.08] font-black!`}>{"Cách nửa vòng trái đất, vẫn".split(" ").map((w, i) => <span key={i} className="mr-[0.24em] inline-block animate-[word_0.7s_cubic-bezier(0.2,0.8,0.2,1)_both]" style={{ animationDelay: `${0.12 + i * 0.07}s` }}>{w}</span>)}<mark className="-mx-[0.08em] box-decoration-clone bg-transparent bg-[linear-gradient(transparent_14%,var(--color-lime)_14%,var(--color-lime)_92%,transparent_92%)] bg-[length:100%_100%] bg-no-repeat px-[0.12em] font-display font-semibold text-ink italic animate-[marker_0.8s_0.75s_cubic-bezier(0.3,0.7,0.2,1)_both]">chung một khung hình</mark></h1>
            <p className={LEAD}>Hai người vào chung một phòng, mỗi người một nửa khung. Máy đếm ngược cho cả hai rồi ghép thành dải ảnh như chụp ngoài tiệm.</p>
            <LandingActions />
            <p className="mt-[26px] text-[0.82rem] text-faint">Miễn phí · Không cần tài khoản · Ảnh tự xoá sau 24 giờ</p>
          </div>
          <div className="hero-art relative h-[540px] max-lg:h-[480px] max-md:mx-auto max-md:h-[400px] max-md:w-full max-md:max-w-[360px]" aria-hidden>
            <Strip rows={4} caption="Sài Gòn ♡ Tokyo" clips={CLIPS.length > 8 ? CLIPS.slice(8) : [...CLIPS].reverse()} />
            <Strip rows={4} front date="15.12.2026" clips={CLIPS.slice(0, 8)} />
            {/* Ghi chú viết tay bên lề, như người ta viết lên ảnh rồi dán vào sổ. */}
            <span className="absolute -top-[46px] right-[2%] z-2 rotate-3 text-right font-hand text-[1.5rem] leading-[1.1] font-normal text-ink-2 max-md:-top-[38px] max-md:text-[1.2rem]">
              bên này 9 giờ tối,<br />bên kia 1 giờ sáng
              <svg viewBox="0 0 44 40" className="absolute top-[86%] -left-[42px] h-[34px] w-[38px] fill-none stroke-red stroke-[2.2] [stroke-linecap:round] [stroke-linejoin:round] max-md:hidden"><path d="M40 4C22 4 10 14 8 34" /><path d="M2 25 8 35 17 28" /></svg>
            </span>
            <span className={`hero-count absolute top-[-34px] left-[-7%] z-3 size-[84px] rounded-full bg-red text-center shadow-[0_0_0_6px_rgba(21,88,201,0.16),0_14px_30px_-10px_rgba(21,88,201,0.8)] ${DISPLAY} text-[2.9rem] leading-[84px] text-white [transform:rotate(-8deg)] animate-[count-show_10s_linear_infinite] max-md:top-[-22px] max-md:left-0 max-md:size-[66px] max-md:text-[2.3rem] max-md:leading-[66px]`}>
              {["0.5s", "-0.5s", "0s"].map((delay, i) => (
                <i key={i} className="absolute inset-0 opacity-0 not-italic animate-[digit_1.5s_linear_infinite]" style={{ animationDelay: delay }}>{3 - i}</i>
              ))}
            </span>
          </div>
        </section>

        <div className="ticker mt-14 -rotate-1 overflow-hidden bg-ink text-lime" aria-hidden>
          <div className="flex w-max animate-[ticker_26s_linear_infinite]">
            {[0, 1].map(n => (
              <span key={n} className="flex">{TICKER.map(t => <b key={t} className="py-[10px] font-display text-[1.3rem] leading-[1.3] font-semibold tracking-[0.01em] whitespace-nowrap italic after:mx-[22px] after:not-italic after:text-white after:content-['✶']">{t}</b>)}</span>
            ))}
          </div>
        </div>

        {hasVideo && (
          <section className="section scroll-mt-16 pt-[76px] max-md:pt-14">
            <h2 className={`${DISPLAY} reveal text-[clamp(1.7rem,3.2vw,2.4rem)] leading-[1.15]`}>Xem thử một lượt chụp</h2>
            <div className="film-frame reveal mt-[18px] rounded-[6px] bg-ink p-[10px]">
              <video className="aspect-video w-full bg-black object-cover" src={VIDEO} autoPlay muted loop playsInline preload="metadata" />
            </div>
          </section>
        )}

        <section id="cach-hoat-dong" className="section scroll-mt-16 pt-[76px] max-md:pt-14">
          <h2 className={`${DISPLAY} reveal text-[clamp(1.7rem,3.2vw,2.4rem)] leading-[1.15]`}>Chụp thế nào?</h2>
          <ol className="how-list mt-[18px] grid grid-cols-3 border-t border-ink max-md:grid-cols-1">
            {STEPS.map((s, i) => (
              <li key={s.title} style={{ animationRange: REVEAL_RANGE[i % 3] }} className="group reveal pt-[18px] pr-7 not-first:border-l not-first:border-line not-first:pl-7 max-md:grid max-md:grid-cols-[48px_minmax(0,1fr)] max-md:gap-x-2 max-md:py-4 max-md:pr-0 max-md:not-first:border-t max-md:not-first:border-l-0 max-md:not-first:pl-0">
                <span className="block font-display text-[3.6rem] leading-[1] font-black text-red italic transition-transform duration-300 ease-out after:content-['.'] group-hover:-translate-y-1.5 group-hover:-rotate-6 max-md:row-span-2 max-md:text-[2.6rem]" aria-hidden>{i + 1}</span>
                <h3 className="mt-1.5 mb-1 font-display text-[1.25rem] font-bold max-md:mt-1">{s.title}</h3>
                <p className="text-muted">{s.text}</p>
              </li>
            ))}
          </ol>
        </section>

        <section id="mau-khung" className="section scroll-mt-16 pt-[76px] max-md:pt-14">
          <FrameWall />
        </section>

        <section id="cau-hoi" className="section scroll-mt-16 pt-[76px] max-md:pt-14 grid grid-cols-[260px_minmax(0,1fr)] items-start gap-10 max-md:grid-cols-1 max-md:gap-0">
          <h2 className={`${DISPLAY} reveal text-[clamp(1.7rem,3.2vw,2.4rem)] leading-[1.15]`}>Hỏi đáp</h2>
          <dl className="qa-list mt-3 border-t border-ink">
            {FAQ.map(item => (
              <div key={item.q} className="reveal border-b border-line py-[18px] transition-[padding,background-color] duration-300 hover:bg-paper hover:px-4">
                <dt className="font-display text-[1.16rem] font-bold">{item.q}</dt>
                <dd className="mt-1 max-w-[46em] text-muted">{item.a}</dd>
              </div>
            ))}
          </dl>
        </section>
      </main>

      <footer className="footer mt-auto pt-20 text-[0.9rem] text-muted"><div className="flex flex-wrap items-center justify-between gap-4 border-t border-line pt-5">
        <Logo href={null} small />
        <span>Ảnh tự xoá sau 24 giờ. Không cần tài khoản.</span>
      </div></footer>
    </div>
  );
}
