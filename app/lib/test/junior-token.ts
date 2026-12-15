// @ts-nocheck
import { exportJWK, generateKeyPair, SignJWT } from "jose";
import { vi } from "vitest";

const JWKS_URL = "https://junior.test/.well-known/vanguard-jwks.json";
const ISSUER = "https://junior.test";
const AUDIENCE = "http://localhost";
const KEY_ID = "test-key";

const { privateKey, publicKey } = await generateKeyPair("RS256");
const jwks = { keys: [{ ...(await exportJWK(publicKey)), kid: KEY_ID, alg: "RS256", use: "sig" }] };

/**
 * Configures the env `requireApiUser` reads and serves the test JWKS from a
 * mocked fetch. Undo with `vi.unstubAllEnvs()` and `vi.restoreAllMocks()`.
 */
export function stubApiAuthEnv() {
  vi.stubEnv("JUNIOR_JWKS_URL", JWKS_URL);
  vi.stubEnv("JUNIOR_ISSUER", ISSUER);
  vi.stubEnv("BASE_URL", AUDIENCE);
  vi.stubEnv("GOOGLE_HD", "sentry.io");
  return vi.spyOn(globalThis, "fetch").mockImplementation(async () => Response.json(jwks));
}

/** Sign a valid Junior token for alice@sentry.io, with `claims` overriding its claims. */
export async function signApiToken(
  claims: Record<string, unknown> = {},
  { key = privateKey }: { key?: CryptoKey } = {},
) {
  const now = Math.floor(Date.now() / 1000);
  return new SignJWT({
    iss: ISSUER,
    aud: AUDIENCE,
    sub: "alice@sentry.io",
    iat: now,
    exp: now + 60,
    ...claims,
  })
    .setProtectedHeader({ alg: "RS256", kid: KEY_ID })
    .sign(key);
}

export async function buildApiRequest(url: string, token: string | null | undefined = undefined) {
  const headers = new Headers({ Host: new URL(url).host });
  const bearer = token === undefined ? await signApiToken() : token;
  if (bearer) headers.set("Authorization", `Bearer ${bearer}`);
  return new Request(url, { headers });
}
