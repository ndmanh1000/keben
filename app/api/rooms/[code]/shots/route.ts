import { route, upper } from '@/lib/server/http';
import { authorize, saveShot, withRoom, HttpError } from '@/lib/server/rooms';
import { MAX_SHOT_BYTES } from '@/lib/shared';

export const dynamic = 'force-dynamic';

export const POST = route<{ code: string }>(async ({ req, params, token }) => {
  const code = upper(params.code);
  if (Number(req.headers.get('content-length') || 0) > MAX_SHOT_BYTES) throw new HttpError(413, 'Ảnh quá lớn');
  const index = Number(new URL(req.url).searchParams.get('i'));
  const data = Buffer.from(await req.arrayBuffer());
  await withRoom(code, () => {
    const { room, member } = authorize(code, token);
    saveShot(room, member, index, data);
  });
});
