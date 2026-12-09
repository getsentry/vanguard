// @ts-nocheck
import * as Fixtures from "~/lib/test/fixtures";
import { buildApiRequest, mockTokenInfo, stubApiAuthEnv } from "~/lib/test/google-token";
import { clearApiTokenCache } from "~/services/api-auth.server";
import { loader } from "./api.posts.$postId";

function getPost(postId: string, token?: string | null) {
  return loader({
    request: buildApiRequest(`http://localhost/api/posts/${postId}`, token),
    params: { postId },
  });
}

describe("GET /api/posts/$postId", () => {
  beforeEach(() => {
    clearApiTokenCache();
    stubApiAuthEnv();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  it("requires a bearer token", async () => {
    const post = await Fixtures.Post();
    await expect(getPost(post.id, null)).rejects.toSatisfy((err: Response) => err.status === 401);
  });

  it("returns the post", async () => {
    mockTokenInfo();
    const author = await Fixtures.User({ name: "Jane Author" });
    const post = await Fixtures.Post({ authorId: author.id });

    const res = await getPost(post.id);
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body).toMatchObject({
      id: post.id,
      url: `http://localhost/p/${post.id}`,
      title: post.title,
      content: post.content,
      author: { name: "Jane Author" },
      published: true,
    });
    expect(body.publishedAt).toBeTruthy();
  });

  it("returns a draft by ID", async () => {
    mockTokenInfo();
    const post = await Fixtures.Post({ published: false });

    const res = await getPost(post.id);

    expect(res.status).toBe(200);
    expect((await res.json()).published).toBe(false);
  });

  it("returns 404 for a deleted post", async () => {
    mockTokenInfo();
    const post = await Fixtures.Post({ deleted: true });
    expect((await getPost(post.id)).status).toBe(404);
  });

  it("returns 404 for a deleted post even to admins", async () => {
    await Fixtures.User({ email: "alice@sentry.io", externalId: "google-sub-123", admin: true });
    mockTokenInfo();
    const post = await Fixtures.Post({ deleted: true });
    expect((await getPost(post.id)).status).toBe(404);
  });
});
