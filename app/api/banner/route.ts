import { NextRequest, NextResponse } from 'next/server';
import { getSiteBanner, saveSiteBanner, verifyAdminHeader } from '@/lib/storage';

export async function GET() {
  const banner = await getSiteBanner();
  return NextResponse.json({ ok: true, banner });
}

export async function POST(req: NextRequest) {
  const authorized = await verifyAdminHeader(req.headers.get('authorization'));
  if (!authorized) {
    return NextResponse.json({ ok: false, error: '需要管理员权限。' }, { status: 401 });
  }

  try {
    const body = (await req.json()) as { title?: string; subtitle?: string };
    const banner = await saveSiteBanner(body.title || '', body.subtitle || '');
    return NextResponse.json({ ok: true, banner });
  } catch {
    return NextResponse.json({ ok: false, error: 'Invalid request body' }, { status: 400 });
  }
}
