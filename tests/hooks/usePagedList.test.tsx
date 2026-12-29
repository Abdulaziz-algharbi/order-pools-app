import { act, renderHook, waitFor } from "../render";
import type { ReactNode } from "react";
import { MemoryRouter, useLocation, useNavigate } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { usePagedList } from "@/hooks/usePagedList";

const at =
  (url: string) =>
  ({ children }: { children: ReactNode }) => <MemoryRouter initialEntries={[url]}>{children}</MemoryRouter>;

describe("usePagedList", () => {
  const asQuery =
    <T,>(fetcher: (page: number) => Promise<T>) =>
    (page: number) => ({ queryKey: ["test", page], queryFn: () => fetcher(page) });
  const fetchPage = (pageCount: number) =>
    vi.fn(async (page: number) => ({ items: [`item of ${page}`], total: pageCount, page, pageCount }));

  it("shows the last page when the URL asks for one past the end", async () => {
    const fetcher = fetchPage(2);
    const { result } = renderHook(() => usePagedList(asQuery(fetcher)), { wrapper: at("/x?page=9") });

    await waitFor(() => expect(result.current.items).toEqual(["item of 2"]));
    expect(result.current.page).toBe(2);
  });

  it.each(["0", "-1", "1.5", "abc"])("treats ?page=%s as the first page", async (page) => {
    const fetcher = fetchPage(2);
    const { result } = renderHook(() => usePagedList(asQuery(fetcher)), { wrapper: at(`/x?page=${page}`) });

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(fetcher).toHaveBeenCalledWith(1);
  });

  // Back from a search with one page of results to page 3 of everything:
  // while that loads, the search's page count says nothing about it.
  it("stays on the asked page while other results are still shown", async () => {
    const pages: Record<string, number> = { rice: 1, "": 3 };
    const { result } = renderHook(
      () => {
        const search = new URLSearchParams(useLocation().search).get("search") ?? "";
        const list = usePagedList((page) => ({
          queryKey: ["test", search, page],
          queryFn: async () => ({ items: [`${search}${page}`], total: 1, page, pageCount: pages[search] }),
        }));
        return { list, navigate: useNavigate() };
      },
      { wrapper: at("/x?search=rice") },
    );
    await waitFor(() => expect(result.current.list.items).toEqual(["rice1"]));

    act(() => void result.current.navigate("/x?page=3"));

    await waitFor(() => expect(result.current.list.isLoading).toBe(false));
    expect(result.current.list.items).toEqual(["3"]);
  });

  it("keeps the rest of the URL when the page changes", async () => {
    const { result } = renderHook(() => ({ list: usePagedList(asQuery(fetchPage(3))), search: useLocation().search }), {
      wrapper: at("/x?pool=p1"),
    });
    await waitFor(() => expect(result.current.list.isLoading).toBe(false));

    act(() => result.current.list.goToPage(2));

    await waitFor(() => expect(result.current.search).toBe("?pool=p1&page=2"));
  });

  // The page scrolls inside <main>, not in the window.
  it("goes back to the top for another page", async () => {
    const main = document.body.appendChild(document.createElement("main"));
    main.scrollTo = vi.fn() as unknown as typeof main.scrollTo;
    const { result } = renderHook(() => usePagedList(asQuery(fetchPage(3))), { wrapper: at("/x") });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    act(() => result.current.goToPage(2));

    expect(main.scrollTo).toHaveBeenCalledWith({ top: 0 });
    main.remove();
  });
});
