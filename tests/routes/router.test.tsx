import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider, useLocation } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useAuth } from "@/context/AuthContext";
import { landingPath } from "@/lib/panel";
import { LoginPage } from "@/pages/auth/LoginPage";
import { ProtectedRoute } from "@/routes/ProtectedRoute";
import { routes } from "@/routes/router";
import { act, render, screen, waitFor } from "../render";
import { authValue, makeUser } from "../fixtures/auth";

vi.mock("@/context/AuthContext", () => ({ useAuth: vi.fn() }));
vi.mock("@/components/layout/AppShell", () => ({
  AppShell: () => <p>{`at ${useLocation().pathname}${useLocation().search}`}</p>,
}));

const signIn = (user: Parameters<typeof authValue>[0]) => vi.mocked(useAuth).mockReturnValue(authValue(user));

afterEach(() => localStorage.clear());

describe("signing in from a link", () => {
  const link = "/retailer/joins?pool=p1";
  const at = (entry: string | { pathname: string; state: unknown }) =>
    createMemoryRouter(
      [
        { path: "/login", element: <LoginPage /> },
        { path: "/retailer/*", element: <ProtectedRoute role="retailer" /> },
      ],
      { initialEntries: [entry] },
    );

  it("asks to sign in first, remembering the page, then opens it", async () => {
    signIn(null);
    const signedOut = at(link);
    const { unmount } = render(<RouterProvider router={signedOut} />);
    expect(await screen.findByRole("button", { name: /sign in/i })).toBeInTheDocument();
    const { pathname, state } = signedOut.state.location;
    unmount();

    signIn(makeUser());
    render(<RouterProvider router={at({ pathname, state })} />);

    expect(await screen.findByText(`at ${link}`)).toBeInTheDocument();
  });

  it.each([
    ["/retailer/joins?pool=p1", "/retailer/joins?pool=p1"],
    ["/admin/payments", "/retailer"], // not this user's panel
    ["https://evil.test/retailer", "/retailer"],
    ["//evil.test/retailer", "/retailer"],
    [undefined, "/retailer"],
    [{ pathname: "/retailer" }, "/retailer"],
  ])("from %s it lands on %s", (from, expected) => {
    expect(landingPath(makeUser(), { from })).toBe(expected);
  });

  // Signing out leaves you on /login with the page you were on.
  it.each([
    ["the same person", "user-1", link],
    ["the next person", "user-2", "/retailer"],
  ])("after signing out, brings %s back to the right place", async (_who, id, expected) => {
    signIn(makeUser({ _id: "user-1" }));
    const router = at(link);
    const { rerender } = render(<RouterProvider router={router} />);
    await screen.findByText(`at ${link}`);
    signIn(null);
    await act(() => router.navigate(link + "&again", { replace: true }));
    rerender(<RouterProvider router={router} />);
    await waitFor(() => expect(router.state.location.pathname).toBe("/login"));

    const { state } = router.state.location;
    expect(landingPath(makeUser({ _id: id }), state)).toBe(expected === link ? `${link}&again` : expected);
  });
});

describe("a page that crashes", () => {
  it("shows a way out instead of a blank page", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(useAuth).mockImplementation(() => {
      throw new Error("broken");
    });
    render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: ["/login"] })} />);

    expect(await screen.findByText("This page stopped working")).toBeInTheDocument();
    await userEvent.tab();
    expect(screen.getByRole("button", { name: "Reload the page" })).toHaveFocus();
  });
});
