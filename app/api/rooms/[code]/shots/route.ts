import { route, upper } from '@/lib/server/http';
import { authorize, saveShot, HttpError } from '@/lib/server/rooms';
import { MAX_SHOT_BYTES } from '@/lib/shared';

export const dynamic = 'force-dynamic';

export const POST = route<{ code: string }>(async ({ req, params, token }) => {
  const { room, member } = authorize(upper(params.code), token);
  if (Number(req.headers.get('content-length') || 0) > MAX_SHOT_BYTES) throw new HttpError(413, 'Ảnh quá lớn');
  const index = Number(new URL(req.url).searchParams.get('i'));
  saveShot(room, member, index, Buffer.from(await req.arrayBuffer()));
});
