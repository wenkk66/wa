export interface BotMediaItem {
  key: string;
  originalName: string;
  title: string;
  caption: string;
  category: string;
  kind: 'image' | 'file';
  contentType: string;
  size: number;
  uploadedAt: string;
  source: string;
  uploader: string;
  width?: number;
  height?: number;
  url: string;
  downloadUrl: string;
}

export interface TelegramUser {
  id: number;
  username?: string;
  first_name?: string;
}

export interface TelegramPhotoSize {
  file_id: string;
  width: number;
  height: number;
  file_size?: number;
}

export interface TelegramDocument {
  file_id: string;
  file_name?: string;
  mime_type?: string;
  file_size?: number;
}

export interface TelegramMessage {
  message_id: number;
  from?: TelegramUser;
  chat: { id: number };
  caption?: string;
  text?: string;
  photo?: TelegramPhotoSize[];
  document?: TelegramDocument;
  video?: TelegramDocument;
  audio?: TelegramDocument;
  reply_to_message?: {
    message_id: number;
    text?: string;
    caption?: string;
  };
}

export interface TelegramCallbackQuery {
  id: string;
  from: TelegramUser;
  message?: {
    message_id: number;
    chat: { id: number };
    text?: string;
    caption?: string;
  };
  data?: string;
}

export interface TelegramUpdate {
  update_id: number;
  message?: TelegramMessage;
  callback_query?: TelegramCallbackQuery;
}

export interface InlineButton {
  text: string;
  url?: string;
  callback_data?: string;
}

export interface BotStorageAdapter {
  storageLabel: string;
  maxBytes: number;
  listItems: () => Promise<BotMediaItem[]>;
  getItem: (key: string) => Promise<BotMediaItem | null>;
  deleteItem: (key: string) => Promise<void>;
  updateItemMeta: (
    key: string,
    patch: { title?: string; category?: string; caption?: string }
  ) => Promise<BotMediaItem | null>;
  putItem: (params: {
    bytes: ArrayBuffer;
    originalName: string;
    contentType: string;
    caption: string;
    uploaderId: string;
    uploaderUsername: string;
    width?: number;
    height?: number;
  }) => Promise<BotMediaItem>;
}

export const PRESET_CATEGORIES = [
  '建筑摄影',
  '自然风光',
  '纪实街拍',
  '静物器物',
  '文档资源',
  '归档',
];

export const ADMIN_REPLY_KEYBOARD = {
  keyboard: [
    [{ text: '📂 媒体列表' }, { text: '📊 存储统计' }],
    [{ text: '🖼 仅看图片' }, { text: '📎 仅看文件' }],
    [{ text: '🏷 分类筛选' }, { text: '❓ 使用帮助' }],
  ],
  resize_keyboard: true,
  is_persistent: true,
};

const PAGE_SIZE = 5;

function fnv1a32(str: string, seed = 0x811c9dc5): number {
  let hash = seed >>> 0;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash >>> 0;
}

export function shortHash8(str: string): string {
  return fnv1a32(str, 0x811c9dc5).toString(16).padStart(8, '0');
}

export function shortHash16(str: string): string {
  const hi = fnv1a32(str, 0x811c9dc5).toString(16).padStart(8, '0');
  const lo = fnv1a32(`${str}:v2`, 0x9e3779b9).toString(16).padStart(8, '0');
  return `${hi}${lo}`;
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const idx = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / Math.pow(1024, idx);
  return `${value >= 100 || idx === 0 ? value.toFixed(0) : value.toFixed(1)} ${units[idx]}`;
}

export function formatCstTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const cst = new Date(d.getTime() + 8 * 60 * 60 * 1000);
  const y = cst.getUTCFullYear();
  const m = String(cst.getUTCMonth() + 1).padStart(2, '0');
  const day = String(cst.getUTCDate()).padStart(2, '0');
  const hh = String(cst.getUTCHours()).padStart(2, '0');
  const mm = String(cst.getUTCMinutes()).padStart(2, '0');
  return `${y}/${m}/${day} ${hh}:${mm}`;
}

export function truncateLabel(text: string, maxLen = 16): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, Math.max(1, maxLen - 1))}…`;
}

export function isTelegramPublicOrigin(origin: string): boolean {
  try {
    const parsed = new URL(origin);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
    const host = parsed.hostname.toLowerCase();
    if (host === 'localhost' || host === '127.0.0.1' || host === '0.0.0.0') return false;
    return true;
  } catch {
    return false;
  }
}

export function guessMimeFromFilename(filename: string): string {
  const lower = filename.toLowerCase();
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.webp')) return 'image/webp';
  if (lower.endsWith('.gif')) return 'image/gif';
  if (lower.endsWith('.avif')) return 'image/avif';
  if (lower.endsWith('.svg')) return 'image/svg+xml';
  if (lower.endsWith('.pdf')) return 'application/pdf';
  if (lower.endsWith('.zip')) return 'application/zip';
  if (lower.endsWith('.mp4')) return 'video/mp4';
  if (lower.endsWith('.mp3')) return 'audio/mpeg';
  return 'application/octet-stream';
}

export function normalizeBotToken(raw?: string): string {
  if (!raw) return '';
  return raw.trim().replace(/^bot(?=\d+:)/i, '');
}

async function callTelegramApi(
  token: string,
  method: string,
  body: Record<string, unknown>
): Promise<{ ok: boolean; description?: string }> {
  const cleanToken = normalizeBotToken(token);
  try {
    const resp = await fetch(`https://api.telegram.org/bot${cleanToken}/${method}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const json = (await resp.json().catch(() => ({}))) as {
      ok?: boolean;
      description?: string;
    };
    if (!resp.ok || !json.ok) {
      console.error('[telegram-api]', method, resp.status, json.description || 'unknown error');
      return { ok: false, description: json.description || `HTTP ${resp.status}` };
    }
    return { ok: true };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'network error';
    console.error('[telegram-api]', method, msg);
    return { ok: false, description: msg };
  }
}

