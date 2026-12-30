import type { LoaderFunctionArgs } from "react-router";
import invariant from "tiny-invariant";

import { serializeApiPost } from "~/lib/api-post";
import { getPost } from "~/models/post.server";
import { requireApiUser } from "~/services/api-auth.server";

export async function loader({ request, params }: LoaderFunctionArgs) {
  invariant(params.postId, "postId not found");
  const user = await requireApiUser(request);

  // Drafts are readable by ID, like draft links in the UI. getPost returns
  // deleted posts to admins, so check `deleted` here too.
  const post = await getPost({ user, id: params.postId });
  if (!post || post.deleted) return Response.json({ error: "Not found" }, { status: 404 });

  return Response.json(serializeApiPost(post, request));
}
