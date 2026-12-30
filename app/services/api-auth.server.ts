import { createRemoteJWKSet, jwtVerify } from "jose";

import type { PublicCurrentUser } from "~/models/user.server";
import { getCurrentUserById, upsertUserByEmail } from "~/models/user.server";

const MAX_TOKEN_SECONDS = 5 * 60;

// One key set per URL; jose caches the fetched keys and refetches on an
// unknown `kid`.
const keySets = new Map<string, ReturnType<typeof createRemoteJWKSet>>();

function keySet(url: string) {
  let jwks = keySets.get(url);
  if (!jwks) {
    jwks = createRemoteJWKSet(new URL(url));
    keySets.set(url, jwks);
  }
  return jwks;
}

function unauthorized(): Response {
  return Response.json({ error: "Unauthorized" }, { status: 401 });
}

/** Return the email a valid Junior token asserts, or undefined. */
async function verifiedEmail(token: string): Promise<string | undefined> {
  const { JUNIOR_JWKS_URL, JUNIOR_ISSUER, BASE_URL, GOOGLE_HD } = process.env;
  if (!JUNIOR_JWKS_URL || !JUNIOR_ISSUER || !BASE_URL || !GOOGLE_HD) return undefined;

  try {
    const { payload } = await jwtVerify(token, keySet(JUNIOR_JWKS_URL), {
      algorithms: ["RS256"],
      issuer: JUNIOR_ISSUER,
      audience: BASE_URL,
      maxTokenAge: MAX_TOKEN_SECONDS,
      requiredClaims: ["exp", "iat", "sub"],
    });
    const { exp = 0, iat = 0, sub = "" } = payload;
    if (exp - iat > MAX_TOKEN_SECONDS) return undefined;
    const email = sub.toLowerCase();
    const [local, domain, ...rest] = email.split("@");
    if (!local || rest.length || domain !== GOOGLE_HD.toLowerCase()) return undefined;
    return email;
  } catch {
    return undefined;
  }
}

/**
 * Authenticates an API request with a short-lived RS256 JWT that Junior signs
 * for the person it acts for, sent as `Authorization: Bearer <jwt>`. Only used
 * by the read-only `/api/posts` routes; session auth is unaffected. Throws a
 * 401 response otherwise.
 */
export async function requireApiUser(request: Request): Promise<PublicCurrentUser> {
  const match = request.headers.get("Authorization")?.match(/^Bearer\s+(\S+)$/i);
  const email = match ? await verifiedEmail(match[1]) : undefined;
  if (!email) throw unauthorized();

  const { id } = await upsertUserByEmail(email);
  const user = await getCurrentUserById(id);
  if (!user) throw unauthorized();
  return user;
}
