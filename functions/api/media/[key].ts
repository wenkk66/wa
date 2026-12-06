import type { Env, PagesFunction } from '../../_types';
import {
  deleteStoredMedia,
  getStorageBackend,
  getStoredMedia,
  isValidObjectKey,
  updateStoredMediaMeta,
  verifyAdminRequest,
} from '../../_shared';

export const onRequestGet: PagesFunction<Env, 'key'> = async ({ request, env, params }) => {
  if (!getStorageBackend(env)) {
    return Response.json({ ok: false, error: '尚未绑定存储空间。' }, { status: 503 });
  }

  const rawKey = Array.isArray(params.key) ? params.key[0] : params.key;
  const key = decodeURIComponent(rawKey || '');

  if (!isValidObjectKey(key)) {
    return Response.json({ ok: false, error: '无效的文件路径。' }, { status: 400 });
  }

  const found = await getStoredMedia(env, key);
  if (!found) {
    return Response.json({ ok: false, error: '文件不存在。' }, { status: 404 });
  }

  if (found.externalUrl) {
    return Response.redirect(found.externalUrl, 302);
  }

  const url = new URL(request.url);
  const forceDownload = url.searchParams.get('download') === '1';
  const headers = new Headers();
  headers.set('Content-Type', forceDownload ? 'application/octet-stream' : found.contentType);
  headers.set('Content-Length', String(found.size));
  if (found.etag) headers.set('ETag', found.etag);
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set(
    'Cache-Control',
    forceDownload ? 'private, no-store' : 'public, max-age=31536000, immutable'
  );

  if (forceDownload) {
    const encodedName = encodeURIComponent(found.originalName);
    headers.set(
      'Content-Disposition',
      `attachment; filename="${found.originalName.replace(/"/g, '')}"; filename*=UTF-8''${encodedName}`
    );
  } else {
    headers.set('Content-Disposition', 'inline');
  }

  return new Response(found.body, {
    status: 200,
    headers,
  });
};

export const onRequestDelete: PagesFunction<Env, 'key'> = async ({ request, env, params }) => {
  if (!getStorageBackend(env)) {
    return Response.json({ ok: false, error: '尚未绑定存储空间。' }, { status: 503 });
  }

  const authorized = await verifyAdminRequest(request, env);
  if (!authorized) {
    return Response.json({ ok: false, error: '需要管理员权限。' }, { status: 401 });
  }

  const rawKey = Array.isArray(params.key) ? params.key[0] : params.key;
  const key = decodeURIComponent(rawKey || '');
  if (!isValidObjectKey(key)) {
    return Response.json({ ok: false, error: '无效的文件路径。' }, { status: 400 });
  }

  await deleteStoredMedia(env, key);
  return Response.json({ ok: true, deleted: key });
};

export const onRequestPatch: PagesFunction<Env, 'key'> = async ({ request, env, params }) => {
  if (!getStorageBackend(env)) {
    return Response.json({ ok: false, error: '尚未绑定存储空间。' }, { status: 503 });
  }

  const authorized = await verifyAdminRequest(request, env);
  if (!authorized) {
    return Response.json({ ok: false, error: '需要管理员权限。' }, { status: 401 });
  }

  const rawKey = Array.isArray(params.key) ? params.key[0] : params.key;
  const key = decodeURIComponent(rawKey || '');
  if (!isValidObjectKey(key)) {
    return Response.json({ ok: false, error: '无效的文件路径。' }, { status: 400 });
  }

  try {
    const patch = (await request.json()) as {
      title?: string;
      category?: string;
      caption?: string;
      externalUrl?: string;
    };
    const updated = await updateStoredMediaMeta(env, key, patch);
    if (!updated) {
      return Response.json({ ok: false, error: '更新失败或文件不存在。' }, { status: 400 });
    }
    return Response.json({ ok: true, item: updated });
  } catch {
    return Response.json({ ok: false, error: '无效的 JSON 请求体。' }, { status: 400 });
  }
};
