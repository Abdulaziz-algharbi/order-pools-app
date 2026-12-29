// Pages read their data again by themselves (coming back to the tab, after
// an action, from a notification). What that must and must not change.
import { QueryClientProvider, focusManager, useQuery } from "@tanstack/react-query";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, Link, RouterProvider } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useAuth } from "@/context/AuthContext";
import { useNotifications } from "@/context/NotificationsContext";
import { QueryProvider } from "@/context/QueryProvider";
import { ApiError } from "@/lib/http";
import { createQueryClient } from "@/lib/query-client";
import { MyJoinsPage } from "@/pages/retailer/MyJoinsPage";
import { PoolDetailPage } from "@/pages/retailer/PoolDetailPage";
import { ProtectedRoute } from "@/routes/ProtectedRoute";
import * as api from "@/services/api";
import { queries } from "@/services/queries";
import type { Address, AppNotification } from "@/types/domain";
import { authValue, makeUser } from "../fixtures/auth";
import { makeParticipant, makePool } from "../fixtures/pools";

vi.mock("@/context/AuthContext", () => ({ useAuth: vi.fn() }));
vi.mock("@/services/api", async (original) =>
  Object.fromEntries(Object.keys(await original<object>()).map((name) => [name, vi.fn()])),
);
const mockedApi = vi.mocked(api);
const down = new ApiError("Couldn't reach the server.", 0);
const notice = "This page couldn't be refreshed, so it may be out of date.";

const paid = {
  _id: "n1", recipients: [{ user_ref: "user-1", isRead: true }], type: "PAYMENT_COMPLETED", title: "Paid", message: "m",
  resource: { type: "POOL", id: "pool-2" }, priority: "NORMAL", createdAt: "2026-10-14T00:00:00.000Z",
} as unknown as AppNotification;
function OpenNotification() {
  const { openNotification } = useNotifications();
  return <button onClick={() => openNotification(paid)}>open notification</button>;
}

// The real shell (its notice, key and notifications) around the pages.
function open(url: string, client = createQueryClient()) {
  client.setDefaultOptions({ queries: { ...client.getDefaultOptions().queries, retry: false } });
  const router = createMemoryRouter(
    [
      {
        path: "/retailer",
        element: <ProtectedRoute role="retailer" />,
        children: [
          { path: "joins", element: <><OpenNotification /><MyJoinsPage /></> },
          { path: "pools/:poolId", element: <><Link to="/retailer/pools/pool-2">next pool</Link><PoolDetailPage /></> },
        ],
      },
    ],
    { initialEntries: [url] },
  );
  render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return client;
}
const comeBackToTab = () =>
  act(async () => {
    focusManager.setFocused(false);
    focusManager.setFocused(true);
    await new Promise((resolve) => setTimeout(resolve, 20));
  });

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(useAuth).mockReturnValue(authValue(makeUser()));
  mockedApi.listNotifications.mockResolvedValue([]);
  mockedApi.getUnreadNotificationCount.mockResolvedValue(0);
  mockedApi.listPools.mockResolvedValue([makePool(), makePool({ _id: "pool-2", productName: "Olive Oil" })]);
  mockedApi.listMyPayments.mockResolvedValue([]);
  mockedApi.listMyParticipants.mockResolvedValue([makeParticipant({ _id: "a", pool_ref: "pool-1" })]);
  mockedApi.listMyAddresses.mockResolvedValue([{ _id: "addr-1", city: "Muscat", region: "Muscat", location: "x" } as Address]);
});
afterEach(() => focusManager.setFocused(undefined));

describe("a page that can't be refreshed", () => {
  it("keeps its data, says it may be out of date, and recovers", async () => {
    open("/retailer/joins");
    await screen.findAllByText("Basmati Rice 25kg");
    mockedApi.listMyParticipants.mockRejectedValueOnce(down);

    await comeBackToTab();
    expect(screen.getByText(notice)).toBeInTheDocument();
    expect(screen.getAllByText("Basmati Rice 25kg").length).toBeGreaterThan(0);

    await userEvent.click(screen.getByRole("button", { name: "Refresh" }));
    await waitFor(() => expect(screen.queryByText(notice)).not.toBeInTheDocument());
  });
});

