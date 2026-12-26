import { beforeEach, describe, expect, it, vi } from "vitest";
import { request } from "@/lib/http";
import { listMyParticipants, listPools, listPoolsPage } from "@/services/api";

vi.mock("@/lib/http", () => ({ request: vi.fn() }));
const mockedRequest = vi.mocked(request);

// A backend holding `ids`, answering the page asked for.
function backendWith(ids: string[]) {
  mockedRequest.mockImplementation(async (_path, options) => {
    const { page, limit } = options!.query as { page: number; limit: number };
    const data = ids.slice((page - 1) * limit, page * limit).map((_id) => ({ _id }));
    return { message: "ok", data, total: ids.length, page, limit };
  });
}
const range = (n: number) => Array.from({ length: n }, (_, i) => `id-${i}`);

beforeEach(() => {
  mockedRequest.mockReset();
});

describe("a list a screen needs in full", () => {
  it("is fetched page by page until complete, in order", async () => {
    backendWith(range(250));

    expect((await listMyParticipants()).map((p) => p._id)).toEqual(range(250));
    expect(mockedRequest).toHaveBeenCalledTimes(3);
  });

  it("takes one request when it fits on one page", async () => {
    backendWith(range(100));

    expect(await listMyParticipants()).toHaveLength(100);
    expect(mockedRequest).toHaveBeenCalledTimes(1);
  });

  it("keeps an item once when it moved to the next page meanwhile", async () => {
    const pages = [["a", "b"], ["b", "c"]];
    mockedRequest.mockImplementation(async (_path, options) => {
      const { page } = options!.query as { page: number };
      return { message: "ok", data: pages[page - 1].map((_id) => ({ _id })), total: 4, page, limit: 2 };
    });

    expect((await listMyParticipants()).map((p) => p._id)).toEqual(["a", "b", "c"]);
  });

  it("fails as a whole when one page fails, rather than looking complete", async () => {
    backendWith(range(150));
    const answer = mockedRequest.getMockImplementation()!;
    mockedRequest.mockImplementation(async (path, options) => {
      if ((options!.query as { page: number }).page === 2) throw new Error("offline");
      return answer(path, options);
    });

    await expect(listMyParticipants()).rejects.toThrow("offline");
  });
});

describe("listPools / listPoolsPage", () => {
  it("leave the status filter to the backend", async () => {
    backendWith([]);

    await listPools({ status: ["COMPLETED", "CANCELLED"] });

    expect(mockedRequest).toHaveBeenCalledWith("/pools", {
      query: { status: "COMPLETED,CANCELLED", page: 1, limit: 100 },
    });
  });

  it("send the search trimmed, and not at all when blank", async () => {
    backendWith([]);

    await listPoolsPage({ status: "OPEN", search: " rice " }, 2, 12);
    await listPoolsPage({ status: "OPEN", search: "  " }, 1, 12);

    expect(mockedRequest).toHaveBeenNthCalledWith(1, "/pools", {
      query: { status: "OPEN", search: "rice", page: 2, limit: 12 },
    });
    expect(mockedRequest).toHaveBeenNthCalledWith(2, "/pools", { query: { status: "OPEN", page: 1, limit: 12 } });
  });
});
