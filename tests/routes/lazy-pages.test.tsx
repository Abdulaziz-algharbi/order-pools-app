import { Suspense } from "react";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { CrashPage } from "@/pages/CrashPage";
import { lazyPages } from "@/routes/lazy-pages";
import { render, screen, waitFor } from "../render";

const reload = vi.fn();

function open(load: () => Promise<{ Page: () => React.ReactNode }>) {
  const Page = lazyPages(load)("Page");
  const element = (
    <Suspense fallback={<p>loading</p>}>
      <Page />
    </Suspense>
  );
  render(<RouterProvider router={createMemoryRouter([{ path: "/", element, errorElement: <CrashPage /> }])} />);
}
const replacedByADeploy = () => Promise.reject(new TypeError("Failed to fetch dynamically imported module"));

beforeEach(() => {
  vi.stubGlobal("location", { ...window.location, reload });
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  reload.mockReset();
  sessionStorage.clear();
});

it("shows the page once it's fetched", async () => {
  open(async () => ({ Page: () => <p>the page</p> }));

  expect(screen.getByText("loading")).toBeInTheDocument();
  expect(await screen.findByText("the page")).toBeInTheDocument();
});

it("reloads when a deploy replaced its files, but only once", async () => {
  open(replacedByADeploy);
  await waitFor(() => expect(reload).toHaveBeenCalledTimes(1));
  expect(screen.queryByRole("heading")).not.toBeInTheDocument();

  // After the reload it still can't be fetched.
  open(replacedByADeploy);
  expect(await screen.findByRole("heading", { name: "This page couldn't be loaded" })).toBeInTheDocument();
  expect(reload).toHaveBeenCalledTimes(1);
});

it.each([
  ["offline", () => vi.spyOn(navigator, "onLine", "get").mockReturnValue(false)],
  ["the browser can't remember it", () => vi.stubGlobal("sessionStorage", undefined)],
])("doesn't reload when %s, but says so", async (_when, arrange) => {
  arrange();
  open(replacedByADeploy);

  expect(await screen.findByText(/Check your connection/)).toBeInTheDocument();
  expect(reload).not.toHaveBeenCalled();
});
