import type { PagesFunction } from '../../_types';
import {
  generateObjectKey,
  isValidObjectKey,
  parseAdminIds,
  parseCaptionAndCategory,
  sanitizeFilename,
  timingSafeEqualStr,
} from '../../_shared';

interface TelegramUser {
  id: number;
  username?: string;
  first_name?: string;
}

interface TelegramPhotoSize {
  file_id: string;
  width: number;
  height: number;
  file_size?: number;
}

interface TelegramDocument {
  file_id: string;
  file_name?: string;
  mime_type?: string;
  file_size?: number;
}

interface TelegramMessage {
  message_id: number;
  from?: TelegramUser;
  chat: { id: number };
  caption?: string;
  text?: string;
  photo?: TelegramPhotoSize[];
  document?: TelegramDocument;
  video?: TelegramDocument;
  audio?: TelegramDocument;
}

interface TelegramUpdate {
  update_id: number;
  message?: TelegramMessage;
}

async function sendTelegramReply(token: string, chatId: number, text: string, replyToMessageId?: number) {
  await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      chat_id: chatId,
      text,
      reply_to_message_id: replyToMessageId,
      disable_web_page_preview: true,
    }),
  });
}

function guessMimeFromFilename(filename: string): string {
  const lower = filename.toLowerCase();
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.webp')) return 'image/webp';
  if (lower.endsWith('.gif')) return 'image/gif';
  if (lower.endsWith('.avif')) return 'image/avif';
  if (lower.endsWith('.pdf')) return 'application/pdf';
  if (lower.endsWith('.zip')) return 'application/zip';
  if (lower.endsWith('.mp4')) return 'video/mp4';
  return 'application/octet-stream';
}

