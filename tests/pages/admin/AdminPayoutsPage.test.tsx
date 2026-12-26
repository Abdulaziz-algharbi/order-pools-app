import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AdminPayoutsPage } from "@/pages/admin/AdminPayoutsPage";
import { listPayouts, listPools, recordPayout } from "@/services/api";
import type { SupplierPayout, SupplierPayoutStatus } from "@/types/domain";

vi.mock("@/services/api", () => ({
  listPayouts: vi.fn(),
  listPools: vi.fn(),
  recordPayout: vi.fn(),
}));

const payout = (status: SupplierPayoutStatus, transactionReference: string | null = null) =>
  ({
    _id: "payout-1",
    pool_ref: "pool-1",
    amount: 40,
    status,
    transactionReference,
    paidAt: null,
    createdAt: "2026-12-01T00:00:00.000Z",
    updatedAt: "2026-12-01T00:00:00.000Z",
  }) as SupplierPayout;

async function openRecord(p: SupplierPayout) {
  vi.mocked(listPayouts).mockResolvedValue([p]);
  render(<AdminPayoutsPage />);
  await userEvent.click((await screen.findAllByRole("button", { name: "Record" }))[0]);
  return screen.getByRole("dialog");
}
const save = (dialog: HTMLElement) => userEvent.click(within(dialog).getByRole("button", { name: "Save" }));

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(listPools).mockResolvedValue([]);
  vi.mocked(recordPayout).mockResolvedValue(payout("COMPLETED"));
});

describe("AdminPayoutsPage — recording a payout", () => {
  // The backend refuses a move to the same status.
  it("corrects the reference of a paid payout without sending its status", async () => {
    const dialog = await openRecord(payout("COMPLETED", "BANK-1"));

    const reference = within(dialog).getByLabelText("Transaction reference");
    await userEvent.clear(reference);
    await userEvent.type(reference, "BANK-2");
    await save(dialog);

    await waitFor(() => expect(recordPayout).toHaveBeenCalledWith("payout-1", { transactionReference: "BANK-2" }));
  });

  it("sends the status when it changes", async () => {
    const dialog = await openRecord(payout("PROCESSING", "BANK-1"));

    await userEvent.selectOptions(within(dialog).getByLabelText("Status"), "COMPLETED");
    await save(dialog);

    await waitFor(() =>
      expect(recordPayout).toHaveBeenCalledWith("payout-1", { status: "COMPLETED", transactionReference: "BANK-1" }),
    );
  });

  it.each([
    ["PENDING", ["PENDING", "PROCESSING", "COMPLETED", "FAILED"]],
    ["PROCESSING", ["PROCESSING", "COMPLETED", "FAILED"]],
    ["FAILED", ["FAILED", "PROCESSING", "COMPLETED"]],
    ["COMPLETED", ["COMPLETED"]],
  ] as const)("offers a %s payout only the moves the backend allows", async (status, offered) => {
    const dialog = await openRecord(payout(status));

    const options = within(dialog).getAllByRole("option") as HTMLOptionElement[];
    expect(options.map((o) => o.value)).toEqual(offered);
  });
});
