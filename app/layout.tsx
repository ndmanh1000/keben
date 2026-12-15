import type { Metadata, Viewport } from "next";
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
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Kề Bên · Photobooth online cho 2 người", template: "%s · Kề Bên" },
  description: "Mở phòng, gửi link cho người ấy. Camera của hai người được ghép cạnh nhau, đếm ngược cùng lúc và in ra dải ảnh như máy photobooth thật.",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#ffffff" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi" suppressHydrationWarning>
      <body>{children}</body>
    </html>
  );
}
