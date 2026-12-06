import type { PagesFunction } from '../_types';
import {
  generateObjectKey,
  getStorageBackend,
  listStoredMedia,
  parseCaptionAndCategory,
  putStoredLink,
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

  const contentTypeHeader = request.headers.get('content-type') || '';

  // JSON request to publish an external download link
  if (contentTypeHeader.includes('application/json')) {
    try {
      const body = (await request.json()) as {
        externalUrl?: string;
        title?: string;
        caption?: string;
        category?: string;
      };
      if (!body.externalUrl || !body.externalUrl.trim()) {
        return Response.json({ ok: false, error: '请提供下载外链 URL。' }, { status: 400 });
      }
      let hostLabel = 'download-link';
      try {
        hostLabel = new URL(body.externalUrl.trim()).hostname;
      } catch {
        hostLabel = 'download-link';
      }
      const objectKey = generateObjectKey(`${hostLabel}-link.json`);
      const item = await putStoredLink(env, objectKey, body.externalUrl.trim(), {
        originalName: hostLabel,
        title: body.title?.trim() || hostLabel,
        caption: body.caption?.trim() || '',
        category: body.category?.trim() || '驱动链接',
        uploadedAt: new Date().toISOString(),
        source: 'web-admin',
        uploaderUsername: 'Admin',
      });
      return Response.json({ ok: true, item });
    } catch (err) {
      return Response.json(
        { ok: false, error: err instanceof Error ? err.message : '创建外链失败。' },
        { status: 400 }
      );
    }
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return Response.json({ ok: false, error: '请求格式必须是 multipart/form-data 或 application/json。' }, { status: 400 });
  }

  // Handle externalUrl in FormData
  const externalUrl = String(formData.get('externalUrl') || '').trim();
  if (externalUrl) {
    const title = String(formData.get('title') || '').trim();
    const caption = String(formData.get('caption') || '').trim();
    const category = String(formData.get('category') || '').trim();
    let hostLabel = 'download-link';
    try {
      hostLabel = new URL(externalUrl).hostname;
    } catch {
      hostLabel = 'download-link';
    }
    const objectKey = generateObjectKey(`${hostLabel}-link.json`);
    try {
      const item = await putStoredLink(env, objectKey, externalUrl, {
        originalName: hostLabel,
        title: title || hostLabel,
        caption,
        category: category || '驱动链接',
        uploadedAt: new Date().toISOString(),
        source: 'web-admin',
        uploaderUsername: 'Admin',
      });
      return Response.json({ ok: true, item });
    } catch (err) {
      return Response.json(
        { ok: false, error: err instanceof Error ? err.message : '创建外链失败。' },
        { status: 400 }
      );
    }
  }

  const file = formData.get('file');
  if (!(file instanceof File)) {
    return Response.json({ ok: false, error: '请选择需要上传的文件。' }, { status: 400 });
  }

  const maxBytes = backend === 'kv' ? 25 * 1024 * 1024 : 100 * 1024 * 1024;
  if (file.size === 0 || file.size > maxBytes) {
    const limitLabel = backend === 'kv' ? '25MB（Cloudflare KV 上限）' : '100MB';
    return Response.json(
      {
        ok: false,
        error: `文件大小必须在 1 字节至 ${limitLabel} 之间。${
          backend === 'kv' && file.size > maxBytes
            ? '如需直传更大文件（如 50MB~100MB+ APK 或刷机包），建议在 Cloudflare 绑定 R2 存储桶，或发布网盘下载外链。'
            : ''
        }`,
      },
      { status: 400 }
    );
  }

  const titleInput = String(formData.get('title') || '').trim();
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
    title: titleInput || parsed.title || originalName,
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
