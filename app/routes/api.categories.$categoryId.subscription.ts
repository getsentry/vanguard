import type { ActionFunctionArgs } from "react-router";
import invariant from "tiny-invariant";

import {
  createCategorySubscription,
  deleteCategorySubscription,
} from "~/models/category-subscription.server";
import { requireUserId } from "~/services/auth.server";

export async function action({ request, params }: ActionFunctionArgs) {
  if (request.method !== "DELETE" && request.method !== "POST") {
    return Response.json({ message: "Method not allowed" }, { status: 405 });
  }
  invariant(params.categoryId, "categoryId not found");

  const userId = await requireUserId(request);

  if (request.method === "DELETE") {
    await deleteCategorySubscription({ userId, categoryId: params.categoryId });
  } else {
    await createCategorySubscription({ userId, categoryId: params.categoryId });
  }

  return {};
}
