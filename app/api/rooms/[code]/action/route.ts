import { route, jsonBody, upper } from '@/lib/server/http';
import { authorize, act, withRoom } from '@/lib/server/rooms';

export const dynamic = 'force-dynamic';

/** Việc gửi liên tục và không đổi dữ liệu phòng: không cần khoá phòng hay lấy bản mới nhất mỗi lần. */
const LIGHT = new Set(['ping', 'signal', 'frame', 'heart']);

export const POST = route<{ code: string }>(async ({ req, params, token }) => {
  const code = upper(params.code);
  const body = await jsonBody(req);
  return withRoom(code, () => {
    const { room, member } = authorize(code, token);
    return act(room, member, body);
  }, LIGHT.has(String(body.type)) ? 'light' : 'write');
});
