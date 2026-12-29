import { render, screen, waitFor, within } from "../../render";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AdminPaymentsPage } from "@/pages/admin/AdminPaymentsPage";
import { listPaymentsNeedingAttention, listPaymentsPage, retryRefund } from "@/services/api";
import { ApiError } from "@/lib/http";
import type { Payment } from "@/types/domain";
import { makePayment } from "../../fixtures/pools";
import { pageOf } from "../../fixtures/paged";

vi.mock("@/services/api", () => ({
  confirmRefund: vi.fn(),
  listPaymentsNeedingAttention: vi.fn(),
  listPaymentsPage: vi.fn(),
  retryRefund: vi.fn(),
}));

/** The backend's payments: all of them, and those it says need an admin. */
function paymentsAre(...payments: Payment[]) {
  vi.mocked(listPaymentsPage).mockResolvedValue(pageOf(payments));
  vi.mocked(listPaymentsNeedingAttention).mockResolvedValue(
    payments.filter((p) => p.status === "REFUND_FAILED" || p.attentionAt),
  );
}

const failed = makePayment({ _id: "pay-1", user_ref: "user-1", companyName: "Said Trading", productName: "Basmati Rice 25kg", status: "REFUND_FAILED" });
const otherFailed = makePayment({ _id: "pay-2", user_ref: "user-2", companyName: "Nizwa Mart", status: "REFUND_FAILED" });

function renderAt(url: string) {
  render(
    <MemoryRouter initialEntries={[url]}>
      <AdminPaymentsPage />
    </MemoryRouter>,
  );
}

const needsYou = () => screen.getByRole("region", { name: "Needs you" });

// DataTable renders each payment as a table row and as a mobile card.
const linkedRows = () => document.querySelectorAll("[data-linked-item]");

beforeEach(() => {
  vi.resetAllMocks();
  Element.prototype.scrollIntoView = vi.fn();
  paymentsAre(failed, otherFailed);
});

afterEach(() => {
  delete (Element.prototype as Partial<Element>).scrollIntoView;
});