export async function fetchTelegramWebhookDiagnostic(
  rawToken: string,
  expectedUrl: string
): Promise<{
  tokenValid: boolean;
  bound: boolean;
  urlMatches: boolean;
  boundUrl: string | null;
  expectedUrl: string;
  pendingUpdateCount: number;
  allowedUpdates: string[];
  lastErrorMessage: string | null;
  diagnosticMessage: string;
}> {
  const token = normalizeBotToken(rawToken);
  try {
    const resp = await fetch(`https://api.telegram.org/bot${token}/getWebhookInfo`, {
      method: 'GET',
    });
    const data = (await resp.json().catch(() => ({}))) as {
      ok?: boolean;
      description?: string;
      result?: {
        url?: string;
        pending_update_count?: number;
        last_error_message?: string;
        allowed_updates?: string[];
      };
    };

    if (!resp.ok || !data.ok || !data.result) {
      return {
        tokenValid: false,
        bound: false,
        urlMatches: false,
        boundUrl: null,
        expectedUrl,
        pendingUpdateCount: 0,
        allowedUpdates: [],
        lastErrorMessage: data.description || `HTTP ${resp.status}`,
        diagnosticMessage: `TELEGRAM_BOT_TOKEN 无效或被拒绝（${data.description || resp.status}），请检查 @BotFather 提供的令牌是否正确。`,
      };
    }

    const boundUrl = data.result.url || '';
    const bound = Boolean(boundUrl);
    const urlMatches = boundUrl === expectedUrl;
    const pendingUpdateCount = data.result.pending_update_count ?? 0;
    const lastErrorMessage = data.result.last_error_message || null;
    const allowedUpdates = data.result.allowed_updates || [];

    let diagnosticMessage = '';
    if (!bound) {
      diagnosticMessage = `尚未绑定 Telegram Webhook！请调用 setWebhook 将地址设为：${expectedUrl}`;
    } else if (!urlMatches) {
      diagnosticMessage = `当前 Webhook 绑定到了旧地址（${boundUrl}），与本网站不一致，请重新绑定为：${expectedUrl}`;
    } else if (lastErrorMessage && lastErrorMessage.includes('401')) {
      diagnosticMessage =
        'Webhook 校验密钥不匹配（401）：绑定 setWebhook 时的 secret_token 与当前环境变量 TELEGRAM_WEBHOOK_SECRET 不一致，请重新绑定一次。';
    } else if (lastErrorMessage) {
      diagnosticMessage = `Telegram 最近一次推送报错：${lastErrorMessage}`;
    } else if (allowedUpdates.length > 0 && !allowedUpdates.includes('callback_query')) {
      diagnosticMessage =
        'Webhook 已连通，但 allowed_updates 缺少 callback_query，请重新绑定一次以启用帖子按钮。';
    } else {
      diagnosticMessage =
        'Webhook 已成功绑定且连通正常！若 Bot 仍无回复，请核对 TELEGRAM_ADMIN_IDS 是否为你本人的纯数字 Telegram ID，并在 Bot 对话框发送 /start。';
    }

    return {
      tokenValid: true,
      bound,
      urlMatches,
      boundUrl: boundUrl || null,
      expectedUrl,
      pendingUpdateCount,
      allowedUpdates,
      lastErrorMessage,
      diagnosticMessage,
    };
  } catch (err) {
    return {
      tokenValid: false,
      bound: false,
      urlMatches: false,
      boundUrl: null,
      expectedUrl,
      pendingUpdateCount: 0,
      allowedUpdates: [],
      lastErrorMessage: err instanceof Error ? err.message : '请求 Telegram API 失败',
      diagnosticMessage: '无法连接 Telegram API 检测 Webhook 状态，请稍后重试。',
    };
  }
}

export async function sendBotMessage(
  token: string,
  chatId: number,
  text: string,
  options?: {
    replyToMessageId?: number;
    replyMarkup?: unknown;
  }
) {
  return callTelegramApi(token, 'sendMessage', {
    chat_id: chatId,
    text,
    ...(options?.replyToMessageId ? { reply_to_message_id: options.replyToMessageId } : {}),
    ...(options?.replyMarkup ? { reply_markup: options.replyMarkup } : {}),
    disable_web_page_preview: true,
  });
}

export async function editBotMessage(
  token: string,
  chatId: number,
  messageId: number,
  text: string,
  inlineKeyboard?: InlineButton[][]
) {
  return callTelegramApi(token, 'editMessageText', {
    chat_id: chatId,
    message_id: messageId,
    text,
    ...(inlineKeyboard ? { reply_markup: { inline_keyboard: inlineKeyboard } } : {}),
    disable_web_page_preview: true,
  });
}

