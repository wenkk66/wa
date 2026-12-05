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

export interface BotAdminState {
  mode:
    | 'awaiting_upload'
    | 'awaiting_rename'
    | 'awaiting_caption'
    | 'awaiting_category'
    | 'awaiting_search';
  targetKey?: string;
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
  getAdminState: (adminId: string) => Promise<BotAdminState | null>;
  setAdminState: (adminId: string, state: BotAdminState) => Promise<void>;
  clearAdminState: (adminId: string) => Promise<void>;
}

export const PRESET_CATEGORIES = [
  '工具软件',
  '文档资料',
  '资源安装包',
  '压缩归档',
  '影音文件',
  '归档',
];

export const ADMIN_REPLY_KEYBOARD = {
  keyboard: [
    [{ text: '📤 上传文件' }, { text: '📂 文件列表' }],
    [{ text: '🏷 分类筛选' }, { text: '📊 存储统计' }],
    [{ text: '🔍 搜索文件' }, { text: '❓ 使用帮助' }],
  ],
  resize_keyboard: true,
  is_persistent: true,
};

const KEYBOARD_BUTTON_LABELS = new Set([
  '📤 上传文件',
  '📂 文件列表',
  '🏷 分类筛选',
  '📊 存储统计',
  '🔍 搜索文件',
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
        'Webhook 已成功绑定且连通正常！可在 Bot 对话框点击「📤 上传文件」后发送任意文件。';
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
        { command: 'upload', description: '上传文件到前端下载站' },
        { command: 'list', description: '查看已发布的文件列表' },
        { command: 'categories', description: '按分类标签筛选文件' },
        { command: 'stats', description: '查看存储容量与统计' },
        { command: 'menu', description: '打开底部管理键盘菜单' },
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
  const downloadUrl = `${siteOrigin}${item.downloadUrl}`;
  const backSuffix = backCtx ? `:${backCtx.filter}:${backCtx.page}:${backCtx.catHash}` : '';

  const rows: InlineButton[][] = [];
  if (publicUrl) {
    rows.push([
      { text: '⬇️ 下载文件', url: downloadUrl },
      { text: '👁 前端查看', url: previewUrl },
    ]);
  }

  rows.push([
    { text: '✏️ 修改名称', callback_data: `rn:${itemId}${backSuffix}` },
    { text: '🏷 修改分类', callback_data: `cm:${itemId}${backSuffix}` },
  ]);

  rows.push([
    { text: '📝 修改说明', callback_data: `ed:${itemId}${backSuffix}` },
    { text: '🗑 删除文件', callback_data: `ad:${itemId}${backSuffix}` },
  ]);

  const navRow: InlineButton[] = [
    {
      text: backCtx ? '⬅️ 返回列表' : '📂 文件列表',
      callback_data: backCtx
        ? `l:${backCtx.filter}:${backCtx.page}:${backCtx.catHash}`
        : 'l:a:0:-',
    },
    { text: '📤 继续上传', callback_data: 'st:upload' },
  ];
  if (publicUrl) {
    navRow.push({ text: '🌐 打开网站', url: siteOrigin });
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
  const lines = [
    headerLabel || '📦 文件归档详情',
    '',
    `显示名称：${item.title}`,
    `原始文件：${item.originalName}`,
    `分类标签：#${item.category}`,
    `文件体积：${formatBytes(item.size)}`,
    `存储位置：${storageLabel}`,
    `发布时间：${formatCstTime(item.uploadedAt)}`,
    `Key：${item.key}`,
  ];

  if (item.caption && item.caption !== item.title) {
    lines.push(`文件说明：${item.caption}`);
  }
  if (!isTelegramPublicOrigin(siteOrigin)) {
    lines.push(`下载链接：${siteOrigin}${item.downloadUrl}`);
  }
  lines.push('', '💡 点击下方按钮可直接改名、换分类、改说明、下载或删除。');
  return lines.join('\n');
}

function buildHomePanel(siteOrigin: string, storageLabel: string): {
  text: string;
  inlineKeyboard: InlineButton[][];
} {
  const publicUrl = isTelegramPublicOrigin(siteOrigin);
  const text = [
    '🎛 文件归档站 · 管理员控制台',
    `当前存储后端：${storageLabel}`,
    '',
    '📌 使用流程（仅接收文件，不接收相册压缩图）：',
    '1. 点击底部「📤 上传文件」（或直接发送文件给 Bot）。',
    '2. 文件上传后，点帖子下方的「✏️ 修改名称」即可编辑前端页面显示的名称。',
    '3. 前端页面会自动展示编辑后的文件名称，并提供下载按钮。',
    '4. 点击「📂 文件列表」可随时对任意已发布文件进行改名、改分类、改说明或删除。',
  ].join('\n');

  const inlineKeyboard: InlineButton[][] = [
    [
      { text: '📤 上传文件', callback_data: 'st:upload' },
      { text: '📂 文件列表', callback_data: 'l:a:0:-' },
    ],
    [
      { text: '🏷 分类筛选', callback_data: 'm:cats' },
      { text: '📊 存储统计', callback_data: 'm:stats' },
    ],
  ];
  if (publicUrl) {
    inlineKeyboard.push([{ text: '🌐 打开前端下载站', url: siteOrigin }]);
  }
  return { text, inlineKeyboard };
}

function buildStatsPanel(
  items: BotMediaItem[],
  storageLabel: string,
  siteOrigin: string
): { text: string; inlineKeyboard: InlineButton[][] } {
  const totalBytes = items.reduce((acc, i) => acc + i.size, 0);

  const catCounts = new Map<string, number>();
  for (const item of items) {
    const cat = item.category || '归档';
    catCounts.set(cat, (catCounts.get(cat) || 0) + 1);
  }
  const catSummary = Array.from(catCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([name, count]) => `  • #${name}：${count} 份`)
    .join('\n');

  const text = [
    '📊 文件存储统计',
    '',
    `存储引擎：${storageLabel}`,
    `文件总数：${items.length} 份`,
    `占用容量：${formatBytes(totalBytes)}`,
    ...(catSummary ? ['', '分类分布：', catSummary] : []),
  ].join('\n');

  const inlineKeyboard: InlineButton[][] = [
    [
      { text: '📤 上传文件', callback_data: 'st:upload' },
      { text: '📂 文件列表', callback_data: 'l:a:0:-' },
    ],
    [
      { text: '🏷 分类筛选', callback_data: 'm:cats' },
      { text: '🔄 刷新统计', callback_data: 'm:stats' },
    ],
  ];
  if (isTelegramPublicOrigin(siteOrigin)) {
    inlineKeyboard.push([{ text: '🌐 打开前端下载站', url: siteOrigin }]);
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
      text: '🏷 暂无任何文件，请点击「📤 上传文件」发送第一个文件。',
      inlineKeyboard: [
        [
          { text: '📤 上传文件', callback_data: 'st:upload' },
          { text: '📂 文件列表', callback_data: 'l:a:0:-' },
        ],
      ],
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
    { text: '📂 全部文件', callback_data: 'l:a:0:-' },
    { text: '📊 统计', callback_data: 'm:stats' },
  ]);

  return {
    text: `🏷 分类筛选（共 ${categories.length} 个分类）\n点击下方按钮查看该分类下的文件：`,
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
  let titlePrefix = '📂 全部文件列表';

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
      text: `${titlePrefix}\n\n当前暂无文件。点击下方「📤 上传文件」即可发送文件。`,
      inlineKeyboard: [
        [
          { text: '📤 上传文件', callback_data: 'st:upload' },
          { text: '📂 全部文件', callback_data: 'l:a:0:-' },
        ],
      ],
    };
  }

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const page = Math.min(Math.max(0, rawPage), totalPages - 1);
  const slice = filtered.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);

  const lines = [
    `${titlePrefix}（共 ${filtered.length} 份 · 第 ${page + 1}/${totalPages} 页）`,
    '点击下方序号按钮，可下载、修改前端显示名称、换分类或删除：',
    '',
  ];

  slice.forEach((item, idx) => {
    const num = page * PAGE_SIZE + idx + 1;
    lines.push(
      `${num}. 📦 【${item.category}】${truncateLabel(item.title, 26)}`,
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
    { text: '📤 上传', callback_data: 'st:upload' },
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
  rows.push([
    { text: '✏️ 自定义分类名', callback_data: `cc:${itemId}${backSuffix}` },
    { text: '⬅️ 返回文件', callback_data: `v:${itemId}${backSuffix}` },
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
      '请直接发送需要上传的文件（支持 ZIP、APK、PDF、EXE、安装包、文档等任意格式；仅上传文件，不接收压缩相册图）。',
      '发送时可顺带填写文字说明，带上 #分类名 会自动归类。',
      '',
      '上传完成后可直接点击帖子下方的「✏️ 修改名称」编辑前端页面显示的标题。',
    ].join('\n'),
    {
      replyToMessageId,
      replyMarkup: {
        inline_keyboard: [[{ text: '❌ 取消上传', callback_data: 'st:cancel' }]],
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
      if (sub === 'cancel') {
        await adapter.clearAdminState(senderId);
        await editBotMessage(botToken, chatId, messageId, '✅ 已退出当前输入状态。', [
          [
            { text: '📤 上传文件', callback_data: 'st:upload' },
            { text: '📂 文件列表', callback_data: 'l:a:0:-' },
          ],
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

    if (action === 'rn' || action === 'ed' || action === 'cc') {
      const itemId = parts[1] || '';
      const backCtx = parseBackCtx(parts, 2);
      const items = await adapter.listItems();
      const target = items.find((it) => shortHash16(it.key) === itemId || it.key === itemId);
      if (!target) {
        await answerBotCallback(botToken, cq.id, '文件不存在或已被删除', true);
        return { status: 200, body: { ok: true } };
      }

      const mode =
        action === 'rn'
          ? 'awaiting_rename'
          : action === 'ed'
            ? 'awaiting_caption'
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
              '✏️ 请输入新的文件显示名称（将直接展示在前端页面与下载卡片上）：',
              '',
              `当前显示名称：${target.title}`,
              `原始文件名：${target.originalName}`,
              '',
              '请直接发送新名称文字：',
            ].join('\n')
          : action === 'ed'
            ? [
                '📝 请输入新的文件说明文字：',
                '',
                `文件名称：${target.title}`,
                `当前说明：${target.caption || '（暂无说明）'}`,
                '',
                '请直接发送新说明文字（发送「清空」可移除说明）：',
              ].join('\n')
            : [
                '🏷 请输入自定义的分类名称（不需要加 # 号）：',
                '',
                `文件名称：${target.title}`,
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
      if (cmd !== '/upload' && cmd !== '📤 上传文件' && cmd !== '🔍 搜索文件') {
        await adapter.clearAdminState(senderId);
      }
    }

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

    if (cmd === '/upload' || cmd === '📤 上传文件') {
      await enterUploadPrompt(botToken, msg.chat.id, senderId, adapter, msg.message_id);
      return { status: 200, body: { ok: true } };
    }

    if (cmd === '/list' || cmd === '📂 文件列表') {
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

    if (cmd === '/categories' || cmd === '🏷 分类筛选') {
      const items = await adapter.listItems();
      const panel = buildCategoriesPanel(items);
      await sendBotMessage(botToken, msg.chat.id, panel.text, {
        replyToMessageId: msg.message_id,
        replyMarkup: { inline_keyboard: panel.inlineKeyboard },
      });
      return { status: 200, body: { ok: true } };
    }

    if (cmd === '🔍 搜索文件' || cmd === '/search') {
      await adapter.setAdminState(senderId, {
        mode: 'awaiting_search',
        updatedAt: new Date().toISOString(),
      });
      await sendBotMessage(botToken, msg.chat.id, '🔍 请输入要搜索的文件名称、文件名或分类关键词：', {
        replyToMessageId: msg.message_id,
        replyMarkup: {
          inline_keyboard: [[{ text: '❌ 取消搜索', callback_data: 'st:cancel' }]],
        },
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
        await sendBotMessage(botToken, msg.chat.id, `未找到包含「${keyword}」的文件。`, {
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

    if (!isCommandOrKeyboardBtn) {
      const state = await adapter.getAdminState(senderId);

      if (state && state.mode === 'awaiting_search') {
        await adapter.clearAdminState(senderId);
        const keyword = rawCmd.toLowerCase();
        const items = await adapter.listItems();
        const matched = items.filter(
          (it) =>
            it.title.toLowerCase().includes(keyword) ||
            it.originalName.toLowerCase().includes(keyword) ||
            it.category.toLowerCase().includes(keyword) ||
            it.caption.toLowerCase().includes(keyword)
        );
        if (matched.length === 0) {
          await sendBotMessage(botToken, msg.chat.id, `未找到包含「${rawCmd}」的文件。`, {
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
          state.mode === 'awaiting_category')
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
        await adapter.clearAdminState(senderId);

        const existing = await adapter.getItem(targetKey);
        if (!existing) {
          await sendBotMessage(botToken, msg.chat.id, '未找到对应文件，可能已被删除。', {
            replyToMessageId: msg.message_id,
          });
          return { status: 200, body: { ok: true } };
        }

        const patch: { title?: string; category?: string; caption?: string } = {};
        let headerMsg = '✅ 文件信息已更新';
        if (mode === 'awaiting_rename') {
          patch.title = rawCmd.slice(0, 120);
          headerMsg = `✅ 前端显示名称已更新为：${patch.title}`;
        } else if (mode === 'awaiting_caption') {
          patch.caption = rawCmd === '清空' ? '' : rawCmd.slice(0, 500);
          headerMsg = '✅ 文件说明已更新';
        } else if (mode === 'awaiting_category') {
          patch.category = rawCmd.replace(/^#+/, '').trim().slice(0, 40) || '归档';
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
            await sendBotMessage(botToken, msg.chat.id, '未找到对应的文件，可能已被删除。', {
              replyToMessageId: msg.message_id,
            });
            return { status: 200, body: { ok: true } };
          }
          const hasHashTag = /#[\w\u4e00-\u9fff-]+/.test(rawCmd);
          const updated = await adapter.updateItemMeta(repliedKey, {
            ...(parsed.title ? { title: parsed.title } : {}),
            ...(hasHashTag ? { category: parsed.category } : {}),
            caption: rawCmd,
          });
          const finalItem = updated || existing;
          await sendBotMessage(
            botToken,
            msg.chat.id,
            formatPostCardText(finalItem, adapter.storageLabel, siteOrigin, '✅ 文件信息已更新'),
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
          '当前正处于「📤 上传文件」模式，请发送一个文件（不是纯文字）；如需退出请点击下方取消按钮。',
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
      '请先点击底部「📤 上传文件」再发送文件，或点击「📂 文件列表」管理并编辑已有文件。',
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
        '⚠️ 本站仅支持上传文件，不接收压缩相册图片。',
        '请点击「📤 上传文件」后，选择「文件（Document / 原文件）」方式发送。',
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
  const originalFilename = sanitizeFilename(
    attachment.file_name || `telegram-file-${msg.message_id}`
  );
  const contentType = attachment.mime_type || guessMimeFromFilename(originalFilename);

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
