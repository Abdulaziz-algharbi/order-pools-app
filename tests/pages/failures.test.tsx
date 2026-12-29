// What a page shows when the server refuses or can't be reached: the
// reason, never silence and never a made-up "0" or "nothing here".
import { render, screen, waitFor, within } from "../render";
import userEvent from "@testing-library/user-event";
import type { ReactElement } from "react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useAuth } from "@/context/AuthContext";
import { ApiError } from "@/lib/http";
import { AdminComplaintsPage } from "@/pages/admin/AdminComplaintsPage";
import { AdminDashboard } from "@/pages/admin/AdminDashboard";
import { AdminPayoutsPage } from "@/pages/admin/AdminPayoutsPage";
import { AdminPoolDetailPage } from "@/pages/admin/AdminPoolDetailPage";
import { AdminTrackPoolsPage } from "@/pages/admin/AdminTrackPoolsPage";
import { MyJoinsPage } from "@/pages/retailer/MyJoinsPage";
import { PoolDetailPage } from "@/pages/retailer/PoolDetailPage";
import { SupplierDashboard } from "@/pages/supplier/SupplierDashboard";
import { SupplierOfferDetailPage } from "@/pages/supplier/SupplierOfferDetailPage";
import * as api from "@/services/api";
import type { Complaint, Delivery, ProductOffer } from "@/types/domain";
import { authValue, makeUser } from "../fixtures/auth";
import { makeParticipant, makePayment, makePool } from "../fixtures/pools";
import { pageOf } from "../fixtures/paged";

vi.mock("@/context/AuthContext", () => ({ useAuth: vi.fn() }));
vi.mock("@/context/NotificationsContext", () => ({ useNotifications: () => ({ unreadCount: 0, notifications: [] }) }));
vi.mock("@/services/api", async (original) =>
  Object.fromEntries(Object.keys(await original<object>()).map((name) => [name, vi.fn()])),
);
const mockedApi = vi.mocked(api);
const refused = new ApiError("Somebody was faster", 409);
const user = userEvent.setup();

function open(page: ReactElement, path = "/", url = "/") {
  render(
    <MemoryRouter initialEntries={[url]}>
      <Routes>
        <Route path={path} element={page} />
      </Routes>
    </MemoryRouter>,
  );
}
const click = async (name: string) => user.click((await screen.findAllByRole("button", { name }))[0]);
const confirm = (name: string) => user.click(within(screen.getByRole("dialog")).getByRole("button", { name }));
const dialogSays = async (text: string) =>
  expect(await within(screen.getByRole("dialog")).findByRole("alert")).toHaveTextContent(text);

const delivery = (deliveryStatus: Delivery["deliveryStatus"]) =>
  ({ _id: "d1", pool_ref: "pool-1", deliveryStatus }) as Delivery;

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(useAuth).mockReturnValue(authValue(makeUser()));
  for (const list of [
    mockedApi.listPools,
    mockedApi.listOffers,
    mockedApi.listSupplierRequests,
    mockedApi.listDeliveries,
    mockedApi.listMyPayments,
    mockedApi.listPayouts,
    mockedApi.listPoolParticipants,
    mockedApi.listMyParticipants,
    mockedApi.listMyAddresses,
  ]) {
    list.mockResolvedValue([]);
  }
  for (const page of [
    mockedApi.listOffersPage,
    mockedApi.listPoolsPage,
    mockedApi.listComplaintsPage,
    mockedApi.listSupplierRequestsPage,
    mockedApi.listPayoutsPage,
  ]) {
    page.mockResolvedValue(pageOf([]));
  }
});

