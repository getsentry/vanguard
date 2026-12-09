// @ts-nocheck
import * as Fixtures from "~/lib/test/fixtures";
import { buildApiRequest, stubApiAuthEnv } from "~/lib/test/junior-token";
import { loader } from "./api.posts._index";

describe("GET /api/posts", () => {
  beforeEach(() => {
    stubApiAuthEnv();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  it("requires a bearer token", async () => {
    await expect(
      loader({ request: await buildApiRequest("http://localhost/api/posts", null), params: {} }),
    ).rejects.toSatisfy((err: Response) => err.status === 401);
  });

  it("lists published posts and never drafts or deleted posts", async () => {
    const published = await Fixtures.Post({ published: true });
    await Fixtures.Post({ published: false });
    await Fixtures.Post({ published: true, deleted: true });

    const res = await loader({
      request: await buildApiRequest("http://localhost/api/posts"),
      params: {},
    });
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.posts.map((p) => p.id)).toEqual([published.id]);
    expect(body.posts[0]).toMatchObject({
      id: published.id,
      url: `http://localhost/p/${published.id}`,
      title: published.title,
      content: published.content,
      published: true,
    });
    expect(body.nextCursor).toBeNull();
  });

  it("filters by category slug", async () => {
    const category = await Fixtures.Category();
    const inCategory = await Fixtures.Post({ categoryId: category.id });
    await Fixtures.Post();

    const res = await loader({
      request: await buildApiRequest(`http://localhost/api/posts?category=${category.slug}`),
      params: {},
    });
    const body = await res.json();

    expect(body.posts.map((p) => p.id)).toEqual([inCategory.id]);
    expect(body.posts[0].category).toEqual({ slug: category.slug, name: category.name });
  });

  it("returns 404 for an unknown category", async () => {
    const res = await loader({
      request: await buildApiRequest("http://localhost/api/posts?category=nope"),
      params: {},
    });
    expect(res.status).toBe(404);
  });
});