export async function editBotReplyMarkup(
  token: string,
  chatId: number,
  messageId: number,
  inlineKeyboard: InlineButton[][]
) {
  return callTelegramApi(token, 'editMessageReplyMarkup', {
    chat_id: chatId,
    message_id: messageId,
    reply_markup: { inline_keyboard: inlineKeyboard },
  });
}

export async function answerBotCallback(
  token: string,
  callbackQueryId: string,
  text?: string,
  showAlert = false
) {
  return callTelegramApi(token, 'answerCallbackQuery', {
    callback_query_id: callbackQueryId,
    ...(text ? { text } : {}),
    ...(showAlert ? { show_alert: true } : {}),
  });
}

export async function registerBotCommands(token: string) {
  try {
    await callTelegramApi(token, 'setMyCommands', {
      commands: [
        { command: 'menu', description: '打开底部管理键盘菜单' },
        { command: 'list', description: '查看最近媒体帖子列表' },
        { command: 'images', description: '仅看图片归档' },
        { command: 'files', description: '仅看下载文件归档' },
        { command: 'categories', description: '按分类标签筛选帖子' },
        { command: 'stats', description: '查看存储容量与统计' },
        { command: 'help', description: '查看管理员功能说明' },
        { command: 'hide', description: '收起底部键盘菜单' },
      ],
    });
  } catch {
    // Non-critical command registration
  }
}

function getAllCategories(items: BotMediaItem[]): string[] {
  const set = new Set<string>(PRESET_CATEGORIES);
  for (const item of items) {
    if (item.category && item.category.trim()) {
      set.add(item.category.trim());
    }
  }
  return Array.from(set);
}

function buildPostInlineKeyboard(
  item: BotMediaItem,
  siteOrigin: string,
  backCtx?: { filter: string; page: number; catHash: string }
): InlineButton[][] {
  const itemId = shortHash16(item.key);
  const publicUrl = isTelegramPublicOrigin(siteOrigin);
  const previewUrl = `${siteOrigin}/?item=${encodeURIComponent(item.key)}`;
  const downloadUrl = `${siteOrigin}${item.downloadUrl}`;

  const rows: InlineButton[][] = [];
  if (publicUrl) {
    rows.push([
      { text: '👁 在线预览', url: previewUrl },
      { text: '⬇️ 原文件下载', url: downloadUrl },
    ]);
  }

  const backSuffix = backCtx ? `:${backCtx.filter}:${backCtx.page}:${backCtx.catHash}` : '';
  rows.push([
    { text: '🏷 修改分类', callback_data: `cm:${itemId}${backSuffix}` },
    { text: '🗑 删除帖子', callback_data: `ad:${itemId}${backSuffix}` },
  ]);

  const navRow: InlineButton[] = [
    {
      text: backCtx ? '⬅️ 返回列表' : '📂 管理列表',
      callback_data: backCtx
        ? `l:${backCtx.filter}:${backCtx.page}:${backCtx.catHash}`
        : 'l:a:0:-',
    },
  ];
  if (publicUrl) {
    navRow.push({ text: '🌐 打开归档站', url: siteOrigin });
  }
  rows.push(navRow);

  return rows;
}

function formatPostCardText(
  item: BotMediaItem,
  storageLabel: string,
  siteOrigin: string,
  headerLabel?: string
): string {
  const kindEmoji = item.kind === 'image' ? '🖼' : '📎';
  const lines = [
    headerLabel || `${kindEmoji} ${item.kind === 'image' ? '图片帖子详情' : '文件帖子详情'}`,
    '',
    `标题：${item.title}`,
    `分类：#${item.category}`,
    `文件：${item.originalName}`,
    `大小：${formatBytes(item.size)}`,
    `存储：${storageLabel}`,
    `时间：${formatCstTime(item.uploadedAt)}`,
    `上传：${item.uploader}`,
    `Key：${item.key}`,
  ];

  if (item.caption && item.caption !== item.title) {
    lines.push(`附言：${item.caption}`);
  }
  if (!isTelegramPublicOrigin(siteOrigin)) {
    lines.push(`下载：${siteOrigin}${item.downloadUrl}`);
  }
  lines.push('', '💡 直接“回复”本消息发送「新标题 #新分类」即可修改。');
  return lines.join('\n');
}

function buildHomePanel(siteOrigin: string, storageLabel: string): {
  text: string;
  inlineKeyboard: InlineButton[][];
} {
  const publicUrl = isTelegramPublicOrigin(siteOrigin);
  const text = [
    '🎛 归档站管理员控制台已就绪',
    `当前存储后端：${storageLabel}`,
    '',
    '📌 使用方式：',
    '• 直接发送图片、原图或任意文件即可发布帖子（附言写「标题 #分类」自动归类）。',
    '• 点击下方底部键盘菜单，可快速浏览列表、按分类筛选、查看容量统计。',
    '• 每条帖子卡片下方均带「在线预览 / 原文件下载 / 修改分类 / 删除」按钮。',
    '• 回复任意帖子卡片并发送「新标题 #新分类」，可快速改名或换标签。',
    '• 额外指令：/search 关键词、/delete <key>、/hide（收起键盘）。',
  ].join('\n');

  const inlineKeyboard: InlineButton[][] = [
    [
      { text: '📂 媒体列表', callback_data: 'l:a:0:-' },
      { text: '📊 存储统计', callback_data: 'm:stats' },
    ],
    [
      { text: '🖼 仅看图片', callback_data: 'l:i:0:-' },
      { text: '📎 仅看文件', callback_data: 'l:f:0:-' },
      { text: '🏷 分类筛选', callback_data: 'm:cats' },
    ],
  ];
  if (publicUrl) {
    inlineKeyboard.push([{ text: '🌐 打开线上归档网站', url: siteOrigin }]);
  }
  return { text, inlineKeyboard };
}

