import { notFound } from "next/navigation";
import Room from "@/components/room/Room";
import { formatCode, parseCode } from "@/lib/shared";

export async function generateMetadata({ params }: { params: Promise<{ code: string }> }) {
  const code = parseCode((await params).code);
  return { title: code ? `Phòng ${formatCode(code)}` : "Phòng chụp", robots: { index: false } };
}

export default async function RoomPage({ params }: { params: Promise<{ code: string }> }) {
  const code = parseCode((await params).code);
  if (!code) notFound();
  return <Room code={code} />;
}