// A PAYMENT_REFUND_FAILED notification's link: /admin/payments?payment=<id>.
describe("AdminPaymentsPage — opened from a notification", () => {
  it("highlights the refund to retry and scrolls to it", async () => {
    renderAt("/admin/payments?payment=pay-1");

    await screen.findAllByText("Said Trading");

    expect(linkedRows().length).toBeGreaterThan(0);
    for (const row of linkedRows()) {
      expect(row).toHaveTextContent("Said Trading");
      expect(within(row as HTMLElement).getByRole("button", { name: "Retry refund" })).toBeInTheDocument();
    }
    // Scrolled from an effect, which a slow runner can still be flushing here.
    await waitFor(() => expect(Element.prototype.scrollIntoView).toHaveBeenCalled());
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("highlights a payment that has waited too long", async () => {
    paymentsAre(
      { ...failed, status: "PENDING", attentionAt: "2026-12-27T10:00:00.000Z" },
      otherFailed,
    );
    renderAt("/admin/payments?payment=pay-1");

    await screen.findAllByText("Said Trading");
    expect(linkedRows().length).toBeGreaterThan(0);
    for (const row of linkedRows()) expect(row).toHaveTextContent("Waiting too long");
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("says when the refund was already retried", async () => {
    paymentsAre({ ...failed, status: "REFUND_PENDING" }, otherFailed);
    renderAt("/admin/payments?payment=pay-1");

    const notice = await screen.findByRole("status");
    expect(notice).toHaveTextContent("This payment doesn't need you any more");
    expect(linkedRows()).toHaveLength(0);
  });

  it("keeps it highlighted, without the notice, after the admin retries it here", async () => {
    const retried = { ...failed, status: "REFUND_PENDING", thawaniPaymentId: "thawani-1" } as Payment;
    vi.mocked(retryRefund).mockImplementation(async () => {
      paymentsAre(retried, otherFailed);
      return retried;
    });
    renderAt("/admin/payments?payment=pay-1");

    await screen.findAllByText("Said Trading");
    const row = linkedRows()[0] as HTMLElement;
    await userEvent.click(within(row).getByRole("button", { name: "Retry refund" }));

    expect(retryRefund).toHaveBeenCalledWith("pay-1");
    expect((await screen.findAllByRole("button", { name: "Confirm refunded" })).length).toBeGreaterThan(0);
    expect(linkedRows().length).toBeGreaterThan(0);
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });
});

// The provider gave no clear answer: the backend asks again by itself, and
// refuses a manual confirmation until then.
it("offers nothing to do for a refund the provider hasn't confirmed having", async () => {
  paymentsAre({ ...failed, status: "REFUND_PENDING", thawaniPaymentId: null });
  renderAt("/admin/payments");

  expect((await screen.findAllByText("Will be requested again automatically")).length).toBeGreaterThan(0);
  expect(screen.queryByRole("button", { name: "Confirm refunded" })).not.toBeInTheDocument();
});

describe("AdminPaymentsPage — a refused retry", () => {
  const retryButtonFor = async (company: string) => {
    await screen.findAllByText(company);
    const row = within(needsYou()).getByRole("row", { name: new RegExp(company) });
    return within(row).getByRole("button", { name: "Retry refund" });
  };

  it("says why, naming the retailer, and reloads the list", async () => {
    vi.mocked(retryRefund).mockRejectedValue(new ApiError("Thawani: refund amount exceeds the paid amount", 502));
    renderAt("/admin/payments");

    await userEvent.click(await retryButtonFor("Said Trading"));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Couldn't retry the refund for Said Trading: Thawani: refund amount exceeds the paid amount",
    );
    expect(listPaymentsNeedingAttention).toHaveBeenCalledTimes(2);
    expect(listPaymentsPage).toHaveBeenCalledTimes(2);
  });

  it("clears the message once a retry goes through", async () => {
    vi.mocked(retryRefund)
      .mockRejectedValueOnce(new ApiError("The payment provider rejected the refund retry", 502))
      .mockResolvedValue({ ...failed, status: "REFUND_PENDING" });
    renderAt("/admin/payments");

    await userEvent.click(await retryButtonFor("Said Trading"));
    await screen.findByRole("alert");
    await userEvent.click(await retryButtonFor("Said Trading"));

    await waitFor(() => expect(screen.queryByRole("alert")).not.toBeInTheDocument());
  });
});

describe("AdminPaymentsPage — what needs the admin", () => {
  // However old it is: the list of all payments shows only one page.
  it("lists it even when it isn't on the page being shown", async () => {
    vi.mocked(listPaymentsPage).mockResolvedValue(pageOf([makePayment({ _id: "new", companyName: "Sur Foods" })], 1, 7));
    vi.mocked(listPaymentsNeedingAttention).mockResolvedValue([failed]);
    renderAt("/admin/payments?payment=pay-1");

    await screen.findByText("Page 1 of 7");
    expect(within(needsYou()).getAllByText("Said Trading").length).toBeGreaterThan(0);
    expect(linkedRows().length).toBeGreaterThan(0);
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("isn't mentioned when there is none", async () => {
    paymentsAre(makePayment({ companyName: "Sur Foods" }));
    renderAt("/admin/payments");

    await screen.findAllByText("Sur Foods");
    expect(screen.queryByRole("region", { name: "Needs you" })).not.toBeInTheDocument();
  });

  // Silence would look like "nothing needs you".
  it("says when it couldn't be checked, and still lists the payments", async () => {
    paymentsAre(makePayment({ companyName: "Sur Foods" }));
    vi.mocked(listPaymentsNeedingAttention).mockRejectedValue(new ApiError("Couldn't reach the server.", 0));
    renderAt("/admin/payments?payment=pay-1");

    expect(await screen.findByText("Couldn't check which payments need you")).toBeInTheDocument();
    expect((await screen.findAllByText("Sur Foods")).length).toBeGreaterThan(0);
    expect(screen.queryByText(/doesn't need you any more/)).not.toBeInTheDocument();
  });
});
