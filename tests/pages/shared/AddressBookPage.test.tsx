import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AddressBookPage } from "@/pages/shared/AddressBookPage";
import * as api from "@/services/api";
import { ApiError } from "@/lib/http";
import type { Address } from "@/types/domain";

vi.mock("@/services/api", () => ({
  listMyAddresses: vi.fn(),
  createAddress: vi.fn(),
  updateAddress: vi.fn(),
  deleteAddress: vi.fn(),
}));

const mockedApi = vi.mocked(api);

const address = (id: string, city: string): Address => ({
  _id: id,
  location: "https://maps.app.goo.gl/x",
  region: "Muscat",
  city,
});

async function openDeleteDialog(index = 0) {
  const buttons = await screen.findAllByRole("button", { name: "Delete address" });
  await userEvent.click(buttons[index]);
  return screen.getByRole("dialog");
}

const confirmIn = (dialog: HTMLElement) => within(dialog).getByRole("button", { name: "Delete" });

beforeEach(() => {
  vi.resetAllMocks();
  mockedApi.listMyAddresses.mockResolvedValue([address("a1", "Seeb"), address("a2", "Ruwi")]);
});

describe("AddressBookPage delete", () => {
  it("shows why the backend refused, and lets the user close the dialog", async () => {
    const reason = "This address is used by a pool you joined, so it can't be deleted";
    mockedApi.deleteAddress.mockRejectedValue(new ApiError(reason, 409));
    render(<AddressBookPage />);

    const dialog = await openDeleteDialog();
    await userEvent.click(confirmIn(dialog));

    expect(await within(dialog).findByRole("alert")).toHaveTextContent(reason);
    await userEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("doesn't show the last refusal when another address is opened", async () => {
    mockedApi.deleteAddress.mockRejectedValue(new ApiError("Refused", 409));
    render(<AddressBookPage />);
    const first = await openDeleteDialog();
    await userEvent.click(confirmIn(first));
    await within(first).findByRole("alert");
    await userEvent.click(within(first).getByRole("button", { name: "Cancel" }));

    const second = await openDeleteDialog(1);

    expect(within(second).queryByRole("alert")).not.toBeInTheDocument();
  });

  it("can delete a second address after the first", async () => {
    mockedApi.deleteAddress.mockResolvedValue(undefined);
    render(<AddressBookPage />);
    await userEvent.click(confirmIn(await openDeleteDialog()));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

    const confirm = confirmIn(await openDeleteDialog(1));

    expect(confirm).toBeEnabled();
    await userEvent.click(confirm);
    expect(mockedApi.deleteAddress).toHaveBeenLastCalledWith("a2");
  });
});
