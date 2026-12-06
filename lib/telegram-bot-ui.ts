export interface BotMediaItem {
  key: string;
  originalName: string;
  title: string;
  caption: string;
  category: string;
  kind: 'image' | 'file' | 'link';
  contentType: string;
  size: number;
  uploadedAt: string;
  source: string;
  uploader: string;
  externalUrl?: string;
  width?: number;
  height?: number;
  url: string;
  downloadUrl: string;
}

export interface BotAdminState {
  mode:
    | 'awaiting_upload'
    | 'awaiting_link'
    | 'awaiting_link_title'
    | 'awaiting_edit_url'
    | 'awaiting_rename'
    | 'awaiting_caption'
    | 'awaiting_category'
    | 'awaiting_banner'
    | 'awaiting_search';
  targetKey?: string;
  pendingUrl?: string;
  backFilter?: string;
  backPage?: number;
  backCatHash?: string;
  updatedAt: string;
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
    patch: { title?: string; category?: string; caption?: string; externalUrl?: string }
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
  createLinkItem: (params: {
    externalUrl: string;
    title: string;
    category?: string;
    caption?: string;
    uploaderId: string;
    uploaderUsername: string;
  }) => Promise<BotMediaItem>;
  getBanner: () => Promise<{ title: string; subtitle: string; updatedAt: string }>;
  setBanner: (title: string, subtitle: string) => Promise<{ title: string; subtitle: string; updatedAt: string }>;
  getAdminState: (adminId: string) => Promise<BotAdminState | null>;
  setAdminState: (adminId: string, state: BotAdminState) => Promise<void>;
  clearAdminState: (adminId: string) => Promise<void>;
}

export const PRESET_CATEGORIES = [
  'Root与面具工具',
  '小米/红米(Xiaomi)',
  '华为/荣耀(Huawei)',
  'OPPO/一加/真我',
  'vivo/iQOO(Vivo)',
  '三星/谷歌/通用ADB',
  '远程控制(向日葵/ToDesk/RustDesk)',
  '官方线刷与救砖包',
];

export const ADMIN_REPLY_KEYBOARD = {
  keyboard: [
    [{ text: '📤 上传工具包' }, { text: '🔗 添加外链' }],
    [{ text: '🏷 设置横幅' }, { text: '📱 品牌板块' }],
    [{ text: '📊 存储统计' }, { text: '🔍 搜索资源' }],
    [{ text: '🎛 管理主菜单' }],
  ],
  resize_keyboard: true,
  is_persistent: true,
};

const KEYBOARD_BUTTON_LABELS = new Set([
  '📤 上传工具包',
  '📤 上传文件',
  '🔗 添加外链',
  '🔗 添加链接',
  '🏷 设置横幅',
  '📱 品牌板块',
  '📂 资源列表',
  '📂 文件列表',
  '🏷 品牌分类',
  '🏷 分类筛选',
  '🔍 搜索资源',
  '🔍 搜索文件',
  '📊 存储统计',
  '🎛 管理主菜单',
  '❓ 使用帮助',
  '❌ 取消操作',
]);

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