function buildStatsPanel(
  items: BotMediaItem[],
  storageLabel: string,
  siteOrigin: string
): { text: string; inlineKeyboard: InlineButton[][] } {
  const imageCount = items.filter((i) => i.kind === 'image').length;
  const fileCount = items.filter((i) => i.kind === 'file').length;
  const totalBytes = items.reduce((acc, i) => acc + i.size, 0);

  const catCounts = new Map<string, number>();
  for (const item of items) {
    const cat = item.category || '归档';
    catCounts.set(cat, (catCounts.get(cat) || 0) + 1);
  }
  const catSummary = Array.from(catCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([name, count]) => `  • #${name}：${count} 项`)
    .join('\n');

  const text = [
    '📊 存储空间统计报告',
    '',
    `存储引擎：${storageLabel}`,
    `归档总数：${items.length} 条`,
    `图片数量：${imageCount} 张`,
    `文件数量：${fileCount} 份`,
    `占用容量：${formatBytes(totalBytes)}`,
    ...(catSummary ? ['', '分类分布：', catSummary] : []),
  ].join('\n');

  const inlineKeyboard: InlineButton[][] = [
    [
      { text: '📂 打开列表', callback_data: 'l:a:0:-' },
      { text: '🏷 分类筛选', callback_data: 'm:cats' },
    ],
    [{ text: '🔄 刷新统计', callback_data: 'm:stats' }],
  ];
  if (isTelegramPublicOrigin(siteOrigin)) {
    inlineKeyboard.push([{ text: '🌐 打开归档站', url: siteOrigin }]);
  }
  return { text, inlineKeyboard };
}

function buildCategoriesPanel(items: BotMediaItem[]): {
  text: string;
  inlineKeyboard: InlineButton[][];
} {
  const counts = new Map<string, number>();
  for (const item of items) {
    const cat = item.category?.trim() || '归档';
    counts.set(cat, (counts.get(cat) || 0) + 1);
  }
  const categories = Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);

  if (categories.length === 0) {
    return {
      text: '🏷 暂无任何分类帖子，请先发送图片或文件上传。',
      inlineKeyboard: [[{ text: '📂 查看列表', callback_data: 'l:a:0:-' }]],
    };
  }

  const inlineKeyboard: InlineButton[][] = [];
  for (let i = 0; i < categories.length; i += 2) {
    const row: InlineButton[] = [];
    for (const [name, count] of categories.slice(i, i + 2)) {
      row.push({
        text: `#${truncateLabel(name, 10)} (${count})`,
        callback_data: `l:c:0:${shortHash8(name)}`,
      });
    }
    inlineKeyboard.push(row);
  }
  inlineKeyboard.push([
    { text: '📂 全部帖子', callback_data: 'l:a:0:-' },
    { text: '📊 统计', callback_data: 'm:stats' },
  ]);

  return {
    text: `🏷 分类筛选（共 ${categories.length} 个分类）\n点击下方按钮查看对应分类下的帖子：`,
    inlineKeyboard,
  };
}

function buildListPanel(
  allItems: BotMediaItem[],
  filter: string,
  rawPage: number,
  catHash: string
): { text: string; inlineKeyboard: InlineButton[][] } {
  let filtered = allItems;
  let titlePrefix = '📂 全部媒体帖子';

  if (filter === 'i') {
    filtered = allItems.filter((item) => item.kind === 'image');
    titlePrefix = '🖼 图片帖子列表';
  } else if (filter === 'f') {
    filtered = allItems.filter((item) => item.kind === 'file');
    titlePrefix = '📎 文件帖子列表';
  } else if (filter === 'c' && catHash && catHash !== '-') {
    const matchedCat =
      getAllCategories(allItems).find((cat) => shortHash8(cat) === catHash) || '';
    if (matchedCat) {
      filtered = allItems.filter((item) => item.category === matchedCat);
      titlePrefix = `🏷 分类 #${matchedCat}`;
    }
  }

  if (filtered.length === 0) {
    return {
      text: `${titlePrefix}\n\n当前暂无符合条件的帖子。直接向 Bot 发送图片或文件即可添加。`,
      inlineKeyboard: [
        [
          { text: '📂 全部帖子', callback_data: 'l:a:0:-' },
          { text: '🏷 切换分类', callback_data: 'm:cats' },
        ],
      ],
    };
  }

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const page = Math.min(Math.max(0, rawPage), totalPages - 1);
  const slice = filtered.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);

  const lines = [
    `${titlePrefix}（共 ${filtered.length} 项 · 第 ${page + 1}/${totalPages} 页）`,
    '点击下方序号按钮可展开帖子并预览、下载、改分类或删除：',
    '',
  ];

  slice.forEach((item, idx) => {
    const num = page * PAGE_SIZE + idx + 1;
    const emoji = item.kind === 'image' ? '🖼' : '📎';
    lines.push(
      `${num}. ${emoji} 【${item.category}】${truncateLabel(item.title, 26)}`,
      `    ${truncateLabel(item.originalName, 24)} · ${formatBytes(item.size)} · ${formatCstTime(item.uploadedAt)}`
    );
  });

  const inlineKeyboard: InlineButton[][] = [];
  for (let i = 0; i < slice.length; i += 2) {
    const row: InlineButton[] = [];
    for (let j = 0; j < 2 && i + j < slice.length; j++) {
      const item = slice[i + j];
      const num = page * PAGE_SIZE + i + j + 1;
      row.push({
        text: `${num}. ${truncateLabel(item.title, 10)}`,
        callback_data: `v:${shortHash16(item.key)}:${filter}:${page}:${catHash}`,
      });
    }
    inlineKeyboard.push(row);
  }

  if (totalPages > 1) {
    const navRow: InlineButton[] = [];
    if (page > 0) {
      navRow.push({
        text: '⬅️ 上一页',
        callback_data: `l:${filter}:${page - 1}:${catHash}`,
      });
    }
    navRow.push({
      text: `${page + 1} / ${totalPages}`,
      callback_data: 'noop',
    });
    if (page < totalPages - 1) {
      navRow.push({
        text: '➡️ 下一页',
        callback_data: `l:${filter}:${page + 1}:${catHash}`,
      });
    }
    inlineKeyboard.push(navRow);
  }

  inlineKeyboard.push([
    { text: '🔄 刷新', callback_data: `l:${filter}:${page}:${catHash}` },
    { text: '🏷 分类', callback_data: 'm:cats' },
    { text: '📊 统计', callback_data: 'm:stats' },
  ]);

  return { text: lines.join('\n'), inlineKeyboard };
}

