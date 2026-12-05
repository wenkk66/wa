import { NextRequest, NextResponse } from 'next/server';
import {
  listMediaItems,
  saveMediaObject,
  sanitizeFilename,
  verifyAdminHeader,
} from '@/lib/storage';

const MAX_UPLOAD_BYTES = 50 * 1024 * 1024;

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

  let formData: FormData;
  try {
    formData = await req.formData();
  } catch {
    return NextResponse.json({ ok: false, error: '请求格式必须是 multipart/form-data。' }, { status: 400 });
  }

  const file = formData.get('file');
  if (!(file instanceof File)) {
    return NextResponse.json({ ok: false, error: '请选择需要上传的文件。' }, { status: 400 });
  }

  if (file.size === 0 || file.size > MAX_UPLOAD_BYTES) {
    return NextResponse.json({ ok: false, error: '文件大小必须在 1 字节至 50MB 之间。' }, { status: 400 });
  }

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
    caption,
    category: category || undefined,
    source: sourceMode === 'telegram-sim' ? 'telegram' : 'web-admin',
    uploader,
  });

  return NextResponse.json({ ok: true, item });
}
