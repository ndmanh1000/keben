import { route } from '@/lib/server/http';
import { readPhotoAnywhere } from '@/lib/server/rooms';

export const dynamic = 'force-dynamic';

export const GET = route<{ share: string; name: string }>(async ({ params }) => {
  const data = await readPhotoAnywhere(params.share, params.name);
  return new Response(new Uint8Array(data), {
    headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'private, max-age=3600', 'X-Content-Type-Options': 'nosniff' },
  });
});
