import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { usePagedList } from "@/hooks/usePagedList";
import { queries } from "@/services/queries";
import { PageHeader } from "@/components/layout/PageHeader";
import { PoolCard } from "@/components/domain/PoolCard";
import { LinkButton } from "@/components/ui/LinkButton";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { Pagination } from "@/components/ui/Pagination";
import { Skeleton } from "@/components/ui/Spinner";
import { Input } from "@/components/ui/Field";
import { SearchIcon, PackageIcon } from "@/components/ui/icons";

const PAGE_SIZE = 12;
const SEARCH_DELAY_MS = 300;

export function PoolsBrowsePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  // What the backend is asked for: in the URL with the page, so Back from a
  // pool returns to the same results.
  const search = searchParams.get("search")?.trim() ?? "";
  const [input, setInput] = useState(search);
  const {
    items: pools,
    page,
    pageCount,
    goToPage,
    isLoading,
    error,
    retry,
  } = usePagedList((n) => queries.poolsPage({ status: "OPEN", search }, n, PAGE_SIZE));

  // The input follows the URL when that changes by itself (Back, Forward).
  useEffect(() => {
    setInput((current) => (current.trim() === search ? current : search));
  }, [search]);

  // Searches once typing pauses, from the first page: the old page number
  // means nothing in the new results. Replaces the history entry, so Back
  // doesn't step through every pause.
  const applySearch = (text: string) =>
    setSearchParams(
      (current) => {
        const params = new URLSearchParams(current);
        params.delete("page");
        if (text) params.set("search", text);
        else params.delete("search");
        return params;
      },
      { replace: true },
    );
  const applySearchRef = useRef(applySearch);
  applySearchRef.current = applySearch;
  useEffect(() => {
    const text = input.trim();
    if (text === search) return;
    const timer = setTimeout(() => applySearchRef.current(text), SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [input, search]);

  return (
    <div>
      <PageHeader
        title="Browse Pools"
        description="Join a wholesale pool with other retailers to unlock better prices."
      />

      <div className="relative mb-6 max-w-sm">
        <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <Input
          type="search"
          placeholder="Search by product or supplier"
          aria-label="Search pools by product or supplier"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          maxLength={100}
          className="pl-9"
        />
      </div>

      {error ? (
        <ErrorState error={error} onRetry={retry} />
      ) : isLoading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-64 w-full" />
          ))}
        </div>
      ) : pools.length === 0 ? (
        <EmptyState
          icon={<PackageIcon className="h-8 w-8" />}
          title="No pools found"
          description={search ? "Try a different search term." : "There are no active pools right now — check back soon."}
        />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {pools.map((pool) => (
              <PoolCard
                key={pool._id}
                pool={pool}
                action={
                  <LinkButton to={`/retailer/pools/${pool._id}`} className="w-full">
                    View & Join
                  </LinkButton>
                }
              />
            ))}
          </div>
          <Pagination page={page} pageCount={pageCount} onPageChange={goToPage} />
        </>
      )}
    </div>
  );
}
