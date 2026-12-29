import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { request } from "@/lib/http";
import {
  getOffer,
  getPool,
  getUnreadNotificationCount,
  listComplaintsPage,
  listDeliveries,
  listMyAddresses,
  listMyParticipants,
  listMyPayments,
  listNotifications,
  listOffers,
  listPayouts,
  listPools,
  listSupplierRemoveRequests,
  listSupplierRequests,
  markAllNotificationsRead,
  updateOwnOffer,
} from "@/services/api";
import { queries } from "@/services/queries";

vi.mock("@/lib/http", () => ({ request: vi.fn() }));

const mockedRequest = vi.mocked(request);

beforeEach(() => {
  mockedRequest.mockReset();
  mockedRequest.mockResolvedValue({ message: "ok", data: [] });
});

afterEach(() => {
  window.history.pushState({}, "", "/");
});

describe("services/api — panel scoping (?as=)", () => {
  it.each([
    ["/supplier/pools", "SUPPLIER"],
    ["/retailer", "RETAILER"],
    ["/admin/track", "ADMIN"],
  ])("on %s, scopes pools/deliveries/notifications to %s", async (path, role) => {
    window.history.pushState({}, "", path);

    await listPools();
    await listDeliveries();
    await listNotifications();
    await getPool("p1");
    await getOffer("o1");

    expect(mockedRequest).toHaveBeenCalledWith("/pools", { query: { as: role, page: 1, limit: 100 } });
    expect(mockedRequest).toHaveBeenCalledWith("/deliveries", { query: { as: role, page: 1, limit: 100 } });
    expect(mockedRequest).toHaveBeenCalledWith("/notifications", { query: { as: role, page: 1, limit: 100 } });
    expect(mockedRequest).toHaveBeenCalledWith("/pools/p1", { query: { as: role } });
    expect(mockedRequest).toHaveBeenCalledWith("/offers/o1", { query: { as: role } });
  });

  // An ADMIN who is also a RETAILER saw everyone's in the retailer panel.
  it.each([
    ["/payments", () => listMyPayments()],
    ["/participants", () => listMyParticipants()],
    ["/complaints", () => listComplaintsPage({}, 1, 100)],
    ["/addresses", () => listMyAddresses()],
    ["/offers", () => listOffers()],
    ["/payouts", () => listPayouts()],
    ["/supplier-requests", () => listSupplierRequests()],
    ["/supplier-remove-requests", () => listSupplierRemoveRequests()],
  ])("scopes %s to the panel, and keeps each panel's answer apart", async (path, list) => {
    window.history.pushState({}, "", "/retailer");
    await list();

    expect(mockedRequest).toHaveBeenCalledWith(path, { query: { as: "RETAILER", page: 1, limit: 100 } });
  });

  // A retry after the user switched panels would be answered for the new one.
  it("asks nothing for a panel that was left", async () => {
    window.history.pushState({}, "", "/retailer");
    const read = queries.myPayments().queryFn as () => Promise<unknown>;
    window.history.pushState({}, "", "/admin");

    await expect(read()).rejects.toThrow("Left the panel");
    expect(mockedRequest).not.toHaveBeenCalled();
  });

  it("reads every page of a list for the panel it started in", async () => {
    window.history.pushState({}, "", "/admin");
    mockedRequest.mockImplementation(async () => {
      window.history.pushState({}, "", "/retailer");
      return { message: "ok", data: [], total: 250, limit: 100 };
    });

    await listMyPayments();

    expect(mockedRequest.mock.calls.map(([, options]) => options?.query?.as)).toEqual(["ADMIN", "ADMIN", "ADMIN"]);
  });

  // Taken for a review by an admin otherwise: the new price was ignored.
  it("edits an own offer as its supplier, whatever other roles they hold", async () => {
    window.history.pushState({}, "", "/supplier/offers/o1");

    await updateOwnOffer("o1", { totalWholesalePrice: 900 });

    expect(mockedRequest).toHaveBeenCalledWith("/offers/o1", {
      method: "PATCH",
      query: { as: "SUPPLIER" },
      body: { totalWholesalePrice: 900 },
    });
  });

  it("never reuses one panel's answer in another", () => {
    const all = {
      ...queries,
      pools: () => queries.pools({}),
      poolsPage: () => queries.poolsPage({}, 1, 20),
      pool: () => queries.pool("p1"),
      poolParticipants: () => queries.poolParticipants("p1"),
      paymentsPage: () => queries.paymentsPage(1, 20),
      payoutsPage: () => queries.payoutsPage({}, 1, 20),
      offersPage: () => queries.offersPage({}, 1, 20),
      offer: () => queries.offer("o1"),
      complaintsPage: () => queries.complaintsPage({}, 1, 20),
      usersPage: () => queries.usersPage("RETAILER", 1, 20),
      supplierRequestsPage: () => queries.supplierRequestsPage({}, 1, 20),
    };
    const keysAt = (path: string) => {
      window.history.pushState({}, "", path);
      return Object.values(all).map((q) => JSON.stringify(q().queryKey));
    };
    const admin = keysAt("/admin");

    expect(keysAt("/retailer").filter((key) => admin.includes(key))).toEqual([]);
  });

  // The badge and "mark all read" must cover the same inbox as the list.
  it.each([
    ["/supplier/notifications", "SUPPLIER"],
    ["/admin", "ADMIN"],
  ])("on %s, scopes the unread count and mark-all-read to %s", async (path, role) => {
    window.history.pushState({}, "", path);
    mockedRequest.mockResolvedValue({ message: "ok", data: { count: 4 } });

    expect(await getUnreadNotificationCount()).toBe(4);
    await markAllNotificationsRead();

    expect(mockedRequest).toHaveBeenCalledWith("/notifications/unread-count", { query: { as: role } });
    expect(mockedRequest).toHaveBeenCalledWith("/notifications/read-all", {
      method: "PATCH",
      query: { as: role },
    });
  });

  it("sends no scope outside a panel", async () => {
    window.history.pushState({}, "", "/payments/x/result");

    await listPools();

    expect(mockedRequest).toHaveBeenCalledWith("/pools", { query: { page: 1, limit: 100 } });
  });
});
