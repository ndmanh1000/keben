import { NextRequest, NextResponse } from 'next/server';
import { HttpError } from './rooms';

const NO_STORE = { 'Cache-Control': 'no-store' };

/** Chặn yêu cầu ghi dữ liệu đến từ trang web khác. */
function sameOrigin(req: NextRequest): boolean {
  if (req.method === 'GET' || req.method === 'HEAD') return true;
  const origin = req.headers.get('origin');
  if (!origin) {
    const site = req.headers.get('sec-fetch-site');
    return site ? site === 'same-origin' : true;
  }
  const host = req.headers.get('x-forwarded-host') || req.headers.get('host');
  try { return new URL(origin).host === host; } catch { return false; }
}

type Ctx<P> = { req: NextRequest; params: P; token: string | null };

/** Bọc một route: kiểm tra nguồn gốc, đổi lỗi thành JSON, không cho lưu đệm. */
export function route<P = Record<string, string>>(fn: (ctx: Ctx<P>) => unknown | Promise<unknown>) {
  return async (req: NextRequest, extra: { params: Promise<P> }) => {
    try {
      if (!sameOrigin(req)) throw new HttpError(403, 'Yêu cầu không hợp lệ');
      const out = await fn({ req, params: await extra.params, token: req.headers.get('x-kb-token') });
      if (out instanceof Response) return out;
      return NextResponse.json(out ?? { ok: true }, { headers: NO_STORE });
    } catch (e) {
      if (e instanceof HttpError) return NextResponse.json({ error: e.message }, { status: e.status, headers: NO_STORE });
      console.error(`[api] ${req.method} ${new URL(req.url).pathname}`, e);
      return NextResponse.json({ error: 'Lỗi hệ thống, vui lòng thử lại' }, { status: 500, headers: NO_STORE });
    }
  };
}

export async function jsonBody(req: NextRequest, maxBytes = 40_000): Promise<Record<string, unknown>> {
  const raw = await req.text().catch(() => '');
  if (raw.length > maxBytes) throw new HttpError(413, 'Dữ liệu quá lớn');
  let data: unknown = null;
  try { data = raw ? JSON.parse(raw) : {}; } catch { /* xử lý bên dưới */ }
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw new HttpError(400, 'Dữ liệu gửi lên không hợp lệ');
  return data as Record<string, unknown>;
}

export const upper = (code: string) => String(code || '').toUpperCase();
