import { render, screen, waitFor, within } from "../render";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, expect, it, vi } from "vitest";
import { useAuth } from "@/context/AuthContext";
import { AdminDashboard } from "@/pages/admin/AdminDashboard";
import { SupplierDashboard } from "@/pages/supplier/SupplierDashboard";
import * as api from "@/services/api";
import type { ProductOffer } from "@/types/domain";
import { authValue, makeUser } from "../fixtures/auth";
import { makePool } from "../fixtures/pools";

vi.mock("@/context/AuthContext", () => ({ useAuth: vi.fn() }));
vi.mock("@/context/NotificationsContext", () => ({ useNotifications: () => ({ unreadCount: 0, notifications: [] }) }));
vi.mock("@/services/api", async (original) =>
  Object.fromEntries(Object.keys(await original<object>()).map((name) => [name, vi.fn()])),
);
const mockedApi = vi.mocked(api);
const counted = (total: number, items: unknown[] = []) => ({ items, total, page: 1, pageCount: total }) as never;

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(useAuth).mockReturnValue(authValue(makeUser()));
});

it("the admin's counts are the backend's totals, not what one page holds", async () => {
  mockedApi.listOffersPage.mockResolvedValue(
    counted(37, [{ _id: "o1", name: "Dates 5kg", status: "PENDING", wholeQuantity: 1, unit: "BOX", totalWholesalePrice: 1, images: [] } as unknown as ProductOffer]),
  );
  mockedApi.listPoolsPage.mockResolvedValue(counted(12));
  mockedApi.listComplaintsPage.mockResolvedValue(counted(8));
  mockedApi.listSupplierRequestsPage.mockResolvedValue(counted(5));
  render(<MemoryRouter><AdminDashboard /></MemoryRouter>);

  expect(await screen.findByText("Dates 5kg")).toBeInTheDocument();
  for (const total of ["37", "12", "8", "5"]) expect(screen.getByText(total)).toBeInTheDocument();
  expect(mockedApi.listOffersPage).toHaveBeenCalledWith({ status: ["PENDING", "NEGOTIATION"] }, 1, 5);
  expect(mockedApi.listPoolsPage).toHaveBeenCalledWith({ status: "TARGET_REACHED" }, 1, 1);
  expect(mockedApi.listComplaintsPage).toHaveBeenCalledWith({ status: ["OPEN", "UNDER REVIEW"] }, 1, 1);
  expect(mockedApi.listSupplierRequestsPage).toHaveBeenCalledWith({ status: "PENDING" }, 1, 1);
});

it("the supplier's dashboard asks only for open pools and undecided offers", async () => {
  mockedApi.listOffers.mockResolvedValue([]);
  mockedApi.listPools.mockResolvedValue([makePool(), makePool({ _id: "p2" })]);
  render(<MemoryRouter><SupplierDashboard /></MemoryRouter>);

  const active = (await screen.findByText("Active pools")).parentElement!;
  await waitFor(() => expect(within(active).getByText("2")).toBeInTheDocument());
  expect(mockedApi.listPools).toHaveBeenCalledWith({ status: "OPEN" });
  expect(mockedApi.listOffers).toHaveBeenCalledWith({ status: ["PENDING", "NEGOTIATION"] });
});
