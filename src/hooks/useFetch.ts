import { useCallback, useEffect, useRef, useState } from "react";

export function useFetch<T>(fetcher: () => Promise<T>, deps: unknown[]) {
  const [data, setData] = useState<T | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const fetcherRef = useRef(fetcher);
  fetcherRef.current = fetcher;
  // The latest call's number: when the deps change while a request is still
  // running (typing in a search box), only the newest answer counts, even
  // if an older one arrives after it.
  const latest = useRef(0);

  const refetch = useCallback(() => {
    const call = ++latest.current;
    const isLatest = () => call === latest.current;
    setIsLoading(true);
    setError(null);
    fetcherRef
      .current()
      .then((result) => {
        if (isLatest()) setData(result);
      })
      .catch((e: unknown) => {
        if (isLatest()) setError(e instanceof Error ? e.message : "Something went wrong");
      })
      .finally(() => {
        if (isLatest()) setIsLoading(false);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  useEffect(() => {
    refetch();
  }, [refetch]);

  return { data, isLoading, error, refetch };
}
