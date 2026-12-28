import { MutationObserver, onlineManager, QueryObserver } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/http";
import { createQueryClient } from "@/lib/query-client";

afterEach(() => onlineManager.setOnline(true));

describe("createQueryClient", () => {
  // A 4xx is an answer: asking again can't change it.
  it.each([
    [0, 2],
    [503, 2],
    [401, 1],
    [404, 1],
    [409, 1],
  ])("on a %s it asks %s time(s)", async (status, times) => {
    vi.useFakeTimers();
    const read = vi.fn(async () => Promise.reject(new ApiError("x", status)));
    const answer = createQueryClient().fetchQuery({ ...createQueryClient().getDefaultOptions().queries, queryKey: ["x"], queryFn: read });
    const refused = expect(answer).rejects.toThrow("x");
    await vi.advanceTimersByTimeAsync(20_000);
    await refused;
    vi.useRealTimers();
    expect(read).toHaveBeenCalledTimes(times);
  });

  // React Query's default would hold the action and send it by itself once
  // the connection is back: a payment nobody expects any more.
  it("fails an action made offline instead of sending it later", async () => {
    onlineManager.setOnline(false);
    const join = vi.fn(async () => Promise.reject(new ApiError("no connection", 0)));
    const observer = new MutationObserver(createQueryClient(), { mutationFn: () => join() });

    await expect(observer.mutate()).rejects.toThrow("no connection");
    onlineManager.setOnline(true);
    await new Promise((resolve) => setTimeout(resolve, 20));

    expect(join).toHaveBeenCalledTimes(1);
  });

  it.each(["works", "fails"])("reads what's on screen again after an action that %s", async (outcome) => {
    const client = createQueryClient();
    const read = vi.fn().mockResolvedValue("data");
    const stop = new QueryObserver(client, { queryKey: ["x"], queryFn: read }).subscribe(() => {});
    await vi.waitFor(() => expect(client.getQueryData(["x"])).toBe("data"));

    const mutationFn = outcome === "works" ? async () => {} : async () => Promise.reject(new ApiError("no", 409));
    await new MutationObserver(client, { mutationFn }).mutate().catch(() => {});

    await vi.waitFor(() => expect(read).toHaveBeenCalledTimes(2));
    stop();
  });

  // Otherwise the button is free again while the page still shows the old state.
  it("an action that worked isn't over until the page is up to date", async () => {
    const client = createQueryClient();
    let answer: (value: string) => void = () => {};
    const stop = new QueryObserver(client, {
      queryKey: ["x"],
      queryFn: () => new Promise<string>((resolve) => (answer = resolve)),
    }).subscribe(() => {});
    answer("old");
    await vi.waitFor(() => expect(client.getQueryData(["x"])).toBe("old"));

    let over = false;
    const action = new MutationObserver(client, { mutationFn: async () => {} }).mutate().then(() => (over = true));
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(over).toBe(false);
    answer("new");
    await action;

    expect(client.getQueryData(["x"])).toBe("new");
    stop();
  });
});
