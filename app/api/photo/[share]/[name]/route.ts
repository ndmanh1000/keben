import { route } from '@/lib/server/http';
import { readPhoto } from '@/lib/server/rooms';

export const dynamic = 'force-dynamic';

export const GET = route<{ share: string; name: string }>(({ params }) => {
  const data = readPhoto(params.share, params.name);
  return new Response(new Uint8Array(data), {
    headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'private, max-age=3600', 'X-Content-Type-Options': 'nosniff' },
  });
});
