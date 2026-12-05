import { NextRequest, NextResponse } from 'next/server';
import {
  claimAdminPasscode,
  getAdminAuthState,
  issueAdminToken,
  verifyAdminHeader,
  verifyAdminPasscode,
} from '@/lib/storage';

export async function GET(req: NextRequest) {
  const state = await getAdminAuthState();
  const authenticated = await verifyAdminHeader(req.headers.get('authorization'));
  return NextResponse.json({
    ok: true,
    mode: state.mode,
    authenticated,
    telegramConfigured: Boolean(
      process.env.TELEGRAM_BOT_TOKEN &&
        process.env.TELEGRAM_WEBHOOK_SECRET &&
        process.env.TELEGRAM_ADMIN_IDS
    ),
  });
}

export async function POST(req: NextRequest) {
  let body: { action?: string; passcode?: string };
  try {
    body = (await req.json()) as { action?: string; passcode?: string };
  } catch {
    return NextResponse.json({ ok: false, error: '无效的请求体。' }, { status: 400 });
  }

  const passcode = typeof body.passcode === 'string' ? body.passcode : '';
  if (!passcode) {
    return NextResponse.json({ ok: false, error: '请输入管理员密码。' }, { status: 400 });
  }

  if (body.action === 'claim') {
    const claimed = await claimAdminPasscode(passcode);
    if (!claimed.ok) {
      return NextResponse.json({ ok: false, error: claimed.error }, { status: 400 });
    }
    const token = await issueAdminToken();
    return NextResponse.json({ ok: true, token, mode: 'claimed' });
  }

  const valid = await verifyAdminPasscode(passcode);
  if (!valid) {
    return NextResponse.json({ ok: false, error: '管理员密码错误。' }, { status: 401 });
  }

  const token = await issueAdminToken();
  if (!token) {
    return NextResponse.json({ ok: false, error: '尚未配置管理员密码。' }, { status: 400 });
  }

  const state = await getAdminAuthState();
  return NextResponse.json({ ok: true, token, mode: state.mode });
}
