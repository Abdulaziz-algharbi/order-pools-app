import { useQuery } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "../render";
import { describe, expect, it, vi } from "vitest";
import { loadState } from "@/hooks/loadState";

function usePage(a: () => Promise<unknown>, b: () => Promise<unknown>) {
  const first = useQuery({ queryKey: ["a"], queryFn: a });
  const second = useQuery({ queryKey: ["b"], queryFn: b });
  return { first, state: loadState(first, second) };
}

describe("loadState", () => {
  it("fails when any part of the page fails, and retries only that part", async () => {
    const good = vi.fn().mockResolvedValue(1);
    const bad = vi.fn().mockRejectedValueOnce(new Error("down")).mockResolvedValue(2);
    const { result } = renderHook(() => usePage(good, bad));
    await waitFor(() => expect(result.current.state.error?.message).toBe("down"));

    act(() => result.current.state.retry());

    await waitFor(() => expect(result.current.state).toMatchObject({ error: null, isLoading: false, isSettled: true }));
    expect(good).toHaveBeenCalledTimes(1);
    expect(bad).toHaveBeenCalledTimes(2);
  });

  it("keeps the page when reading it again fails", async () => {
    const flaky = vi.fn().mockResolvedValueOnce(1).mockRejectedValue(new Error("down"));
    const { result } = renderHook(() => usePage(flaky, async () => 2));
    await waitFor(() => expect(result.current.state.isSettled).toBe(true));

    await act(async () => {
      await result.current.first.refetch();
      // React Query tells the page a moment later.
      await new Promise((resolve) => setTimeout(resolve, 10));
    });

    expect(flaky).toHaveBeenCalledTimes(2);
    expect(result.current.first.data).toBe(1);
    expect(result.current.state).toMatchObject({ error: null, isSettled: false });
  });
});
