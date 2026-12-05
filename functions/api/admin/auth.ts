import type { PagesFunction } from '../../_types';
import {
  claimAdminPasscode,
  getAdminAuthState,
  issueAdminToken,
  verifyAdminPasscode,
  verifyAdminRequest,
} from '../../_shared';

export const onRequestGet: PagesFunction = async ({ request, env }) => {
  const state = await getAdminAuthState(env);
  const authenticated = await verifyAdminRequest(request, env);

  return Response.json({
    ok: true,
    mode: state.mode,
    authenticated,
    telegramConfigured: Boolean(env.TELEGRAM_BOT_TOKEN && env.TELEGRAM_WEBHOOK_SECRET && env.TELEGRAM_ADMIN_IDS),
  });
};

export const onRequestPost: PagesFunction = async ({ request, env }) => {
  let body: { action?: string; passcode?: string };
  try {
    body = (await request.json()) as { action?: string; passcode?: string };
  } catch {
    return Response.json({ ok: false, error: '无效的请求体。' }, { status: 400 });
  }

  const passcode = typeof body.passcode === 'string' ? body.passcode : '';
  if (!passcode) {
    return Response.json({ ok: false, error: '请输入管理员密码。' }, { status: 400 });
  }

  if (body.action === 'claim') {
    const claimed = await claimAdminPasscode(env, passcode);
    if (!claimed.ok) {
      return Response.json({ ok: false, error: claimed.error }, { status: 400 });
    }
    const token = await issueAdminToken(env);
    return Response.json({ ok: true, token, mode: 'claimed' });
  }

  const valid = await verifyAdminPasscode(env, passcode);
  if (!valid) {
    return Response.json({ ok: false, error: '管理员密码错误。' }, { status: 401 });
  }

  const token = await issueAdminToken(env);
  if (!token) {
    return Response.json({ ok: false, error: '尚未配置管理员密码。' }, { status: 400 });
  }

  const state = await getAdminAuthState(env);
  return Response.json({ ok: true, token, mode: state.mode });
};
