import { buildRequest, actionArgs, loaderArgs } from "~/lib/test/request";
import { action, loader } from "./login";

const url = "http://localhost/login?redirectTo=%2Fp%2F123";

async function expectRedirect(promise: Promise<unknown>, location: string) {
  const response = await promise.then(
    () => {
      throw new Error("expected a redirect");
    },
    (err: unknown) => err as Response,
  );
  expect(response.status).toBe(302);
  expect(response.headers.get("location")).toBe(location);
}

describe("GET /login", () => {
  it("shows the page when signed out", async () => {
    const request = await buildRequest(url, { method: "GET" });
    expect(await loader(loaderArgs({ request }))).toBeNull();
  });

  it("sends a signed-in user to redirectTo", async () => {
    const request = await buildRequest(
      url,
      { method: "GET" },
      {
        user: DefaultFixtures.DEFAULT_USER,
      },
    );
    await expectRedirect(loader(loaderArgs({ request })), "/p/123");
  });
});

describe("POST /login", () => {
  it("hands a signed-out user to Google", async () => {
    const request = await buildRequest(url, { method: "POST" });
    const response = await action(actionArgs({ request }));
    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe("/auth/google");
  });

  it("sends a signed-in user to redirectTo instead of Google", async () => {
    const request = await buildRequest(
      url,
      { method: "POST" },
      {
        user: DefaultFixtures.DEFAULT_USER,
      },
    );
    await expectRedirect(action(actionArgs({ request })), "/p/123");
  });
});
