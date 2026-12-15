/* Nội dung hiện khi gửi link qua Zalo, Messenger, Telegram…: tiêu đề, mô tả và ảnh xem trước. */
import type { Metadata } from "next";

export const SITE_NAME = "Kề Bên";
/** Ảnh xem trước nằm ở public/og.png (2400 × 1260, tỉ lệ 1.91:1 mà các ứng dụng nhắn tin dùng). */
const IMAGE = { url: "/og.png", width: 2400, height: 1260, type: "image/png", alt: "Kề Bên: cách nửa vòng trái đất, vẫn chung một khung hình. Photobooth online cho 2 người." };

/** Phần xem trước link của một trang. Trang con phải tự khai báo đủ vì Next không gộp với trang cha. */
export function preview(title: string, description: string): Pick<Metadata, "description" | "openGraph" | "twitter"> {
  return {
    description,
    openGraph: { type: "website", siteName: SITE_NAME, locale: "vi_VN", title, description, images: [IMAGE] },
    twitter: { card: "summary_large_image", title, description, images: [IMAGE.url] },
  };
}
