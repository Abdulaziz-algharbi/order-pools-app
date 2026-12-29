import { render, screen } from "../../render";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { SupplierPayoutsPage } from "@/pages/supplier/SupplierPayoutsPage";
import { listPayoutsPage } from "@/services/api";
import { pageOf } from "../../fixtures/paged";

vi.mock("@/services/api", () => ({ listPayoutsPage: vi.fn() }));

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(listPayoutsPage).mockResolvedValue(pageOf([
    {
      _id: "payout-1",
      pool_ref: "pool-1",
      productName: "Dates 5kg",
      amount: 1000,
      status: "PENDING",
      createdAt: "2026-10-01T00:00:00.000Z",
      updatedAt: "2026-10-01T00:00:00.000Z",
    },
  ]));
});

describe("SupplierPayoutsPage", () => {
  // The payout is the offer's whole price, in OMR (never a USD amount).
  it("shows the pool and the amount owed in OMR", async () => {
    render(
      <MemoryRouter>
        <SupplierPayoutsPage />
      </MemoryRouter>,
    );

    expect((await screen.findAllByText("Dates 5kg")).length).toBeGreaterThan(0);
    expect((await screen.findAllByText("1,000.000 OMR")).length).toBeGreaterThan(0);
  });
});
