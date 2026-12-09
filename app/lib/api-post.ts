import { getPostLink } from "~/components/post-link";
import { buildUrl } from "~/lib/http";
import { getDisplayName } from "~/lib/user";
import type { PostQueryType } from "~/models/post.server";

/** JSON shape returned by the read-only `/api/posts` routes. */
export function serializeApiPost(post: PostQueryType, request: Request) {
  return {
    id: post.id,
    url: buildUrl(getPostLink(post), request),
    title: post.title,
    content: post.content ?? "",
    author: { name: getDisplayName(post.author) },
    category: { slug: post.category.slug, name: post.category.name },
    published: post.published,
    publishedAt: post.publishedAt,
  };
}
