import { route, jsonBody, upper } from '@/lib/server/http';
import { joinRoom, cleanProfile, withRoom } from '@/lib/server/rooms';

export const dynamic = 'force-dynamic';

/** Máy chủ trung gian giúp hai trình duyệt tìm thấy nhau. Thêm máy chủ TURN qua biến ICE_SERVERS (JSON). */
function iceServers(): RTCIceServer[] {
  try {
    const custom = JSON.parse(process.env.ICE_SERVERS || 'null');
    if (Array.isArray(custom)) return custom;
  } catch { /* dùng mặc định */ }
  return [{ urls: 'stun:stun.l.google.com:19302' }];
}

export const POST = route<{ code: string }>(async ({ req, params, token }) => {
  const code = upper(params.code);
  const profile = cleanProfile(await jsonBody(req));
  return { ...(await withRoom(code, () => joinRoom(code, token, profile))), ice: iceServers() };
});
