// @ts-nocheck
import { vi } from "vitest";

export const API_CLIENT_ID = "junior.apps.googleusercontent.com";

/** Configures the env `requireApiUser` reads. Undo with `vi.unstubAllEnvs()`. */
export function stubApiAuthEnv() {
  vi.stubEnv("GOOGLE_API_CLIENT_IDS", `other.apps.googleusercontent.com,${API_CLIENT_ID}`);
  vi.stubEnv("GOOGLE_HD", "sentry.io");
}

/** Mocks Google's tokeninfo endpoint with a valid response, merged with `overrides`. */
export function mockTokenInfo(overrides: Record<string, unknown> = {}, status = 200) {
  return vi.spyOn(globalThis, "fetch").mockImplementation(async () =>
    Response.json(
      {
        azp: API_CLIENT_ID,
        aud: API_CLIENT_ID,
        sub: "google-sub-123",
        email: "alice@sentry.io",
        email_verified: "true",
        exp: String(Math.floor(Date.now() / 1000) + 3600),
        ...overrides,
      },
      { status },
    ),
  );
}

export function buildApiRequest(url: string, token: string | null = "test-token") {
  const headers = new Headers({ Host: new URL(url).host });
  if (token) headers.set("Authorization", `Bearer ${token}`);
  return new Request(url, { headers });
}
