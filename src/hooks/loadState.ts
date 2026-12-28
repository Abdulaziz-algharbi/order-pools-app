import type { UseQueryResult } from "@tanstack/react-query";

/**
 * How everything a page needs is loading, taken together: one spinner until
 * all of it is there, and the first reason if any of it isn't. A request
 * that fails while older data is on screen doesn't count: the page keeps
 * that data, and StaleNotice says it may be out of date. Leave out what the page can do without.
 */
export function loadState(...needed: UseQueryResult<unknown>[]) {
  const failed = needed.filter((query) => query.isLoadingError);
  return {
    isLoading: needed.some((query) => query.isLoading),
    error: failed[0]?.error ?? null,
    /** Asks again for what failed. */
    retry: () => failed.forEach((query) => void query.refetch()),
    /** What's shown is the latest there is: nothing on its way, and the last try worked. */
    isSettled: needed.every((query) => !query.isFetching && !query.isError),
  };
}
