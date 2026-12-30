// @ts-nocheck
import { generateKeyPair } from "jose";

import * as Fixtures from "~/lib/test/fixtures";
import { buildApiRequest, signApiToken, stubApiAuthEnv } from "~/lib/test/junior-token";
import { requireApiUser } from "~/services/api-auth.server";

const URL = "http://localhost/api/posts";
const now = () => Math.floor(Date.now() / 1000);

async function expectUnauthorized(token: string | null) {
  await expect(requireApiUser(await buildApiRequest(URL, token))).rejects.toSatisfy(
    (err: Response) => err.status === 401,
  );
}

describe("requireApiUser", () => {
  beforeEach(() => {
    stubApiAuthEnv();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  it("rejects a request without a bearer token", async () => {
    await expectUnauthorized(null);
  });

  it("rejects a token with a bad signature", async () => {
    const { privateKey } = await generateKeyPair("RS256");
    await expectUnauthorized(await signApiToken({}, { key: privateKey }));
  });

  it("rejects a token from another issuer", async () => {
    await expectUnauthorized(await signApiToken({ iss: "https://evil.test" }));
  });

  it("rejects a token for another audience", async () => {
    await expectUnauthorized(await signApiToken({ aud: "https://other.test" }));
  });

  it("rejects a subject outside the workspace domain", async () => {
    await expectUnauthorized(await signApiToken({ sub: "alice@gmail.com" }));
  });

  it("rejects a subject that is not an email", async () => {
    await expectUnauthorized(await signApiToken({ sub: "alice" }));
  });

  it("rejects an expired token", async () => {
    await expectUnauthorized(await signApiToken({ iat: now() - 120, exp: now() - 60 }));
  });

  it("rejects a token issued more than 5 minutes ago", async () => {
    await expectUnauthorized(await signApiToken({ iat: now() - 301, exp: now() + 60 }));
  });

  it("rejects a token that lives longer than 5 minutes", async () => {
    await expectUnauthorized(await signApiToken({ iat: now(), exp: now() + 301 }));
  });

  it("rejects every token when JUNIOR_JWKS_URL is not set", async () => {
    vi.stubEnv("JUNIOR_JWKS_URL", "");
    await expectUnauthorized(await signApiToken());
  });

  it("resolves a valid token to the matching user", async () => {
    const existing = await Fixtures.User({ email: "alice@sentry.io", externalId: "google-123" });

    const user = await requireApiUser(await buildApiRequest(URL));

    expect(user.id).toBe(existing.id);
    expect(user).not.toHaveProperty("externalId");
  });

  it("creates the user on first use without an externalId", async () => {
    const user = await requireApiUser(
      await buildApiRequest(URL, await signApiToken({ sub: "Bob@sentry.io" })),
    );
    expect(user.email).toBe("bob@sentry.io");
    expect(user.admin).toBe(false);
  });
});
