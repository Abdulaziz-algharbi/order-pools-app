import userEvent from "@testing-library/user-event";
import { createMemoryRouter, Link, RouterProvider } from "react-router-dom";
import { beforeEach, expect, it, vi } from "vitest";
import { AppShell } from "@/components/layout/AppShell";
import { useAuth } from "@/context/AuthContext";
import { authValue, makeUser } from "../../fixtures/auth";
import { render, screen, waitFor, within } from "../../render";

vi.mock("@/context/AuthContext", () => ({ useAuth: vi.fn() }));
vi.mock("@/context/NotificationsContext", () => ({
  NotificationsProvider: ({ children }: { children: React.ReactNode }) => children,
  useNotifications: () => ({ notifications: [], unreadCount: 3, markAllRead: vi.fn(), isRead: () => true }),
}));

beforeEach(() => {
  vi.mocked(useAuth).mockReturnValue(authValue(makeUser()));
  const router = createMemoryRouter(
    [
      {
        path: "/retailer",
        element: <AppShell role="retailer" />,
        children: [
          { index: true, element: <Link to="/retailer/joins">open a row</Link>, handle: { title: "Dashboard" } },
          { path: "joins", element: <p>joins</p>, handle: { title: "My Joins" } },
        ],
      },
    ],
    { initialEntries: ["/retailer"] },
  );
  render(<RouterProvider router={router} />);
});

it("names the browser tab after the page", async () => {
  expect(document.title).toBe("Dashboard · Order Pool");

  await userEvent.click(screen.getByRole("link", { name: "My Joins" }));

  await waitFor(() => expect(document.title).toBe("My Joins · Order Pool"));
});

it("opens a page at its top, and goes on from there when the link clicked is gone", async () => {
  const main = screen.getByRole("main");
  main.scrollTo = vi.fn() as unknown as typeof main.scrollTo;

  await userEvent.click(screen.getByRole("link", { name: "open a row" }));

  await screen.findByText("joins");
  expect(main.scrollTo).toHaveBeenCalledWith({ top: 0 });
  expect(main).toHaveFocus();
});

it("can skip the menu", async () => {
  await userEvent.tab();
  await userEvent.keyboard("{Enter}");

  expect(screen.getByRole("main")).toHaveFocus();
});

it("the mobile menu takes the focus, and closes on Escape or a chosen page", async () => {
  const button = screen.getByRole("button", { name: "Open navigation menu" });
  await userEvent.click(button);
  expect(screen.getByRole("dialog", { name: "Navigation menu" })).toHaveFocus();
  await userEvent.keyboard("{Escape}");
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(button).toHaveFocus();

  await userEvent.click(button);
  await userEvent.click(within(screen.getByRole("dialog")).getByRole("link", { name: "My Joins" }));
  expect(await screen.findByText("joins")).toBeInTheDocument();
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

it.each([/^Notifications, 3 unread/, /^Account/])("the %s menu says it's open, and closes on Escape", async (name) => {
  const button = screen.getByRole("button", { name });
  await userEvent.click(button);
  expect(button).toHaveAttribute("aria-expanded", "true");

  await userEvent.tab();
  await userEvent.keyboard("{Escape}");

  expect(button).toHaveAttribute("aria-expanded", "false");
  expect(button).toHaveFocus();
});