describe("a notification about something newer than what's cached", () => {
  const joinedMeanwhile = [
    makeParticipant({ _id: "a", pool_ref: "pool-1" }),
    makeParticipant({ _id: "b", pool_ref: "pool-2" }),
  ];
  const gone = "That pool isn't in your joins any more.";

  async function cachedWithoutIt() {
    const client = createQueryClient();
    client.setQueryData(queries.myParticipants().queryKey, [makeParticipant({ _id: "a", pool_ref: "pool-1" })]);
    client.setQueryData(queries.pools({ joined: true }).queryKey, await mockedApi.listPools());
    client.setQueryData(queries.myPayments().queryKey, []);
    return client;
  }

  it("waits for the fresh list before saying whether it's there", async () => {
    let answer: (value: typeof joinedMeanwhile) => void = () => {};
    mockedApi.listMyParticipants.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    open("/retailer/joins?pool=pool-2", await cachedWithoutIt());
    await screen.findAllByText("Basmati Rice 25kg");
    expect(screen.queryByText(gone)).not.toBeInTheDocument();

    await act(async () => answer(joinedMeanwhile));

    expect((await screen.findAllByText("Olive Oil")).length).toBeGreaterThan(0);
    expect(screen.queryByText(gone)).not.toBeInTheDocument();
  });

  it("doesn't say it's gone when the list couldn't be read", async () => {
    mockedApi.listMyParticipants.mockRejectedValue(down);
    open("/retailer/joins?pool=pool-2", await cachedWithoutIt());

    expect(await screen.findByText(notice)).toBeInTheDocument();
    expect(screen.queryByText(gone)).not.toBeInTheDocument();
  });

  it("refreshes the page it opens even when that page is already open", async () => {
    open("/retailer/joins");
    await screen.findAllByText("Basmati Rice 25kg");
    mockedApi.listMyParticipants.mockResolvedValue(joinedMeanwhile);

    await userEvent.click(screen.getByRole("button", { name: "open notification" }));

    expect((await screen.findAllByText("Olive Oil")).length).toBeGreaterThan(0);
    expect(screen.queryByText(gone)).not.toBeInTheDocument();
  });
});

