import { NextRequest, NextResponse } from 'next/server';
import {
  listMediaItems,
  saveLinkResource,
  saveMediaObject,
  sanitizeFilename,
  verifyAdminHeader,
} from '@/lib/storage';

const MAX_UPLOAD_BYTES = 500 * 1024 * 1024; // 500MB local upload limit

export async function GET(req: NextRequest) {
  const type = req.nextUrl.searchParams.get('type') || 'all';
  const q = req.nextUrl.searchParams.get('q') || '';
  const result = await listMediaItems({ type, q });

  return NextResponse.json({
    ok: true,
    runtime: 'nextjs-local-r2',
    ...result,
  });
}

export async function POST(req: NextRequest) {
  const authorized = await verifyAdminHeader(req.headers.get('authorization'));
  if (!authorized) {
    return NextResponse.json({ ok: false, error: '需要管理员权限。' }, { status: 401 });
  }

  const contentTypeHeader = req.headers.get('content-type') || '';

  // JSON mode for adding external links
  if (contentTypeHeader.includes('application/json')) {
    try {
      const body = (await req.json()) as {
        externalUrl?: string;
        title?: string;
        caption?: string;
        category?: string;
      };
      if (!body.externalUrl || !body.externalUrl.trim()) {
        return NextResponse.json({ ok: false, error: '请提供下载外链 URL。' }, { status: 400 });
      }
      const item = await saveLinkResource({
        externalUrl: body.externalUrl.trim(),
        title: body.title?.trim() || '',
        caption: body.caption?.trim() || '',
        category: body.category?.trim() || '驱动链接',
        source: 'web-admin',
        uploader: 'Admin',
      });
      return NextResponse.json({ ok: true, item });
    } catch (err) {
      return NextResponse.json(
        { ok: false, error: err instanceof Error ? err.message : '创建外链失败。' },
        { status: 400 }
      );
    }
  }

  let formData: FormData;
  try {
    formData = await req.formData();
  } catch {
    return NextResponse.json({ ok: false, error: '请求格式必须是 multipart/form-data 或 application/json。' }, { status: 400 });
  }

  // Check if link submission via form-data
  const externalUrl = String(formData.get('externalUrl') || '').trim();
  if (externalUrl) {
    const title = String(formData.get('title') || '').trim();
    const caption = String(formData.get('caption') || '').trim();
    const category = String(formData.get('category') || '').trim();
    try {
      const item = await saveLinkResource({
        externalUrl,
        title,
        caption,
        category: category || '驱动链接',
        source: 'web-admin',
        uploader: 'Admin',
      });
      return NextResponse.json({ ok: true, item });
    } catch (err) {
      return NextResponse.json(
        { ok: false, error: err instanceof Error ? err.message : '创建外链失败。' },
        { status: 400 }
      );
    }
  }

  const file = formData.get('file');
  if (!(file instanceof File)) {
    return NextResponse.json({ ok: false, error: '请选择需要上传的文件。' }, { status: 400 });
  }

  if (file.size === 0 || file.size > MAX_UPLOAD_BYTES) {
    return NextResponse.json({ ok: false, error: '文件大小必须在 1 字节至 500MB 之间。' }, { status: 400 });
  }

  const titleInput = String(formData.get('title') || '').trim();
  const caption = String(formData.get('caption') || '').trim();
  const category = String(formData.get('category') || '').trim();
  const sourceMode = String(formData.get('source') || 'web-admin').trim();
  const uploader = sourceMode === 'telegram-sim' ? '@admin_telegram_bot' : 'Admin';
  const arrayBuffer = await file.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);

  const item = await saveMediaObject({
    buffer,
    originalName: sanitizeFilename(file.name),
    contentType: file.type || 'application/octet-stream',
    title: titleInput || undefined,
    caption,
    category: category || undefined,
    source: sourceMode === 'telegram-sim' ? 'telegram' : 'web-admin',
    uploader,
  });

  return NextResponse.json({ ok: true, item });
}
