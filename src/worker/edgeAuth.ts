/**
 * Cloudflare Edge Authentication, 5-Role RBAC, Turnstile & Rate-Limiting Middleware
 * 100% Web Standard APIs (crypto.subtle, fetch, TextEncoder) — zero Node.js imports.
 */

export type EdgeUserRole = 'superadmin' | 'admin' | 'teacher' | 'student' | 'parent' | 'guest';

export interface EdgeAuthContext {
  authenticated: boolean;
  authMethod: 'admin_token' | 'firebase_jwt' | 'none';
  uid: string;
  email: string;
  displayName: string;
  emailVerified: boolean;
  role: EdgeUserRole;
}

export interface EdgeAuthEnv {
  DB?: {
    prepare(query: string): {
      bind(...values: unknown[]): {
        first<T = Record<string, unknown>>(): Promise<T | null>;
        run(): Promise<unknown>;
      };
    };
  };
  KV?: {
    get<T = string>(key: string, type?: 'text' | 'json'): Promise<T | null>;
    put(key: string, value: string, options?: { expirationTtl?: number }): Promise<void>;
  };
  ADMIN_TOKEN?: string;
  FIREBASE_PROJECT_ID?: string;
  SUPERADMIN_EMAILS?: string;
  TURNSTILE_SECRET_KEY?: string;
}

const DEFAULT_FIREBASE_PROJECT_ID = 'gen-lang-client-0128606853';
const FIREBASE_JWK_URL =
  'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';
const FIREBASE_JWK_KV_KEY = 'cache:auth:firebase_jwks_v1';

interface GoogleJwk {
  kid: string;
  kty: string;
  alg?: string;
  n?: string;
  e?: string;
  use?: string;
}

const memoryKeyCache = new Map<string, { key: CryptoKey; expiresAt: number }>();

