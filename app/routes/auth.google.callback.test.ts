import { assert } from "vitest";
import { actionArgs, loaderArgs } from "~/lib/test/request";
import { redirectToAuth } from "~/services/auth.server";
import { action } from "./auth.google._index";
import { loader } from "./auth.google.callback";
import { loader as login } from "./login";

vi.hoisted(() => vi.stubEnv("BASE_URL", "http://localhost"));
const origin = process.env.BASE_URL;
afterAll(() => vi.unstubAllEnvs());
afterEach(() => vi.unstubAllGlobals());

async function redirectResponse(result: Promise<unknown>) {
  const response = await result.catch((error: unknown) => error);
  assert.instanceOf(response, Response);
  expect(response.status).toBe(302);
  return response;
}

async function startLogin(url: URL) {
  const profile = { sub: "123", email: "user@example.com", email_verified: true };
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockResolvedValueOnce(Response.json({ access_token: "token" }))
      .mockResolvedValueOnce(Response.json(profile)),
  );

  const request = new Request(url, { method: "POST" });
  const start = await redirectResponse(action(actionArgs({ request })));
  return {
    cookie: start.headers.getSetCookie()[0],
    state: new URL(start.headers.get("Location")).searchParams.get("state"),
  };
}

function finishLogin(cookie: string, state: string) {
  const request = new Request(`${origin}/auth/google/callback?code=test&state=${state}`, {
    headers: { Cookie: cookie.split(";")[0] },
  });
  return redirectResponse(loader(loaderArgs({ request })));
}

it("returns to the original path and query once after Google sign-in", async () => {
  const destination = "/search?q=hello%20world&cursor=abc";
  const request = new Request(origin + destination);
  const loginUrl = new URL(redirectToAuth({ request }).headers.get("Location"), origin);
  const { googleLoginUrl } = await login(loaderArgs({ request: new Request(loginUrl) }));
  const { cookie, state } = await startLogin(new URL(googleLoginUrl, origin));
  const stale = await finishLogin(cookie, "stale");
  expect(stale.headers.get("Location")).toBe("/401");
  const success = await finishLogin(stale.headers.getSetCookie()[0], state);
  expect(success.headers.get("Location")).toBe(destination);
  const revisit = await finishLogin(success.headers.getSetCookie()[0], state);
  expect(revisit.headers.get("Location")).toBe("/");
});

it.each([
  ["missing", null],
  ["absolute", "https://example.com"],
  ["protocol-relative", "//example.com"],
  ["backslash", "/\\example.com"],
  ["oversized", `/${"a".repeat(4096)}`],
])("returns home for a %s destination", async (_label, destination) => {
  const url = new URL("/auth/google", origin);
  if (destination) url.searchParams.set("redirectTo", destination);
  const { cookie, state } = await startLogin(url);
  const response = await finishLogin(cookie, state);
  expect(response.headers.get("Location")).toBe("/");
});