describe("an action that fails", () => {
  it("leaving a pool: the dialog stays and says why", async () => {
    mockedApi.listPools.mockResolvedValue([makePool()]);
    mockedApi.listMyParticipants.mockResolvedValue([makeParticipant({ pool_ref: "pool-1", status: "WAITING" })]);
    mockedApi.withdrawParticipant.mockRejectedValue(refused);
    open(<MyJoinsPage />);

    await click("Leave");
    await confirm("Leave pool");

    await dialogSays("Somebody was faster");
  });

  it("cancelling a checkout: the dialog stays and says why", async () => {
    mockedApi.listPools.mockResolvedValue([makePool()]);
    mockedApi.listMyParticipants.mockResolvedValue([
      makeParticipant({ pool_ref: "pool-1", payment_ref: "pay-1", status: "PENDING_PAYMENT" }),
    ]);
    mockedApi.listMyPayments.mockResolvedValue([
      makePayment({ _id: "pay-1", status: "PENDING", checkoutUrl: "https://pay.test" }),
    ]);
    mockedApi.cancelPayment.mockRejectedValue(refused);
    open(<MyJoinsPage />);

    await click("Cancel");
    await confirm("Cancel checkout");

    await dialogSays("Somebody was faster");
  });

  it("starting a delivery from the pool page", async () => {
    mockedApi.getPool.mockResolvedValue(makePool({ status: "TARGET_REACHED" }));
    mockedApi.createDelivery.mockRejectedValue(refused);
    open(<AdminPoolDetailPage />, "/p/:poolId", "/p/pool-1");

    await click("Start delivery");

    expect(await screen.findByRole("alert")).toHaveTextContent("Somebody was faster");
  });

  it("starting transit from Track Pools", async () => {
    mockedApi.listPools.mockResolvedValue([makePool({ status: "DISTRIBUTING" })]);
    mockedApi.listDeliveries.mockResolvedValue([delivery("PENDING")]);
    mockedApi.updateDeliveryStatus.mockRejectedValue(refused);
    open(<AdminTrackPoolsPage />);

    await click("Start transit");

    expect(await screen.findByRole("alert")).toHaveTextContent("Somebody was faster");
  });

  it("withdrawing an offer", async () => {
    mockedApi.getOffer.mockResolvedValue({
      _id: "o1", name: "Rice", description: "x", unit: "BOX", images: [], status: "PENDING",
      wholeQuantity: 10, totalWholesalePrice: 10, createdAt: "2026-09-01T00:00:00.000Z", updatedAt: "2026-09-01T00:00:00.000Z",
    } as unknown as ProductOffer);
    mockedApi.deleteOffer.mockRejectedValue(refused);
    open(<SupplierOfferDetailPage />, "/o/:offerId", "/o/o1");

    await user.click((await screen.findAllByRole("button", { name: /withdraw/i }))[0]);
    await confirm("Withdraw");

    await dialogSays("Somebody was faster");
  });

  it("answering a complaint", async () => {
    mockedApi.listComplaints.mockResolvedValue([
      { _id: "c1", title: "Broken", description: "x", creator_ref: "u1", status: "OPEN", priority: "LOW", createdAt: "2026-09-01T00:00:00.000Z" } as unknown as Complaint,
    ]);
    mockedApi.respondToComplaint.mockRejectedValue(refused);
    open(<AdminComplaintsPage />);

    await user.click(await screen.findByRole("button", { name: /respond/i }));
    await user.type(within(screen.getByRole("dialog")).getByLabelText(/response/i), "Sorry");
    await confirm("Send response");

    expect(await screen.findByText("Somebody was faster")).toBeInTheDocument();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });
});

describe("marking a pool delivered", () => {
  it.each([
    ["Track Pools", <AdminTrackPoolsPage />],
    ["the pool page", <AdminPoolDetailPage />],
  ])("from %s: asks first, then does it once", async (_name, page) => {
    const pool = makePool({ status: "DISTRIBUTING" });
    mockedApi.getPool.mockResolvedValue(pool);
    mockedApi.listPools.mockResolvedValue([pool]);
    mockedApi.listDeliveries.mockResolvedValue([delivery("DELIVERING")]);
    mockedApi.updateDeliveryStatus.mockResolvedValue(delivery("DELIVERED"));
    open(page, "/p/:poolId", "/p/pool-1");

    await click("Mark delivered");
    expect(mockedApi.updateDeliveryStatus).not.toHaveBeenCalled();
    expect(screen.getByRole("dialog")).toHaveTextContent("the payout owed to its supplier is created");
    await confirm("Mark delivered");

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(mockedApi.updateDeliveryStatus.mock.calls).toEqual([["d1", "DELIVERED"]]);
  });
});

describe("a page that can't be loaded", () => {
  const down = new ApiError("Couldn't reach the server.", 0);

  it("the admin dashboard says so, instead of 0 offers to review", async () => {
    mockedApi.listOffersPage.mockRejectedValue(down);
    open(<AdminDashboard />);

    expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't reach the server.");
    expect(screen.queryByText("0")).not.toBeInTheDocument();
    expect(screen.queryByText("No offers currently awaiting review.")).not.toBeInTheDocument();
  });

  it("the supplier dashboard too", async () => {
    mockedApi.listPools.mockRejectedValue(down);
    open(<SupplierDashboard />);

    expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't reach the server.");
    expect(screen.queryByText("No pools close to fulfillment yet")).not.toBeInTheDocument();
  });

  it("My Joins doesn't say 'no joins' when the pools fail", async () => {
    mockedApi.listMyParticipants.mockResolvedValue([makeParticipant()]);
    mockedApi.listPools.mockRejectedValue(down);
    open(<MyJoinsPage />);

    expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't reach the server.");
    expect(screen.queryByText("You haven't joined any pools yet")).not.toBeInTheDocument();
  });

  it("works again after Try again", async () => {
    mockedApi.listPayouts.mockRejectedValueOnce(down);
    open(<AdminPayoutsPage />);

    await click("Try again");

    expect(await screen.findByText("Nothing to pay")).toBeInTheDocument();
  });

  it("joining: says the addresses failed, not that there are none", async () => {
    mockedApi.getPool.mockResolvedValue(makePool({ endDate: "2099-01-01T00:00:00.000Z" }));
    mockedApi.listMyAddresses.mockRejectedValue(down);
    open(<PoolDetailPage />, "/p/:poolId", "/p/pool-1");

    await click("Join this pool");

    await dialogSays("Couldn't load your addresses");
    expect(screen.queryByText(/You don't have a saved address yet/)).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Continue to payment" })).toBeDisabled();
  });
});
