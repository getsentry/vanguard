import { actionArgs, loaderArgs } from "~/lib/test/request";
import { authenticator, redirectToAuth } from "~/services/auth.server";
import { getSafeRedirect, sessionStorage } from "~/services/session.server";
import { loader as callback } from "./auth.google.callback";
import { action as login } from "./login";

const origin = "http://localhost";

function cookieFrom(response: Response) {
  return response.headers.getSetCookie()[0].split(";")[0];
}

afterEach(() => vi.restoreAllMocks());

it("returns to the original path and query without retaining them in the signed-in session", async () => {
  const destination = "/search?q=hello%20world&cursor=abc";
  const guard = redirectToAuth({ request: new Request(origin + destination) });
  const loginUrl = new URL(guard.headers.get("Location"), origin);
  const start = await login(actionArgs({ request: new Request(loginUrl, { method: "POST" }) }));
  expect(start.status).toBe(307);
  expect(start.headers.get("Location")).toBe("/auth/google");

  vi.spyOn(authenticator, "authenticate").mockResolvedValueOnce(DefaultFixtures.DEFAULT_USER);
  const request = new Request(`${origin}/auth/google/callback`, {
    headers: { Cookie: cookieFrom(start) },
  });
  const success = await callback(loaderArgs({ request }));
  expect(success.headers.get("Location")).toBe(destination);
  const session = await sessionStorage.getSession(cookieFrom(success));
  expect(session.get(authenticator.sessionKey).id).toBe(DefaultFixtures.DEFAULT_USER.id);
  expect(session.has("redirectTo")).toBe(false);
});

it("falls back to home for missing, external, or oversized destinations", () => {
  for (const target of [
    null,
    "https://example.com",
    "//example.com",
    "/\\example.com",
    `/${"a".repeat(4096)}`,
  ]) {
    expect(getSafeRedirect(target)).toBe("/");
  }
});
