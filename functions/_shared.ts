import type { Env, R2Object } from './_types';

const SAFE_KEY_REGEX = /^[a-zA-Z0-9._-]{1,180}$/;
const ADMIN_AUTH_OBJECT_KEY = '_system/admin-auth.json';

export function isValidObjectKey(key: string): boolean {
  if (!key || key.startsWith('_system') || key.includes('..') || key.includes('/') || key.includes('\\')) {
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

export function inferMediaKind(contentType: string, key: string): 'image' | 'file' {
  if (contentType.startsWith('image/')) return 'image';
  if (/\.(jpg|jpeg|png|webp|gif|avif|svg)$/i.test(key)) return 'image';
  return 'file';
}

export function parseCaptionAndCategory(caption?: string): { title: string; category: string } {
  if (!caption || !caption.trim()) {
    return { title: '', category: '归档' };
  }
  const tagMatch = caption.match(/#([\w\u4e00-\u9fff-]+)/);
  const category = tagMatch ? tagMatch[1] : '归档';
  const title = caption.replace(/#[\w\u4e00-\u9fff-]+/g, '').trim();
  return { title, category };
}

export function mapR2ObjectToMediaItem(obj: R2Object) {
  const meta = obj.customMetadata || {};
  const contentType = obj.httpMetadata?.contentType || meta.contentType || 'application/octet-stream';
  const kind = inferMediaKind(contentType, obj.key);
  return {
    key: obj.key,
    originalName: meta.originalName || obj.key,
    title: meta.title || meta.caption || meta.originalName || obj.key,
    caption: meta.caption || '',
    category: meta.category || (kind === 'image' ? '摄影影像' : '文档资源'),
    kind,
    contentType,
    size: obj.size,
    uploadedAt: meta.uploadedAt || obj.uploaded.toISOString(),
    source: meta.source || 'r2',
    uploader: meta.uploaderUsername || meta.uploaderId || 'Admin',
    width: meta.width ? Number(meta.width) : undefined,
    height: meta.height ? Number(meta.height) : undefined,
    url: `/api/media/${encodeURIComponent(obj.key)}`,
    downloadUrl: `/api/media/${encodeURIComponent(obj.key)}?download=1`,
  };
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

export async function hashPasscodePBKDF2(passcode: string, saltHex?: string): Promise<{ saltHex: string; hashHex: string }> {
  const salt = saltHex ? hexToBytes(saltHex) : crypto.getRandomValues(new Uint8Array(16));
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey('raw', enc.encode(passcode), 'PBKDF2', false, ['deriveBits']);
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
  const obj = await env.MEDIA_BUCKET.get(ADMIN_AUTH_OBJECT_KEY);
  if (obj) {
    const parsed = (await obj.json()) as StoredAdminAuth;
    return `claimed:${parsed.hashHex}`;
  }
  return '';
}

export async function getAdminAuthState(env: Env): Promise<{ mode: 'env' | 'claimed' | 'unclaimed'; claimedAt?: string }> {
  if (env.ADMIN_PASSCODE && env.ADMIN_PASSCODE.trim().length > 0) {
    return { mode: 'env' };
  }
  const obj = await env.MEDIA_BUCKET.get(ADMIN_AUTH_OBJECT_KEY);
  if (obj) {
    const parsed = (await obj.json()) as StoredAdminAuth;
    return { mode: 'claimed', claimedAt: parsed.claimedAt };
  }
  return { mode: 'unclaimed' };
}

export async function verifyAdminPasscode(env: Env, passcode: string): Promise<boolean> {
  if (env.ADMIN_PASSCODE && env.ADMIN_PASSCODE.trim().length > 0) {
    return timingSafeEqualStr(passcode, env.ADMIN_PASSCODE.trim());
  }
  const obj = await env.MEDIA_BUCKET.get(ADMIN_AUTH_OBJECT_KEY);
  if (!obj) return false;
  const parsed = (await obj.json()) as StoredAdminAuth;
  const { hashHex } = await hashPasscodePBKDF2(passcode, parsed.saltHex);
  return timingSafeEqualStr(hashHex, parsed.hashHex);
}

export async function claimAdminPasscode(env: Env, passcode: string): Promise<{ ok: boolean; error?: string }> {
  if (env.ADMIN_PASSCODE && env.ADMIN_PASSCODE.trim().length > 0) {
    return { ok: false, error: '管理员密码已通过环境变量配置，无需认领。' };
  }
  const existing = await env.MEDIA_BUCKET.head(ADMIN_AUTH_OBJECT_KEY);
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
  await env.MEDIA_BUCKET.put(ADMIN_AUTH_OBJECT_KEY, JSON.stringify(payload), {
    httpMetadata: { contentType: 'application/json' },
  });
  return { ok: true };
}

async function hmacSha256Hex(secret: string, message: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(message));
  return bytesToHex(new Uint8Array(sig));
}

export async function issueAdminToken(env: Env): Promise<string | null> {
  const secret = await getSigningSecret(env);
  if (!secret) return null;
  const exp = Date.now() + 1000 * 60 * 60 * 12; // 12h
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
