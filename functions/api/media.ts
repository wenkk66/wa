import type { PagesFunction } from '../_types';
import {
  generateObjectKey,
  getStorageBackend,
  listStoredMedia,
  parseCaptionAndCategory,
  putStoredMedia,
  sanitizeFilename,
  verifyAdminRequest,
} from '../_shared';

export const onRequestGet: PagesFunction = async ({ request, env }) => {
  const backend = getStorageBackend(env);
  if (!backend) {
    return Response.json(
      { ok: false, error: '尚未绑定存储空间：请在 Cloudflare Pages 绑定 MEDIA_KV 或 MEDIA_BUCKET。' },
      { status: 503 }
    );
  }

  const url = new URL(request.url);
  const typeFilter = url.searchParams.get('type') || 'all';
  const query = (url.searchParams.get('q') || '').trim().toLowerCase();

  const listed = await listStoredMedia(env);
  let items = listed.items;

  if (typeFilter === 'image' || typeFilter === 'file' || typeFilter === 'link') {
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
    runtime: backend === 'r2' ? 'cloudflare-pages-r2' : 'cloudflare-pages-kv',
    totalCount: items.length,
    totalBytes,
    items,
  });
};

export const onRequestPost: PagesFunction = async ({ request, env }) => {
  const backend = getStorageBackend(env);
  if (!backend) {
    return Response.json(
      { ok: false, error: '尚未绑定存储空间：请在 Cloudflare Pages 绑定 MEDIA_KV 或 MEDIA_BUCKET。' },
      { status: 503 }
    );
  }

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

  const maxBytes = backend === 'kv' ? 25 * 1024 * 1024 : 50 * 1024 * 1024;
  if (file.size === 0 || file.size > maxBytes) {
    return Response.json(
      { ok: false, error: `文件大小必须在 1 字节至 ${backend === 'kv' ? '25MB' : '50MB'} 之间。` },
      { status: 400 }
    );
  }

  const captionInput = String(formData.get('caption') || '').trim();
  const categoryInput = String(formData.get('category') || '').trim();
  const originalName = sanitizeFilename(file.name);
  const contentType = file.type || 'application/octet-stream';
  const objectKey = generateObjectKey(originalName);
  const parsed = parseCaptionAndCategory(captionInput);
  const uploadedAt = new Date().toISOString();

  const buffer = await file.arrayBuffer();
  const item = await putStoredMedia(env, objectKey, buffer, contentType, {
    originalName,
    title: parsed.title || originalName,
    caption: captionInput,
    category: categoryInput || parsed.category,
    uploadedAt,
    source: 'web-admin',
    uploaderUsername: 'Admin',
  });

  return Response.json({
    ok: true,
    item,
  });
};
