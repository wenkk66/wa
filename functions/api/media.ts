import type { PagesFunction } from '../_types';
import {
  generateObjectKey,
  mapR2ObjectToMediaItem,
  parseCaptionAndCategory,
  sanitizeFilename,
  verifyAdminRequest,
} from '../_shared';

const MAX_UPLOAD_BYTES = 50 * 1024 * 1024; // 50 MB

export const onRequestGet: PagesFunction = async ({ request, env }) => {
  const url = new URL(request.url);
  const typeFilter = url.searchParams.get('type') || 'all';
  const query = (url.searchParams.get('q') || '').trim().toLowerCase();

  const listed = await env.MEDIA_BUCKET.list({
    limit: 200,
    include: ['httpMetadata', 'customMetadata'],
  });

  let items = listed.objects
    .filter((obj) => !obj.key.startsWith('_system/'))
    .map(mapR2ObjectToMediaItem)
    .sort((a, b) => new Date(b.uploadedAt).getTime() - new Date(a.uploadedAt).getTime());

  if (typeFilter === 'image' || typeFilter === 'file') {
    items = items.filter((item) => item.kind === typeFilter);
  }

  if (query) {
    items = items.filter(
      (item) =>
        item.title.toLowerCase().includes(query) ||
        item.originalName.toLowerCase().includes(query) ||
        item.category.toLowerCase().includes(query) ||
        item.caption.toLowerCase().includes(query)
    );
  }

  const totalBytes = items.reduce((acc, item) => acc + item.size, 0);

  return Response.json({
    ok: true,
    runtime: 'cloudflare-pages-r2',
    totalCount: items.length,
    totalBytes,
    items,
  });
};

export const onRequestPost: PagesFunction = async ({ request, env }) => {
  const authorized = await verifyAdminRequest(request, env);
  if (!authorized) {
    return Response.json({ ok: false, error: '需要管理员权限。' }, { status: 401 });
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return Response.json({ ok: false, error: '请求格式必须是 multipart/form-data。' }, { status: 400 });
  }

  const file = formData.get('file');
  if (!(file instanceof File)) {
    return Response.json({ ok: false, error: '请选择需要上传的文件。' }, { status: 400 });
  }

  if (file.size === 0 || file.size > MAX_UPLOAD_BYTES) {
    return Response.json({ ok: false, error: '文件大小必须在 1 字节至 50MB 之间。' }, { status: 400 });
  }

  const captionInput = String(formData.get('caption') || '').trim();
  const categoryInput = String(formData.get('category') || '').trim();
  const originalName = sanitizeFilename(file.name);
  const contentType = file.type || 'application/octet-stream';
  const objectKey = generateObjectKey(originalName);
  const parsed = parseCaptionAndCategory(captionInput);
  const uploadedAt = new Date().toISOString();

  const buffer = await file.arrayBuffer();
  await env.MEDIA_BUCKET.put(objectKey, buffer, {
    httpMetadata: {
      contentType,
      cacheControl: 'public, max-age=31536000, immutable',
    },
    customMetadata: {
      originalName,
      title: parsed.title || originalName,
      caption: captionInput,
      category: categoryInput || parsed.category,
      contentType,
      uploadedAt,
      source: 'web-admin',
      uploaderUsername: 'Admin',
    },
  });

  const saved = await env.MEDIA_BUCKET.head(objectKey);
  return Response.json({
    ok: true,
    item: saved ? mapR2ObjectToMediaItem(saved) : { key: objectKey },
  });
};
