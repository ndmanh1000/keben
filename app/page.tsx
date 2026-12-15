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
        <section className="hero grid grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)] items-center gap-10 pt-6 pb-2 max-md:grid-cols-1 max-md:pt-2 max-md:pb-0 short:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)]!">
          <div className="hero-copy *:animate-[up_0.6s_cubic-bezier(0.2,0.7,0.2,1)_both] [&>:nth-child(2)]:[animation-delay:0.06s] [&>:nth-child(3)]:[animation-delay:0.14s] [&>:nth-child(4)]:[animation-delay:0.22s] [&>:nth-child(5)]:[animation-delay:0.3s]">
            <p className="text-[0.86rem] text-muted">Photobooth cho hai người ở xa nhau</p>
            <h1 className={`${DISPLAY} mt-[10px] mb-5 text-[clamp(2.3rem,5.3vw,4.2rem)] leading-[1.1]`}>Cách nửa vòng trái đất, vẫn <mark className="-mx-[0.1em] box-decoration-clone bg-transparent bg-[linear-gradient(transparent_16%,var(--color-yellow)_16%,var(--color-yellow)_90%,transparent_90%)] bg-[length:100%_100%] bg-no-repeat px-[0.1em] text-inherit animate-[marker_0.7s_0.55s_cubic-bezier(0.3,0.7,0.2,1)_both]">chung một khung hình</mark></h1>
            <p className={LEAD}>Hai người vào chung một phòng, mỗi người một nửa khung. Máy đếm ngược cho cả hai rồi ghép thành dải ảnh như chụp ngoài tiệm.</p>
            <LandingActions />
            <p className="mt-[26px] text-[0.78rem] text-faint">Miễn phí · Không cần tài khoản · Ảnh tự xoá sau 24 giờ</p>
          </div>
          <div className="hero-art relative h-[540px] max-lg:h-[480px] max-md:mx-auto max-md:h-[400px] max-md:w-full max-md:max-w-[360px]" aria-hidden>
            <Strip rows={4} caption="Sài Gòn ♡ Tokyo" />
            <Strip rows={4} front date="15.12.2026" />
            <span className={`hero-count absolute top-[-34px] left-[-7%] z-3 size-[84px] rounded-full bg-red text-center ${DISPLAY} text-[2.9rem] leading-[84px] text-white [transform:rotate(-8deg)] animate-[count-show_10s_linear_infinite] max-md:top-[-22px] max-md:left-0 max-md:size-[66px] max-md:text-[2.3rem] max-md:leading-[66px]`}>
              {["0.5s", "-0.5s", "0s"].map((delay, i) => (
                <i key={i} className="absolute inset-0 opacity-0 not-italic animate-[digit_1.5s_linear_infinite]" style={{ animationDelay: delay }}>{3 - i}</i>
              ))}
            </span>
          </div>
        </section>

        <div className="ticker mt-14 -rotate-1 overflow-hidden bg-ink text-yellow" aria-hidden>
          <div className="flex w-max animate-[ticker_26s_linear_infinite]">
            {[0, 1].map(n => (
              <span key={n} className="flex">{TICKER.map(t => <b key={t} className="py-[10px] font-display text-[1.35rem] leading-[1.3] font-extrabold tracking-[0.04em] whitespace-nowrap uppercase after:mx-[22px] after:text-white after:content-['✶']">{t}</b>)}</span>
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
          <ol className="how-list mt-[18px] grid grid-cols-3 border-t-2 border-ink max-md:grid-cols-1">
            {STEPS.map((s, i) => (
              <li key={s.title} style={{ animationRange: REVEAL_RANGE[i % 3] }} className="reveal pt-[18px] pr-7 not-first:border-l not-first:border-line not-first:pl-7 max-md:grid max-md:grid-cols-[48px_minmax(0,1fr)] max-md:gap-x-2 max-md:py-4 max-md:pr-0 max-md:not-first:border-t max-md:not-first:border-l-0 max-md:not-first:pl-0">
                <span className="block font-display text-[3.2rem] leading-[1.1] font-extrabold tracking-[-0.025em] text-red max-md:row-span-2 max-md:text-[2.6rem]" aria-hidden>{i + 1}</span>
                <h3 className="mt-1.5 mb-1 text-[1.12rem] font-bold max-md:mt-1">{s.title}</h3>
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
          <dl className="qa-list mt-3 border-t-2 border-ink">
            {FAQ.map(item => (
              <div key={item.q} className="reveal border-b border-line py-[18px]">
                <dt className="text-[1.04rem] font-bold">{item.q}</dt>
                <dd className="mt-1 max-w-[46em] text-muted">{item.a}</dd>
              </div>
            ))}
          </dl>
        </section>
      </main>

      <footer className="footer mt-auto flex flex-wrap items-center justify-between gap-4 pt-20 text-[0.9rem] text-muted">
        <Logo href={null} small />
        <span>Ảnh tự xoá sau 24 giờ. Không cần tài khoản.</span>
      </footer>
    </div>
  );
}
