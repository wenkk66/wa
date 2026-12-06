import { NextRequest, NextResponse } from 'next/server';
import {
  clearLocalBotAdminState,
  deleteMediaObject,
  getMediaObject,
  getSiteBanner,
  isValidObjectKey,
  listMediaItems,
  parseCaptionAndCategory,
  parseTelegramAdminIds,
  readLocalBotAdminState,
  sanitizeFilename,
  saveLinkResource,
  saveMediaObject,
  saveSiteBanner,
  timingSafeEqualStr,
  updateMediaMeta,
  writeLocalBotAdminState,
} from '@/lib/storage';
import {
  fetchTelegramWebhookDiagnostic,
  handleTelegramWebhookUpdate,
  normalizeBotToken,
  type BotStorageAdapter,
  type TelegramUpdate,
} from '@/lib/telegram-bot-ui';

export async function GET(req: NextRequest) {
  const botToken = normalizeBotToken(process.env.TELEGRAM_BOT_TOKEN);
  const missing: string[] = [];
  if (!botToken) missing.push('TELEGRAM_BOT_TOKEN');
  if (!process.env.TELEGRAM_WEBHOOK_SECRET?.trim()) missing.push('TELEGRAM_WEBHOOK_SECRET');
  if (parseTelegramAdminIds(process.env.TELEGRAM_ADMIN_IDS).size === 0) {
    missing.push('TELEGRAM_ADMIN_IDS');
  }

  if (missing.length > 0) {
    return NextResponse.json({
      ok: false,
      endpoint: 'telegram-webhook',
      storage: 'local',
      configured: false,
      missing,
      message: `接口已连通，但尚缺少配置：${missing.join('、')}`,
    });
  }

  const expectedUrl = `${req.nextUrl.origin}/api/telegram/webhook`;
  const webhook = await fetchTelegramWebhookDiagnostic(botToken, expectedUrl);

  return NextResponse.json({
    ok: webhook.tokenValid && webhook.bound && webhook.urlMatches && !webhook.lastErrorMessage,
    endpoint: 'telegram-webhook',
    storage: 'local',
    configured: true,
    missing: [],
    webhook,
    message: webhook.diagnosticMessage,
  });
}

export async function POST(req: NextRequest) {
  const botToken = normalizeBotToken(process.env.TELEGRAM_BOT_TOKEN);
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
    createLinkItem: async ({ externalUrl, title, category, caption, uploaderUsername }) =>
      saveLinkResource({
        externalUrl,
        title,
        category,
        caption,
        source: 'telegram',
        uploader: uploaderUsername,
      }),
    getBanner: async () => getSiteBanner(),
    setBanner: async (title, subtitle) => saveSiteBanner(title, subtitle),
    getAdminState: async (adminId) => readLocalBotAdminState(adminId),
    setAdminState: async (adminId, state) => writeLocalBotAdminState(adminId, state),
    clearAdminState: async (adminId) => clearLocalBotAdminState(adminId),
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