export function isSafeHttpUrl(raw?: string): boolean {
  if (!raw) return false;
  try {
    const parsed = new URL(raw.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function parseLinkSubmission(raw: string): {
  url: string | null;
  title: string;
  category: string;
  hasCategory: boolean;
} {
  const match = raw.match(/https?:\/\/[^\s<>"{}|\\^`\[\]]+/i);
  if (!match) {
    return { url: null, title: '', category: '驱动链接', hasCategory: false };
  }
  const candidateUrl = match[0].replace(/[，。；！？、）】」》]+$/g, '');
  if (!isSafeHttpUrl(candidateUrl)) {
    return { url: null, title: '', category: '驱动链接', hasCategory: false };
  }
  const withoutUrl = raw.replace(match[0], ' ').trim();
  const tagMatch = withoutUrl.match(/#([\w\u4e00-\u9fff/.-]+)/);
  const category = tagMatch ? tagMatch[1] : '驱动链接';
  const title = withoutUrl
    .replace(/#[\w\u4e00-\u9fff/.-]+/g, ' ')
    .replace(/^[\s|｜\-:：,，]+|[\s|｜\-:：,，]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  return {
    url: candidateUrl,
    title,
    category,
    hasCategory: Boolean(tagMatch),
  };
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
  if (lower.endsWith('.7z')) return 'application/x-7z-compressed';
  if (lower.endsWith('.rar')) return 'application/vnd.rar';
  if (lower.endsWith('.apk')) return 'application/vnd.android.package-archive';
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
        'Webhook 已成功绑定且连通正常！可在 Bot 点击「📤 上传文件」或「🔗 添加链接」管理 Root 工具与品牌驱动。';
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
        { command: 'upload', description: '上传 Root工具 / 远控 / 品牌驱动' },
        { command: 'link', description: '添加各品牌驱动或网盘下载外链' },
        { command: 'banner', description: '设置前端页面横幅标题与副标题' },
        { command: 'brands', description: '浏览国产手机品牌驱动与工具板块' },
        { command: 'list', description: '查看全部已发布资源列表' },
        { command: 'search', description: '搜索工具、品牌驱动或链接' },
        { command: 'stats', description: '查看存储容量与统计' },
        { command: 'menu', description: '打开底部管理员键盘菜单' },
        { command: 'help', description: '查看管理员操作说明' },
        { command: 'cancel', description: '取消当前上传或编辑状态' },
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
  const isLink = item.kind === 'link';
  const safeExtUrl = isSafeHttpUrl(item.externalUrl) ? item.externalUrl! : undefined;
  const downloadUrl = isLink && safeExtUrl ? safeExtUrl : `${siteOrigin}${item.downloadUrl}`;
  const brandParam = encodeURIComponent(item.category);
  const brandPageUrl = `${siteOrigin}/?brand=${brandParam}`;
  const backSuffix = backCtx ? `:${backCtx.filter}:${backCtx.page}:${backCtx.catHash}` : '';

  const rows: InlineButton[][] = [];
  if (publicUrl || (isLink && safeExtUrl)) {
    const topRow: InlineButton[] = [
      { text: isLink ? '🔗 打开下载链接' : '⬇️ 下载文件', url: downloadUrl },
    ];
    if (publicUrl) {
      topRow.push({ text: '📱 品牌板块', url: brandPageUrl });
    }
    rows.push(topRow);
  }

  rows.push([
    { text: '✏️ 修改名称', callback_data: `rn:${itemId}${backSuffix}` },
    { text: '🏷 换品牌分类', callback_data: `cm:${itemId}${backSuffix}` },
  ]);

  if (isLink) {
    rows.push([
      { text: '📝 修改说明', callback_data: `ed:${itemId}${backSuffix}` },
      { text: '🔗 修改外链', callback_data: `rl:${itemId}${backSuffix}` },
    ]);
    rows.push([
      { text: '🗑 删除资源', callback_data: `ad:${itemId}${backSuffix}` },
      {
        text: backCtx ? '⬅️ 返回列表' : '📂 资源列表',
        callback_data: backCtx
          ? `l:${backCtx.filter}:${backCtx.page}:${backCtx.catHash}`
          : 'l:a:0:-',
      },
    ]);
  } else {
    rows.push([
      { text: '📝 修改说明', callback_data: `ed:${itemId}${backSuffix}` },
      { text: '🗑 删除资源', callback_data: `ad:${itemId}${backSuffix}` },
    ]);
  }

  const navRow: InlineButton[] = isLink
    ? [
        { text: '📤 上传', callback_data: 'st:upload' },
        { text: '🔗 加外链', callback_data: 'st:link' },
        { text: '📱 品牌', callback_data: 'm:cats' },
      ]
    : [
        {
          text: backCtx ? '⬅️ 返回' : '📂 列表',
          callback_data: backCtx
            ? `l:${backCtx.filter}:${backCtx.page}:${backCtx.catHash}`
            : 'l:a:0:-',
        },
        { text: '📤 上传', callback_data: 'st:upload' },
        { text: '📱 品牌', callback_data: 'm:cats' },
      ];
  rows.push(navRow);

  return rows;
}

function formatPostCardText(
  item: BotMediaItem,
  storageLabel: string,
  siteOrigin: string,
  headerLabel?: string
): string {
  const isLink = item.kind === 'link';
  const lines = [
    headerLabel || (isLink ? '🔗 驱动与工具外链详情' : '📦 Root工具 / 驱动文件详情'),
    '',
    `显示名称：${item.title}`,
    ...(isLink
      ? [
          `来源域名：${item.originalName}`,
          `下载链接：${item.externalUrl || item.url}`,
        ]
      : [
          `原始文件：${item.originalName}`,
          `文件体积：${formatBytes(item.size)}`,
        ]),
    `分类标签：#${item.category}`,
    `存储位置：${storageLabel}`,
    `发布时间：${formatCstTime(item.uploadedAt)}`,
    `Key：${item.key}`,
  ];

  if (item.caption && item.caption !== item.title) {
    lines.push(`资源说明：${item.caption}`);
  }
  if (!isLink && !isTelegramPublicOrigin(siteOrigin)) {
    lines.push(`下载地址：${siteOrigin}${item.downloadUrl}`);
  }
  lines.push(
    '',
    isLink
      ? '💡 点击下方按钮可改名、换分类、改说明、修改链接、访问或删除。'
      : '💡 点击下方按钮可直接改名、换分类、改说明、下载或删除。'
  );
  return lines.join('\n');
}

function buildHomePanel(siteOrigin: string, storageLabel: string): {
  text: string;
  inlineKeyboard: InlineButton[][];
} {
  const publicUrl = isTelegramPublicOrigin(siteOrigin);
  const text = [
    '📱 安卓 Root 与国产手机驱动管理中心',
    `存储引擎：${storageLabel}`,
    '',
    '📌 管理指南：',
    '1. 📤 点击「上传工具包」发送 Root 工具、刷机包或远程控制软件。',
    '2. 🔗 点击「添加外链」发布各品牌官方驱动下载链接（可带 #品牌分类）。',
    '3. 📱 点击「品牌板块」快速按小米、华为、OPPO、vivo 等国产手机品牌查看和过滤。',
  ].join('\n');

  const inlineKeyboard: InlineButton[][] = [
    [
      { text: '📤 上传工具包', callback_data: 'st:upload' },
      { text: '🔗 添加外链', callback_data: 'st:link' },
    ],
    [
      { text: '📱 品牌板块', callback_data: 'm:cats' },
      { text: '📂 全部资源', callback_data: 'l:a:0:-' },
    ],
    [{ text: '📊 存储统计', callback_data: 'm:stats' }],
  ];
  if (publicUrl) {
    inlineKeyboard[2].push({ text: '🌐 打开前端站', url: siteOrigin });
  }
  return { text, inlineKeyboard };
}

function buildStatsPanel(
  items: BotMediaItem[],
  storageLabel: string,
  siteOrigin: string
): { text: string; inlineKeyboard: InlineButton[][] } {
  const totalBytes = items.reduce((acc, i) => acc + i.size, 0);
  const linkCount = items.filter((i) => i.kind === 'link').length;
  const fileCount = items.length - linkCount;

  const catCounts = new Map<string, number>();
  for (const item of items) {
    const cat = item.category || 'Root工具';
    catCounts.set(cat, (catCounts.get(cat) || 0) + 1);
  }
  const catSummary = Array.from(catCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([name, count]) => `  • #${name}：${count} 项`)
    .join('\n');

  const text = [
    '📊 资源存储统计',
    '',
    `存储引擎：${storageLabel}`,
    `资源总数：${items.length} 项（文件 ${fileCount} 份 · 外链 ${linkCount} 条）`,
    `文件占用：${formatBytes(totalBytes)}`,
    ...(catSummary ? ['', '品牌与功能分类：', catSummary] : []),
  ].join('\n');

  const inlineKeyboard: InlineButton[][] = [
    [
      { text: '📤 上传文件', callback_data: 'st:upload' },
      { text: '🔗 添加链接', callback_data: 'st:link' },
    ],
    [
      { text: '📂 资源列表', callback_data: 'l:a:0:-' },
      { text: '🏷 品牌分类', callback_data: 'm:cats' },
    ],
    [{ text: '🔄 刷新统计', callback_data: 'm:stats' }],
  ];
  if (isTelegramPublicOrigin(siteOrigin)) {
    inlineKeyboard[2].push({ text: '🌐 打开前端站', url: siteOrigin });
  }
  return { text, inlineKeyboard };
}

function buildCategoriesPanel(items: BotMediaItem[]): {
  text: string;
  inlineKeyboard: InlineButton[][];
} {
  const counts = new Map<string, number>();
  for (const item of items) {
    const cat = item.category?.trim() || 'Root与面具工具';
    counts.set(cat, (counts.get(cat) || 0) + 1);
  }
  const categories = Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);

  if (categories.length === 0) {
    return {
      text: '📱 暂无任何资源，请点击「📤 上传工具包」或「🔗 添加外链」发布。',
      inlineKeyboard: [
        [
          { text: '📤 上传工具包', callback_data: 'st:upload' },
          { text: '🔗 添加外链', callback_data: 'st:link' },
        ],
      ],
    };
  }

  const inlineKeyboard: InlineButton[][] = [];
  for (let i = 0; i < categories.length; i += 2) {
    const row: InlineButton[] = [];
    for (const [name, count] of categories.slice(i, i + 2)) {
      row.push({
        text: `📱 #${truncateLabel(name, 12)} (${count})`,
        callback_data: `l:c:0:${shortHash8(name)}`,
      });
    }
    inlineKeyboard.push(row);
  }
  inlineKeyboard.push([
    { text: '📂 全部资源', callback_data: 'l:a:0:-' },
    { text: '📊 统计', callback_data: 'm:stats' },
  ]);

  return {
    text: `📱 国产手机品牌与功能板块（共 ${categories.length} 个）\n点击下方板块可查看该品牌的驱动、Root 工具或远程控制软件：`,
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
  let titlePrefix = '📂 全部工具与驱动列表';

  if (filter === 'c' && catHash && catHash !== '-') {
    const matchedCat =
      getAllCategories(allItems).find((cat) => shortHash8(cat) === catHash) || '';
    if (matchedCat) {
      filtered = allItems.filter((item) => item.category === matchedCat);
      titlePrefix = `🏷 分类 #${matchedCat}`;
    }
  }

  if (filtered.length === 0) {
    return {
      text: `${titlePrefix}\n\n当前暂无资源。可点击「📤 上传文件」发送工具安装包，或点「🔗 添加链接」发布驱动外链。`,
      inlineKeyboard: [
        [
          { text: '📤 上传文件', callback_data: 'st:upload' },
          { text: '🔗 添加链接', callback_data: 'st:link' },
        ],
        [{ text: '📂 全部资源', callback_data: 'l:a:0:-' }],
      ],
    };
  }

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const page = Math.min(Math.max(0, rawPage), totalPages - 1);
  const slice = filtered.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);

  const lines = [
    `${titlePrefix}（共 ${filtered.length} 项 · 第 ${page + 1}/${totalPages} 页）`,
    '点击下方序号按钮，可改名、换品牌分类、改说明、改链接或删除：',
    '',
  ];

  slice.forEach((item, idx) => {
    const num = page * PAGE_SIZE + idx + 1;
    const icon = item.kind === 'link' ? '🔗' : '📦';
    const metaInfo =
      item.kind === 'link'
        ? `外链 · ${truncateLabel(item.originalName, 22)} · ${formatCstTime(item.uploadedAt)}`
        : `${truncateLabel(item.originalName, 24)} · ${formatBytes(item.size)} · ${formatCstTime(item.uploadedAt)}`;
    lines.push(
      `${num}. ${icon} 【${item.category}】${truncateLabel(item.title, 26)}`,
      `    ${metaInfo}`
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
    { text: '📤 上传', callback_data: 'st:upload' },
    { text: '🔗 外链', callback_data: 'st:link' },
  ]);

  return { text: lines.join('\n'), inlineKeyboard };
}

function buildCategoryPickerKeyboard(
  allItems: BotMediaItem[],
  item: BotMediaItem,
  backCtx?: { filter: string; page: number; catHash: string }
): InlineButton[][] {
  const itemId = shortHash16(item.key);
  const categories = getAllCategories(allItems).slice(0, 12);
  const backSuffix = backCtx ? `:${backCtx.filter}:${backCtx.page}:${backCtx.catHash}` : '';

  const rows: InlineButton[][] = [];
  for (let i = 0; i < categories.length; i += 2) {
    const row: InlineButton[] = [];
    for (const cat of categories.slice(i, i + 2)) {
      const active = cat === item.category;
      row.push({
        text: `${active ? '✓ ' : '#'}${truncateLabel(cat, 11)}`,
        callback_data: `sc:${shortHash8(cat)}:${itemId}${backSuffix}`,
      });
    }
    rows.push(row);
  }
  rows.push([
    { text: '✏️ 自定义分类名', callback_data: `cc:${itemId}${backSuffix}` },
    { text: '⬅️ 返回详情', callback_data: `v:${itemId}${backSuffix}` },
  ]);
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

async function enterUploadPrompt(
  botToken: string,
  chatId: number,
  senderId: string,
  adapter: BotStorageAdapter,
  replyToMessageId?: number
) {
  await adapter.setAdminState(senderId, {
    mode: 'awaiting_upload',
    updatedAt: new Date().toISOString(),
  });
  await sendBotMessage(
    botToken,
    chatId,
    [
      '📤 已进入上传文件模式',
      '',
      '请直接发送要发布的 Root 工具、安卓品牌驱动包或远程控制软件文件（支持 ZIP、APK、EXE、IMG、RAR、7Z 等；仅接收文件，不接收压缩相册图）。',
      '发送文件时可附带说明文字并加上 #分类名（如 #Root工具、#小米/红米驱动、#远程控制软件）。',
      '',
      '上传完成后可点击卡片下方「✏️ 修改名称」随时修改前端展示名称。',
    ].join('\n'),
    {
      replyToMessageId,
      replyMarkup: {
        inline_keyboard: [[{ text: '❌ 取消上传', callback_data: 'st:cancel' }]],
      },
    }
  );
}

async function enterLinkPrompt(
  botToken: string,
  chatId: number,
  senderId: string,
  adapter: BotStorageAdapter,
  replyToMessageId?: number
) {
  await adapter.setAdminState(senderId, {
    mode: 'awaiting_link',
    updatedAt: new Date().toISOString(),
  });
  await sendBotMessage(
    botToken,
    chatId,
    [
      '🔗 已进入添加驱动/工具链接模式',
      '',
      '支持以下两种发送方式（仅支持 https:// 或 http:// 链接）：',
      '• 一步添加（推荐）：名称 | 链接 #品牌分类',
      '  例如：小米官方USB驱动 | https://example.com/xiaomi.zip #小米/红米驱动',
      '• 两步添加：先直接发送 https://... 链接，Bot 再询问显示名称与分类。',
    ].join('\n'),
    {
      replyToMessageId,
      replyMarkup: {
        inline_keyboard: [[{ text: '❌ 取消添加', callback_data: 'st:cancel' }]],
      },
    }
  );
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

    if (action === 'st') {
      const sub = parts[1];
      if (sub === 'upload') {
        await answerBotCallback(botToken, cq.id);
        await enterUploadPrompt(botToken, chatId, senderId, adapter);
        return { status: 200, body: { ok: true } };
      }
      if (sub === 'link') {
        await answerBotCallback(botToken, cq.id);
        await enterLinkPrompt(botToken, chatId, senderId, adapter);
        return { status: 200, body: { ok: true } };
      }
      if (sub === 'cancel') {
        await adapter.clearAdminState(senderId);
        await editBotMessage(botToken, chatId, messageId, '✅ 已退出当前输入状态。', [
          [
            { text: '📤 上传文件', callback_data: 'st:upload' },
            { text: '🔗 添加链接', callback_data: 'st:link' },
          ],
          [{ text: '📂 资源列表', callback_data: 'l:a:0:-' }],
        ]);
        await answerBotCallback(botToken, cq.id, '已取消');
        return { status: 200, body: { ok: true } };
      }
    }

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
        await answerBotCallback(botToken, cq.id, '该文件已被删除或不存在', true);
        return { status: 200, body: { ok: true } };
      }
      const text = formatPostCardText(target, adapter.storageLabel, siteOrigin);
      const kb = buildPostInlineKeyboard(target, siteOrigin, backCtx);
      await editBotMessage(botToken, chatId, messageId, text, kb);
      await answerBotCallback(botToken, cq.id);
      return { status: 200, body: { ok: true } };
    }

    if (action === 'rn' || action === 'ed' || action === 'cc' || action === 'rl') {
      const itemId = parts[1] || '';
      const backCtx = parseBackCtx(parts, 2);
      const items = await adapter.listItems();
      const target = items.find((it) => shortHash16(it.key) === itemId || it.key === itemId);
      if (!target) {
        await answerBotCallback(botToken, cq.id, '资源不存在或已被删除', true);
        return { status: 200, body: { ok: true } };
      }

      const mode: BotAdminState['mode'] =
        action === 'rn'
          ? 'awaiting_rename'
          : action === 'ed'
            ? 'awaiting_caption'
            : action === 'rl'
              ? 'awaiting_edit_url'
              : 'awaiting_category';

      await adapter.setAdminState(senderId, {
        mode,
        targetKey: target.key,
        backFilter: backCtx?.filter,
        backPage: backCtx?.page,
        backCatHash: backCtx?.catHash,
        updatedAt: new Date().toISOString(),
      });

      const promptText =
        action === 'rn'
          ? [
              '✏️ 请输入新的前端显示名称（将直接展示在下载站点与工具卡片上）：',
              '',
              `当前显示名称：${target.title}`,
              target.kind === 'link'
                ? `来源域名：${target.originalName}`
                : `原始文件名：${target.originalName}`,
              '',
              '请直接发送新名称文字：',
            ].join('\n')
          : action === 'ed'
            ? [
                '📝 请输入新的资源说明文字（例如适用机型、系统版本或提取码）：',
                '',
                `资源名称：${target.title}`,
                `当前说明：${target.caption || '（暂无说明）'}`,
                '',
                '请直接发送新说明文字（发送「清空」可移除说明）：',
              ].join('\n')
            : action === 'rl'
              ? [
                  '🔗 请输入新的下载链接（必须以 https:// 或 http:// 开头）：',
                  '',
                  `资源名称：${target.title}`,
                  `当前链接：${target.externalUrl || target.url}`,
                  '',
                  '请直接发送新的完整链接：',
                ].join('\n')
              : [
                  '🏷 请输入自定义的分类名称（不需要加 # 号，例如：小米/红米驱动）：',
                  '',
                  `资源名称：${target.title}`,
                  `当前分类：#${target.category}`,
                  '',
                  '请直接发送新的分类名称：',
                ].join('\n');

      await sendBotMessage(botToken, chatId, promptText, {
        replyMarkup: {
          inline_keyboard: [[{ text: '❌ 取消编辑', callback_data: 'st:cancel' }]],
        },
      });
      await answerBotCallback(botToken, cq.id, '请在下方输入内容');
      return { status: 200, body: { ok: true } };
    }

    if (action === 'cm') {
      const itemId = parts[1] || '';
      const backCtx = parseBackCtx(parts, 2);
      const items = await adapter.listItems();
      const target = items.find((it) => shortHash16(it.key) === itemId || it.key === itemId);
      if (!target) {
        await answerBotCallback(botToken, cq.id, '文件不存在', true);
        return { status: 200, body: { ok: true } };
      }
      const pickerKb = buildCategoryPickerKeyboard(items, target, backCtx);
      await editBotReplyMarkup(botToken, chatId, messageId, pickerKb);
      await answerBotCallback(botToken, cq.id, '请选择分类');
      return { status: 200, body: { ok: true } };
    }

    if (action === 'sc') {
      const catHash = parts[1] || '';
      const itemId = parts[2] || '';
      const backCtx = parseBackCtx(parts, 3);
      const items = await adapter.listItems();
      const target = items.find((it) => shortHash16(it.key) === itemId || it.key === itemId);
      if (!target) {
        await answerBotCallback(botToken, cq.id, '文件不存在', true);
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
        `🗑 已从 ${adapter.storageLabel} 删除文件：\n${target.title}\nKey：${target.key}`,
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
    const isCommandOrKeyboardBtn = cmd.startsWith('/') || KEYBOARD_BUTTON_LABELS.has(cmd);

    if (cmd === '/cancel' || cmd === '❌ 取消操作') {
      await adapter.clearAdminState(senderId);
      await sendBotMessage(botToken, msg.chat.id, '✅ 已取消当前操作。', {
        replyToMessageId: msg.message_id,
        replyMarkup: ADMIN_REPLY_KEYBOARD,
      });
      return { status: 200, body: { ok: true } };
    }

    if (isCommandOrKeyboardBtn) {
      await adapter.clearAdminState(senderId);
    }

    const uploaderUsername = msg.from.username
      ? `@${msg.from.username}`
      : msg.from.first_name || senderId;

    if (cmd === '/start' || cmd === '/menu' || cmd === '/help' || cmd === '❓ 使用帮助') {
      await registerBotCommands(botToken);
      const home = buildHomePanel(siteOrigin, adapter.storageLabel);
      const firstSend = await sendBotMessage(botToken, msg.chat.id, home.text, {
        replyToMessageId: msg.message_id,
        replyMarkup: ADMIN_REPLY_KEYBOARD,
      });
      const secondSend = await sendBotMessage(botToken, msg.chat.id, '⚡ 快捷管理面板：', {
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

    if (cmd === '/upload' || cmd === '📤 上传工具包' || cmd === '📤 上传文件') {
      await enterUploadPrompt(botToken, msg.chat.id, senderId, adapter, msg.message_id);
      return { status: 200, body: { ok: true } };
    }

    if (cmd === '/link' || cmd === '🔗 添加外链' || cmd === '🔗 添加链接') {
      await enterLinkPrompt(botToken, msg.chat.id, senderId, adapter, msg.message_id);
      return { status: 200, body: { ok: true } };
    }

    if (cmd === '/banner' || cmd === '🏷 设置横幅') {
      await adapter.setAdminState(senderId, {
        mode: 'awaiting_banner',
        updatedAt: new Date().toISOString(),
      });
      const currentBanner = await adapter.getBanner().catch(() => ({ title: '', subtitle: '' }));
      await sendBotMessage(
        botToken,
        msg.chat.id,
        [
          '🏷 设置前端页面横幅',
          '',
          `当前横幅标题：${currentBanner.title || '（未设置）'}`,
          `当前副标题：${currentBanner.subtitle || '（未设置）'}`,
          '',
          '请直接发送新的横幅内容（格式：标题 | 副标题，或者仅发送标题）：',
          '例如：国产手机Root与驱动下载站 | 获取ROOT权限与各品牌官方线刷驱动',
        ].join('\n'),
        {
          replyToMessageId: msg.message_id,
          replyMarkup: {
            inline_keyboard: [[{ text: '❌ 取消设置', callback_data: 'st:cancel' }]],
          },
        }
      );
      return { status: 200, body: { ok: true } };
    }

    if (cmd.startsWith('/setbanner ')) {
      const bannerArg = rawCmd.slice(11).trim();
      const parts = bannerArg.split('|').map((s) => s.trim());
      const title = parts[0] || '';
      const subtitle = parts[1] || '';
      if (!title) {
        await sendBotMessage(botToken, msg.chat.id, '用法：/setbanner 标题 | 副标题', {
          replyToMessageId: msg.message_id,
        });
        return { status: 200, body: { ok: true } };
      }
      const updatedBanner = await adapter.setBanner(title, subtitle);
      await adapter.clearAdminState(senderId);
      await sendBotMessage(
        botToken,
        msg.chat.id,
        [
          '✅ 前端页面横幅已更新！',
          `标题：${updatedBanner.title}`,
          `副标题：${updatedBanner.subtitle || '（无副标题）'}`,
        ].join('\n'),
        {
          replyToMessageId: msg.message_id,
          replyMarkup: ADMIN_REPLY_KEYBOARD,
        }
      );
      return { status: 200, body: { ok: true } };
    }

    if (cmd === '/brands' || cmd === '📱 品牌板块') {
      const items = await adapter.listItems();
      const panel = buildCategoriesPanel(items);
      await sendBotMessage(botToken, msg.chat.id, panel.text, {
        replyToMessageId: msg.message_id,
        replyMarkup: { inline_keyboard: panel.inlineKeyboard },
      });
      return { status: 200, body: { ok: true } };
    }

    if (cmd.startsWith('/link ')) {
      const linkArg = rawCmd.slice(6).trim();
      const parsed = parseLinkSubmission(linkArg);
      if (!parsed.url) {
        await enterLinkPrompt(botToken, msg.chat.id, senderId, adapter, msg.message_id);
        return { status: 200, body: { ok: true } };
      }
      if (!parsed.title) {
        await adapter.setAdminState(senderId, {
          mode: 'awaiting_link_title',
          pendingUrl: parsed.url,
          updatedAt: new Date().toISOString(),
        });
        await sendBotMessage(
          botToken,
          msg.chat.id,
          [
            `🔗 已读取链接：${parsed.url}`,
            '',
            '请继续发送显示名称（可带上 #品牌分类，例如：小米USB驱动 #小米/红米驱动）：',
          ].join('\n'),
          {
            replyToMessageId: msg.message_id,
            replyMarkup: {
              inline_keyboard: [[{ text: '❌ 取消添加', callback_data: 'st:cancel' }]],
            },
          }
        );
        return { status: 200, body: { ok: true } };
      }
      const savedLink = await adapter.createLinkItem({
        externalUrl: parsed.url,
        title: parsed.title,
        category: parsed.category,
        uploaderId: senderId,
        uploaderUsername,
      });
      await sendBotMessage(
        botToken,
        msg.chat.id,
        formatPostCardText(
          savedLink,
          adapter.storageLabel,
          siteOrigin,
          `✅ 下载链接已保存并展示在前端页面`
        ),
        {
          replyToMessageId: msg.message_id,
          replyMarkup: {
            inline_keyboard: buildPostInlineKeyboard(savedLink, siteOrigin),
          },
        }
      );
      return { status: 200, body: { ok: true, key: savedLink.key } };
    }

    if (cmd === '/list' || cmd === '📂 资源列表' || cmd === '📂 文件列表' || cmd === '🎛 管理主菜单') {
      if (cmd === '🎛 管理主菜单') {
        const home = buildHomePanel(siteOrigin, adapter.storageLabel);
        await sendBotMessage(botToken, msg.chat.id, home.text, {
          replyToMessageId: msg.message_id,
          replyMarkup: { inline_keyboard: home.inlineKeyboard },
        });
        return { status: 200, body: { ok: true } };
      }
      const items = await adapter.listItems();
      const panel = buildListPanel(items, 'a', 0, '-');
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

    if (cmd === '/categories' || cmd === '🏷 品牌分类' || cmd === '🏷 分类筛选') {
      const items = await adapter.listItems();
      const panel = buildCategoriesPanel(items);
      await sendBotMessage(botToken, msg.chat.id, panel.text, {
        replyToMessageId: msg.message_id,
        replyMarkup: { inline_keyboard: panel.inlineKeyboard },
      });
      return { status: 200, body: { ok: true } };
    }

    if (cmd === '🔍 搜索资源' || cmd === '🔍 搜索文件' || cmd === '/search') {
      await adapter.setAdminState(senderId, {
        mode: 'awaiting_search',
        updatedAt: new Date().toISOString(),
      });
      await sendBotMessage(
        botToken,
        msg.chat.id,
        '🔍 请输入要搜索的工具名称、品牌、文件名、域名或分类关键词：',
        {
          replyToMessageId: msg.message_id,
          replyMarkup: {
            inline_keyboard: [[{ text: '❌ 取消搜索', callback_data: 'st:cancel' }]],
          },
        }
      );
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
          it.caption.toLowerCase().includes(keyword) ||
          (it.externalUrl || '').toLowerCase().includes(keyword)
      );
      if (matched.length === 0) {
        await sendBotMessage(botToken, msg.chat.id, `未找到包含「${keyword}」的资源。`, {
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
        await sendBotMessage(botToken, msg.chat.id, '无效的资源 Key 格式。', {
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

    if (!isCommandOrKeyboardBtn) {
      const state = await adapter.getAdminState(senderId);

      if (state && state.mode === 'awaiting_banner') {
        const parts = rawCmd.split('|').map((s) => s.trim());
        const title = parts[0] || '';
        const subtitle = parts[1] || '';
        if (!title) {
          await sendBotMessage(
            botToken,
            msg.chat.id,
            '请输入有效的横幅标题（格式：标题 | 副标题）：',
            {
              replyToMessageId: msg.message_id,
              replyMarkup: {
                inline_keyboard: [[{ text: '❌ 取消设置', callback_data: 'st:cancel' }]],
              },
            }
          );
          return { status: 200, body: { ok: true } };
        }
        await adapter.clearAdminState(senderId);
        const updatedBanner = await adapter.setBanner(title, subtitle);
        await sendBotMessage(
          botToken,
          msg.chat.id,
          [
            '✅ 前端页面横幅已成功更新！',
            `标题：${updatedBanner.title}`,
            `副标题：${updatedBanner.subtitle || '（无副标题）'}`,
          ].join('\n'),
          {
            replyToMessageId: msg.message_id,
            replyMarkup: ADMIN_REPLY_KEYBOARD,
          }
        );
        return { status: 200, body: { ok: true } };
      }

      if (state && state.mode === 'awaiting_link') {
        const parsed = parseLinkSubmission(rawCmd);
        if (!parsed.url) {
          await sendBotMessage(
            botToken,
            msg.chat.id,
            [
              '⚠️ 未识别到有效的 http:// 或 https:// 链接，请重新发送。',
              '示例：小米官方USB驱动 | https://example.com/xiaomi.zip #小米/红米驱动',
            ].join('\n'),
            {
              replyToMessageId: msg.message_id,
              replyMarkup: {
                inline_keyboard: [[{ text: '❌ 取消添加', callback_data: 'st:cancel' }]],
              },
            }
          );
          return { status: 200, body: { ok: true } };
        }

        if (!parsed.title) {
          await adapter.setAdminState(senderId, {
            mode: 'awaiting_link_title',
            pendingUrl: parsed.url,
            updatedAt: new Date().toISOString(),
          });
          await sendBotMessage(
            botToken,
            msg.chat.id,
            [
              `🔗 已读取链接：${parsed.url}`,
              '',
              '请输入在前端显示的标题名称（可带上 #品牌分类）：',
              '例如：华为手机助手 HiSuite #华为/荣耀驱动',
            ].join('\n'),
            {
              replyToMessageId: msg.message_id,
              replyMarkup: {
                inline_keyboard: [[{ text: '❌ 取消添加', callback_data: 'st:cancel' }]],
              },
            }
          );
          return { status: 200, body: { ok: true } };
        }

        await adapter.clearAdminState(senderId);
        const savedLink = await adapter.createLinkItem({
          externalUrl: parsed.url,
          title: parsed.title,
          category: parsed.category,
          uploaderId: senderId,
          uploaderUsername,
        });
        await sendBotMessage(
          botToken,
          msg.chat.id,
          formatPostCardText(
            savedLink,
            adapter.storageLabel,
            siteOrigin,
            `✅ 下载链接已发布至 ${adapter.storageLabel} 并展示在前端页面`
          ),
          {
            replyToMessageId: msg.message_id,
            replyMarkup: {
              inline_keyboard: buildPostInlineKeyboard(savedLink, siteOrigin),
            },
          }
        );
        return { status: 200, body: { ok: true, key: savedLink.key } };
      }

      if (state && state.mode === 'awaiting_link_title' && state.pendingUrl) {
        const parsed = parseCaptionAndCategory(rawCmd);
        const title = parsed.title.slice(0, 120);
        if (!title) {
          await sendBotMessage(
            botToken,
            msg.chat.id,
            '请输入有效的显示名称（例如：三星官方USB驱动 #三星/谷歌/通用ADB）：',
            {
              replyToMessageId: msg.message_id,
              replyMarkup: {
                inline_keyboard: [[{ text: '❌ 取消添加', callback_data: 'st:cancel' }]],
              },
            }
          );
          return { status: 200, body: { ok: true } };
        }
        const hasTag = /#[\w\u4e00-\u9fff/.-]+/.test(rawCmd);
        const pendingUrl = state.pendingUrl;
        await adapter.clearAdminState(senderId);
        const savedLink = await adapter.createLinkItem({
          externalUrl: pendingUrl,
          title,
          category: hasTag ? parsed.category : '驱动链接',
          uploaderId: senderId,
          uploaderUsername,
        });
        await sendBotMessage(
          botToken,
          msg.chat.id,
          formatPostCardText(
            savedLink,
            adapter.storageLabel,
            siteOrigin,
            `✅ 下载链接已发布至 ${adapter.storageLabel} 并展示在前端页面`
          ),
          {
            replyToMessageId: msg.message_id,
            replyMarkup: {
              inline_keyboard: buildPostInlineKeyboard(savedLink, siteOrigin),
            },
          }
        );
        return { status: 200, body: { ok: true, key: savedLink.key } };
      }

      if (state && state.mode === 'awaiting_search') {
        await adapter.clearAdminState(senderId);
        const keyword = rawCmd.toLowerCase();
        const items = await adapter.listItems();
        const matched = items.filter(
          (it) =>
            it.title.toLowerCase().includes(keyword) ||
            it.originalName.toLowerCase().includes(keyword) ||
            it.category.toLowerCase().includes(keyword) ||
            it.caption.toLowerCase().includes(keyword) ||
            (it.externalUrl || '').toLowerCase().includes(keyword)
        );
        if (matched.length === 0) {
          await sendBotMessage(botToken, msg.chat.id, `未找到包含「${rawCmd}」的资源。`, {
            replyToMessageId: msg.message_id,
          });
          return { status: 200, body: { ok: true } };
        }
        const panel = buildListPanel(matched, 'a', 0, '-');
        await sendBotMessage(botToken, msg.chat.id, `🔍 搜索「${rawCmd}」结果：\n\n${panel.text}`, {
          replyToMessageId: msg.message_id,
          replyMarkup: { inline_keyboard: panel.inlineKeyboard },
        });
        return { status: 200, body: { ok: true } };
      }

      if (
        state &&
        state.targetKey &&
        (state.mode === 'awaiting_rename' ||
          state.mode === 'awaiting_caption' ||
          state.mode === 'awaiting_category' ||
          state.mode === 'awaiting_edit_url')
      ) {
        const backCtx =
          state.backFilter !== undefined
            ? {
                filter: state.backFilter || 'a',
                page: state.backPage ?? 0,
                catHash: state.backCatHash || '-',
              }
            : undefined;

        const targetKey = state.targetKey;
        const mode = state.mode;

        if (mode === 'awaiting_edit_url') {
          const parsedUrl = parseLinkSubmission(rawCmd);
          const candidate = parsedUrl.url || rawCmd.trim();
          if (!isSafeHttpUrl(candidate)) {
            await sendBotMessage(
              botToken,
              msg.chat.id,
              '⚠️ 链接格式无效，请发送以 https:// 或 http:// 开头的完整地址：',
              {
                replyToMessageId: msg.message_id,
                replyMarkup: {
                  inline_keyboard: [[{ text: '❌ 取消编辑', callback_data: 'st:cancel' }]],
                },
              }
            );
            return { status: 200, body: { ok: true } };
          }
          await adapter.clearAdminState(senderId);
          const existing = await adapter.getItem(targetKey);
          if (!existing) {
            await sendBotMessage(botToken, msg.chat.id, '未找到对应资源，可能已被删除。', {
              replyToMessageId: msg.message_id,
            });
            return { status: 200, body: { ok: true } };
          }
          const updated = await adapter.updateItemMeta(targetKey, { externalUrl: candidate });
          const finalItem = updated || {
            ...existing,
            externalUrl: candidate,
            url: candidate,
            downloadUrl: candidate,
          };
          await sendBotMessage(
            botToken,
            msg.chat.id,
            formatPostCardText(
              finalItem,
              adapter.storageLabel,
              siteOrigin,
              '✅ 下载链接地址已更新'
            ),
            {
              replyToMessageId: msg.message_id,
              replyMarkup: {
                inline_keyboard: buildPostInlineKeyboard(finalItem, siteOrigin, backCtx),
              },
            }
          );
          return { status: 200, body: { ok: true, updated: targetKey } };
        }

        await adapter.clearAdminState(senderId);

        const existing = await adapter.getItem(targetKey);
        if (!existing) {
          await sendBotMessage(botToken, msg.chat.id, '未找到对应资源，可能已被删除。', {
            replyToMessageId: msg.message_id,
          });
          return { status: 200, body: { ok: true } };
        }

        const patch: { title?: string; category?: string; caption?: string } = {};
        let headerMsg = '✅ 资源信息已更新';
        if (mode === 'awaiting_rename') {
          patch.title = rawCmd.slice(0, 120);
          headerMsg = `✅ 前端显示名称已更新为：${patch.title}`;
        } else if (mode === 'awaiting_caption') {
          patch.caption = rawCmd === '清空' ? '' : rawCmd.slice(0, 500);
          headerMsg = '✅ 资源说明已更新';
        } else if (mode === 'awaiting_category') {
          patch.category = rawCmd.replace(/^#+/, '').trim().slice(0, 40) || 'Root工具';
          headerMsg = `✅ 分类标签已更新为 #${patch.category}`;
        }

        const updated = await adapter.updateItemMeta(targetKey, patch);
        const finalItem = updated || { ...existing, ...patch };
        await sendBotMessage(
          botToken,
          msg.chat.id,
          formatPostCardText(finalItem, adapter.storageLabel, siteOrigin, headerMsg),
          {
            replyToMessageId: msg.message_id,
            replyMarkup: {
              inline_keyboard: buildPostInlineKeyboard(finalItem, siteOrigin, backCtx),
            },
          }
        );
        return { status: 200, body: { ok: true, updated: targetKey } };
      }

      if (msg.reply_to_message) {
        const repliedKey = extractKeyFromReplyMessage(
          msg.reply_to_message.text || msg.reply_to_message.caption
        );
        if (repliedKey && isValidKey(repliedKey)) {
          const parsed = parseCaptionAndCategory(rawCmd);
          const existing = await adapter.getItem(repliedKey);
          if (!existing) {
            await sendBotMessage(botToken, msg.chat.id, '未找到对应的资源，可能已被删除。', {
              replyToMessageId: msg.message_id,
            });
            return { status: 200, body: { ok: true } };
          }
          const hasHashTag = /#[\w\u4e00-\u9fff/.-]+/.test(rawCmd);
          const updated = await adapter.updateItemMeta(repliedKey, {
            ...(parsed.title ? { title: parsed.title } : {}),
            ...(hasHashTag ? { category: parsed.category } : {}),
            caption: rawCmd,
          });
          const finalItem = updated || existing;
          await sendBotMessage(
            botToken,
            msg.chat.id,
            formatPostCardText(finalItem, adapter.storageLabel, siteOrigin, '✅ 资源信息已更新'),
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

      if (state && state.mode === 'awaiting_upload') {
        await sendBotMessage(
          botToken,
          msg.chat.id,
          '当前正处于「📤 上传文件」模式，请发送一个文件（不是纯文字）；如需添加外链请点「🔗 添加链接」。',
          {
            replyToMessageId: msg.message_id,
            replyMarkup: {
              inline_keyboard: [[{ text: '❌ 取消上传', callback_data: 'st:cancel' }]],
            },
          }
        );
        return { status: 200, body: { ok: true } };
      }
    }

    await sendBotMessage(
      botToken,
      msg.chat.id,
      '请点击底部「📤 上传文件」发送工具/驱动包，或点击「🔗 添加链接」发布驱动下载外链；点击「📂 资源列表」可编辑已有项目。',
      {
        replyToMessageId: msg.message_id,
        replyMarkup: ADMIN_REPLY_KEYBOARD,
      }
    );
    return { status: 200, body: { ok: true } };
  }

  // Reject compressed album photos: file-only upload policy
  if (msg.photo && msg.photo.length > 0 && !msg.document) {
    await sendBotMessage(
      botToken,
      msg.chat.id,
      [
        '⚠️ 本站仅接收工具/驱动文件或下载链接，不接收压缩相册图片。',
        '请点击「📤 上传文件」后以「文件（Document）」方式发送，或点击「🔗 添加链接」添加外链。',
      ].join('\n'),
      {
        replyToMessageId: msg.message_id,
        replyMarkup: ADMIN_REPLY_KEYBOARD,
      }
    );
    return { status: 200, body: { ok: true, ignoredPhoto: true } };
  }

  const attachment = msg.document || msg.video || msg.audio;
  if (!attachment) {
    return { status: 200, body: { ok: true, ignored: true } };
  }

  const fileId = attachment.file_id;
  const fileSize = attachment.file_size || 0;
  const isPublic = isTelegramPublicOrigin(siteOrigin);
  const scUrl = isPublic ? `${siteOrigin}/sc` : '/sc';

  if (fileSize > 20 * 1024 * 1024) {
    await sendBotMessage(
      botToken,
      msg.chat.id,
      [
        `⚠️ 文件大小为 ${formatBytes(fileSize)}，超过了 Telegram 官方 Bot API 20MB 的下载限制。`,
        '',
        '💡 推荐解决方案：',
        `1. 打开网页管理后台直接上传大文件（支持 25MB~100MB+）：${scUrl}`,
        '2. 或点击底部「🔗 添加外链」发布网盘下载地址（如 123云盘、蓝奏云、夸克等）。',
      ].join('\n'),
      {
        replyToMessageId: msg.message_id,
        ...(isPublic
          ? {
              replyMarkup: {
                inline_keyboard: [
                  [{ text: '🌐 打开网页后台 (/sc) 直传', url: scUrl }],
                  [{ text: '🔗 添加下载外链', callback_data: 'st:link' }],
                ],
              },
            }
          : {}),
      }
    );
    return { status: 413, body: { ok: false, error: 'Telegram bot API file size limit exceeded (20MB)' } };
  }

  const originalFilename = sanitizeFilename(
    attachment.file_name || `telegram-file-${msg.message_id}`
  );
  const contentType = attachment.mime_type || guessMimeFromFilename(originalFilename);

  const cleanToken = normalizeBotToken(botToken);
  let getFileJson: {
    ok?: boolean;
    description?: string;
    result?: { file_path?: string; file_size?: number };
  } = {};

  // Try POST request first (Telegram recommended)
  try {
    const postResp = await fetch(`https://api.telegram.org/bot${cleanToken}/getFile`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ file_id: fileId }),
    });
    getFileJson = (await postResp.json().catch(() => ({}))) as typeof getFileJson;
  } catch (err) {
    console.error('[telegram-get-file-post-failed]', err);
  }

  // Fallback to GET request if POST was not ok
  if (!getFileJson.ok) {
    try {
      const getResp = await fetch(
        `https://api.telegram.org/bot${cleanToken}/getFile?file_id=${encodeURIComponent(fileId)}`
      );
      getFileJson = (await getResp.json().catch(() => ({}))) as typeof getFileJson;
    } catch (err) {
      console.error('[telegram-get-file-get-failed]', err);
    }
  }

  const remotePath = getFileJson.result?.file_path;
  if (!getFileJson.ok || !remotePath || remotePath.includes('..') || remotePath.startsWith('http')) {
    const errDesc = getFileJson.description || '网络请求超时或参数无效';
    console.error('[telegram-get-file-failed]', fileId, errDesc);
    const isTooBig = errDesc.toLowerCase().includes('too big');

    await sendBotMessage(
      botToken,
      msg.chat.id,
      [
        `❌ 获取 Telegram 文件元数据失败：${errDesc}`,
        '',
        isTooBig
          ? '原因：该文件大小超出 Telegram Bot API 官方 20MB 下载上限。'
          : '可能原因：Telegram 临时连接抖动、文件已失效或大小超限。',
        '',
        '💡 解决方案：',
        `1. 打开网页管理后台直接上传大文件：${scUrl}`,
        '2. 或点击「🔗 添加外链」输入网盘链接。',
      ].join('\n'),
      {
        replyToMessageId: msg.message_id,
        ...(isPublic
          ? {
              replyMarkup: {
                inline_keyboard: [
                  [{ text: '🌐 打开网页后台 (/sc) 直传', url: scUrl }],
                  [{ text: '🔗 添加下载外链', callback_data: 'st:link' }],
                ],
              },
            }
          : {}),
      }
    );
    return { status: 502, body: { ok: false, error: `Telegram getFile failed: ${errDesc}` } };
  }

  const fileResp = await fetch(`https://api.telegram.org/file/bot${cleanToken}/${remotePath}`);
  if (!fileResp.ok) {
    await sendBotMessage(
      botToken,
      msg.chat.id,
      `下载 Telegram 文件内容失败 (HTTP ${fileResp.status})。建议前往网页后台 ${scUrl} 直接上传大文件。`,
      { replyToMessageId: msg.message_id }
    );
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

  await adapter.clearAdminState(senderId);

  const savedItem = await adapter.putItem({
    bytes: fileBytes,
    originalName: originalFilename,
    contentType,
    caption: msg.caption || '',
    uploaderId: senderId,
    uploaderUsername: msg.from.username ? `@${msg.from.username}` : msg.from.first_name || senderId,
  });

  await sendBotMessage(
    botToken,
    msg.chat.id,
    formatPostCardText(
      savedItem,
      adapter.storageLabel,
      siteOrigin,
      `✅ 文件已上传至 ${adapter.storageLabel} 并展示在前端页面`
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
