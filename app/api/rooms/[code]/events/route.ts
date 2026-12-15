import { route, upper } from '@/lib/server/http';
import { authorize, subscribe, publicState } from '@/lib/server/rooms';

export const dynamic = 'force-dynamic';

/** Kênh sự kiện một chiều (SSE): trạng thái phòng, tín hiệu kết nối video, thả tim. */
export const GET = route<{ code: string }>(({ req, params, token }) => {
  const { room, member } = authorize(upper(params.code), token);
  const encoder = new TextEncoder();
  let cleanup = () => {};

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      let open = true;
      const write = (text: string) => { if (open) { try { controller.enqueue(encoder.encode(text)); } catch { close(); } } };
      const send = (event: string, data: unknown) => {
        write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
        if (event === 'removed' || event === 'closed') close();
      };
      const unsubscribe = subscribe(room, member, send);
      const beat = setInterval(() => write(': giữ kết nối\n\n'), 20_000);
      function close() {
        if (!open) return;
        open = false;
        clearInterval(beat);
        unsubscribe();
        try { controller.close(); } catch { /* đã đóng */ }
      }
      cleanup = close;
      req.signal.addEventListener('abort', close);
      send('state', publicState(room));
    },
    cancel() { cleanup(); },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      'X-Accel-Buffering': 'no',
      Connection: 'keep-alive',
    },
  });
});
