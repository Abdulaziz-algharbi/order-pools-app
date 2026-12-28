import { MutationObserver, onlineManager, QueryObserver } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/http";
import { createQueryClient, isTemporary } from "@/lib/query-client";

afterEach(() => onlineManager.setOnline(true));

describe("createQueryClient", () => {
  it.each([
    [0, true],
    [500, true],
    [503, true],
    [400, false],
    [401, false],
    [404, false],
    [409, false],
  ])("asks again after a %s: %s", (status, expected) => {
    expect(isTemporary(new ApiError("x", status))).toBe(expected);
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
});
