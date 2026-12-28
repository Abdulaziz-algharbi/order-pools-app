import { act, renderHook, waitFor } from "../render";
import { describe, expect, it, vi } from "vitest";
import { useAction } from "@/hooks/useAction";
import { ApiError } from "@/lib/http";

describe("useAction", () => {
  it("says why it failed, field messages included, and doesn't count as done", async () => {
    const onDone = vi.fn();
    const { result } = renderHook(() =>
      useAction(async () => Promise.reject(new ApiError("Validation Error", 400, { title: ["Too short"] })), {
        failed: "Could not save.",
        onDone,
      }),
    );

    act(() => result.current.run());

    await waitFor(() => expect(result.current.error).toBe("Too short"));
    expect(result.current.isBusy).toBe(false);
    expect(onDone).not.toHaveBeenCalled();
    act(() => result.current.reset());
    await waitFor(() => expect(result.current.error).toBeNull());
  });

  it("refuses without calling the server, and forgets that on the next try", async () => {
    const action = vi.fn(async () => "ok");
    const { result } = renderHook(() => useAction(() => action(), { failed: "x" }));
    act(() => result.current.refuse("Fill in the title."));
    expect(result.current.error).toBe("Fill in the title.");
    expect(action).not.toHaveBeenCalled();

    act(() => result.current.run());

    await waitFor(() => expect(action).toHaveBeenCalledTimes(1));
    expect(result.current.error).toBeNull();
  });
});
