import SharedStrip from "@/components/SharedStrip";

export const metadata = { title: "Dải ảnh", robots: { index: false } };

export default async function SharePage({ params }: { params: Promise<{ share: string }> }) {
  return <SharedStrip shareId={(await params).share} />;
}
