import { createHash } from "node:crypto";

import type { PublicCurrentUser } from "~/models/user.server";
import { getCurrentUserById, upsertUser } from "~/models/user.server";

// Checked with POST so the token stays out of URLs that request logging and
// Sentry spans record.
const TOKENINFO_URL = "https://oauth2.googleapis.com/tokeninfo";

type TokenInfo = {
  azp?: string;
  aud?: string;
  sub?: string;
  email?: string;
  email_verified?: string | boolean;
  exp?: string | number;
};

type CachedCheck = { userId: string; expiresAt: number };

// Keyed by a SHA-256 hash of the token; raw tokens are never stored.
const checkCache = new Map<string, CachedCheck>();

/** Exported for tests only. */
export function clearApiTokenCache() {
  checkCache.clear();
}

function unauthorized(): Response {
  return Response.json({ error: "Unauthorized" }, { status: 401 });
}

function allowedClientIds(): string[] {
  return (process.env.GOOGLE_API_CLIENT_IDS ?? "")
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean);
}

async function checkToken(token: string): Promise<CachedCheck | null> {
  const clientIds = allowedClientIds();
  const googleHd = process.env.GOOGLE_HD;
  if (!clientIds.length || !googleHd) return null;

  const res = await fetch(TOKENINFO_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ access_token: token }),
  });
  if (!res.ok) return null;
  const info = (await res.json()) as TokenInfo;

  const expiresAt = Number(info.exp) * 1000;
  if (!Number.isFinite(expiresAt) || expiresAt <= Date.now()) return null;
  if (!clientIds.includes(info.azp ?? "") && !clientIds.includes(info.aud ?? "")) return null;
  if (info.email_verified !== true && info.email_verified !== "true") return null;
  if (!info.email || !info.sub || info.email.split("@")[1] !== googleHd) return null;

  const user = await upsertUser({ email: info.email, externalId: info.sub });
  return { userId: user.id, expiresAt };
}

/**
 * Authenticates an API request with a Google access token sent as
 * `Authorization: Bearer <token>`. Only used by the read-only `/api/posts`
 * routes; session auth is unaffected. Throws a 401 response otherwise.
 */
export async function requireApiUser(request: Request): Promise<PublicCurrentUser> {
  const match = request.headers.get("Authorization")?.match(/^Bearer\s+(\S+)$/i);
  if (!match) throw unauthorized();
  const token = match[1];
  const key = createHash("sha256").update(token).digest("hex");

  let check = checkCache.get(key);
  if (!check || check.expiresAt <= Date.now()) {
    check = (await checkToken(token)) ?? undefined;
    if (!check) throw unauthorized();
    for (const [k, v] of checkCache) if (v.expiresAt <= Date.now()) checkCache.delete(k);
    checkCache.set(key, check);
  }

  const user = await getCurrentUserById(check.userId);
  if (!user) throw unauthorized();
  return user;
}
