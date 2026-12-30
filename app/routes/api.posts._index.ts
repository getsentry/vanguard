import type { LoaderFunctionArgs } from "react-router";

import { serializeApiPost } from "~/lib/api-post";
import { paginate } from "~/lib/paginator";
import { getCategory } from "~/models/category.server";
import type { PostQueryType } from "~/models/post.server";
import { getPostList } from "~/models/post.server";
import { requireApiUser } from "~/services/api-auth.server";

export async function loader({ request }: LoaderFunctionArgs) {
  const user = await requireApiUser(request);
  const url = new URL(request.url);
  const cursor = url.searchParams.get("cursor");
  const query = url.searchParams.get("q") || "";
  const categorySlug = url.searchParams.get("category");

  let categoryId: string | undefined;
  if (categorySlug) {
    const category = await getCategory({ slug: categorySlug });
    if (!category) return Response.json({ error: "Category not found" }, { status: 404 });
    categoryId = category.id;
  }

  const page = await paginate<PostQueryType[]>(
    getPostList,
    { user, published: true, query, categoryId },
    cursor,
  );
  return Response.json({
    posts: page.result.map((post) => serializeApiPost(post, request)),
    nextCursor: page.nextCursor || null,
    prevCursor: page.prevCursor || null,
  });
}
