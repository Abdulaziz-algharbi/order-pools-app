import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import { expect, it, vi } from "vitest";
import { DataTable } from "@/components/ui/DataTable";
import { render, screen, within } from "../../render";

const act = vi.fn();

function open(rowHref?: (row: { id: string }) => string) {
  const table = (
    <DataTable
      data={[{ id: "p1" }]}
      rowKey={(r) => r.id}
      columns={[
        { key: "product", header: "Product", render: () => <p>Rice</p> },
        { key: "status", header: "Status", render: () => "Open" },
        { key: "action", header: "", render: () => <button onClick={act}>Leave</button> },
      ]}
      rowHref={rowHref}
    />
  );
  const router = createMemoryRouter([
    { path: "/", element: table },
    { path: "/pools/:id", element: <p>the pool</p> },
  ]);
  render(<RouterProvider router={router} />);
  return router;
}
const table = () => within(screen.getByRole("table"));
const href = (r: { id: string }) => `/pools/${r.id}`;

it("opens a row from the keyboard", async () => {
  const router = open(href);

  await userEvent.tab();
  expect(table().getByRole("link", { name: "Rice" })).toHaveFocus();
  await userEvent.keyboard("{Enter}");

  expect(router.state.location.pathname).toBe("/pools/p1");
});

it.each([
  ["anywhere in the row", "Open"],
  ["on its title", "Rice"],
])("opens it on a click %s, once", async (_where, text) => {
  const router = open(href);
  const navigate = vi.spyOn(router, "navigate");

  await userEvent.click(table().getByText(text));

  expect(router.state.location.pathname).toBe("/pools/p1");
  expect(navigate).toHaveBeenCalledTimes(1);
});

it("leaves the row's own buttons alone", async () => {
  const router = open(href);

  await userEvent.click(table().getByRole("button", { name: "Leave" }));

  expect(act).toHaveBeenCalled();
  expect(router.state.location.pathname).toBe("/");
});

it("has no link when a row opens nothing", () => {
  open();

  expect(screen.queryByRole("link")).not.toBeInTheDocument();
});
