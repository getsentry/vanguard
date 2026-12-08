import type { LoaderFunctionArgs } from "react-router";
import { useLoaderData } from "react-router";
import { useEffect, useState } from "react";
import invariant from "tiny-invariant";

import { requireUser } from "~/services/auth.server";
import { getPostList } from "~/models/post.server";
import { getCategory } from "~/models/category.server";
import { hasCategorySubscription } from "~/models/category-subscription.server";
import { paginate } from "~/lib/paginator";
import Paginated from "~/components/paginated";
import Post from "~/components/post";
import PageHeader from "~/components/page-header";
import Button from "~/components/button";
import HelpText from "~/components/help-text";

export async function loader({ request, params }: LoaderFunctionArgs) {
  invariant(params.categorySlug, "categorySlug not found");
  const url = new URL(request.url);
  const cursor = url.searchParams.get("cursor");

  // User auth and category lookup are independent — fetch in parallel.
  const [user, category] = await Promise.all([
    requireUser(request),
    getCategory({ slug: params.categorySlug }),
  ]);
  invariant(category, "invalid category");

  const [postListPaginated, following] = await Promise.all([
    paginate(getPostList, { user, categoryId: category.id, published: true }, cursor),
    hasCategorySubscription({ userId: user.id, categoryId: category.id }),
  ]);

  return { category, postListPaginated, following };
}

function FollowButton({ categoryId, initialValue }: { categoryId: string; initialValue: boolean }) {
  const [following, setFollowing] = useState(initialValue);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setFollowing(initialValue);
  }, [initialValue]);

  return (
    <div className="flex items-center gap-4">
      <div className="flex-1">
        <HelpText>
          {following
            ? "You'll get an email when a new post is published here."
            : "Follow to get an email when a new post is published here."}
        </HelpText>
      </div>
      <Button
        size="sm"
        mode={following ? "default" : "primary"}
        disabled={loading}
        onClick={async () => {
          setLoading(true);
          try {
            const res = await fetch(`/api/categories/${categoryId}/subscription`, {
              method: following ? "DELETE" : "POST",
            });
            if (res.ok) setFollowing(!following);
            else alert("Unable to update your follow setting");
          } finally {
            setLoading(false);
          }
        }}
      >
        {loading ? "..." : following ? "Following" : "Follow"}
      </Button>
    </div>
  );
}

export default function Index() {
  const { category, postListPaginated, following } = useLoaderData<typeof loader>();

  return (
    <>
      <PageHeader title={category.name} />
      <div className="-mt-8 mb-12">
        {category.description && <p className="mb-4">{category.description}</p>}
        <FollowButton categoryId={category.id} initialValue={following} />
      </div>
      <Paginated
        data={postListPaginated}
        render={(result) => {
          return result.length === 0 ? (
            <p>No posts yet.</p>
          ) : (
            result.map((post) => <Post post={post} key={post.id} summary />)
          );
        }}
      />
    </>
  );
}
