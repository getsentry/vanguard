// @ts-nocheck
import * as Fixtures from "~/lib/test/fixtures";
import {
  API_CLIENT_ID,
  buildApiRequest,
  mockTokenInfo,
  stubApiAuthEnv,
} from "~/lib/test/google-token";
import { clearApiTokenCache, requireApiUser } from "~/services/api-auth.server";

async function expectUnauthorized(promise: Promise<unknown>) {
  await expect(promise).rejects.toSatisfy((err: Response) => err.status === 401);
}

describe("requireApiUser", () => {
  beforeEach(() => {
    clearApiTokenCache();
    stubApiAuthEnv();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  it("rejects a request without a bearer token", async () => {
    const fetchSpy = mockTokenInfo();
    await expectUnauthorized(requireApiUser(buildApiRequest("http://localhost/api/posts", null)));
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("rejects a token that Google does not accept", async () => {
    mockTokenInfo({ error: "invalid_token" }, 400);
    await expectUnauthorized(requireApiUser(buildApiRequest("http://localhost/api/posts")));
  });

  it("rejects an expired token", async () => {
    mockTokenInfo({ exp: String(Math.floor(Date.now() / 1000) - 10) });
    await expectUnauthorized(requireApiUser(buildApiRequest("http://localhost/api/posts")));
  });

  it("rejects a token issued to a client that is not allowlisted", async () => {
    mockTokenInfo({
      azp: "evil.apps.googleusercontent.com",
      aud: "evil.apps.googleusercontent.com",
    });
    await expectUnauthorized(requireApiUser(buildApiRequest("http://localhost/api/posts")));
  });

  it("rejects a token from another domain", async () => {
    mockTokenInfo({ email: "alice@gmail.com" });
    await expectUnauthorized(requireApiUser(buildApiRequest("http://localhost/api/posts")));
  });

  it("rejects an unverified email", async () => {
    mockTokenInfo({ email_verified: "false" });
    await expectUnauthorized(requireApiUser(buildApiRequest("http://localhost/api/posts")));
  });

  it("rejects every token when no client IDs are configured", async () => {
    vi.stubEnv("GOOGLE_API_CLIENT_IDS", "");
    mockTokenInfo();
    await expectUnauthorized(requireApiUser(buildApiRequest("http://localhost/api/posts")));
  });

  it("resolves a valid token to the matching user", async () => {
    const existing = await Fixtures.User({
      email: "alice@sentry.io",
      externalId: "google-sub-123",
    });
    const fetchSpy = mockTokenInfo();

    const user = await requireApiUser(buildApiRequest("http://localhost/api/posts", "abc"));

    expect(user.id).toBe(existing.id);
    expect(user).not.toHaveProperty("externalId");
    const [url, init] = fetchSpy.mock.calls[0];
    expect(url).toBe("https://oauth2.googleapis.com/tokeninfo");
    expect(String(init.body)).toBe("access_token=abc");
  });

  it("accepts a token whose aud alone is allowlisted", async () => {
    mockTokenInfo({ azp: "other-project.apps.googleusercontent.com", aud: API_CLIENT_ID });
    const user = await requireApiUser(buildApiRequest("http://localhost/api/posts"));
    expect(user.email).toBe("alice@sentry.io");
  });

  it("creates the user on first use", async () => {
    mockTokenInfo({ email: "bob@sentry.io", sub: "google-sub-bob" });
    const user = await requireApiUser(buildApiRequest("http://localhost/api/posts"));
    expect(user.email).toBe("bob@sentry.io");
  });

  it("caches a successful check until the token expires", async () => {
    const fetchSpy = mockTokenInfo();
    await requireApiUser(buildApiRequest("http://localhost/api/posts"));
    await requireApiUser(buildApiRequest("http://localhost/api/posts"));
    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });
});
