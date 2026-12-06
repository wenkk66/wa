import type { PagesFunction } from '../_types';
import {
  getStorageBackend,
  getStoredSiteBanner,
  putStoredSiteBanner,
  verifyAdminRequest,
} from '../_shared';

export const onRequestGet: PagesFunction = async ({ env }) => {
  const backend = getStorageBackend(env);
  if (!backend) {
    return Response.json({
      ok: true,
      banner: { title: '', subtitle: '', updatedAt: new Date().toISOString() },
    });
  }
  const banner = await getStoredSiteBanner(env);
  return Response.json({ ok: true, banner });
};

export const onRequestPost: PagesFunction = async ({ request, env }) => {
  const backend = getStorageBackend(env);
  if (!backend) {
    return Response.json({ ok: false, error: '存储未配置' }, { status: 503 });
  }
  const authorized = await verifyAdminRequest(request, env);
  if (!authorized) {
    return Response.json({ ok: false, error: '需要管理员权限。' }, { status: 401 });
  }
  try {
    const body = (await request.json()) as { title?: string; subtitle?: string };
    const banner = await putStoredSiteBanner(env, body.title || '', body.subtitle || '');
    return Response.json({ ok: true, banner });
  } catch {
    return Response.json({ ok: false, error: 'Invalid JSON body' }, { status: 400 });
  }
};
