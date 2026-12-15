import { route, jsonBody, upper } from '@/lib/server/http';
import { authorize, act } from '@/lib/server/rooms';

export const dynamic = 'force-dynamic';

export const POST = route<{ code: string }>(async ({ req, params, token }) => {
  const { room, member } = authorize(upper(params.code), token);
  return act(room, member, await jsonBody(req));
});
