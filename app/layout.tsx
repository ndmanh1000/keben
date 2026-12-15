import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import { preview } from "@/lib/meta";
import "@fontsource/be-vietnam-pro/vietnamese-400.css";
import "@fontsource/be-vietnam-pro/vietnamese-500.css";
import "@fontsource/be-vietnam-pro/vietnamese-600.css";
import "@fontsource/be-vietnam-pro/vietnamese-700.css";
import "@fontsource/be-vietnam-pro/vietnamese-800.css";
import "@fontsource/be-vietnam-pro/latin-400.css";
import "@fontsource/be-vietnam-pro/latin-500.css";
import "@fontsource/be-vietnam-pro/latin-600.css";
import "@fontsource/be-vietnam-pro/latin-700.css";
import "@fontsource/be-vietnam-pro/latin-800.css";
import "@fontsource/bricolage-grotesque/vietnamese-700.css";
import "@fontsource/bricolage-grotesque/vietnamese-800.css";
import "@fontsource/bricolage-grotesque/latin-700.css";
import "@fontsource/bricolage-grotesque/latin-800.css";
import "@fontsource/dancing-script/vietnamese-700.css";
import "@fontsource/dancing-script/latin-700.css";
import "@fontsource/playfair-display/vietnamese-700.css";
import "@fontsource/playfair-display/latin-700.css";
import "@fontsource/playfair-display/vietnamese-900.css";
import "@fontsource/playfair-display/latin-900.css";
import "@fontsource/playfair-display/vietnamese-700-italic.css";
import "@fontsource/playfair-display/latin-700-italic.css";
import "@fontsource/lilita-one/latin-400.css";
import "@fontsource-variable/fraunces/full.css";
import "@fontsource-variable/fraunces/full-italic.css";
import "@fontsource/patrick-hand/vietnamese-400.css";
import "@fontsource/patrick-hand/latin-400.css";
import "./globals.css";

/**
 * Ảnh xem trước phải là đường dẫn đầy đủ thì Zalo, Messenger, Telegram mới tải được.
 * Địa chỉ trang lấy từ biến SITE_URL nếu có, không thì lấy theo tên miền người dùng đang mở.
 */
async function siteUrl(): Promise<URL> {
  try { if (process.env.SITE_URL) return new URL(process.env.SITE_URL); } catch { /* giá trị sai: dùng tên miền đang mở */ }
  const h = await headers();
  const host = h.get("x-forwarded-host")?.split(",")[0].trim() || h.get("host") || "localhost:3000";
  const local = /^(localhost|127\.|192\.168\.|10\.)/.test(host);
  const proto = h.get("x-forwarded-proto")?.split(",")[0].trim() || (local ? "http" : "https");
  try { return new URL(`${proto}://${host}`); } catch { return new URL("http://localhost:3000"); }
}

export async function generateMetadata(): Promise<Metadata> {
  return {
    metadataBase: await siteUrl(),
    title: { default: "Kề Bên · Photobooth online cho 2 người", template: "%s · Kề Bên" },
    ...preview(
      "Kề Bên · Cách nửa vòng trái đất, vẫn chung một khung hình",
      "Photobooth online cho 2 người ở xa nhau. Mở phòng, gửi link cho người ấy rồi cùng đếm 3, 2, 1: hai camera ghép cạnh nhau thành một dải ảnh như chụp ngoài tiệm. Miễn phí, không cần tài khoản.",
    ),
  };
}

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#fbfcff" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi" suppressHydrationWarning>
      <body>{children}</body>
    </html>
  );
}
