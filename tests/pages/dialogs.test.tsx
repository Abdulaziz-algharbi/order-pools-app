// The dialogs that send a form: what they send, and that they stay open and
// say why when the server refuses.
import { render, screen, waitFor, within } from "../render";
import userEvent from "@testing-library/user-event";
import type { ReactElement } from "react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useAuth } from "@/context/AuthContext";
import { ApiError } from "@/lib/http";
import { AdminComplaintsPage } from "@/pages/admin/AdminComplaintsPage";
import { AdminOffersPage } from "@/pages/admin/AdminOffersPage";
import { AdminPayoutsPage } from "@/pages/admin/AdminPayoutsPage";
import { AdminSuppliersPage } from "@/pages/admin/AdminSuppliersPage";
import { CreateOfferPage } from "@/pages/supplier/CreateOfferPage";
import { ComplaintsPage } from "@/pages/retailer/ComplaintsPage";
import { SupplierAccessCard } from "@/components/domain/SupplierAccessCard";
import { AddressBookPage } from "@/pages/shared/AddressBookPage";
import * as api from "@/services/api";
import type { Address, AppUser, Complaint, ProductOffer, SupplierPayout } from "@/types/domain";
import { authValue, makeUser } from "../fixtures/auth";
import { pageOf } from "../fixtures/paged";
import { makePool } from "../fixtures/pools";

vi.mock("@/context/AuthContext", () => ({ useAuth: vi.fn() }));
vi.mock("@/services/api", async (original) =>
  Object.fromEntries(Object.keys(await original<object>()).map((name) => [name, vi.fn()])),
);
const mockedApi = vi.mocked(api);
const refused = new ApiError("Somebody was faster", 409);
const user = userEvent.setup();

const open = (page: ReactElement) => render(<MemoryRouter>{page}</MemoryRouter>);
const dialog = () => within(screen.getByRole("dialog"));
const closed = () => waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
const press = async (name: string | RegExp) => user.click(await screen.findByRole("button", { name }));
const pressIn = (name: string) => user.click(dialog().getByRole("button", { name }));

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(useAuth).mockReturnValue(authValue(makeUser({ isVerified: true })));
  mockedApi.listComplaintsPage.mockResolvedValue(pageOf([]));
  mockedApi.listUsersPage.mockResolvedValue(pageOf([]));
  for (const list of [mockedApi.listSupplierRequests, mockedApi.listSupplierRemoveRequests, mockedApi.listMyAddresses]) {
    list.mockResolvedValue([]);
  }
});

describe("a complaint", () => {
  it("is about one of the pools I joined, and sent trimmed", async () => {
    mockedApi.listPools.mockResolvedValue([makePool({ _id: "pool-7", productName: "Olive Oil" })]);
    mockedApi.createComplaint.mockRejectedValueOnce(refused).mockResolvedValue({} as Complaint);
    open(<ComplaintsPage />);

    await press("New complaint");
    await dialog().findByRole("option", { name: "Olive Oil" });
    expect(mockedApi.listPools).toHaveBeenCalledWith({ joined: true });
    await pressIn("Submit");
    expect(dialog().getByRole("alert")).toHaveTextContent("Related pool, title, and description are required.");
    expect(mockedApi.createComplaint).not.toHaveBeenCalled();

    await user.selectOptions(dialog().getByLabelText(/Related pool/), "pool-7");
    await user.type(dialog().getByLabelText(/Title/), " Broken ");
    await user.type(dialog().getByLabelText(/Description/), " Two boxes ");
    await pressIn("Submit");
    expect(await dialog().findByRole("alert")).toHaveTextContent("Somebody was faster");
    await pressIn("Submit");

    await closed();
    expect(mockedApi.createComplaint.mock.calls[1][0]).toEqual({ pool_ref: "pool-7", title: "Broken", description: "Two boxes" });
  });

  it("edited twice, starts from what was saved the first time", async () => {
    const complaint = { _id: "c1", title: "Broken", description: "x", status: "OPEN", priority: "LOW" } as Complaint;
    mockedApi.listComplaintsPage.mockResolvedValue(pageOf([complaint]));
    mockedApi.updateOwnComplaint.mockImplementation(async (_id, patch) => {
      const saved = { ...complaint, ...patch } as Complaint;
      mockedApi.listComplaintsPage.mockResolvedValue(pageOf([saved]));
      return saved;
    });
    open(<ComplaintsPage />);

    await press("Edit");
    await user.type(dialog().getByLabelText(/Title/), " again");
    await user.selectOptions(dialog().getByLabelText(/Priority/), "HIGH");
    await pressIn("Save");
    await closed();
    expect(mockedApi.updateOwnComplaint).toHaveBeenCalledWith("c1", { title: "Broken again", description: "x", priority: "HIGH" });

    await press("Edit");
    expect(dialog().getByLabelText(/Title/)).toHaveValue("Broken again");
  });
});

