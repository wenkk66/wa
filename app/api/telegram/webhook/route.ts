import { NextRequest, NextResponse } from 'next/server';
import {
  deleteMediaObject,
  isValidObjectKey,
  listMediaItems,
  parseTelegramAdminIds,
  sanitizeFilename,
  saveMediaObject,
  timingSafeEqualStr,
} from '@/lib/storage';

interface TelegramUser {
  id: number;
  username?: string;
  first_name?: string;
}

interface TelegramPhotoSize {
  file_id: string;
  width: number;
  height: number;
}

interface TelegramDocument {
  file_id: string;
  file_name?: string;
  mime_type?: string;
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
  if (lower.endsWith('.pdf')) return 'application/pdf';
  if (lower.endsWith('.zip')) return 'application/zip';
  return 'application/octet-stream';
}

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
        ? 'Webhook 接口已就绪，请通过 Telegram setWebhook（POST）推送消息。'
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

  const msg = update.message;
  if (!msg || !msg.from) {
    return NextResponse.json({ ok: true, ignored: true });
  }

  const senderId = String(msg.from.id);
  if (!adminIds.has(senderId)) {
    await sendTelegramReply(
      botToken,
      msg.chat.id,
      `未授权的操作请求。您的 Telegram ID (${senderId}) 不在管理员白名单中。`,
      msg.message_id
    );
    return NextResponse.json({ ok: false, error: 'Unauthorized Telegram user' }, { status: 403 });
  }

  if (msg.text) {
    const cmd = msg.text.trim();
    if (cmd === '/start' || cmd === '/help') {
      await sendTelegramReply(
        botToken,
        msg.chat.id,
        '请直接发送图片或文件上传至归档库，或使用 /list 与 /delete <key> 管理文件。',
        msg.message_id
      );
      return NextResponse.json({ ok: true });
    }
    if (cmd === '/list') {
      const { items } = await listMediaItems();
      const lines = items.slice(0, 10).map((it, idx) => `${idx + 1}. ${it.originalName} (${it.key})`);
      await sendTelegramReply(botToken, msg.chat.id, lines.join('\n') || '暂无文件', msg.message_id);
      return NextResponse.json({ ok: true });
    }
    if (cmd.startsWith('/delete ')) {
      const key = cmd.slice(8).trim();
      if (!isValidObjectKey(key)) {
        await sendTelegramReply(botToken, msg.chat.id, '无效的文件 Key', msg.message_id);
        return NextResponse.json({ ok: false, error: 'Invalid key' }, { status: 400 });
      }
      await deleteMediaObject(key);
      await sendTelegramReply(botToken, msg.chat.id, `已删除：${key}`, msg.message_id);
      return NextResponse.json({ ok: true });
    }
  }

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
      return NextResponse.json({ ok: true, ignored: true });
    }
    fileId = attachment.file_id;
    originalFilename = sanitizeFilename(attachment.file_name || `telegram-file-${msg.message_id}`);
    contentType = attachment.mime_type || guessMimeFromFilename(originalFilename);
  }

  const getFileResp = await fetch(
    `https://api.telegram.org/bot${botToken}/getFile?file_id=${encodeURIComponent(fileId)}`
  );
  const getFileJson = (await getFileResp.json()) as {
    ok: boolean;
    result?: { file_path?: string };
  };

  const remotePath = getFileJson.result?.file_path;
  if (!getFileJson.ok || !remotePath || remotePath.includes('..') || remotePath.startsWith('http')) {
    await sendTelegramReply(botToken, msg.chat.id, '获取 Telegram 文件失败。', msg.message_id);
    return NextResponse.json({ ok: false, error: 'getFile failed' }, { status: 502 });
  }

  const fileResp = await fetch(`https://api.telegram.org/file/bot${botToken}/${remotePath}`);
  if (!fileResp.ok) {
    await sendTelegramReply(botToken, msg.chat.id, '下载 Telegram 文件失败。', msg.message_id);
    return NextResponse.json({ ok: false, error: 'file download failed' }, { status: 502 });
  }

  const buffer = Buffer.from(await fileResp.arrayBuffer());
  const item = await saveMediaObject({
    buffer,
    originalName: originalFilename,
    contentType,
    caption: msg.caption,
    source: 'telegram',
    uploader: msg.from.username ? `@${msg.from.username}` : msg.from.first_name || senderId,
    width,
    height,
  });

  const origin = req.nextUrl.origin;
  await sendTelegramReply(
    botToken,
    msg.chat.id,
    `已保存至存储空间：\n名称：${item.title}\n下载：${origin}${item.downloadUrl}`,
    msg.message_id
  );

  return NextResponse.json({ ok: true, key: item.key });
}
