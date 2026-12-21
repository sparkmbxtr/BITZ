const COOKIE_NAME = "airq_wallboard_session";
const SESSION_HEADER_NAME = "x-bitz-display-session";
const API_COOKIE_NAME = "airq_api_credential";
const SESSION_DAYS = 90;
const API_KEY_DAYS = 120;

function hex(bytes: ArrayBuffer) {
  return Array.from(new Uint8Array(bytes), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function safeEqual(left: string, right: string) {
  if (left.length !== right.length) return false;
  let mismatch = 0;
  for (let index = 0; index < left.length; index += 1) mismatch |= left.charCodeAt(index) ^ right.charCodeAt(index);
  return mismatch === 0;
}

async function sha256(value: string) {
  return hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)));
}

async function signature(secret: string, expires: string, scope = "airq-wallboard") {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  return hex(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${scope}:${expires}`)));
}

function cookieValue(request: Request, cookieName = COOKIE_NAME) {
  const header = request.headers.get("cookie") ?? "";
  for (const part of header.split(";")) {
    const [name, ...rest] = part.trim().split("=");
    if (name === cookieName) return rest.join("=");
  }
  return null;
}

function base64UrlEncode(value: Uint8Array) {
  let binary = "";
  for (const byte of value) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/g, "");
}

function base64UrlDecode(value: string) {
  const padded = value.replaceAll("-", "+").replaceAll("_", "/").padEnd(Math.ceil(value.length / 4) * 4, "=");
  const binary = atob(padded);
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

async function apiEncryptionKey(secret: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`airq-api:${secret}`));
  return crypto.subtle.importKey("raw", digest, { name: "AES-GCM" }, false, ["encrypt", "decrypt"]);
}

function passwordHashFromSecret(value: string) {
  // Accept a valid SHA-256 verifier even if a control panel pasted harmless
  // surrounding quotes, backticks, labels or Markdown formatting.
  return value.match(/[a-f0-9]{64}/i)?.[0].toLowerCase() ?? null;
}

export function passwordVerifierReady(expectedHash: string) {
  return passwordHashFromSecret(expectedHash) !== null;
}

export async function verifyPassword(password: string, expectedHash: string) {
  const verifier = passwordHashFromSecret(expectedHash);
  return verifier !== null && safeEqual(await sha256(password), verifier);
}

async function validSessionValue(value: string | null, sessionSecret: string, scope = "airq-wallboard", maxAgeMs = Infinity) {
  if (!value) return false;
  const [expires, suppliedSignature, extra] = value.split(".");
  if (!expires || !suppliedSignature || extra || !/^\d+$/.test(expires)) return false;
  if (Number(expires) <= Date.now() || Number(expires) > Date.now() + maxAgeMs) return false;
  return safeEqual(suppliedSignature, await signature(sessionSecret, expires, scope));
}

// Separate cookie and HMAC scope prevent a longer-lived wallboard session from
// extending access to the weekly nucleosome monitor. Reads never renew expiry.
export function scopedDashboardSession(cookieName: string, scope: string, days: number) {
  const maxAge = days * 24 * 60 * 60;
  return {
    async identify(request: Request, secret: string) {
      const value = cookieValue(request, cookieName);
      if (!secret || !value) return null;
      const pieces = value.split(".");
      const legacy = pieces.length === 2;
      if (!legacy && (pieces.length !== 3 || !/^[a-f0-9-]{36}$/.test(pieces[1]))) return null;
      const signedScope = legacy ? scope : scope + ":" + pieces[1];
      const signedValue = legacy ? value : pieces[0] + "." + pieces[2];
      if (!await validSessionValue(signedValue, secret, signedScope, maxAge * 1000)) return null;
      return { digest: await sha256(value), expires: Number(pieces[0]), legacy };
    },
    async authorized(request: Request, secret: string) {
      return Boolean(await this.identify(request, secret));
    },
    async issue(secret: string) {
      const expires = String(Date.now() + maxAge * 1000);
      const nonce = crypto.randomUUID();
      const value = [expires, nonce, await signature(secret, expires, scope + ":" + nonce)].join(".");
      return { digest: await sha256(value), expires: Number(expires),
        cookie: cookieName + "=" + value + "; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=" + maxAge };
    },
    async grant(secret: string) {
      return (await this.issue(secret)).cookie;
    },
    expiredCookie() {
      return `${cookieName}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`;
    },
  };
}

export async function isAuthorized(request: Request, sessionSecret: string) {
  if (await validSessionValue(cookieValue(request), sessionSecret)) return true;

  // Older Samsung/Tizen signage browsers can accept a Set-Cookie response but
  // omit the cookie on the next fetch. A signed bearer stored by the wallboard
  // is the compatibility path; it has the same expiry and HMAC validation as
  // the HttpOnly cookie and is never placed in a URL.
  return validSessionValue(request.headers.get(SESSION_HEADER_NAME)?.trim() ?? null, sessionSecret);
}

export async function isBearerAuthorized(request: Request, expectedToken: string) {
  const expected = expectedToken.trim();
  const match = request.headers.get("authorization")?.match(/^Bearer\s+(.+)$/i);
  const supplied = match?.[1]?.trim() ?? "";
  if (!expected || !supplied) return false;
  return safeEqual(await sha256(supplied), await sha256(expected));
}

export async function sessionGrant(sessionSecret: string) {
  const maxAge = SESSION_DAYS * 24 * 60 * 60;
  const expires = String(Date.now() + maxAge * 1000);
  const value = `${expires}.${await signature(sessionSecret, expires)}`;
  return {
    token: value,
    cookie: `${COOKIE_NAME}=${value}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${maxAge}`,
    expiresAt: Number(expires),
  };
}

export async function sessionCookie(sessionSecret: string) {
  return (await sessionGrant(sessionSecret)).cookie;
}

export function expiredSessionCookie() {
  return `${COOKIE_NAME}=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0`;
}

export async function encryptApiKey(apiKey: string, sessionSecret: string) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encrypted = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    await apiEncryptionKey(sessionSecret),
    new TextEncoder().encode(apiKey),
  );
  return `${base64UrlEncode(iv)}.${base64UrlEncode(new Uint8Array(encrypted))}`;
}

export async function decryptApiKey(value: string, sessionSecret: string) {
  const [ivValue, cipherValue, extra] = value.split(".");
  if (!ivValue || !cipherValue || extra) return null;
  try {
    const decrypted = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: base64UrlDecode(ivValue) },
      await apiEncryptionKey(sessionSecret),
      base64UrlDecode(cipherValue),
    );
    const apiKey = new TextDecoder().decode(decrypted);
    return apiKey.length >= 8 && apiKey.length <= 256 ? apiKey : null;
  } catch {
    return null;
  }
}

export async function encryptedApiKeyCookie(apiKey: string, sessionSecret: string) {
  const value = await encryptApiKey(apiKey, sessionSecret);
  const maxAge = API_KEY_DAYS * 24 * 60 * 60;
  return `${API_COOKIE_NAME}=${value}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${maxAge}`;
}

export async function apiKeyFromRequest(request: Request, sessionSecret: string) {
  const value = cookieValue(request, API_COOKIE_NAME);
  if (!value) return null;
  return decryptApiKey(value, sessionSecret);
}

export function expiredApiKeyCookie() {
  return `${API_COOKIE_NAME}=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0`;
}
