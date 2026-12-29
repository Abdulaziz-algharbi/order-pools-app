// What each list leaves to the backend: only the page or the part a screen
// shows is asked for, never everything to pick from in the browser.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { request } from "@/lib/http";
import * as api from "@/services/api";

vi.mock("@/lib/http", () => ({ request: vi.fn() }));
const mockedRequest = vi.mocked(request);

beforeEach(() => {
  mockedRequest.mockReset().mockResolvedValue({ message: "ok", data: [], total: 41, page: 1, limit: 20 });
});

const all = { page: 1, limit: 100 };
const page2 = { page: 2, limit: 20 };

describe("services/api — what a list asks for", () => {
  it.each<[string, () => Promise<unknown>, string, object]>([
    ["payments needing an admin", () => api.listPaymentsNeedingAttention(), "/payments", { attention: true, ...all }],
    ["a page of payments", () => api.listPaymentsPage(2, 20), "/payments", page2],
    ["a page of paid payouts", () => api.listPayoutsPage({ status: "COMPLETED" }, 2, 20), "/payouts", { status: "COMPLETED", ...page2 }],
    ["payouts still owed", () => api.listPayouts({ status: ["PENDING", "FAILED"] }), "/payouts", { status: "PENDING,FAILED", ...all }],
    ["a page of suppliers", () => api.listUsersPage("SUPPLIER", 2, 20), "/users", { role: "SUPPLIER", ...page2 }],
    ["the pools I joined", () => api.listPools({ joined: true }), "/pools", { joined: true, ...all }],
    ["one pool's delivery", () => api.listDeliveries({ poolId: "p1" }), "/deliveries", { pool_ref: "p1", ...all }],
    [
      "complaints still open",
      () => api.listComplaintsPage({ status: ["OPEN", "UNDER REVIEW"] }, 2, 20),
      "/complaints",
      { status: "OPEN,UNDER REVIEW", ...page2 },
    ],
    [
      "supplier requests to review",
      () => api.listSupplierRequests({ status: "PENDING" }),
      "/supplier-requests",
      { status: "PENDING", ...all },
    ],
    [
      "removal requests to review",
      () => api.listSupplierRemoveRequests({ status: "PENDING" }),
      "/supplier-remove-requests",
      { status: "PENDING", ...all },
    ],
  ])("%s", async (_name, list, path, query) => {
    await list();
    expect(mockedRequest.mock.calls[0]).toEqual([path, { query }]);
  });

  it("a page says how many there are in all", async () => {
    expect(await api.listPayoutsPage({}, 2, 20)).toMatchObject({ total: 41, pageCount: 3 });
  });
});
