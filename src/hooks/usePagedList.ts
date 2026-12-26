import { useCallback, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { useFetch } from "@/hooks/useFetch";
import type { Paged } from "@/services/api";

function pageFromParams(params: URLSearchParams): number {
  const page = Number(params.get("page"));
  return Number.isInteger(page) && page >= 1 ? page : 1;
}

/**
 * A list shown one page at a time, for lists that grow without bound. The
 * page is in the URL (?page=), so a refresh or the back button keeps it.
 * `deps` are whatever else `fetchPage` depends on (e.g. a search text);
 * call goToPage(1) when one of them changes.
 */
export function usePagedList<T>(fetchPage: (page: number) => Promise<Paged<T>>, deps: unknown[] = []) {
  const [searchParams, setSearchParams] = useSearchParams();
  const page = pageFromParams(searchParams);
  const { data, isLoading, error, refetch } = useFetch(() => fetchPage(page), [page, ...deps]);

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
    window.scrollTo?.({ top: 0 });
  };

  // A page past the end (an old link, or items removed since) shows the
  // last page instead of an empty one.
  useEffect(() => {
    if (data && page > data.pageCount) setPage(data.pageCount, { replace: true });
  }, [data, page, setPage]);

  return {
    items: data?.items ?? [],
    pageCount: data?.pageCount ?? 1,
    page,
    goToPage,
    isLoading,
    error,
    refetch,
  };
}
