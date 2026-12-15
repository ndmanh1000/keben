import Link from "next/link";
import { Logo, btn, STATUS_ACTIONS, STATUS, STATUS_TITLE, PAGE, TOPBAR } from "@/components/ui";

export default function NotFound() {
  return (
    <div className={PAGE}>
      <header className={TOPBAR}><Logo /></header>
      <main className={STATUS}>
        <h1 className={STATUS_TITLE}>Không tìm thấy trang này</h1>
        <p className="text-muted">Đường link có thể đã gõ sai hoặc phòng đã hết hạn.</p>
        <div className={STATUS_ACTIONS}><Link href="/" className={btn("ink")}>Về trang chủ</Link></div>
      </main>
    </div>
  );
}
