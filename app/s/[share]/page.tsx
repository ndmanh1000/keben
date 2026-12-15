import SharedStrip from "@/components/SharedStrip";
import { preview } from "@/lib/meta";

export const metadata = {
  title: "Dải ảnh",
  robots: { index: false },
  ...preview(
    "Dải ảnh photobooth của tụi mình trên Kề Bên",
    "Mở link để xem và tải dải ảnh. Link tự hết hạn sau 24 giờ. Bạn cũng có thể tạo phòng chụp miễn phí cho hai người, không cần tài khoản.",
  ),
};

export default async function SharePage({ params }: { params: Promise<{ share: string }> }) {
  return <SharedStrip shareId={(await params).share} />;
}
