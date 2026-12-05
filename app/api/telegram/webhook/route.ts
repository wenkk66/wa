import { NextRequest, NextResponse } from 'next/server';
import {
  deleteMediaObject,
  getMediaObject,
  isValidObjectKey,
  listMediaItems,
  parseCaptionAndCategory,
  parseTelegramAdminIds,
  sanitizeFilename,
  saveMediaObject,
  timingSafeEqualStr,
  updateMediaMeta,
} from '@/lib/storage';
import {
  handleTelegramWebhookUpdate,
  type BotStorageAdapter,
  type TelegramUpdate,
} from '@/lib/telegram-bot-ui';

export async function GET() {
  const missing: string[] = [];
  if (!process.env.TELEGRAM_BOT_TOKEN?.trim()) missing.push('TELEGRAM_BOT_TOKEN');
  if (!process.env.TELEGRAM_WEBHOOK_SECRET?.trim()) missing.push('TELEGRAM_WEBHOOK_SECRET');
  if (parseTelegramAdminIds(process.env.TELEGRAM_ADMIN_IDS).size === 0) {
    missing.push('TELEGRAM_ADMIN_IDS');
  }

  return NextResponse.json({
    ok: missing.length === 0,
    endpoint: 'telegram-webhook',
    storage: 'local',
    configured: missing.length === 0,
    missing,
    message:
      missing.length === 0
        ? 'Webhook 接口已就绪，请在 Telegram 发送 /start 或 /menu 呼出管理员键盘菜单。'
        : `接口已连通，但尚缺少配置：${missing.join('、')}`,
  });
}

export async function POST(req: NextRequest) {
  const botToken = process.env.TELEGRAM_BOT_TOKEN?.trim();
  const webhookSecret = process.env.TELEGRAM_WEBHOOK_SECRET?.trim();
  const adminIds = parseTelegramAdminIds(process.env.TELEGRAM_ADMIN_IDS);

  if (!botToken || !webhookSecret || adminIds.size === 0) {
    return NextResponse.json(
      { ok: false, error: 'Telegram Bot 环境变量未配置。' },
      { status: 503 }
    );
  }

  const providedSecret = req.headers.get('x-telegram-bot-api-secret-token') || '';
  if (!providedSecret || !timingSafeEqualStr(providedSecret, webhookSecret)) {
    return NextResponse.json({ ok: false, error: 'Invalid webhook secret' }, { status: 401 });
  }

  let update: TelegramUpdate;
  try {
    update = (await req.json()) as TelegramUpdate;
  } catch {
    return NextResponse.json({ ok: false, error: 'Invalid JSON payload' }, { status: 400 });
  }

  const adapter: BotStorageAdapter = {
    storageLabel: '本地存储',
    maxBytes: 50 * 1024 * 1024,
    listItems: async () => {
      const { items } = await listMediaItems();
      return items;
    },
    getItem: async (key) => {
      const found = await getMediaObject(key);
      return found ? found.meta : null;
    },
    deleteItem: async (key) => {
      await deleteMediaObject(key);
    },
    updateItemMeta: async (key, patch) => updateMediaMeta(key, patch),
    putItem: async ({ bytes, originalName, contentType, caption, uploaderUsername, width, height }) =>
      saveMediaObject({
        buffer: Buffer.from(bytes),
        originalName,
        contentType,
        caption,
        source: 'telegram',
        uploader: uploaderUsername,
        width,
        height,
      }),
  };

  const result = await handleTelegramWebhookUpdate({
    update,
    botToken,
    adminIds,
    siteOrigin: req.nextUrl.origin,
    adapter,
    isValidKey: isValidObjectKey,
    sanitizeFilename,
    parseCaptionAndCategory,
  });

  return NextResponse.json(result.body, { status: result.status });
}