describe("adding a supplier", () => {
  const filled = {
    firstName: "Ali", lastName: "Said", companyName: "Rice Co", email: "a@b.co", phoneNumber: "9", password: " long enough ",
  };
  async function fill() {
    await press("Add supplier");
    await user.type(dialog().getByLabelText(/First name/), filled.firstName);
    await user.type(dialog().getByLabelText(/Last name/), filled.lastName);
    await user.type(dialog().getByLabelText(/Company name/), filled.companyName);
    await user.type(dialog().getByLabelText(/Email/), filled.email);
    await user.type(dialog().getByLabelText(/Phone/), filled.phoneNumber);
    await user.type(dialog().getByLabelText(/Temporary password/), filled.password);
    await user.type(dialog().getByLabelText(/Map link/), "https://maps.test");
    await user.type(dialog().getByLabelText(/^City/), "Seeb");
  }

  it("needs every field but the street, then makes the account with its address", async () => {
    mockedApi.createUnlinkedAddress.mockResolvedValue({ _id: "address-1" } as Address);
    mockedApi.createSupplierAccount.mockRejectedValueOnce(refused).mockResolvedValue({} as AppUser);
    open(<AdminSuppliersPage />);
    await fill();

    await pressIn("Create");
    expect(dialog().getByRole("alert")).toHaveTextContent("All fields except street are required.");
    expect(mockedApi.createUnlinkedAddress).not.toHaveBeenCalled();

    await user.type(dialog().getByLabelText(/^Region/), "Muscat");
    await pressIn("Create");
    expect(await dialog().findByRole("alert")).toHaveTextContent("Somebody was faster");
    await pressIn("Create");

    await closed();
    // The address saved for the refused try isn't left behind.
    expect(mockedApi.createUnlinkedAddress).toHaveBeenCalledTimes(1);
    expect(mockedApi.createSupplierAccount).toHaveBeenLastCalledWith({ ...filled, addresses: ["address-1"] });
  });
});

describe("deciding on an offer", () => {
  const offer = {
    _id: "o1", name: "Dates", companyName: "Date Farms", description: "x", unit: "BOX", images: [], status: "PENDING",
    wholeQuantity: 40, totalWholesalePrice: 120, createdAt: "2026-10-01T00:00:00.000Z", updatedAt: "2026-10-01T00:00:00.000Z",
  } as unknown as ProductOffer;

  it("sends it back only with a note", async () => {
    mockedApi.listOffers.mockResolvedValue([offer]);
    mockedApi.reviewOffer.mockRejectedValueOnce(refused).mockResolvedValue(offer);
    open(<AdminOffersPage />);
    expect(await screen.findByText("Date Farms")).toBeInTheDocument();

    await press("Request negotiation");
    await pressIn("Send for negotiation");
    expect(dialog().getByRole("alert")).toHaveTextContent("A note is required.");
    expect(mockedApi.reviewOffer).not.toHaveBeenCalled();

    await user.type(dialog().getByLabelText(/Note to supplier/), " Too dear ");
    await pressIn("Send for negotiation");
    expect(await dialog().findByRole("alert")).toHaveTextContent("Somebody was faster");
    await pressIn("Send for negotiation");
    await closed();
    expect(mockedApi.reviewOffer).toHaveBeenLastCalledWith("o1", { status: "NEGOTIATION", adminComment: "Too dear" });
  });
});