export const onRequestPost: PagesFunction = async ({ request, env }) => {
  const botToken = env.TELEGRAM_BOT_TOKEN?.trim();
  const webhookSecret = env.TELEGRAM_WEBHOOK_SECRET?.trim();
  const adminIds = parseAdminIds(env.TELEGRAM_ADMIN_IDS);

  if (!botToken || !webhookSecret || adminIds.size === 0) {
    return Response.json(
      { ok: false, error: 'Telegram Bot 环境变量未完整配置。' },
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

  const msg = update.message;
  if (!msg || !msg.from) {
    return Response.json({ ok: true, ignored: true });
  }

  const senderId = String(msg.from.id);
  if (!adminIds.has(senderId)) {
    await sendTelegramReply(
      botToken,
      msg.chat.id,
      `未授权的操作请求。您的 Telegram ID (${senderId}) 不在管理员白名单中。`,
      msg.message_id
    );
    return Response.json({ ok: false, error: 'Unauthorized Telegram user' }, { status: 403 });
  }

  const siteOrigin = new URL(request.url).origin;

  // Handle text commands
  if (msg.text) {
    const cmd = msg.text.trim();
    if (cmd === '/start' || cmd === '/help') {
      await sendTelegramReply(
        botToken,
        msg.chat.id,
        [
          'R2 影像库管理员 Bot 已就绪：',
          '• 直接发送图片或文件（可附带文字说明与 #分类标签），系统将自动保存至 Cloudflare R2 并在网站展示。',
          '• /list — 查看最近 10 条归档文件',
          '• /delete <key> — 从 R2 删除指定文件',
        ].join('\n'),
        msg.message_id
      );
      return Response.json({ ok: true });
    }

    if (cmd === '/list') {
      const listed = await env.MEDIA_BUCKET.list({ limit: 20, include: ['customMetadata'] });
      const items = listed.objects
        .filter((o) => !o.key.startsWith('_system/'))
        .sort((a, b) => b.uploaded.getTime() - a.uploaded.getTime())
        .slice(0, 10);

      if (items.length === 0) {
        await sendTelegramReply(botToken, msg.chat.id, '当前 R2 存储桶暂无公开文件。', msg.message_id);
      } else {
        const lines = items.map((item, idx) => {
          const name = item.customMetadata?.originalName || item.key;
          const kb = (item.size / 1024).toFixed(1);
          return `${idx + 1}. ${name} (${kb} KB)\nKey: ${item.key}`;
        });
        await sendTelegramReply(botToken, msg.chat.id, `最近归档文件：\n\n${lines.join('\n\n')}`, msg.message_id);
      }
      return Response.json({ ok: true });
    }

    if (cmd.startsWith('/delete ')) {
      const keyToDelete = cmd.slice(8).trim();
      if (!isValidObjectKey(keyToDelete)) {
        await sendTelegramReply(botToken, msg.chat.id, '无效的文件 Key 格式。', msg.message_id);
        return Response.json({ ok: false, error: 'Invalid key' }, { status: 400 });
      }
      await env.MEDIA_BUCKET.delete(keyToDelete);
      await sendTelegramReply(botToken, msg.chat.id, `已从 R2 存储空间删除：${keyToDelete}`, msg.message_id);
      return Response.json({ ok: true, deleted: keyToDelete });
    }

    await sendTelegramReply(
      botToken,
      msg.chat.id,
      '请直接发送图片、原图文件或文档附件进行上传，或发送 /help 查看指令。',
      msg.message_id
    );
    return Response.json({ ok: true });
  }

  // Extract highest-res photo or document/video/audio
  let fileId = '';
  let originalFilename = '';
  let contentType = '';
  let width: number | undefined;
  let height: number | undefined;

  if (msg.photo && msg.photo.length > 0) {
    const largest = msg.photo[msg.photo.length - 1];
    fileId = largest.file_id;
    width = largest.width;
    height = largest.height;
    originalFilename = `telegram-photo-${msg.message_id}.jpg`;
    contentType = 'image/jpeg';
  } else {
    const attachment = msg.document || msg.video || msg.audio;
    if (!attachment) {
      return Response.json({ ok: true, ignored: true });
    }
    fileId = attachment.file_id;
    originalFilename = sanitizeFilename(attachment.file_name || `telegram-file-${msg.message_id}`);
    contentType = attachment.mime_type || guessMimeFromFilename(originalFilename);
  }

  // Call Telegram getFile API
  const getFileResp = await fetch(
    `https://api.telegram.org/bot${botToken}/getFile?file_id=${encodeURIComponent(fileId)}`
  );
  const getFileJson = (await getFileResp.json()) as {
    ok: boolean;
    result?: { file_path?: string; file_size?: number };
  };

  const remotePath = getFileJson.result?.file_path;
  if (!getFileJson.ok || !remotePath || remotePath.includes('..') || remotePath.startsWith('http')) {
    await sendTelegramReply(botToken, msg.chat.id, '获取 Telegram 文件元数据失败。', msg.message_id);
    return Response.json({ ok: false, error: 'Telegram getFile failed' }, { status: 502 });
  }

  const fileResp = await fetch(`https://api.telegram.org/file/bot${botToken}/${remotePath}`);
  if (!fileResp.ok) {
    await sendTelegramReply(botToken, msg.chat.id, '下载 Telegram 文件内容失败。', msg.message_id);
    return Response.json({ ok: false, error: 'Telegram file download failed' }, { status: 502 });
  }

  const fileBytes = await fileResp.arrayBuffer();
  const objectKey = generateObjectKey(originalFilename);
  const { title, category } = parseCaptionAndCategory(msg.caption);
  const uploadedAt = new Date().toISOString();

  await env.MEDIA_BUCKET.put(objectKey, fileBytes, {
    httpMetadata: {
      contentType,
      cacheControl: 'public, max-age=31536000, immutable',
    },
    customMetadata: {
      originalName: originalFilename,
      title: title || originalFilename,
      caption: msg.caption || '',
      category,
      contentType,
      uploadedAt,
      source: 'telegram',
      uploaderId: senderId,
      uploaderUsername: msg.from.username ? `@${msg.from.username}` : msg.from.first_name || senderId,
      ...(width ? { width: String(width) } : {}),
      ...(height ? { height: String(height) } : {}),
    },
  });

  const downloadLink = `${siteOrigin}/api/media/${encodeURIComponent(objectKey)}?download=1`;
  await sendTelegramReply(
    botToken,
    msg.chat.id,
    [
      '已保存至 Cloudflare R2 并在网站展示：',
      `名称：${title || originalFilename}`,
      `分类：${category}`,
      `大小：${(fileBytes.byteLength / 1024).toFixed(1)} KB`,
      `下载：${downloadLink}`,
      `Key：${objectKey}`,
    ].join('\n'),
    msg.message_id
  );

  return Response.json({ ok: true, key: objectKey });
};