function base64UrlToUint8Array(input: string): Uint8Array<ArrayBuffer> {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (input.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(new ArrayBuffer(binary.length));
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function decodeBase64UrlJson<T>(segment: string): T | null {
  try {
    const bytes = base64UrlToUint8Array(segment);
    return JSON.parse(new TextDecoder().decode(bytes)) as T;
  } catch {
    return null;
  }
}

export function constantTimeEqualStr(a: string, b: string): boolean {
  if (!a || !b || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export async function sha256HexString(input: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function fetchFirebaseJwks(env: EdgeAuthEnv): Promise<GoogleJwk[]> {
  if (env.KV) {
    try {
      const cached = await env.KV.get<{ keys?: GoogleJwk[] }>(FIREBASE_JWK_KV_KEY, 'json');
      if (cached && Array.isArray(cached.keys) && cached.keys.length > 0) {
        return cached.keys;
      }
    } catch {
      // Fall through to live fetch
    }
  }

  const res = await fetch(FIREBASE_JWK_URL);
  if (!res.ok) return [];
  const data = (await res.json()) as { keys?: GoogleJwk[] };
  const keys = Array.isArray(data.keys) ? data.keys : [];
  if (keys.length > 0 && env.KV) {
    await env.KV.put(FIREBASE_JWK_KV_KEY, JSON.stringify({ keys }), { expirationTtl: 3600 }).catch(() => undefined);
  }
  return keys;
}

async function getFirebaseVerifyKey(kid: string, env: EdgeAuthEnv): Promise<CryptoKey | null> {
  const now = Date.now();
  const cached = memoryKeyCache.get(kid);
  if (cached && cached.expiresAt > now) {
    return cached.key;
  }

  const jwks = await fetchFirebaseJwks(env);
  const match = jwks.find((k) => k.kid === kid && k.kty === 'RSA');
  if (!match) return null;

  try {
    const cryptoKey = await crypto.subtle.importKey(
      'jwk',
      match as JsonWebKey,
      { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
      false,
      ['verify']
    );
    memoryKeyCache.set(kid, { key: cryptoKey, expiresAt: now + 30 * 60 * 1000 });
    return cryptoKey;
  } catch {
    return null;
  }
}

interface FirebaseJwtHeader {
  alg?: string;
  kid?: string;
}

interface FirebaseJwtPayload {
  iss?: string;
  aud?: string;
  sub?: string;
  user_id?: string;
  email?: string;
  name?: string;
  email_verified?: boolean;
  exp?: number;
  iat?: number;
}

export async function verifyFirebaseIdTokenEdge(
  token: string,
  env: EdgeAuthEnv
): Promise<{ uid: string; email: string; displayName: string; emailVerified: boolean } | null> {
  const parts = token.split('.');
  if (parts.length !== 3) return null;

  const header = decodeBase64UrlJson<FirebaseJwtHeader>(parts[0]);
  const payload = decodeBase64UrlJson<FirebaseJwtPayload>(parts[1]);
  if (!header || !payload || header.alg !== 'RS256' || !header.kid) return null;

  const projectId = (env.FIREBASE_PROJECT_ID || DEFAULT_FIREBASE_PROJECT_ID).trim();
  const nowSec = Math.floor(Date.now() / 1000);
  if (
    payload.aud !== projectId ||
    payload.iss !== `https://securetoken.google.com/${projectId}` ||
    !payload.sub ||
    typeof payload.exp !== 'number' ||
    payload.exp <= nowSec - 15 ||
    (typeof payload.iat === 'number' && payload.iat > nowSec + 300)
  ) {
    return null;
  }

  const verifyKey = await getFirebaseVerifyKey(header.kid, env);
  if (!verifyKey) return null;

  const signedBytes = new TextEncoder().encode(`${parts[0]}.${parts[1]}`);
  const sigBytes = base64UrlToUint8Array(parts[2]);
  const valid = await crypto.subtle.verify(
    'RSASSA-PKCS1-v1_5',
    verifyKey,
    sigBytes,
    signedBytes
  );
  if (!valid) return null;

  return {
    uid: String(payload.sub || payload.user_id || ''),
    email: String(payload.email || '').trim().toLowerCase(),
    displayName: String(payload.name || payload.email?.split('@')[0] || 'Thành viên TKS').slice(0, 120),
    emailVerified: Boolean(payload.email_verified),
  };
}

function getSuperAdminSet(env: EdgeAuthEnv): Set<string> {
  const raw = env.SUPERADMIN_EMAILS || '';
  const list = raw
    .split(/[,;\s]+/)
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return new Set(list);
}

async function resolveRoleFromD1(email: string, uid: string, env: EdgeAuthEnv): Promise<EdgeUserRole> {
  const superAdmins = getSuperAdminSet(env);
  if (email && superAdmins.has(email)) {
    return 'superadmin';
  }
  if (!env.DB || (!email && !uid)) return 'student';

  try {
    const row = await env.DB.prepare(
      `SELECT role, status FROM tks_users_rbac WHERE email = ? OR uid = ? LIMIT 1`
    )
      .bind(email, uid)
      .first<{ role?: string; status?: string }>();

    if (row && row.status !== 'suspended') {
      const r = String(row.role || '').toLowerCase();
      if (r === 'superadmin' || r === 'admin' || r === 'teacher' || r === 'parent' || r === 'student') {
        return r;
      }
    }
  } catch {
    // Table may not be migrated yet; default safely to lowest authenticated privilege
  }
  return 'student';
}

export async function resolveEdgeAuthContext(
  request: Request,
  env: EdgeAuthEnv
): Promise<EdgeAuthContext> {
  const guest: EdgeAuthContext = {
    authenticated: false,
    authMethod: 'none',
    uid: '',
    email: '',
    displayName: '',
    emailVerified: false,
    role: 'guest',
  };

  const authHeader = request.headers.get('Authorization') || '';
  if (!authHeader.startsWith('Bearer ')) {
    return guest;
  }
  const token = authHeader.slice(7).trim();
  if (!token) return guest;

  // 1. CI/CD or Server-to-Server static ADMIN_TOKEN
  const configuredToken = (env.ADMIN_TOKEN || '').trim();
  if (configuredToken && constantTimeEqualStr(token, configuredToken)) {
    return {
      authenticated: true,
      authMethod: 'admin_token',
      uid: 'edge-admin-token',
      email: 'system@toankhaisang.app',
      displayName: 'Edge System Admin',
      emailVerified: true,
      role: 'superadmin',
    };
  }

  // 2. Firebase ID Token (RS256 verified against Google JWKS)
  const verified = await verifyFirebaseIdTokenEdge(token, env);
  if (!verified || !verified.emailVerified) {
    return guest;
  }

  const role = await resolveRoleFromD1(verified.email, verified.uid, env);
  return {
    authenticated: true,
    authMethod: 'firebase_jwt',
    uid: verified.uid,
    email: verified.email,
    displayName: verified.displayName,
    emailVerified: verified.emailVerified,
    role,
  };
}

export function hasAnyRole(ctx: EdgeAuthContext, allowed: EdgeUserRole[]): boolean {
  return ctx.authenticated && allowed.includes(ctx.role);
}

export function isStaffRole(ctx: EdgeAuthContext): boolean {
  return hasAnyRole(ctx, ['superadmin', 'admin', 'teacher']);
}

export function isAdminRole(ctx: EdgeAuthContext): boolean {
  return hasAnyRole(ctx, ['superadmin', 'admin']);
}

/**
 * KV-backed fixed-window rate limiter per IP + bucket.
 */
export async function checkEdgeRateLimit(
  request: Request,
  env: EdgeAuthEnv,
  bucket: string,
  maxRequests: number,
  windowSeconds: number
): Promise<{ allowed: boolean; remaining: number; retryAfterSec: number }> {
  if (!env.KV) {
    return { allowed: true, remaining: maxRequests, retryAfterSec: 0 };
  }

  const clientIp =
    request.headers.get('CF-Connecting-IP') ||
    request.headers.get('X-Forwarded-For')?.split(',')[0]?.trim() ||
    'unknown';
  const ipHash = (await sha256HexString(clientIp)).slice(0, 16);
  const windowSlot = Math.floor(Date.now() / (windowSeconds * 1000));
  const kvKey = `rl:${bucket}:${ipHash}:${windowSlot}`;

  try {
    const rawCount = await env.KV.get(kvKey, 'text');
    const current = rawCount ? Number.parseInt(rawCount, 10) || 0 : 0;
    if (current >= maxRequests) {
      return { allowed: false, remaining: 0, retryAfterSec: windowSeconds };
    }
    await env.KV.put(kvKey, String(current + 1), { expirationTtl: windowSeconds + 10 });
    return { allowed: true, remaining: Math.max(0, maxRequests - current - 1), retryAfterSec: 0 };
  } catch {
    return { allowed: true, remaining: maxRequests, retryAfterSec: 0 };
  }
}

/**
 * Optional Cloudflare Turnstile human verification on public forms.
 * Active automatically when TURNSTILE_SECRET_KEY is configured in Worker Secrets.
 */
export async function verifyTurnstileTokenIfConfigured(
  request: Request,
  env: EdgeAuthEnv,
  tokenFromBody?: string
): Promise<{ ok: boolean; error?: string }> {
  const secret = (env.TURNSTILE_SECRET_KEY || '').trim();
  if (!secret) {
    return { ok: true };
  }
  const token = (tokenFromBody || request.headers.get('CF-Turnstile-Token') || '').trim();
  if (!token) {
    return { ok: false, error: 'Vui lòng hoàn thành xác minh chống spam (Turnstile).' };
  }
  try {
    const formData = new FormData();
    formData.append('secret', secret);
    formData.append('response', token);
    const ip = request.headers.get('CF-Connecting-IP');
    if (ip) formData.append('remoteip', ip);

    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      body: formData,
    });
    const data = (await res.json()) as { success?: boolean };
    if (!data.success) {
      return { ok: false, error: 'Xác minh Turnstile không hợp lệ hoặc đã hết hạn.' };
    }
    return { ok: true };
  } catch {
    return { ok: false, error: 'Không thể kiểm tra Turnstile lúc này.' };
  }
}

/**
 * Constant-time HMAC-SHA256 verification for VietQR payment webhooks (SePay/PayOS/Casso).
 */
export async function verifyHmacSha256Hex(
  rawBody: string,
  providedHexSignature: string,
  secret: string
): Promise<boolean> {
  if (!secret || !providedHexSignature) return false;
  const cleanSig = providedHexSignature.replace(/^sha256=/i, '').trim().toLowerCase();
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sigBuf = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(rawBody));
  const expectedHex = Array.from(new Uint8Array(sigBuf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  return constantTimeEqualStr(expectedHex, cleanSig);
}
