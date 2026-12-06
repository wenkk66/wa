import type { Env, R2Object } from './_types';

const SAFE_KEY_REGEX = /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,179}$/;
const ADMIN_AUTH_OBJECT_KEY = '_system/admin-auth.json';

export interface StoredMediaMeta {
  originalName: string;
  title: string;
  caption: string;
  category: string;
  contentType: string;
  size: string;
  uploadedAt: string;
  source: string;
  uploaderId?: string;
  uploaderUsername: string;
  externalUrl?: string;
  width?: string;
  height?: string;
}

export interface NormalizedMediaItem {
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

export function isValidObjectKey(key: string): boolean {
  if (
    !key ||
    key.startsWith('.') ||
    key.startsWith('_system') ||
    key.includes('..') ||
    key.includes('/') ||
    key.includes('\\')
  ) {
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
  const safeBase =
    clean && /^[a-zA-Z0-9._-]+$/.test(clean) ? clean : `file-${Date.now().toString(36)}.bin`;
  const stamp = new Date().toISOString().replace(/[-:T.Z]/g, '').slice(0, 14);
  const rand = crypto.randomUUID().slice(0, 8);
  return `${stamp}-${rand}-${safeBase}`;
}

export function timingSafeEqualStr(a: string, b: string): boolean {
  const encoder = new TextEncoder();
  const bufA = encoder.encode(a);
  const bufB = encoder.encode(b);
  const maxLen = Math.max(bufA.length, bufB.length);
  let diff = bufA.length ^ bufB.length;
  for (let i = 0; i < maxLen; i++) {
    const byteA = i < bufA.length ? bufA[i] : 0;
    const byteB = i < bufB.length ? bufB[i] : 0;
    diff |= byteA ^ byteB;
  }
  return diff === 0;
}

export function parseAdminIds(raw?: string): Set<string> {
  if (!raw) return new Set();
  return new Set(
    raw
      .split(',')
      .map((s) => s.trim())
      .filter((s) => /^\d+$/.test(s))
  );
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

export function parseCaptionAndCategory(caption?: string): { title: string; category: string } {
  if (!caption || !caption.trim()) {
    return { title: '', category: 'Root工具' };
  }
  const tagMatch = caption.match(/#([\w\u4e00-\u9fff/.-]+)/);
  const category = tagMatch ? tagMatch[1] : 'Root工具';
  const title = caption.replace(/#[\w\u4e00-\u9fff/.-]+/g, '').trim();
  return { title, category };
}

function buildMediaItem(
  key: string,
  meta: Record<string, string>,
  fallbackSize: number,
  fallbackContentType: string,
  fallbackDate: string
): NormalizedMediaItem {
  const safeExternalUrl = isSafeHttpUrl(meta.externalUrl) ? meta.externalUrl.trim() : undefined;
  const contentType = fallbackContentType || meta.contentType || 'application/octet-stream';
  const kind = inferMediaKind(contentType, key, safeExternalUrl);
  const size = kind === 'link' ? 0 : meta.size ? Number(meta.size) || fallbackSize : fallbackSize;
  const apiUrl = `/api/media/${encodeURIComponent(key)}`;
  return {
    key,
    originalName: meta.originalName || (safeExternalUrl ? 'external-link.url' : key),
    title: meta.title || meta.caption || meta.originalName || safeExternalUrl || key,
    caption: meta.caption || '',
    category: meta.category || (kind === 'link' ? '驱动链接' : 'Root工具'),
    kind,
    contentType,
    size,
    uploadedAt: meta.uploadedAt || fallbackDate,
    source: meta.source || 'cloudflare',
    uploader: meta.uploaderUsername || meta.uploaderId || 'Admin',
    ...(safeExternalUrl ? { externalUrl: safeExternalUrl } : {}),
    width: meta.width ? Number(meta.width) : undefined,
    height: meta.height ? Number(meta.height) : undefined,
    url: safeExternalUrl || apiUrl,
    downloadUrl: safeExternalUrl || `${apiUrl}?download=1`,
  };
}

export function mapR2ObjectToMediaItem(obj: R2Object): NormalizedMediaItem {
  const meta = obj.customMetadata || {};
  const contentType = obj.httpMetadata?.contentType || meta.contentType || 'application/octet-stream';
  return buildMediaItem(obj.key, meta, obj.size, contentType, obj.uploaded.toISOString());
}

export function getStorageBackend(env: Env): 'r2' | 'kv' | null {
  if (env.MEDIA_BUCKET) return 'r2';
  if (env.MEDIA_KV) return 'kv';
  return null;
}

export async function listStoredMedia(env: Env): Promise<{
  backend: 'r2' | 'kv';
  items: NormalizedMediaItem[];
}> {
  if (env.MEDIA_BUCKET) {
    const listed = await env.MEDIA_BUCKET.list({
      limit: 200,
      include: ['httpMetadata', 'customMetadata'],
    });
    const items = listed.objects
      .filter((obj) => !obj.key.startsWith('_system/'))
      .map(mapR2ObjectToMediaItem)
      .sort((a, b) => new Date(b.uploadedAt).getTime() - new Date(a.uploadedAt).getTime());
    return { backend: 'r2', items };
  }

  if (env.MEDIA_KV) {
    const listed = await env.MEDIA_KV.list<Record<string, string>>({ limit: 500 });
    const items = listed.keys
      .filter((entry) => !entry.name.startsWith('_system/'))
      .map((entry) => {
        const meta = entry.metadata || {};
        return buildMediaItem(
          entry.name,
          meta,
          0,
          meta.contentType || 'application/octet-stream',
          new Date().toISOString()
        );
      })
      .sort((a, b) => new Date(b.uploadedAt).getTime() - new Date(a.uploadedAt).getTime());
    return { backend: 'kv', items };
  }

  throw new Error('未检测到 R2 (MEDIA_BUCKET) 或 KV (MEDIA_KV) 存储绑定。');
}

export async function putStoredMedia(
  env: Env,
  key: string,
  bytes: ArrayBuffer,
  contentType: string,
  meta: Record<string, string>
): Promise<NormalizedMediaItem> {
  const fullMeta: Record<string, string> = {
    ...meta,
    size: String(bytes.byteLength),
    contentType,
  };

  if (env.MEDIA_BUCKET) {
    await env.MEDIA_BUCKET.put(key, bytes, {
      httpMetadata: {
        contentType,
        cacheControl: 'public, max-age=31536000, immutable',
      },
      customMetadata: fullMeta,
    });
    const saved = await env.MEDIA_BUCKET.head(key);
    if (saved) return mapR2ObjectToMediaItem(saved);
    return buildMediaItem(key, fullMeta, bytes.byteLength, contentType, fullMeta.uploadedAt || new Date().toISOString());
  }

  if (env.MEDIA_KV) {
    await env.MEDIA_KV.put(key, bytes, { metadata: fullMeta });
    return buildMediaItem(key, fullMeta, bytes.byteLength, contentType, fullMeta.uploadedAt || new Date().toISOString());
  }

  throw new Error('未检测到 R2 (MEDIA_BUCKET) 或 KV (MEDIA_KV) 存储绑定。');
}

export async function putStoredLink(
  env: Env,
  key: string,
  externalUrl: string,
  meta: Record<string, string>
): Promise<NormalizedMediaItem> {
  if (!isSafeHttpUrl(externalUrl)) {
    throw new Error('仅支持 http:// 或 https:// 开头的下载链接。');
  }
  const cleanUrl = externalUrl.trim();
  let hostLabel = 'download-link';
  try {
    hostLabel = new URL(cleanUrl).hostname;
  } catch {
    hostLabel = 'download-link';
  }
  const fullMeta: Record<string, string> = {
    ...meta,
    originalName: meta.originalName || hostLabel,
    externalUrl: cleanUrl,
    size: '0',
    contentType: 'text/uri-list',
  };
  const payload = JSON.stringify({
    kind: 'link',
    externalUrl: cleanUrl,
    title: fullMeta.title || hostLabel,
    category: fullMeta.category || '驱动链接',
    caption: fullMeta.caption || '',
    uploadedAt: fullMeta.uploadedAt,
  });

  if (env.MEDIA_BUCKET) {
    await env.MEDIA_BUCKET.put(key, payload, {
      httpMetadata: { contentType: 'application/json' },
      customMetadata: fullMeta,
    });
    return buildMediaItem(
      key,
      fullMeta,
      0,
      'text/uri-list',
      fullMeta.uploadedAt || new Date().toISOString()
    );
  }

  if (env.MEDIA_KV) {
    await env.MEDIA_KV.put(key, payload, { metadata: fullMeta });
    return buildMediaItem(
      key,
      fullMeta,
      0,
      'text/uri-list',
      fullMeta.uploadedAt || new Date().toISOString()
    );
  }

  throw new Error('未检测到 R2 (MEDIA_BUCKET) 或 KV (MEDIA_KV) 存储绑定。');
}

export async function getStoredMedia(
  env: Env,
  key: string
): Promise<{
  body: ReadableStream<Uint8Array> | ArrayBuffer;
  size: number;
  contentType: string;
  originalName: string;
  externalUrl?: string;
  etag?: string;
} | null> {
  if (env.MEDIA_BUCKET) {
    const object = await env.MEDIA_BUCKET.get(key);
    if (!object) return null;
    const rawExt = object.customMetadata?.externalUrl;
    return {
      body: object.body,
      size: object.size,
      contentType:
        object.httpMetadata?.contentType ||
        object.customMetadata?.contentType ||
        'application/octet-stream',
      originalName: sanitizeFilename(object.customMetadata?.originalName || key),
      ...(isSafeHttpUrl(rawExt) ? { externalUrl: rawExt!.trim() } : {}),
      etag: object.httpEtag,
    };
  }

  if (env.MEDIA_KV) {
    const result = await env.MEDIA_KV.getWithMetadata<Record<string, string>>(key, {
      type: 'arrayBuffer',
    });
    if (!result.value) return null;
    const meta = result.metadata || {};
    const rawExt = meta.externalUrl;
    return {
      body: result.value,
      size: result.value.byteLength,
      contentType: meta.contentType || 'application/octet-stream',
      originalName: sanitizeFilename(meta.originalName || key),
      ...(isSafeHttpUrl(rawExt) ? { externalUrl: rawExt!.trim() } : {}),
    };
  }

  return null;
}

export async function deleteStoredMedia(env: Env, key: string): Promise<void> {
  if (env.MEDIA_BUCKET) {
    await env.MEDIA_BUCKET.delete(key);
    return;
  }
  if (env.MEDIA_KV) {
    await env.MEDIA_KV.delete(key);
  }
}

export async function getStoredMediaItem(
  env: Env,
  key: string
): Promise<NormalizedMediaItem | null> {
  if (!isValidObjectKey(key)) return null;
  if (env.MEDIA_BUCKET) {
    const obj = await env.MEDIA_BUCKET.head(key);
    if (!obj) return null;
    return mapR2ObjectToMediaItem(obj);
  }
  if (env.MEDIA_KV) {
    const res = await env.MEDIA_KV.getWithMetadata<Record<string, string>>(key, {
      type: 'arrayBuffer',
    });
    if (!res.value) return null;
    const meta = res.metadata || {};
    return buildMediaItem(
      key,
      meta,
      res.value.byteLength,
      meta.contentType || 'application/octet-stream',
      meta.uploadedAt || new Date().toISOString()
    );
  }
  return null;
}

export async function updateStoredMediaMeta(
  env: Env,
  key: string,
  patch: { title?: string; category?: string; caption?: string; externalUrl?: string }
): Promise<NormalizedMediaItem | null> {
  if (!isValidObjectKey(key)) return null;
  if (patch.externalUrl !== undefined && !isSafeHttpUrl(patch.externalUrl)) {
    return null;
  }

  if (env.MEDIA_BUCKET) {
    const obj = await env.MEDIA_BUCKET.get(key);
    if (!obj) return null;
    const currentMeta = obj.customMetadata || {};
    const nextMeta: Record<string, string> = {
      ...currentMeta,
      ...(patch.title !== undefined ? { title: patch.title } : {}),
      ...(patch.category !== undefined ? { category: patch.category } : {}),
      ...(patch.caption !== undefined ? { caption: patch.caption } : {}),
      ...(patch.externalUrl !== undefined ? { externalUrl: patch.externalUrl.trim() } : {}),
    };
    const bytes = await obj.arrayBuffer();
    await env.MEDIA_BUCKET.put(key, bytes, {
      httpMetadata: obj.httpMetadata,
      customMetadata: nextMeta,
    });
    return buildMediaItem(
      key,
      nextMeta,
      bytes.byteLength,
      obj.httpMetadata?.contentType || nextMeta.contentType || 'application/octet-stream',
      obj.uploaded.toISOString()
    );
  }

  if (env.MEDIA_KV) {
    const res = await env.MEDIA_KV.getWithMetadata<Record<string, string>>(key, {
      type: 'arrayBuffer',
    });
    if (!res.value) return null;
    const currentMeta = res.metadata || {};
    const nextMeta: Record<string, string> = {
      ...currentMeta,
      ...(patch.title !== undefined ? { title: patch.title } : {}),
      ...(patch.category !== undefined ? { category: patch.category } : {}),
      ...(patch.caption !== undefined ? { caption: patch.caption } : {}),
      ...(patch.externalUrl !== undefined ? { externalUrl: patch.externalUrl.trim() } : {}),
    };
    await env.MEDIA_KV.put(key, res.value, { metadata: nextMeta });
    return buildMediaItem(
      key,
      nextMeta,
      res.value.byteLength,
      nextMeta.contentType || 'application/octet-stream',
      nextMeta.uploadedAt || new Date().toISOString()
    );
  }

  return null;
}

const BANNER_OBJECT_KEY = '_system/site-banner.json';

export async function getStoredSiteBanner(env: Env): Promise<{ title: string; subtitle: string; updatedAt: string }> {
  const banner = await readSystemJson<{ title: string; subtitle: string; updatedAt: string }>(env, BANNER_OBJECT_KEY);
  if (banner) return banner;
  return { title: '', subtitle: '', updatedAt: new Date().toISOString() };
}

export async function putStoredSiteBanner(env: Env, title: string, subtitle: string): Promise<{ title: string; subtitle: string; updatedAt: string }> {
  const banner = {
    title: title.trim(),
    subtitle: subtitle.trim(),
    updatedAt: new Date().toISOString(),
  };
  await writeSystemJson(env, BANNER_OBJECT_KEY, banner);
  return banner;
}

export interface StoredBotAdminState {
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

export async function readBotAdminState(
  env: Env,
  adminId: string
): Promise<StoredBotAdminState | null> {
  if (!/^\d+$/.test(adminId)) return null;
  return readSystemJson<StoredBotAdminState>(env, `_system/tg-state-${adminId}.json`);
}

export async function writeBotAdminState(
  env: Env,
  adminId: string,
  state: StoredBotAdminState
): Promise<void> {
  if (!/^\d+$/.test(adminId)) return;
  await writeSystemJson(env, `_system/tg-state-${adminId}.json`, state);
}

export async function clearBotAdminState(env: Env, adminId: string): Promise<void> {
  if (!/^\d+$/.test(adminId)) return;
  const key = `_system/tg-state-${adminId}.json`;
  if (env.MEDIA_BUCKET) {
    await env.MEDIA_BUCKET.delete(key);
    return;
  }
  if (env.MEDIA_KV) {
    await env.MEDIA_KV.delete(key);
  }
}

async function readSystemJson<T>(env: Env, key: string): Promise<T | null> {
  if (env.MEDIA_BUCKET) {
    const obj = await env.MEDIA_BUCKET.get(key);
    if (!obj) return null;
    return (await obj.json()) as T;
  }
  if (env.MEDIA_KV) {
    const raw = await env.MEDIA_KV.get(key, { type: 'text' });
    if (!raw) return null;
    return JSON.parse(raw) as T;
  }
  return null;
}

async function writeSystemJson(env: Env, key: string, value: unknown): Promise<void> {
  const serialized = JSON.stringify(value);
  if (env.MEDIA_BUCKET) {
    await env.MEDIA_BUCKET.put(key, serialized, {
      httpMetadata: { contentType: 'application/json' },
    });
    return;
  }
  if (env.MEDIA_KV) {
    await env.MEDIA_KV.put(key, serialized);
  }
}

interface StoredAdminAuth {
  saltHex: string;
  hashHex: string;
  claimedAt: string;
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function hexToBytes(hex: string): Uint8Array {
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

export async function hashPasscodePBKDF2(
  passcode: string,
  saltHex?: string
): Promise<{ saltHex: string; hashHex: string }> {
  const salt = saltHex ? hexToBytes(saltHex) : crypto.getRandomValues(new Uint8Array(16));
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey('raw', enc.encode(passcode), 'PBKDF2', false, [
    'deriveBits',
  ]);
  const derived = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: salt as unknown as BufferSource,
      iterations: 100_000,
      hash: 'SHA-256',
    },
    keyMaterial,
    256
  );
  return {
    saltHex: bytesToHex(salt),
    hashHex: bytesToHex(new Uint8Array(derived)),
  };
}

async function getSigningSecret(env: Env): Promise<string> {
  if (env.ADMIN_PASSCODE && env.ADMIN_PASSCODE.trim().length > 0) {
    return `env:${env.ADMIN_PASSCODE.trim()}`;
  }
  const parsed = await readSystemJson<StoredAdminAuth>(env, ADMIN_AUTH_OBJECT_KEY);
  if (parsed) {
    return `claimed:${parsed.hashHex}`;
  }
  return '';
}

export async function getAdminAuthState(
  env: Env
): Promise<{ mode: 'env' | 'claimed' | 'unclaimed'; claimedAt?: string }> {
  if (env.ADMIN_PASSCODE && env.ADMIN_PASSCODE.trim().length > 0) {
    return { mode: 'env' };
  }
  const parsed = await readSystemJson<StoredAdminAuth>(env, ADMIN_AUTH_OBJECT_KEY);
  if (parsed) {
    return { mode: 'claimed', claimedAt: parsed.claimedAt };
  }
  return { mode: 'unclaimed' };
}

export async function verifyAdminPasscode(env: Env, passcode: string): Promise<boolean> {
  if (env.ADMIN_PASSCODE && env.ADMIN_PASSCODE.trim().length > 0) {
    return timingSafeEqualStr(passcode, env.ADMIN_PASSCODE.trim());
  }
  const parsed = await readSystemJson<StoredAdminAuth>(env, ADMIN_AUTH_OBJECT_KEY);
  if (!parsed) return false;
  const { hashHex } = await hashPasscodePBKDF2(passcode, parsed.saltHex);
  return timingSafeEqualStr(hashHex, parsed.hashHex);
}

export async function claimAdminPasscode(
  env: Env,
  passcode: string
): Promise<{ ok: boolean; error?: string }> {
  if (env.ADMIN_PASSCODE && env.ADMIN_PASSCODE.trim().length > 0) {
    return { ok: false, error: '管理员密码已通过环境变量配置，无需认领。' };
  }
  const existing = await readSystemJson<StoredAdminAuth>(env, ADMIN_AUTH_OBJECT_KEY);
  if (existing) {
    return { ok: false, error: '管理员密码已被认领，请直接登录。' };
  }
  if (passcode.trim().length < 6) {
    return { ok: false, error: '管理员密码长度至少为 6 位。' };
  }
  const { saltHex, hashHex } = await hashPasscodePBKDF2(passcode.trim());
  const payload: StoredAdminAuth = {
    saltHex,
    hashHex,
    claimedAt: new Date().toISOString(),
  };
  await writeSystemJson(env, ADMIN_AUTH_OBJECT_KEY, payload);
  return { ok: true };
}

async function hmacSha256Hex(secret: string, message: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(message));
  return bytesToHex(new Uint8Array(sig));
}

export async function issueAdminToken(env: Env): Promise<string | null> {
  const secret = await getSigningSecret(env);
  if (!secret) return null;
  const exp = Date.now() + 1000 * 60 * 60 * 12;
  const payload = `${exp}.${crypto.randomUUID()}`;
  const sig = await hmacSha256Hex(secret, payload);
  return `${payload}.${sig}`;
}

export async function verifyAdminRequest(request: Request, env: Env): Promise<boolean> {
  const auth = request.headers.get('Authorization') || '';
  if (!auth.startsWith('Bearer ')) return false;
  const token = auth.slice(7).trim();
  const parts = token.split('.');
  if (parts.length !== 3) return false;
  const [expStr, nonce, sig] = parts;
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || Date.now() > exp) return false;
  const secret = await getSigningSecret(env);
  if (!secret) return false;
  const expectedSig = await hmacSha256Hex(secret, `${expStr}.${nonce}`);
  return timingSafeEqualStr(sig, expectedSig);
}
