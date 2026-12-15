import { notFound } from "next/navigation";
import Room from "@/components/room/Room";
import { formatCode, parseCode } from "@/lib/shared";
import { preview } from "@/lib/meta";

export async function generateMetadata({ params }: { params: Promise<{ code: string }> }) {
  const code = parseCode((await params).code);
  // Link phòng là lời mời gửi cho người ấy, nên phần xem trước viết như một lời rủ.
  return {
    title: code ? `Phòng ${formatCode(code)}` : "Phòng chụp",
    robots: { index: false },
    ...preview(
      code ? `Vào phòng ${formatCode(code)} chụp photobooth với mình nhé!` : "Vào chụp photobooth với mình nhé!",
      "Bấm vào link, bật camera là chụp được ngay. Mỗi người một nửa khung, máy đếm ngược cho cả hai rồi ghép thành một dải ảnh chung. Không cần cài ứng dụng hay đăng ký.",
    ),
  };
}

export default async function RoomPage({ params }: { params: Promise<{ code: string }> }) {
  const code = parseCode((await params).code);
  if (!code) notFound();
  return <Room code={code} />;
}
