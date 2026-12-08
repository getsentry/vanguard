import { eq, and } from "drizzle-orm";

import { db } from "~/db/client";
import { categorySubscriptions, users } from "~/db/schema";

export async function hasCategorySubscription({
  userId,
  categoryId,
}: {
  userId: string;
  categoryId: string;
}): Promise<boolean> {
  const sub = await db.query.categorySubscriptions.findFirst({
    where: and(
      eq(categorySubscriptions.userId, userId),
      eq(categorySubscriptions.categoryId, categoryId),
    ),
    columns: { id: true },
  });
  return !!sub;
}

export async function getCategorySubscribers({
  categoryId,
}: {
  categoryId: string;
}): Promise<(typeof users.$inferSelect)[]> {
  const subs = await db.query.categorySubscriptions.findMany({
    where: eq(categorySubscriptions.categoryId, categoryId),
    with: { user: true },
  });
  return subs.map((s) => s.user);
}

export async function createCategorySubscription({
  userId,
  categoryId,
}: {
  userId: string;
  categoryId: string;
}) {
  await db.insert(categorySubscriptions).values({ categoryId, userId }).onConflictDoNothing();
}

export async function deleteCategorySubscription({
  userId,
  categoryId,
}: {
  userId: string;
  categoryId: string;
}) {
  await db
    .delete(categorySubscriptions)
    .where(
      and(
        eq(categorySubscriptions.userId, userId),
        eq(categorySubscriptions.categoryId, categoryId),
      ),
    );
}
