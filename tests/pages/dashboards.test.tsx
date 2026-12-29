import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useAuth } from "@/context/AuthContext";
import { useNotifications } from "@/context/NotificationsContext";
import { ApiError } from "@/lib/http";
import { RetailerDashboard } from "@/pages/retailer/RetailerDashboard";
import { SupplierDashboard } from "@/pages/supplier/SupplierDashboard";
import * as api from "@/services/api";
import { authValue, makeUser } from "../fixtures/auth";
import { render, screen } from "../render";

vi.mock("@/services/api");
vi.mock("@/context/AuthContext", () => ({ useAuth: vi.fn() }));
vi.mock("@/context/NotificationsContext", () => ({ useNotifications: vi.fn() }));

function inbox(value: Partial<ReturnType<typeof useNotifications>>) {
  vi.mocked(useNotifications).mockReturnValue({
    notifications: [],
    unreadCount: 0,
    isLoading: false,
    error: null,
    ...value,
  } as ReturnType<typeof useNotifications>);
}

beforeEach(() => {
  vi.mocked(useAuth).mockReturnValue(authValue(makeUser()));
  vi.mocked(api.listMyParticipants).mockResolvedValue([]);
  vi.mocked(api.listPools).mockResolvedValue([]);
  vi.mocked(api.listOffers).mockResolvedValue([]);
});

// Everything else on these pages has loaded: only the inbox hasn't.
describe.each([
  ["retailer", RetailerDashboard],
  ["supplier", SupplierDashboard],
])("the %s dashboard", (_name, Dashboard) => {
  const unread = () => screen.getByText("Unread notifications").nextElementSibling;
  const open = async () => {
    render(<Dashboard />, { wrapper: MemoryRouter });
    await screen.findAllByText("0");
  };

  it.each([{ isLoading: true }, { error: new ApiError("Inbox is down", 500) }])(
    "shows no count of unread notifications it doesn't know: %o",
    async (state) => {
      inbox(state);
      await open();

      expect(unread()).toHaveTextContent("—");
      expect(screen.queryByText("No notifications yet")).not.toBeInTheDocument();
    },
  );

  it("shows the count it knows", async () => {
    inbox({ unreadCount: 4 });
    await open();

    expect(unread()).toHaveTextContent("4");
  });
});

it("says why the retailer's recent notifications aren't there", () => {
  inbox({ error: new ApiError("Inbox is down", 500) });
  render(<RetailerDashboard />, { wrapper: MemoryRouter });

  expect(screen.getByText("Inbox is down")).toBeInTheDocument();
});
