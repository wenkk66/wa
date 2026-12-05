import type { PagesFunction } from '../../_types';
import {
  deleteStoredMedia,
  generateObjectKey,
  getStorageBackend,
  getStoredMediaItem,
  isValidObjectKey,
  listStoredMedia,
  parseAdminIds,
  parseCaptionAndCategory,
  putStoredMedia,
  sanitizeFilename,
  timingSafeEqualStr,
  updateStoredMediaMeta,
} from '../../_shared';
import {
  handleTelegramWebhookUpdate,
  type BotStorageAdapter,
  type TelegramUpdate,
} from '../../../lib/telegram-bot-ui';

export const onRequestGet: PagesFunction = async ({ env }) => {
  const backend = getStorageBackend(env);
  const missing: string[] = [];
  if (!backend) missing.push('MEDIA_KV 或 MEDIA_BUCKET 存储绑定');
  if (!env.TELEGRAM_BOT_TOKEN?.trim()) missing.push('TELEGRAM_BOT_TOKEN');
  if (!env.TELEGRAM_WEBHOOK_SECRET?.trim()) missing.push('TELEGRAM_WEBHOOK_SECRET');
  if (parseAdminIds(env.TELEGRAM_ADMIN_IDS).size === 0) missing.push('TELEGRAM_ADMIN_IDS');

  return Response.json({
    ok: missing.length === 0,
    endpoint: 'telegram-webhook',
    storage: backend || 'none',
    configured: missing.length === 0,
    missing,
    message:
      missing.length === 0
        ? 'Webhook 接口已就绪，请在 Telegram 发送 /start 或 /menu 呼出管理员键盘菜单。'
        : `接口已连通，但尚缺少配置：${missing.join('、')}`,
  });
};

export const onRequestPost: PagesFunction = async ({ request, env }) => {
  const backend = getStorageBackend(env);
  const botToken = env.TELEGRAM_BOT_TOKEN?.trim();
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
