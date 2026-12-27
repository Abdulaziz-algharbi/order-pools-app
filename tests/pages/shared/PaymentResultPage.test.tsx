import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/http";
import { PaymentResultPage } from "@/pages/shared/PaymentResultPage";
import { confirmPayment } from "@/services/api";
import { makePayment } from "../../fixtures/pools";

vi.mock("@/services/api", () => ({ cancelPayment: vi.fn(), confirmPayment: vi.fn() }));

beforeEach(() => {
  vi.resetAllMocks();
});

function renderPage() {
  render(
    <MemoryRouter initialEntries={["/payments/pay-1/result?outcome=success"]}>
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