describe("accepting an offer", () => {
  // Otherwise a second click could send it twice.
  it("stays busy when the terms are touched while it's being sent", async () => {
    const offer = {
      _id: "o1", name: "Dates", description: "x", unit: "BOX", images: [], status: "PENDING", wholeQuantity: 40,
      totalWholesalePrice: 120, createdAt: "2026-10-01T00:00:00.000Z", updatedAt: "2026-10-01T00:00:00.000Z",
    } as unknown as ProductOffer;
    mockedApi.listOffers.mockResolvedValue([offer]);
    mockedApi.approveOffer.mockReturnValue(new Promise(() => {}));
    open(<AdminOffersPage />);

    await press("Accept");
    await user.type(dialog().getByLabelText(/units per lot/), "10");
    await user.type(dialog().getByLabelText(/OMR per lot/), "40");
    await user.type(dialog().getByLabelText(/Pool deadline/), "2099-01-01");
    await pressIn("Accept & create pool");
    expect(mockedApi.approveOffer).toHaveBeenCalledTimes(1);
    await user.type(dialog().getByLabelText(/OMR per lot/), "5");

    expect(dialog().getByRole("button", { name: "Cancel" })).toBeDisabled();
  });
});

it("a payout beyond the first page can be reached", async () => {
  mockedApi.listPayouts.mockResolvedValue([]);
  mockedApi.listPayoutsPage.mockImplementation(async (_filter, page) =>
    pageOf([{ _id: `p${page}`, productName: `Pool ${page}`, amount: 1, status: "COMPLETED" } as SupplierPayout], page, 2),
  );
  open(<AdminPayoutsPage />);

  await screen.findAllByText("Pool 1");
  await press("Next");

  expect((await screen.findAllByText("Pool 2")).length).toBeGreaterThan(0);
});

it("an address can be corrected twice in a row", async () => {
  const address = { _id: "a1", location: "https://maps.test", region: "Muscat", city: "Seeb" } as Address;
  mockedApi.listMyAddresses.mockResolvedValue([address]);
  mockedApi.updateAddress.mockImplementation(async (_id, patch) => {
    const saved = { ...address, ...patch } as Address;
    mockedApi.listMyAddresses.mockResolvedValue([saved]);
    return saved;
  });
  open(<AddressBookPage />);

  await press("Edit");
  await user.type(dialog().getByLabelText(/^City/), "b");
  await pressIn("Save");
  await closed();
  expect(mockedApi.updateAddress).toHaveBeenCalledWith("a1", expect.objectContaining({ city: "Seebb", region: "Muscat" }));
  await press("Edit");
  expect(dialog().getByLabelText(/^City/)).toHaveValue("Seebb");
});

describe("asking to become a supplier", () => {
  it("stays open with the reason when it's refused", async () => {
    mockedApi.createSupplierRequest.mockRejectedValue(refused);
    open(<SupplierAccessCard />);

    await press("Request supplier access");
    await pressIn("Submit request");
    expect(dialog().getByRole("alert")).toHaveTextContent("Please describe your business.");
    await user.type(dialog().getByLabelText(/About your business/), "Rice");
    await user.type(dialog().getByLabelText(/Commercial registration/), "123");
    await pressIn("Submit request");

    expect(await dialog().findByRole("alert")).toHaveTextContent("Somebody was faster");
    expect(mockedApi.createSupplierRequest).toHaveBeenCalledWith({ description: "Rice", commercialRegistration: "123" });
  });

  it("opens the supplier panel only once the account holds the role", async () => {
    const refreshUser = vi.fn().mockResolvedValue(makeUser());
    vi.mocked(useAuth).mockReturnValue(authValue(makeUser({ isVerified: true }), { refreshUser }));
    mockedApi.listSupplierRequests.mockResolvedValue([{ _id: "r1", status: "APPROVED" } as never]);
    open(<SupplierAccessCard />);

    await press("Open supplier panel");

    expect(await screen.findByRole("alert")).toHaveTextContent("Supplier access isn't active on your account yet");
  });
});

it("an address's street can be removed", async () => {
  mockedApi.listMyAddresses.mockResolvedValue([
    { _id: "a1", location: "https://maps.test", region: "Muscat", city: "Seeb", street: "Old St" } as Address,
  ]);
  open(<AddressBookPage />);

  await press("Edit");
  await user.clear(dialog().getByLabelText(/Street/));
  await pressIn("Save");

  expect(mockedApi.updateAddress).toHaveBeenCalledWith("a1", expect.objectContaining({ street: null }));
});

