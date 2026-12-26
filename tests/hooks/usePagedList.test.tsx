import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { useFetch } from "@/hooks/useFetch";
import { usePagedList } from "@/hooks/usePagedList";

const at =
  (url: string) =>
  ({ children }: { children: ReactNode }) => <MemoryRouter initialEntries={[url]}>{children}</MemoryRouter>;

describe("usePagedList", () => {
  const fetchPage = (pageCount: number) =>
    vi.fn(async (page: number) => ({ items: [`item of ${page}`], total: pageCount, page, pageCount }));

  it("shows the last page when the URL asks for one past the end", async () => {
    const fetcher = fetchPage(2);
    const { result } = renderHook(() => usePagedList(fetcher), { wrapper: at("/x?page=9") });

    await waitFor(() => expect(result.current.items).toEqual(["item of 2"]));
    expect(result.current.page).toBe(2);
  });

  it.each(["0", "-1", "1.5", "abc"])("treats ?page=%s as the first page", async (page) => {
    const fetcher = fetchPage(2);
    const { result } = renderHook(() => usePagedList(fetcher), { wrapper: at(`/x?page=${page}`) });

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(fetcher).toHaveBeenCalledWith(1);
  });

  it("keeps the rest of the URL when the page changes", async () => {
    const { result } = renderHook(() => ({ list: usePagedList(fetchPage(3)), search: useLocation().search }), {
      wrapper: at("/x?pool=p1"),
    });
    await waitFor(() => expect(result.current.list.isLoading).toBe(false));

    act(() => result.current.list.goToPage(2));

    await waitFor(() => expect(result.current.search).toBe("?pool=p1&page=2"));
  });
});

describe("useFetch when what it asks for changes mid-request", () => {
  it("ignores an older answer that arrives after a newer one", async () => {
    const answers: Record<string, (value: string) => void> = {};
    const { result, rerender } = renderHook(
      ({ q }) => useFetch(() => new Promise<string>((resolve) => (answers[q] = resolve)), [q]),
      { initialProps: { q: "r" } },
    );
    rerender({ q: "rice" });

    await act(async () => answers.rice("results for rice"));
    await act(async () => answers.r("results for r"));

    expect(result.current.data).toBe("results for rice");
    expect(result.current.isLoading).toBe(false);
  });
});
