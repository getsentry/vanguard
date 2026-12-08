import { loaderArgs, actionArgs } from "~/lib/test/request";
import { authenticator, redirectToAuth } from "~/services/auth.server";
import { getSafeRedirect, sessionStorage } from "~/services/session.server";
import { loader as callback } from "./auth.google.callback";
import { action as login } from "./login";

function cookieFrom(response: Response) {
  return response.headers.getSetCookie()[0].split(";")[0];
}

afterEach(() => vi.restoreAllMocks());

it("sends the user back to the page they asked for after Google sign-in", async () => {
  const destination = "/search?q=hello%20world";
  const guard = redirectToAuth({ request: new Request(`http://localhost${destination}`) });
  const loginUrl = new URL(guard.headers.get("Location")!, "http://localhost");

  const start = await login(actionArgs({ request: new Request(loginUrl, { method: "POST" }) }));
  expect(start.status).toBe(307);
  expect(start.headers.get("Location")).toBe("/auth/google");

  vi.spyOn(authenticator, "authenticate").mockResolvedValueOnce(DefaultFixtures.DEFAULT_USER);
  const done = await callback(
    loaderArgs({
      request: new Request("http://localhost/auth/google/callback", {
        headers: { Cookie: cookieFrom(start) },
      }),
    }),
  );
  expect(done.headers.get("Location")).toBe(destination);

  const session = await sessionStorage.getSession(cookieFrom(done));
  expect(session.get(authenticator.sessionKey).id).toBe(DefaultFixtures.DEFAULT_USER.id);
  expect(session.has("redirectTo")).toBe(false);
});

it("falls back to home for missing, off-site, or oversized destinations", () => {
  for (const target of [
    null,
    "https://example.com",
    "//example.com",
    "/\\example.com",
    "/.//example.com",
    `/${"a".repeat(4096)}`,
  ]) {
    expect(getSafeRedirect(target)).toBe("/");
  }
});
