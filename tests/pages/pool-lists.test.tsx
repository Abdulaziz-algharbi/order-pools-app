import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, MemoryRouter, RouterProvider } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PoolsBrowsePage } from "@/pages/retailer/PoolsBrowsePage";
import { SupplierPoolsPage } from "@/pages/supplier/SupplierPoolsPage";
import { listPoolsPage } from "@/services/api";
import { makePool } from "../fixtures/pools";

vi.mock("@/services/api", () => ({ listPoolsPage: vi.fn() }));
const mockedPools = vi.mocked(listPoolsPage);

const cover = { publicId: "orderpools/dev/offers/s1/cover", version: 1 };

beforeEach(() => {
  mockedPools.mockReset();
  mockedPools.mockResolvedValue({
    items: [
      makePool({ _id: "p1", productName: "Dates 5kg", productImages: [cover] }),
      makePool({ _id: "p2", productName: "Saffron 1g", productImages: [] }),
    ],
    total: 26,
    page: 1,
    pageCount: 3,
  });
});

// Both lists render PoolCard, so retailers and suppliers see the same
// cover (or placeholder) for each pool.
describe.each([
  ["retailer Browse Pools", PoolsBrowsePage],
  ["supplier Active Pools", SupplierPoolsPage],
])("%s", (_label, Page) => {
  it("shows each pool's cover image, or a placeholder", async () => {
    render(
      <MemoryRouter>
        <Page />
      </MemoryRouter>,
    );

    expect(await screen.findByAltText("Dates 5kg")).toHaveAttribute(
      "src",
      expect.stringContaining("/orderpools/dev/offers/s1/cover"),
    );
    expect(screen.getByRole("img", { name: "No product image" })).toBeInTheDocument();
  });
});

describe("retailer Browse Pools: pages and search", () => {
  const renderAt = (url: string) =>
    render(
      <MemoryRouter initialEntries={[url]}>
        <PoolsBrowsePage />
      </MemoryRouter>,
    );

  it("asks the backend for one page of open pools, and for the next on demand", async () => {
    renderAt("/retailer/pools");
    await screen.findByAltText("Dates 5kg");
    expect(mockedPools).toHaveBeenLastCalledWith({ status: "OPEN", search: "" }, 1, 12);

    await userEvent.click(screen.getByRole("button", { name: "Next" }));

    await waitFor(() => expect(mockedPools).toHaveBeenLastCalledWith({ status: "OPEN", search: "" }, 2, 12));
    expect(await screen.findByText("Page 2 of 3")).toBeInTheDocument();
  });

  it("opens the page in the URL and stays on it", async () => {
    renderAt("/retailer/pools?page=3");

    expect(await screen.findByText("Page 3 of 3")).toBeInTheDocument();
    await new Promise((resolve) => setTimeout(resolve, 400)); // past the search delay
    expect(mockedPools).toHaveBeenCalledTimes(1);
  });

  // Searching only the loaded page would miss pools on the others.
  it("searches on the backend once typing pauses, from the first page", async () => {
    renderAt("/retailer/pools?page=2");
    await screen.findByText("Page 2 of 3");

    await userEvent.type(screen.getByPlaceholderText(/search/i), "saffron");

    await waitFor(() => expect(mockedPools).toHaveBeenLastCalledWith({ status: "OPEN", search: "saffron" }, 1, 12));
    // One request for the page opened, one for the search: none for
    // half-typed text or for page 2 of the new results.
    expect(mockedPools).toHaveBeenCalledTimes(2);
  });

  it("keeps the search and page when coming back from a pool", async () => {
    const router = createMemoryRouter(
      [
        { path: "/home", element: <p>Home</p> },
        { path: "/retailer/pools", element: <PoolsBrowsePage /> },
        { path: "/retailer/pools/:id", element: <p>Pool</p> },
      ],
      { initialEntries: ["/home", "/retailer/pools"], initialIndex: 1 },
    );
    render(<RouterProvider router={router} />);
    const box = await screen.findByPlaceholderText(/search/i);
    for (const text of ["rice", " bag"]) {
      await userEvent.type(box, text);
      await waitFor(() => expect(router.state.location.search).toContain(text.trim()));
    }
    await userEvent.click(await screen.findByRole("button", { name: "Next" }));
    await screen.findByText("Page 2 of 3");

    await act(() => router.navigate("/retailer/pools/p1"));
    await act(() => router.navigate(-1));

    expect(await screen.findByPlaceholderText(/search/i)).toHaveValue("rice bag");
    expect(mockedPools).toHaveBeenLastCalledWith({ status: "OPEN", search: "rice bag" }, 2, 12);

    // Two pauses while typing, but no history entry for either.
    await act(() => router.navigate(-1)); // page 1 of the results
    await act(() => router.navigate(-1));
    expect(router.state.location.pathname).toBe("/home");
  });

  it("follows the URL when Back undoes a search made on a later page", async () => {
    const router = createMemoryRouter([{ path: "/retailer/pools", element: <PoolsBrowsePage /> }], {
      initialEntries: ["/retailer/pools?search=rice", "/retailer/pools?search=dates"],
      initialIndex: 1,
    });
    render(<RouterProvider router={router} />);
    expect(await screen.findByPlaceholderText(/search/i)).toHaveValue("dates");

    await act(() => router.navigate(-1));
    await new Promise((resolve) => setTimeout(resolve, 400));

    expect(screen.getByPlaceholderText(/search/i)).toHaveValue("rice");
    expect(router.state.location.search).toBe("?search=rice");
  });
});
