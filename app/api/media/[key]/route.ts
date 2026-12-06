import { NextRequest, NextResponse } from 'next/server';
import {
  deleteMediaObject,
  getMediaObject,
  isValidObjectKey,
  sanitizeFilename,
  updateMediaMeta,
  verifyAdminHeader,
} from '@/lib/storage';

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ key: string }> }
) {
  const { key: rawKey } = await context.params;
  const key = decodeURIComponent(rawKey || '');

  if (!isValidObjectKey(key)) {
    return NextResponse.json({ ok: false, error: '无效的文件路径。' }, { status: 400 });
  }

  const found = await getMediaObject(key);
  if (!found) {
    return NextResponse.json({ ok: false, error: '文件不存在。' }, { status: 404 });
  }

  if (found.meta.kind === 'link' && found.meta.externalUrl) {
    return NextResponse.redirect(found.meta.externalUrl, 302);
  }

  const forceDownload = req.nextUrl.searchParams.get('download') === '1';
  const originalName = sanitizeFilename(found.meta.originalName || key);
  const headers = new Headers();
  headers.set('Content-Type', forceDownload ? 'application/octet-stream' : found.meta.contentType);
  headers.set('Content-Length', String(found.buffer.byteLength));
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

  return new NextResponse(new Uint8Array(found.buffer), {
    status: 200,
    headers,
  });
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ key: string }> }
) {
  const authorized = await verifyAdminHeader(req.headers.get('authorization'));
  if (!authorized) {
    return NextResponse.json({ ok: false, error: '需要管理员权限。' }, { status: 401 });
  }

  const { key: rawKey } = await context.params;
  const key = decodeURIComponent(rawKey || '');

  if (!isValidObjectKey(key)) {
    return NextResponse.json({ ok: false, error: '无效的文件路径。' }, { status: 400 });
  }

  await deleteMediaObject(key);
  return NextResponse.json({ ok: true, deleted: key });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ key: string }> }
) {
  const authorized = await verifyAdminHeader(req.headers.get('authorization'));
  if (!authorized) {
    return NextResponse.json({ ok: false, error: '需要管理员权限。' }, { status: 401 });
  }

  const { key: rawKey } = await context.params;
  const key = decodeURIComponent(rawKey || '');

  if (!isValidObjectKey(key)) {
    return NextResponse.json({ ok: false, error: '无效的文件路径。' }, { status: 400 });
  }

  try {
    const patch = (await req.json()) as {
      title?: string;
      category?: string;
      caption?: string;
      externalUrl?: string;
    };
    const updated = await updateMediaMeta(key, patch);
    if (!updated) {
      return NextResponse.json({ ok: false, error: '更新失败或文件不存在。' }, { status: 400 });
    }
    return NextResponse.json({ ok: true, item: updated });
  } catch {
    return NextResponse.json({ ok: false, error: '无效的 JSON 请求体。' }, { status: 400 });
  }
}
