"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

/** Đường về trang chủ. Nếu đang ở trang chủ rồi thì cuộn lên đầu trang. */
export default function HomeLink({ className, children }: { className?: string; children: ReactNode }) {
  const pathname = usePathname();
  const onClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (pathname !== "/" || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    window.scrollTo({ top: 0, behavior: "smooth" });
    if (window.location.hash) window.history.replaceState(null, "", "/");
  };
  return <Link href="/" className={className} onClick={onClick} aria-label="Kề Bên, về trang chủ">{children}</Link>;
}
