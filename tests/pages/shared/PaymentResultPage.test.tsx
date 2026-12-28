import { render, screen } from "../../render";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/http";
import { PaymentResultPage } from "@/pages/shared/PaymentResultPage";
import { cancelPayment, confirmPayment } from "@/services/api";
import { makePayment } from "../../fixtures/pools";

vi.mock("@/services/api", () => ({ cancelPayment: vi.fn(), confirmPayment: vi.fn() }));

beforeEach(() => {
  vi.resetAllMocks();
});

function renderPage(outcome = "success") {
  render(
    <MemoryRouter initialEntries={[`/payments/pay-1/result?outcome=${outcome}`]}>
      <Routes>
        <Route path="/payments/:paymentId/result" element={<PaymentResultPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

it("confirms a paid contribution", async () => {
  vi.mocked(confirmPayment).mockResolvedValue(makePayment({ _id: "pay-1", status: "COMPLETED" }));
  renderPage();

  expect(await screen.findByRole("heading")).toHaveTextContent("Payment successful");
});

// The retailer may well have paid: only the check failed.
it("doesn't call a payment it couldn't check not completed", async () => {
  vi.mocked(confirmPayment).mockRejectedValue(new ApiError("The payment provider did not answer in time", 502));
  renderPage();

  expect(await screen.findByRole("heading")).toHaveTextContent("We couldn't check this payment");
  expect(screen.getByText(/did not answer in time\. Its status is in My Joins/)).toBeInTheDocument();
});

it.each([
  ["PENDING", "Payment pending", "still waiting for confirmation"],
  ["REFUND_PENDING", "Payment being refunded", "is being refunded"],
  // Opening the link again later: money did move, so not "No charge was made".
  ["REFUNDED", "Payment refunded", "was refunded"],
  ["FAILED", "Payment not completed", "No charge was made"],
] as const)("says how a %s payment stands", async (status, title, text) => {
  vi.mocked(confirmPayment).mockResolvedValue(makePayment({ _id: "pay-1", status }));
  renderPage();

  expect(await screen.findByRole("heading")).toHaveTextContent(title);
  expect(screen.getByText(new RegExp(text))).toBeInTheDocument();
});

it.each([
  ["PAID_LATE", "arrived after your reservation"],
  ["WITHDRAWN", "You left this pool"],
  ["POOL_CANCELLED", "This pool was cancelled"],
  ["POOL_EXPIRED", "closed before reaching its target"],
] as const)("gives the real reason for a refund (%s)", async (refundReason, text) => {
  vi.mocked(confirmPayment).mockResolvedValue(makePayment({ _id: "pay-1", status: "REFUND_PENDING", refundReason }));
  renderPage();

  expect(await screen.findByText(new RegExp(text))).toBeInTheDocument();
});

it("shows how a payment stands when it's too late to cancel it", async () => {
  vi.mocked(cancelPayment).mockRejectedValue(new ApiError("Only a PENDING payment can be cancelled", 409));
  vi.mocked(confirmPayment).mockResolvedValue(makePayment({ _id: "pay-1", status: "FAILED" }));
  renderPage("cancelled");

  expect(await screen.findByRole("heading")).toHaveTextContent("Payment not completed");
});
