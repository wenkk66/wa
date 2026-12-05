import type { Env, PagesFunction } from '../../_types';
import { isValidObjectKey, sanitizeFilename, verifyAdminRequest } from '../../_shared';

export const onRequestGet: PagesFunction<Env, 'key'> = async ({ request, env, params }) => {
  const rawKey = Array.isArray(params.key) ? params.key[0] : params.key;
  const key = decodeURIComponent(rawKey || '');

  if (!isValidObjectKey(key)) {
    return Response.json({ ok: false, error: '无效的文件路径。' }, { status: 400 });
  }

  const object = await env.MEDIA_BUCKET.get(key);
  if (!object) {
    return Response.json({ ok: false, error: '文件不存在。' }, { status: 404 });
  }

  const url = new URL(request.url);
  const forceDownload = url.searchParams.get('download') === '1';
  const originalName = sanitizeFilename(object.customMetadata?.originalName || key);
  const contentType =
    object.httpMetadata?.contentType ||
    object.customMetadata?.contentType ||
    'application/octet-stream';

  const headers = new Headers();
  headers.set('Content-Type', forceDownload ? 'application/octet-stream' : contentType);
  headers.set('Content-Length', String(object.size));
  headers.set('ETag', object.httpEtag);
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set(
    'Cache-Control',
    forceDownload ? 'private, no-store' : 'public, max-age=31536000, immutable'
  );

  if (forceDownload) {
    const encodedName = encodeURIComponent(originalName);
    headers.set(
      'Content-Disposition',
      `attachment; filename="${originalName.replace(/"/g, '')}"; filename*=UTF-8''${encodedName}`
    );
  } else {
    headers.set('Content-Disposition', 'inline');
  }

  return new Response(object.body, {
    status: 200,
    headers,
  });
};

export const onRequestDelete: PagesFunction<Env, 'key'> = async ({
  request,
  env,
  params,
}) => {
  const authorized = await verifyAdminRequest(request, env);
  if (!authorized) {
    return Response.json({ ok: false, error: '需要管理员权限。' }, { status: 401 });
  }

  const rawKey = Array.isArray(params.key) ? params.key[0] : params.key;
  const key = decodeURIComponent(rawKey || '');
  if (!isValidObjectKey(key)) {
    return Response.json({ ok: false, error: '无效的文件路径。' }, { status: 400 });
  }

  await env.MEDIA_BUCKET.delete(key);
  return Response.json({ ok: true, deleted: key });
};
