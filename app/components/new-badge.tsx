import { useIsNewSinceLastVisit } from "~/lib/feed-visit";

/** A small "New" label for posts published since your last visit to the home feed. */
export default function NewBadge({ publishedAt }: { publishedAt: Date | string | null }) {
  if (!useIsNewSinceLastVisit(publishedAt)) return null;
  return (
    <span className="rounded-full bg-violet-100 px-2 py-0.5 font-mono text-xs font-medium text-violet-800 dark:bg-violet-900 dark:text-violet-100">
      New
    </span>
  );
}
