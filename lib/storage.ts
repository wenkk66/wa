import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';

export interface MediaItem {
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

interface StoredMeta {
  key: string;
  originalName: string;
  title: string;
  caption: string;
  category: string;
  contentType: string;
  size: number;
  uploadedAt: string;
  source: string;
  uploader: string;
  externalUrl?: string;
  width?: number;
  height?: number;
}

interface StoredAdminAuth {
  saltHex: string;
  hashHex: string;
  claimedAt: string;
}

const BUCKET_DIR = path.resolve(process.cwd(), '.r2-local-bucket');
const META_DIR = path.resolve(BUCKET_DIR, '.meta');
const ADMIN_AUTH_FILE = path.resolve(META_DIR, 'admin-auth.json');
const SAFE_KEY_REGEX = /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,179}$/;

export function isValidObjectKey(key: string): boolean {
  if (!key || key.startsWith('.') || key.startsWith('_system') || key.includes('..') || key.includes('/') || key.includes('\\')) {
    return false;
  }
  return SAFE_KEY_REGEX.test(key);
}

export function sanitizeFilename(name: string): string {
  const base = name.split(/[/\\]/).pop() || 'file';
  const cleaned = base
    .replace(/[\x00-\x1f\x7f"<>|?*]/g, '')
    .replace(/\s+/g, '-')
    .replace(/[^a-zA-Z0-9._\-\u4e00-\u9fff]/g, '_')
    .slice(0, 100);
  return cleaned || 'upload.bin';
}

export function generateObjectKey(originalFilename: string): string {
  const clean = sanitizeFilename(originalFilename).replace(/[^\x20-\x7e]/g, '');
  const safeBase = clean && /^[a-zA-Z0-9._-]+$/.test(clean) ? clean : `file-${Date.now().toString(36)}.bin`;
  const stamp = new Date().toISOString().replace(/[-:T.Z]/g, '').slice(0, 14);
  const rand = crypto.randomBytes(4).toString('hex');
  return `${stamp}-${rand}-${safeBase}`;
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

export function parseCaptionAndCategory(caption?: string): { title: string; category: string } {
  if (!caption || !caption.trim()) {
    return { title: '', category: 'Root工具' };
  }
  const tagMatch = caption.match(/#([\w\u4e00-\u9fff/.-]+)/);
  const category = tagMatch ? tagMatch[1] : 'Root工具';
  const title = caption.replace(/#[\w\u4e00-\u9fff/.-]+/g, '').trim();
  return { title, category };
}

export function inferMediaKind(
  contentType: string,
  key: string,
  externalUrl?: string
): 'image' | 'file' | 'link' {
  if (externalUrl && isSafeHttpUrl(externalUrl)) return 'link';
  if (contentType.startsWith('image/')) return 'image';
  if (/\.(jpg|jpeg|png|webp|gif|avif|svg)$/i.test(key)) return 'image';
  return 'file';
}

function resolveConfinedPath(baseDir: string, filename: string): string {
  const resolved = path.resolve(baseDir, filename);
  if (!resolved.startsWith(baseDir + path.sep)) {
    throw new Error('Path escapes confined bucket directory');
  }
  return resolved;
}

async function ensureDirs() {
  await fs.mkdir(BUCKET_DIR, { recursive: true });
  await fs.mkdir(META_DIR, { recursive: true });
}

function toMediaItem(meta: StoredMeta): MediaItem {
  const safeExternalUrl = isSafeHttpUrl(meta.externalUrl) ? meta.externalUrl!.trim() : undefined;
  const kind = inferMediaKind(meta.contentType, meta.key, safeExternalUrl);
  const apiUrl = `/api/media/${encodeURIComponent(meta.key)}`;
  return {
    ...meta,
    ...(safeExternalUrl ? { externalUrl: safeExternalUrl } : {}),
    kind,
    url: safeExternalUrl || apiUrl,
    downloadUrl: safeExternalUrl || `${apiUrl}?download=1`,
  };
}

export async function listMediaItems(filters?: { type?: string; q?: string }): Promise<{
  items: MediaItem[];
  totalCount: number;
  totalBytes: number;
}> {
  await ensureDirs();
  const entries = await fs.readdir(META_DIR);
  const items: MediaItem[] = [];

  for (const entry of entries) {
    if (!entry.endsWith('.json') || entry.startsWith('.') || entry === 'admin-auth.json') continue;
    try {
      const metaPath = resolveConfinedPath(META_DIR, entry);
      const raw = await fs.readFile(metaPath, 'utf8');
      const meta = JSON.parse(raw) as StoredMeta;
      if (!isValidObjectKey(meta.key)) continue;
      items.push(toMediaItem(meta));
    } catch {
      // Ignore malformed metadata
    }
  }

  items.sort((a, b) => new Date(b.uploadedAt).getTime() - new Date(a.uploadedAt).getTime());

  let filtered = items;
  if (filters?.type === 'image' || filters?.type === 'file' || filters?.type === 'link') {
    filtered = filtered.filter((item) => item.kind === filters.type);
  }
  if (filters?.q && filters.q.trim()) {
    const q = filters.q.trim().toLowerCase();
    filtered = filtered.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        item.originalName.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.caption.toLowerCase().includes(q)
    );
  }

  const totalBytes = filtered.reduce((sum, item) => sum + item.size, 0);
  return {
    items: filtered,
    totalCount: filtered.length,
    totalBytes,
  };
}

export async function saveMediaObject(params: {
  buffer: Buffer;
  originalName: string;
  contentType: string;
  title?: string;
  caption?: string;
  category?: string;
  source: string;
  uploader: string;
  width?: number;
  height?: number;
}): Promise<MediaItem> {
  await ensureDirs();
  const safeOriginal = sanitizeFilename(params.originalName);
  const key = generateObjectKey(safeOriginal);
  const parsed = parseCaptionAndCategory(params.caption);

  const meta: StoredMeta = {
    key,
    originalName: safeOriginal,
    title: params.title?.trim() || parsed.title || safeOriginal,
    caption: params.caption?.trim() || '',
    category: params.category?.trim() || parsed.category,
    contentType: params.contentType || 'application/octet-stream',
    size: params.buffer.byteLength,
    uploadedAt: new Date().toISOString(),
    source: params.source,
    uploader: params.uploader,
    width: params.width,
    height: params.height,
  };

  const filePath = resolveConfinedPath(BUCKET_DIR, key);
  const metaPath = resolveConfinedPath(META_DIR, `${key}.json`);

  await fs.writeFile(filePath, params.buffer);
  await fs.writeFile(metaPath, JSON.stringify(meta, null, 2), 'utf8');
  return toMediaItem(meta);
}

export async function saveLinkResource(params: {
  externalUrl: string;
  title: string;
  caption?: string;
  category?: string;
  source: string;
  uploader: string;
}): Promise<MediaItem> {
  if (!isSafeHttpUrl(params.externalUrl)) {
    throw new Error('仅支持 http:// 或 https:// 开头的下载链接。');
  }
  await ensureDirs();
  const cleanUrl = params.externalUrl.trim();
  const hostLabel = new URL(cleanUrl).hostname;
  const key = generateObjectKey(`${hostLabel}-link.json`);
  const parsed = parseCaptionAndCategory(params.caption);

  const meta: StoredMeta = {
    key,
    originalName: hostLabel,
    title: params.title.trim() || parsed.title || hostLabel,
    caption: params.caption?.trim() || '',
    category: params.category?.trim() || parsed.category || '驱动链接',
    contentType: 'text/uri-list',
    size: 0,
    uploadedAt: new Date().toISOString(),
    source: params.source,
    uploader: params.uploader,
    externalUrl: cleanUrl,
  };

  const filePath = resolveConfinedPath(BUCKET_DIR, key);
  const metaPath = resolveConfinedPath(META_DIR, `${key}.json`);
  await fs.writeFile(filePath, JSON.stringify(meta, null, 2), 'utf8');
  await fs.writeFile(metaPath, JSON.stringify(meta, null, 2), 'utf8');
  return toMediaItem(meta);
}

export async function getMediaObject(key: string): Promise<{ buffer: Buffer; meta: MediaItem } | null> {
  if (!isValidObjectKey(key)) return null;
  await ensureDirs();
  try {
    const filePath = resolveConfinedPath(BUCKET_DIR, key);
    const metaPath = resolveConfinedPath(META_DIR, `${key}.json`);
    const [buffer, rawMeta] = await Promise.all([fs.readFile(filePath), fs.readFile(metaPath, 'utf8')]);
    const meta = JSON.parse(rawMeta) as StoredMeta;
    return { buffer, meta: toMediaItem(meta) };
  } catch {
    return null;
  }
}

export async function deleteMediaObject(key: string): Promise<boolean> {
  if (!isValidObjectKey(key)) return false;
  await ensureDirs();
  try {
    const filePath = resolveConfinedPath(BUCKET_DIR, key);
    const metaPath = resolveConfinedPath(META_DIR, `${key}.json`);
    await fs.rm(filePath, { force: true });
    await fs.rm(metaPath, { force: true });
    return true;
  } catch {
    return false;
  }
}

export async function updateMediaMeta(
  key: string,
  patch: { title?: string; category?: string; caption?: string; externalUrl?: string }
): Promise<MediaItem | null> {
  if (!isValidObjectKey(key)) return null;
  if (patch.externalUrl !== undefined && !isSafeHttpUrl(patch.externalUrl)) {
    return null;
  }
  await ensureDirs();
  try {
    const metaPath = resolveConfinedPath(META_DIR, `${key}.json`);
    const raw = await fs.readFile(metaPath, 'utf8');
    const current = JSON.parse(raw) as StoredMeta;
    const nextMeta: StoredMeta = {
      ...current,
      ...(patch.title !== undefined ? { title: patch.title } : {}),
      ...(patch.category !== undefined ? { category: patch.category } : {}),
      ...(patch.caption !== undefined ? { caption: patch.caption } : {}),
      ...(patch.externalUrl !== undefined ? { externalUrl: patch.externalUrl.trim() } : {}),
    };
    await fs.writeFile(metaPath, JSON.stringify(nextMeta, null, 2), 'utf8');
    return toMediaItem(nextMeta);
  } catch {
    return null;
  }
}

export interface SiteBanner {
  title: string;
  subtitle: string;
  updatedAt: string;
}

const BANNER_FILE = path.resolve(META_DIR, 'site-banner.json');

export async function getSiteBanner(): Promise<SiteBanner> {
  await ensureDirs();
  try {
    const raw = await fs.readFile(BANNER_FILE, 'utf8');
    return JSON.parse(raw) as SiteBanner;
  } catch {
    return {
      title: '',
      subtitle: '',
      updatedAt: new Date().toISOString(),
    };
  }
}

export async function saveSiteBanner(title: string, subtitle: string): Promise<SiteBanner> {
  await ensureDirs();
  const banner: SiteBanner = {
    title: title.trim(),
    subtitle: subtitle.trim(),
    updatedAt: new Date().toISOString(),
  };
  await fs.writeFile(BANNER_FILE, JSON.stringify(banner, null, 2), 'utf8');
  return banner;
}

export interface LocalBotAdminState {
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

export async function readLocalBotAdminState(adminId: string): Promise<LocalBotAdminState | null> {
  if (!/^\d+$/.test(adminId)) return null;
  await ensureDirs();
  try {
    const statePath = resolveConfinedPath(META_DIR, `.tg-state-${adminId}.json`);
    const raw = await fs.readFile(statePath, 'utf8');
    return JSON.parse(raw) as LocalBotAdminState;
  } catch {
    return null;
  }
}

export async function writeLocalBotAdminState(
  adminId: string,
  state: LocalBotAdminState
): Promise<void> {
  if (!/^\d+$/.test(adminId)) return;
  await ensureDirs();
  const statePath = resolveConfinedPath(META_DIR, `.tg-state-${adminId}.json`);
  await fs.writeFile(statePath, JSON.stringify(state, null, 2), 'utf8');
}

export async function clearLocalBotAdminState(adminId: string): Promise<void> {
  if (!/^\d+$/.test(adminId)) return;
  await ensureDirs();
  try {
    const statePath = resolveConfinedPath(META_DIR, `.tg-state-${adminId}.json`);
    await fs.rm(statePath, { force: true });
  } catch {
    // Ignore missing state
  }
}

export function timingSafeEqualStr(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) {
    const padded = Buffer.alloc(Math.max(bufA.length, bufB.length));
    bufA.copy(padded);
    const paddedB = Buffer.alloc(Math.max(bufA.length, bufB.length));
    bufB.copy(paddedB);
    crypto.timingSafeEqual(padded, paddedB);
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

export function parseTelegramAdminIds(raw?: string): Set<string> {
  if (!raw) return new Set();
  return new Set(
    raw
      .split(',')
      .map((s) => s.trim())
      .filter((s) => /^\d+$/.test(s))
  );
}

// Admin auth helpers (env ADMIN_PASSCODE or claimed one-time scrypt hash)
export async function getAdminAuthState(): Promise<{ mode: 'env' | 'claimed' | 'unclaimed'; claimedAt?: string }> {
  if (process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim().length > 0) {
    return { mode: 'env' };
  }
  await ensureDirs();
  try {
    const raw = await fs.readFile(ADMIN_AUTH_FILE, 'utf8');
    const parsed = JSON.parse(raw) as StoredAdminAuth;
    return { mode: 'claimed', claimedAt: parsed.claimedAt };
  } catch {
    return { mode: 'unclaimed' };
  }
}

async function getSigningSecret(): Promise<string> {
  if (process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim().length > 0) {
    return `env:${process.env.ADMIN_PASSCODE.trim()}`;
  }
  await ensureDirs();
  try {
    const raw = await fs.readFile(ADMIN_AUTH_FILE, 'utf8');
    const parsed = JSON.parse(raw) as StoredAdminAuth;
    return `claimed:${parsed.hashHex}`;
  } catch {
    return '';
  }
}

export async function claimAdminPasscode(passcode: string): Promise<{ ok: boolean; error?: string }> {
  if (process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim().length > 0) {
    return { ok: false, error: '管理员密码已通过环境变量配置，无需认领。' };
  }
  await ensureDirs();
  try {
    await fs.access(ADMIN_AUTH_FILE);
    return { ok: false, error: '管理员密码已被认领，请直接登录。' };
  } catch {
    // Proceed to claim
  }
  if (passcode.trim().length < 6) {
    return { ok: false, error: '管理员密码长度至少为 6 位。' };
  }
  const saltHex = crypto.randomBytes(16).toString('hex');
  const hashHex = crypto.scryptSync(passcode.trim(), saltHex, 32).toString('hex');
  const payload: StoredAdminAuth = {
    saltHex,
    hashHex,
    claimedAt: new Date().toISOString(),
  };
  await fs.writeFile(ADMIN_AUTH_FILE, JSON.stringify(payload, null, 2), { encoding: 'utf8', flag: 'wx' });
  return { ok: true };
}

export async function verifyAdminPasscode(passcode: string): Promise<boolean> {
  if (process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim().length > 0) {
    return timingSafeEqualStr(passcode, process.env.ADMIN_PASSCODE.trim());
  }
  await ensureDirs();
  try {
    const raw = await fs.readFile(ADMIN_AUTH_FILE, 'utf8');
    const parsed = JSON.parse(raw) as StoredAdminAuth;
    const derivedHex = crypto.scryptSync(passcode, parsed.saltHex, 32).toString('hex');
    return timingSafeEqualStr(derivedHex, parsed.hashHex);
  } catch {
    return false;
  }
}

export async function issueAdminToken(): Promise<string | null> {
  const secret = await getSigningSecret();
  if (!secret) return null;
  const exp = Date.now() + 1000 * 60 * 60 * 12;
  const nonce = crypto.randomBytes(12).toString('hex');
  const payload = `${exp}.${nonce}`;
  const sig = crypto.createHmac('sha256', secret).update(payload).digest('hex');
  return `${payload}.${sig}`;
}

export async function verifyAdminHeader(authHeader: string | null): Promise<boolean> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return false;
  const token = authHeader.slice(7).trim();
  const parts = token.split('.');
  if (parts.length !== 3) return false;
  const [expStr, nonce, sig] = parts;
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || Date.now() > exp) return false;
  const secret = await getSigningSecret();
  if (!secret) return false;
  const expectedSig = crypto.createHmac('sha256', secret).update(`${expStr}.${nonce}`).digest('hex');
  return timingSafeEqualStr(sig, expectedSig);
}
