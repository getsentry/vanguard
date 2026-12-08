import { useEffect, useState } from "react";

const STORAGE_KEY = "lastFeedVisit";

// When you last opened the home feed, read once per page load. Keeping the
// first value means posts stay marked as new while you browse after opening
// the feed, instead of the marks vanishing the moment it records this visit.
let previousVisit: number | null | undefined;

function getPreviousVisit(): number | null {
  if (previousVisit === undefined) {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    previousVisit = stored ? Number(stored) : null;
  }
  return previousVisit;
}

/** Record that the home feed was opened now. */
export function useRecordFeedVisit() {
  useEffect(() => {
    getPreviousVisit();
    window.localStorage.setItem(STORAGE_KEY, String(Date.now()));
  }, []);
}

/**
 * Whether a post was published after your previous visit to the home feed.
 * Always false on your first visit, so nothing is flagged before there is a
 * visit to compare against. Runs after hydration, so the server never marks
 * anything.
 */
export function useIsNewSinceLastVisit(publishedAt: Date | string | null | undefined): boolean {
  const [isNew, setIsNew] = useState(false);
  useEffect(() => {
    const lastVisit = getPreviousVisit();
    setIsNew(!!publishedAt && lastVisit !== null && new Date(publishedAt).getTime() > lastVisit);
  }, [publishedAt]);
  return isNew;
}
