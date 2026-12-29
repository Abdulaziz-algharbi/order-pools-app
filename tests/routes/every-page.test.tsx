// Every page of every panel, through the app's real routes: it opens, and
// when the server refuses it says why instead of "nothing here".
import { createMemoryRouter, RouterProvider, type RouteObject } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useAuth } from "@/context/AuthContext";
import { ApiError } from "@/lib/http";
import { routes } from "@/routes/router";
import * as api from "@/services/api";
import type { ProductOffer } from "@/types/domain";
import { authValue, makeUser } from "../fixtures/auth";
import { pageOf } from "../fixtures/paged";
import { makePool } from "../fixtures/pools";
import { render, screen } from "../render";

vi.mock("@/context/AuthContext", () => ({ useAuth: vi.fn() }));
vi.mock("@/services/api", async (original) =>
  Object.fromEntries(Object.keys(await original<object>()).map((name) => [name, vi.fn()])),
);
const mockedApi = vi.mocked(api);
const reads = Object.entries(mockedApi).filter(([name]) => /^(list|get)/.test(name)) as [string, ReturnType<typeof vi.fn>][];

const panels = routes[0].children!.filter((r) => /^\/(retailer|supplier|admin)$/.test(r.path ?? ""));
const pages = panels.flatMap((panel) =>
  panel.children!.map((page: RouteObject) => ({
    path: [panel.path, page.path].filter(Boolean).join("/").replace(/:\w+/, "id-1"),
    title: (page.handle as { title: string }).title,
  })),
);

function open(path: string) {
  // activePanel() reads the browser's own address.
  window.history.pushState({}, "", path);
  render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: [path] })} />);
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(useAuth).mockReturnValue(authValue(makeUser({ roles: ["RETAILER", "SUPPLIER", "ADMIN"] })));
});

describe("with nothing there yet", () => {
  beforeEach(() => {
    for (const [name, read] of reads) read.mockResolvedValue(/Page$/.test(name) ? pageOf([]) : []);
    mockedApi.listPaymentsNeedingAttention.mockResolvedValue([]);
    mockedApi.getUnreadNotificationCount.mockResolvedValue(0);
    mockedApi.getPool.mockResolvedValue(makePool({ _id: "id-1" }));
    mockedApi.getOffer.mockResolvedValue({
      _id: "id-1", name: "Dates", description: "d", status: "PENDING", unit: "BOX", wholeQuantity: 1, totalWholesalePrice: 1,
      images: [], createdAt: "2026-01-01", updatedAt: "2026-01-01",
    } as unknown as ProductOffer);
  });

  it.each(pages)("$path opens", async ({ path, title }) => {
    open(path);

    expect(await screen.findByRole("heading", { level: 1, name: title })).toBeInTheDocument();
    // The page itself, not only the frame around it: its file was fetched.
    await vi.waitFor(() => expect(screen.getByRole("main")).not.toHaveTextContent(/^(Loading.*)?$/));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});

describe("when the server refuses", () => {
  // Nothing of theirs is needed to use them.
  const standsAlone = ["/supplier/offers/new", "/retailer/profile", "/supplier/profile", "/admin/profile"];

  it.each(pages.filter(({ path }) => !standsAlone.includes(path)))("$path says why", async ({ path }) => {
    for (const [, read] of reads) read.mockRejectedValue(new ApiError("The server is resting", 503));
    open(path);

    expect((await screen.findAllByText(/The server is resting/)).length).toBeGreaterThan(0);
  });
});