function buildCategoryPickerKeyboard(
  allItems: BotMediaItem[],
  item: BotMediaItem,
  backCtx?: { filter: string; page: number; catHash: string }
): InlineButton[][] {
  const itemId = shortHash16(item.key);
  const categories = getAllCategories(allItems).slice(0, 10);
  const backSuffix = backCtx ? `:${backCtx.filter}:${backCtx.page}:${backCtx.catHash}` : '';

  const rows: InlineButton[][] = [];
  for (let i = 0; i < categories.length; i += 2) {
    const row: InlineButton[] = [];
    for (const cat of categories.slice(i, i + 2)) {
      const active = cat === item.category;
      row.push({
        text: `${active ? '✓ ' : '#'}${truncateLabel(cat, 10)}`,
        callback_data: `sc:${shortHash8(cat)}:${itemId}${backSuffix}`,
      });
    }
    rows.push(row);
  }
  rows.push([{ text: '⬅️ 返回帖子', callback_data: `v:${itemId}${backSuffix}` }]);
  return rows;
}

function parseBackCtx(parts: string[], startIndex: number) {
  if (parts.length >= startIndex + 3) {
    return {
      filter: parts[startIndex] || 'a',
      page: Number.parseInt(parts[startIndex + 1] || '0', 10) || 0,
      catHash: parts[startIndex + 2] || '-',
    };
  }
  return undefined;
}

function extractKeyFromReplyMessage(replyText?: string): string | null {
  if (!replyText) return null;
  const match = replyText.match(/(?:^|\n)Key[：:]\s*([a-zA-Z0-9][a-zA-Z0-9._-]{0,179})\s*(?:\n|$)/);
  return match ? match[1] : null;
}