describe("a request another admin decided first", () => {
  // Everything is read again after a refusal, and the request is gone.
  it.each([
    ["supplier", "Approve", mockedApi.listSupplierRequests, mockedApi.decideSupplierRequest],
    ["removal", "Approve & delete account", mockedApi.listSupplierRemoveRequests, mockedApi.decideSupplierRemoveRequest],
  ])("%s request: leaves the list, and the reason stays", async (_name, button, list, decide) => {
    const request = { _id: "r1", companyName: "Said Trading", createdAt: "2026-09-20T00:00:00.000Z" } as never;
    list.mockResolvedValueOnce([request]);
    decide.mockRejectedValue(new ApiError("Only a PENDING request can be reviewed", 409));
    open(<AdminSuppliersPage />);

    await press(button);

    await waitFor(() => expect(screen.queryByText("Said Trading")).not.toBeInTheDocument());
    expect(screen.getByRole("alert")).toHaveTextContent("Only a PENDING request can be reviewed");
  });
});

it("the new offer form drops the server's old reason when a field is wrong", async () => {
  mockedApi.createOffer.mockRejectedValue(refused);
  open(<CreateOfferPage />);
  await user.type(screen.getByLabelText(/Product name/), "Dates");
  await user.type(screen.getByLabelText(/Description/), "x");
  await user.type(screen.getByLabelText(/Quantity/), "4");
  await user.type(screen.getByLabelText(/Total wholesale price/), "12");
  await press("Submit offer");
  expect(await screen.findByText("Somebody was faster")).toBeInTheDocument();

  await user.clear(screen.getByLabelText(/Product name/));
  await press("Submit offer");

  expect(screen.getByText("Product name is required.")).toBeInTheDocument();
  expect(screen.queryByText("Somebody was faster")).not.toBeInTheDocument();
  expect(mockedApi.createOffer).toHaveBeenCalledTimes(1);
});

describe("work an admin still has to do", () => {
  it("unpaid payouts are all listed, apart from the paid ones", async () => {
    mockedApi.listPayouts.mockResolvedValue([{ _id: "old", productName: "Old Rice", amount: 1, status: "FAILED" } as SupplierPayout]);
    mockedApi.listPayoutsPage.mockResolvedValue(pageOf([]));
    open(<AdminPayoutsPage />);

    expect((await within(await screen.findByRole("region", { name: "To pay" })).findAllByText("Old Rice")).length).toBeGreaterThan(0);
    expect(mockedApi.listPayouts).toHaveBeenCalledWith({ status: ["PENDING", "PROCESSING", "FAILED"] });
    expect(mockedApi.listPayoutsPage).toHaveBeenCalledWith({ status: "COMPLETED" }, 1, 20);
  });

  it("so are the complaints waiting for an answer", async () => {
    mockedApi.listComplaints.mockResolvedValue([{ _id: "c1", title: "Old one", status: "OPEN" } as Complaint]);
    mockedApi.listComplaintsPage.mockResolvedValue(pageOf([{ _id: "c2", title: "Done", status: "RESOLVED" } as Complaint]));
    open(<AdminComplaintsPage />);

    const waiting = within(screen.getByRole("region", { name: "Waiting" }));
    expect(await waiting.findByText("Old one")).toBeInTheDocument();
    expect(await screen.findByText("Done")).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "Respond" })).toHaveLength(1);
    expect(mockedApi.listComplaints).toHaveBeenCalledWith({ status: ["OPEN", "UNDER REVIEW"] });
    expect(mockedApi.listComplaintsPage).toHaveBeenCalledWith({ status: "RESOLVED" }, 1, 20);
  });
});

it("opens the supplier panel at once, not after the page has read everything again", async () => {
  const supplier = makeUser({ isVerified: true, roles: ["RETAILER", "SUPPLIER"] });
  vi.mocked(useAuth).mockReturnValue(
    authValue(makeUser({ isVerified: true }), { refreshUser: vi.fn().mockResolvedValue(supplier) }),
  );
  mockedApi.listSupplierRequests
    .mockResolvedValueOnce([{ _id: "r1", status: "APPROVED" } as never])
    .mockReturnValue(new Promise(() => {}));
  render(
    <MemoryRouter initialEntries={["/retailer"]}>
      <Routes>
        <Route path="/retailer" element={<SupplierAccessCard />} />
        <Route path="/supplier" element={<p>supplier panel</p>} />
      </Routes>
    </MemoryRouter>,
  );

  await press("Open supplier panel");

  expect(await screen.findByText("supplier panel")).toBeInTheDocument();
});
