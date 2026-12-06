import type { PagesFunction } from '../../_types';
import {
  clearBotAdminState,
  deleteStoredMedia,
  generateObjectKey,
  getStorageBackend,
  getStoredMediaItem,
  getStoredSiteBanner,
  isValidObjectKey,
  listStoredMedia,
  parseAdminIds,
  parseCaptionAndCategory,
  putStoredLink,
  putStoredMedia,
  putStoredSiteBanner,
  readBotAdminState,
  sanitizeFilename,
  timingSafeEqualStr,
  updateStoredMediaMeta,
  writeBotAdminState,
} from '../../_shared';
import {
  fetchTelegramWebhookDiagnostic,
  handleTelegramWebhookUpdate,
  normalizeBotToken,
  type BotStorageAdapter,
  type TelegramUpdate,
} from '../../../lib/telegram-bot-ui';

export const onRequestGet: PagesFunction = async ({ request, env }) => {
  const backend = getStorageBackend(env);
  const botToken = normalizeBotToken(env.TELEGRAM_BOT_TOKEN);
  const missing: string[] = [];
  if (!backend) missing.push('MEDIA_KV 或 MEDIA_BUCKET 存储绑定');
  if (!botToken) missing.push('TELEGRAM_BOT_TOKEN');
  if (!env.TELEGRAM_WEBHOOK_SECRET?.trim()) missing.push('TELEGRAM_WEBHOOK_SECRET');
  if (parseAdminIds(env.TELEGRAM_ADMIN_IDS).size === 0) missing.push('TELEGRAM_ADMIN_IDS');

  if (missing.length > 0) {
    return Response.json({
      ok: false,
      endpoint: 'telegram-webhook',
      storage: backend || 'none',
      configured: false,
      missing,
      message: `接口已连通，但尚缺少配置：${missing.join('、')}`,
    });
  }

  const expectedUrl = `${new URL(request.url).origin}/api/telegram/webhook`;
  const webhook = await fetchTelegramWebhookDiagnostic(botToken, expectedUrl);

  return Response.json({
    ok: webhook.tokenValid && webhook.bound && webhook.urlMatches && !webhook.lastErrorMessage,
    endpoint: 'telegram-webhook',
    storage: backend || 'none',
    configured: true,
    missing: [],
    webhook,
    message: webhook.diagnosticMessage,
  });
};

export const onRequestPost: PagesFunction = async ({ request, env }) => {
  const backend = getStorageBackend(env);
  const botToken = normalizeBotToken(env.TELEGRAM_BOT_TOKEN);
  const webhookSecret = env.TELEGRAM_WEBHOOK_SECRET?.trim();
  const adminIds = parseAdminIds(env.TELEGRAM_ADMIN_IDS);

  if (!backend || !botToken || !webhookSecret || adminIds.size === 0) {
    return Response.json(
      { ok: false, error: '存储绑定（MEDIA_KV 或 MEDIA_BUCKET）或 Telegram Bot 环境变量未完整配置。' },
      { status: 503 }
    );
  }

  const providedSecret = request.headers.get('X-Telegram-Bot-Api-Secret-Token') || '';
  if (!providedSecret || !timingSafeEqualStr(providedSecret, webhookSecret)) {
    return Response.json({ ok: false, error: 'Invalid webhook secret' }, { status: 401 });
  }

  let update: TelegramUpdate;
  try {
    update = (await request.json()) as TelegramUpdate;
  } catch {
    return Response.json({ ok: false, error: 'Invalid JSON payload' }, { status: 400 });
  }

  const adapter: BotStorageAdapter = {
    storageLabel: backend === 'r2' ? 'Cloudflare R2' : 'Cloudflare KV',
    maxBytes: backend === 'kv' ? 25 * 1024 * 1024 : 50 * 1024 * 1024,
    listItems: async () => {
      const listed = await listStoredMedia(env);
      return listed.items;
    },
    getItem: async (key) => getStoredMediaItem(env, key),
    deleteItem: async (key) => deleteStoredMedia(env, key),
    updateItemMeta: async (key, patch) => updateStoredMediaMeta(env, key, patch),
    putItem: async ({
      bytes,
      originalName,
      contentType,
      caption,
      uploaderId,
      uploaderUsername,
      width,
      height,
    }) => {
      const objectKey = generateObjectKey(originalName);
      const { title, category } = parseCaptionAndCategory(caption);
      const uploadedAt = new Date().toISOString();
      return putStoredMedia(env, objectKey, bytes, contentType, {
        originalName,
        title: title || originalName,
        caption,
        category,
        uploadedAt,
        source: 'telegram',
        uploaderId,
        uploaderUsername,
        ...(width ? { width: String(width) } : {}),
        ...(height ? { height: String(height) } : {}),
      });
    },
    createLinkItem: async ({
      externalUrl,
      title,
      category,
      caption,
      uploaderId,
      uploaderUsername,
    }) => {
      let hostLabel = 'download-link';
      try {
        hostLabel = new URL(externalUrl.trim()).hostname;
      } catch {
        hostLabel = 'download-link';
      }
      const objectKey = generateObjectKey(`${hostLabel}-link.json`);
      const uploadedAt = new Date().toISOString();
      return putStoredLink(env, objectKey, externalUrl, {
        originalName: hostLabel,
        title: title.trim() || hostLabel,
        caption: caption || '',
        category: category?.trim() || '驱动链接',
        uploadedAt,
        source: 'telegram',
        uploaderId,
        uploaderUsername,
      });
    },
    getBanner: async () => getStoredSiteBanner(env),
    setBanner: async (title, subtitle) => putStoredSiteBanner(env, title, subtitle),
    getAdminState: async (adminId) => readBotAdminState(env, adminId),
    setAdminState: async (adminId, state) => writeBotAdminState(env, adminId, state),
    clearAdminState: async (adminId) => clearBotAdminState(env, adminId),
  };

  const result = await handleTelegramWebhookUpdate({
    update,
    botToken,
    adminIds,
    siteOrigin: new URL(request.url).origin,
    adapter,
    isValidKey: isValidObjectKey,
    sanitizeFilename,
    parseCaptionAndCategory,
  });

  return Response.json(result.body, { status: result.status });
};