describe("the join dialog", () => {
  const pool = (currentQuantity: number, _id = "pool-1") =>
    makePool({ _id, currentQuantity, minimumContribution: 5, endDate: "2099-01-01T00:00:00.000Z" });
  const openDialog = async () => {
    await userEvent.click(await screen.findByRole("button", { name: "Join this pool" }));
    return within(screen.getByRole("dialog"));
  };

  it("keeps offering what it opened with, while the pool changes behind it", async () => {
    mockedApi.getPool.mockResolvedValue(pool(12));
    open("/retailer/pools/pool-1");
    const dialog = await openDialog();
    await userEvent.click(await dialog.findByRole("radio", { name: /everything/i }));
    mockedApi.getPool.mockResolvedValue(pool(42));

    await comeBackToTab();
    expect(mockedApi.getPool).toHaveBeenCalledTimes(2);
    mockedApi.joinPool.mockRejectedValue(new ApiError("Only 7 left", 409));
    await userEvent.click(dialog.getByRole("button", { name: "Continue to payment" }));

    expect(mockedApi.joinPool).toHaveBeenCalledWith(expect.objectContaining({ quantity: 12, address_ref: "addr-1" }));
    expect(await dialog.findByRole("alert")).toHaveTextContent("Only 7 left");
  });

  it("after a refusal, offers what's free now", async () => {
    mockedApi.getPool.mockResolvedValue(pool(12));
    open("/retailer/pools/pool-1");
    const dialog = await openDialog();
    await userEvent.click(await dialog.findByRole("radio", { name: /everything/i }));
    mockedApi.getPool.mockResolvedValue(pool(7));
    mockedApi.joinPool.mockRejectedValue(new ApiError("Pool quantity changed", 409));

    await userEvent.click(dialog.getByRole("button", { name: "Continue to payment" }));
    await dialog.findAllByText(/7 box/i);
    expect(dialog.getByRole("alert")).toHaveTextContent("Pool quantity changed");
    await userEvent.click(dialog.getByRole("button", { name: "Continue to payment" }));

    expect(mockedApi.joinPool.mock.calls.map(([input]) => input.quantity)).toEqual([12, 7]);
  });

  it("saves a new address once, however often joining is tried", async () => {
    mockedApi.getPool.mockResolvedValue(pool(12));
    mockedApi.listMyAddresses.mockResolvedValue([]);
    mockedApi.createAddress.mockResolvedValue({ _id: "new", city: "Sohar", region: "x", location: "x" } as Address);
    mockedApi.joinPool.mockRejectedValue(new ApiError("No answer from the payment provider", 502));
    open("/retailer/pools/pool-1");
    const dialog = await openDialog();
    for (const field of ["Map link (location URL)", "City", "Region"]) {
      await userEvent.type(await dialog.findByPlaceholderText(field), "x");
    }

    await userEvent.click(dialog.getByRole("button", { name: "Continue to payment" }));
    await dialog.findByRole("alert");
    await userEvent.click(dialog.getByRole("button", { name: "Continue to payment" }));

    await waitFor(() => expect(mockedApi.joinPool).toHaveBeenCalledTimes(2));
    expect(mockedApi.createAddress).toHaveBeenCalledTimes(1);
    expect(mockedApi.joinPool).toHaveBeenLastCalledWith(expect.objectContaining({ address_ref: "new" }));
  });

  it("doesn't follow to another pool", async () => {
    mockedApi.getPool.mockImplementation(async (id) => pool(12, id));
    open("/retailer/pools/pool-1");
    await openDialog();

    await userEvent.click(screen.getByText("next pool"));

    await waitFor(() => expect(mockedApi.getPool).toHaveBeenLastCalledWith("pool-2"));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});

describe("whose data it is", () => {
  it("shows the new user's when the account changes under an open page", async () => {
    const read = vi.fn(async () => `${vi.mocked(useAuth)().user?.companyName}'s payments`);
    const Payments = () => <p>{useQuery({ queryKey: ["payments"], queryFn: read }).data ?? "loading"}</p>;
    const router = createMemoryRouter(
      [{ path: "/retailer", element: <ProtectedRoute role="retailer" />, children: [{ index: true, element: <Payments /> }] }],
      { initialEntries: ["/retailer"] },
    );
    vi.mocked(useAuth).mockReturnValue(authValue(makeUser({ _id: "a", companyName: "Aisha" })));
    const app = () => (
      <QueryProvider>
        <RouterProvider router={router} />
      </QueryProvider>
    );
    const { rerender } = render(app());
    await screen.findByText("Aisha's payments");

    // Another tab signed in as someone else, and this one re-read /auth/me.
    vi.mocked(useAuth).mockReturnValue(authValue(makeUser({ _id: "b", companyName: "Omar" })));
    rerender(app());
    await act(() => router.navigate("/retailer?x"));

    expect(await screen.findByText("Omar's payments")).toBeInTheDocument();
  });

  it("keeps each panel's answers apart", () => {
    const keysAt = (path: string) => {
      window.history.pushState({}, "", path);
      return [queries.pools(), queries.poolsPage({}, 1, 10), queries.pool("p"), queries.deliveries()].map((q) =>
        JSON.stringify(q.queryKey),
      );
    };
    const [retailer, supplier] = [keysAt("/retailer"), keysAt("/supplier")];
    window.history.pushState({}, "", "/");
    retailer.forEach((key, i) => expect(key).not.toBe(supplier[i]));
  });
});
