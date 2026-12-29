import { useCallback, useEffect } from "react";
import { keepPreviousData, useQuery, type QueryKey, type UseQueryOptions } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import { loadState } from "@/hooks/loadState";
import type { Paged } from "@/services/api";

function pageFromParams(params: URLSearchParams): number {
  const page = Number(params.get("page"));
  return Number.isInteger(page) && page >= 1 ? page : 1;
}

/**
 * A list shown one page at a time, for lists that grow without bound. The
 * page is in the URL (?page=), so a refresh or the back button keeps it.
 * Whatever else `pageQuery` depends on (e.g. a search text) belongs in its
 * key; call goToPage(1) when it changes.
 */
export function usePagedList<T, Key extends QueryKey>(
  pageQuery: (page: number) => UseQueryOptions<Paged<T>, Error, Paged<T>, Key>,
  /** Where the list starts, when it isn't the top of the page. */
  { sectionId }: { sectionId?: string } = {},
) {
  const [searchParams, setSearchParams] = useSearchParams();
  const page = pageFromParams(searchParams);
  // Until the new page is there, the last one says how many pages there are.
  const query = useQuery({ ...pageQuery(page), placeholderData: keepPreviousData });
  const { data, isPlaceholderData } = query;
  const { isLoading, error, retry } = loadState(query);

  const setPage = useCallback(
    (next: number, options?: { replace: boolean }) =>
      setSearchParams((current) => {
        const params = new URLSearchParams(current);
        if (next === 1) params.delete("page");
        else params.set("page", String(next));
        return params;
      }, options),
    [setSearchParams],
  );

  const goToPage = (next: number) => {
    setPage(next);
    if (sectionId) document.getElementById(sectionId)?.scrollIntoView?.();
    else document.querySelector("main")?.scrollTo?.({ top: 0 }); // the page scrolls in it, not in the window
  };

  // A page past the end (an old link, or items removed since) shows the
  // last page instead of an empty one.
  useEffect(() => {
    if (data && !isPlaceholderData && page > data.pageCount) setPage(data.pageCount, { replace: true });
  }, [data, isPlaceholderData, page, setPage]);

  return {
    items: data?.items ?? [],
    total: data?.total ?? 0,
    pageCount: data?.pageCount ?? 1,
    page,
    goToPage,
    isLoading: isLoading || isPlaceholderData,
    error,
    retry,
  };
}