export async function handleTelegramWebhookUpdate(params: {
  update: TelegramUpdate;
  botToken: string;
  adminIds: Set<string>;
  siteOrigin: string;
  adapter: BotStorageAdapter;
  isValidKey: (key: string) => boolean;
  sanitizeFilename: (name: string) => string;
  parseCaptionAndCategory: (caption?: string) => { title: string; category: string };
}): Promise<{ status: number; body: Record<string, unknown> }> {
  const {
    update,
    botToken,
    adminIds,
    siteOrigin,
    adapter,
    isValidKey,
    sanitizeFilename,
    parseCaptionAndCategory,
  } = params;

  if (update.callback_query) {
    const cq = update.callback_query;
    const senderId = String(cq.from.id);
    if (!adminIds.has(senderId)) {
      await answerBotCallback(
        botToken,
        cq.id,
        `无权限操作（您的 ID: ${senderId} 不在管理员白名单中）`,
        true
      );
      return { status: 403, body: { ok: false, error: 'Unauthorized Telegram user' } };
    }

    const data = cq.data || '';
    const chatId = cq.message?.chat.id;
    const messageId = cq.message?.message_id;

    if (!chatId || !messageId || data === 'noop') {
      await answerBotCallback(botToken, cq.id);
      return { status: 200, body: { ok: true } };
    }

    const parts = data.split(':');
    const action = parts[0];

    if (action === 'm') {
      const sub = parts[1];
      if (sub === 'home') {
        const panel = buildHomePanel(siteOrigin, adapter.storageLabel);
        await editBotMessage(botToken, chatId, messageId, panel.text, panel.inlineKeyboard);
        await answerBotCallback(botToken, cq.id);
        return { status: 200, body: { ok: true } };
      }
      if (sub === 'stats') {
        const items = await adapter.listItems();
        const panel = buildStatsPanel(items, adapter.storageLabel, siteOrigin);
        await editBotMessage(botToken, chatId, messageId, panel.text, panel.inlineKeyboard);
        await answerBotCallback(botToken, cq.id, '统计已刷新');
        return { status: 200, body: { ok: true } };
      }
      if (sub === 'cats') {
        const items = await adapter.listItems();
        const panel = buildCategoriesPanel(items);
        await editBotMessage(botToken, chatId, messageId, panel.text, panel.inlineKeyboard);
        await answerBotCallback(botToken, cq.id);
        return { status: 200, body: { ok: true } };
      }
    }

    if (action === 'l') {
      const filter = parts[1] || 'a';
      const page = Number.parseInt(parts[2] || '0', 10) || 0;
      const catHash = parts[3] || '-';
      const items = await adapter.listItems();
      const panel = buildListPanel(items, filter, page, catHash);
      await editBotMessage(botToken, chatId, messageId, panel.text, panel.inlineKeyboard);
      await answerBotCallback(botToken, cq.id);
      return { status: 200, body: { ok: true } };
    }

    if (action === 'v') {
      const itemId = parts[1] || '';
      const backCtx = parseBackCtx(parts, 2);
      const items = await adapter.listItems();
      const target = items.find((it) => shortHash16(it.key) === itemId || it.key === itemId);
      if (!target) {
        await answerBotCallback(botToken, cq.id, '该帖子已被删除或不存在', true);
        return { status: 200, body: { ok: true } };
      }
      const text = formatPostCardText(target, adapter.storageLabel, siteOrigin);
      const kb = buildPostInlineKeyboard(target, siteOrigin, backCtx);
      await editBotMessage(botToken, chatId, messageId, text, kb);
      await answerBotCallback(botToken, cq.id);
      return { status: 200, body: { ok: true } };
    }

    if (action === 'cm') {
      const itemId = parts[1] || '';
      const backCtx = parseBackCtx(parts, 2);
      const items = await adapter.listItems();
      const target = items.find((it) => shortHash16(it.key) === itemId || it.key === itemId);
      if (!target) {
        await answerBotCallback(botToken, cq.id, '帖子不存在', true);
        return { status: 200, body: { ok: true } };
      }
      const pickerKb = buildCategoryPickerKeyboard(items, target, backCtx);
      await editBotReplyMarkup(botToken, chatId, messageId, pickerKb);
      await answerBotCallback(botToken, cq.id, '请选择新分类');
      return { status: 200, body: { ok: true } };
    }

    if (action === 'sc') {
      const catHash = parts[1] || '';
      const itemId = parts[2] || '';
      const backCtx = parseBackCtx(parts, 3);
      const items = await adapter.listItems();
      const target = items.find((it) => shortHash16(it.key) === itemId || it.key === itemId);
      if (!target) {
        await answerBotCallback(botToken, cq.id, '帖子不存在', true);
        return { status: 200, body: { ok: true } };
      }
      const newCategory = getAllCategories(items).find((cat) => shortHash8(cat) === catHash);
      if (!newCategory) {
        await answerBotCallback(botToken, cq.id, '未找到对应分类', true);
        return { status: 200, body: { ok: true } };
      }
      const updated = await adapter.updateItemMeta(target.key, { category: newCategory });
      const finalItem = updated || { ...target, category: newCategory };
      const text = formatPostCardText(
        finalItem,
        adapter.storageLabel,
        siteOrigin,
        `✅ 分类已更新为 #${newCategory}`
      );
      const kb = buildPostInlineKeyboard(finalItem, siteOrigin, backCtx);
      await editBotMessage(botToken, chatId, messageId, text, kb);
      await answerBotCallback(botToken, cq.id, `已设为 #${newCategory}`);
      return { status: 200, body: { ok: true } };
    }

    if (action === 'ad') {
      const itemId = parts[1] || '';
      const backCtx = parseBackCtx(parts, 2);
      const backSuffix = backCtx ? `:${backCtx.filter}:${backCtx.page}:${backCtx.catHash}` : '';
      await editBotReplyMarkup(botToken, chatId, messageId, [
        [
          { text: '✅ 确认删除', callback_data: `cd:${itemId}${backSuffix}` },
          { text: '❌ 取消', callback_data: `v:${itemId}${backSuffix}` },
        ],
      ]);
      await answerBotCallback(botToken, cq.id, '请确认是否删除');
      return { status: 200, body: { ok: true } };
    }

    if (action === 'cd') {
      const itemId = parts[1] || '';
      const backCtx = parseBackCtx(parts, 2);
      const items = await adapter.listItems();
      const target = items.find((it) => shortHash16(it.key) === itemId || it.key === itemId);
      if (!target) {
        await answerBotCallback(botToken, cq.id, '文件已不在存储中', true);
        return { status: 200, body: { ok: true } };
      }
      await adapter.deleteItem(target.key);
      await editBotMessage(
        botToken,
        chatId,
        messageId,
        `🗑 已从 ${adapter.storageLabel} 删除帖子：\n${target.title}\nKey：${target.key}`,
        [
          [
            {
              text: '⬅️ 返回列表',
              callback_data: backCtx
                ? `l:${backCtx.filter}:${backCtx.page}:${backCtx.catHash}`
                : 'l:a:0:-',
            },
          ],
        ]
      );
      await answerBotCallback(botToken, cq.id, '已删除');
      return { status: 200, body: { ok: true, deleted: target.key } };
    }

    await answerBotCallback(botToken, cq.id);
    return { status: 200, body: { ok: true } };
  }

  const msg = update.message;
  if (!msg || !msg.from) {
    return { status: 200, body: { ok: true, ignored: true } };
  }

  const senderId = String(msg.from.id);
  if (!adminIds.has(senderId)) {
    await sendBotMessage(
      botToken,
      msg.chat.id,
      `未授权的操作请求。您的 Telegram ID (${senderId}) 不在管理员白名单中。`,
      { replyToMessageId: msg.message_id }
    );
    return { status: 403, body: { ok: false, error: 'Unauthorized Telegram user' } };
  }

  if (msg.text) {
    const rawCmd = msg.text.trim();
    const cmd = rawCmd.replace(/^(\/[a-zA-Z0-9_]+)@[a-zA-Z0-9_]+/, '$1');

    if (msg.reply_to_message && !cmd.startsWith('/')) {
      const repliedKey = extractKeyFromReplyMessage(
        msg.reply_to_message.text || msg.reply_to_message.caption
      );
      if (repliedKey && isValidKey(repliedKey)) {
        const parsed = parseCaptionAndCategory(cmd);
        const existing = await adapter.getItem(repliedKey);
        if (!existing) {
          await sendBotMessage(botToken, msg.chat.id, '未找到对应的归档文件，可能已被删除。', {
            replyToMessageId: msg.message_id,
          });
          return { status: 200, body: { ok: true } };
        }
        const hasHashTag = /#[\w\u4e00-\u9fff-]+/.test(cmd);
        const updated = await adapter.updateItemMeta(repliedKey, {
          ...(parsed.title ? { title: parsed.title } : {}),
          ...(hasHashTag ? { category: parsed.category } : {}),
          caption: cmd,
        });
        const finalItem = updated || existing;
        await sendBotMessage(
          botToken,
          msg.chat.id,
          formatPostCardText(finalItem, adapter.storageLabel, siteOrigin, '✅ 帖子信息已更新'),
          {
            replyToMessageId: msg.message_id,
            replyMarkup: {
              inline_keyboard: buildPostInlineKeyboard(finalItem, siteOrigin),
            },
          }
        );
        return { status: 200, body: { ok: true, updated: repliedKey } };
      }
    }

    if (cmd === '/start' || cmd === '/menu' || cmd === '/help' || cmd === '❓ 使用帮助') {
      await registerBotCommands(botToken);
      const home = buildHomePanel(siteOrigin, adapter.storageLabel);
      const firstSend = await sendBotMessage(botToken, msg.chat.id, home.text, {
        replyToMessageId: msg.message_id,
        replyMarkup: ADMIN_REPLY_KEYBOARD,
      });
      const secondSend = await sendBotMessage(botToken, msg.chat.id, '⚡ 快捷操作入口：', {
        replyMarkup: { inline_keyboard: home.inlineKeyboard },
      });
      if (!firstSend.ok || !secondSend.ok) {
        return {
          status: 502,
          body: {
            ok: false,
            error: firstSend.description || secondSend.description || 'Telegram sendMessage failed',
          },
        };
      }
      return { status: 200, body: { ok: true } };
    }

    if (cmd === '/hide') {
      await sendBotMessage(
        botToken,
        msg.chat.id,
        '已收起底部键盘菜单。需要时发送 /menu 即可重新呼出。',
        {
          replyToMessageId: msg.message_id,
          replyMarkup: { remove_keyboard: true },
        }
      );
      return { status: 200, body: { ok: true } };
    }

    if (cmd === '/list' || cmd === '📂 媒体列表') {
      const items = await adapter.listItems();
      const panel = buildListPanel(items, 'a', 0, '-');
      await sendBotMessage(botToken, msg.chat.id, panel.text, {
        replyToMessageId: msg.message_id,
        replyMarkup: { inline_keyboard: panel.inlineKeyboard },
      });
      return { status: 200, body: { ok: true } };
    }

    if (cmd === '/images' || cmd === '🖼 仅看图片') {
      const items = await adapter.listItems();
      const panel = buildListPanel(items, 'i', 0, '-');
      await sendBotMessage(botToken, msg.chat.id, panel.text, {
        replyToMessageId: msg.message_id,
        replyMarkup: { inline_keyboard: panel.inlineKeyboard },
      });
      return { status: 200, body: { ok: true } };
    }

    if (cmd === '/files' || cmd === '📎 仅看文件') {
      const items = await adapter.listItems();
      const panel = buildListPanel(items, 'f', 0, '-');
      await sendBotMessage(botToken, msg.chat.id, panel.text, {
        replyToMessageId: msg.message_id,
        replyMarkup: { inline_keyboard: panel.inlineKeyboard },
      });
      return { status: 200, body: { ok: true } };
    }

    if (cmd === '/stats' || cmd === '📊 存储统计') {
      const items = await adapter.listItems();
      const panel = buildStatsPanel(items, adapter.storageLabel, siteOrigin);
      await sendBotMessage(botToken, msg.chat.id, panel.text, {
        replyToMessageId: msg.message_id,
        replyMarkup: { inline_keyboard: panel.inlineKeyboard },
      });
      return { status: 200, body: { ok: true } };
    }

    if (cmd === '/categories' || cmd === '🏷 分类筛选') {
      const items = await adapter.listItems();
      const panel = buildCategoriesPanel(items);
      await sendBotMessage(botToken, msg.chat.id, panel.text, {
        replyToMessageId: msg.message_id,
        replyMarkup: { inline_keyboard: panel.inlineKeyboard },
      });
      return { status: 200, body: { ok: true } };
    }

    if (cmd.startsWith('/search ')) {
      const keyword = cmd.slice(8).trim().toLowerCase();
      if (!keyword) {
        await sendBotMessage(botToken, msg.chat.id, '用法：/search 关键词', {
          replyToMessageId: msg.message_id,
        });
        return { status: 200, body: { ok: true } };
      }
      const items = await adapter.listItems();
      const matched = items.filter(
        (it) =>
          it.title.toLowerCase().includes(keyword) ||
          it.originalName.toLowerCase().includes(keyword) ||
          it.category.toLowerCase().includes(keyword) ||
          it.caption.toLowerCase().includes(keyword)
      );
      if (matched.length === 0) {
        await sendBotMessage(botToken, msg.chat.id, `未找到包含「${keyword}」的归档帖子。`, {
          replyToMessageId: msg.message_id,
        });
        return { status: 200, body: { ok: true } };
      }
      const panel = buildListPanel(matched, 'a', 0, '-');
      await sendBotMessage(botToken, msg.chat.id, `🔍 搜索「${keyword}」结果：\n\n${panel.text}`, {
        replyToMessageId: msg.message_id,
        replyMarkup: { inline_keyboard: panel.inlineKeyboard },
      });
      return { status: 200, body: { ok: true } };
    }

    if (cmd.startsWith('/delete ')) {
      const keyToDelete = cmd.slice(8).trim();
      if (!isValidKey(keyToDelete)) {
        await sendBotMessage(botToken, msg.chat.id, '无效的文件 Key 格式。', {
          replyToMessageId: msg.message_id,
        });
        return { status: 400, body: { ok: false, error: 'Invalid key' } };
      }
      await adapter.deleteItem(keyToDelete);
      await sendBotMessage(botToken, msg.chat.id, `🗑 已从存储空间删除：${keyToDelete}`, {
        replyToMessageId: msg.message_id,
      });
      return { status: 200, body: { ok: true, deleted: keyToDelete } };
    }

    await sendBotMessage(
      botToken,
      msg.chat.id,
      '请直接发送图片、原图文件或文档附件进行发布，或使用下方键盘菜单进行管理。',
      {
        replyToMessageId: msg.message_id,
        replyMarkup: ADMIN_REPLY_KEYBOARD,
      }
    );
    return { status: 200, body: { ok: true } };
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
      return { status: 200, body: { ok: true, ignored: true } };
    }
    fileId = attachment.file_id;
    originalFilename = sanitizeFilename(attachment.file_name || `telegram-file-${msg.message_id}`);
    contentType = attachment.mime_type || guessMimeFromFilename(originalFilename);
  }

  const cleanToken = normalizeBotToken(botToken);
  const getFileResp = await fetch(
    `https://api.telegram.org/bot${cleanToken}/getFile?file_id=${encodeURIComponent(fileId)}`
  );
  const getFileJson = (await getFileResp.json()) as {
    ok: boolean;
    result?: { file_path?: string; file_size?: number };
  };

  const remotePath = getFileJson.result?.file_path;
  if (!getFileJson.ok || !remotePath || remotePath.includes('..') || remotePath.startsWith('http')) {
    await sendBotMessage(botToken, msg.chat.id, '获取 Telegram 文件元数据失败。', {
      replyToMessageId: msg.message_id,
    });
    return { status: 502, body: { ok: false, error: 'Telegram getFile failed' } };
  }

  const fileResp = await fetch(`https://api.telegram.org/file/bot${cleanToken}/${remotePath}`);
  if (!fileResp.ok) {
    await sendBotMessage(botToken, msg.chat.id, '下载 Telegram 文件内容失败。', {
      replyToMessageId: msg.message_id,
    });
    return { status: 502, body: { ok: false, error: 'Telegram file download failed' } };
  }

  const fileBytes = await fileResp.arrayBuffer();
  if (fileBytes.byteLength > adapter.maxBytes) {
    await sendBotMessage(
      botToken,
      msg.chat.id,
      `文件体积超出当前存储上限（${formatBytes(adapter.maxBytes)}）。`,
      { replyToMessageId: msg.message_id }
    );
    return { status: 413, body: { ok: false, error: 'File too large' } };
  }

  const savedItem = await adapter.putItem({
    bytes: fileBytes,
    originalName: originalFilename,
    contentType,
    caption: msg.caption || '',
    uploaderId: senderId,
    uploaderUsername: msg.from.username ? `@${msg.from.username}` : msg.from.first_name || senderId,
    width,
    height,
  });

  await sendBotMessage(
    botToken,
    msg.chat.id,
    formatPostCardText(
      savedItem,
      adapter.storageLabel,
      siteOrigin,
      `✅ 已发布至 ${adapter.storageLabel}`
    ),
    {
      replyToMessageId: msg.message_id,
      replyMarkup: {
        inline_keyboard: buildPostInlineKeyboard(savedItem, siteOrigin),
      },
    }
  );

  return { status: 200, body: { ok: true, key: savedItem.key } };
}
