import { useQueryClient } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { useAuth } from "@/context/AuthContext";
import { QueryProvider } from "@/context/QueryProvider";
import { authValue, makeUser } from "../fixtures/auth";

vi.mock("@/context/AuthContext", () => ({ useAuth: vi.fn() }));

function Cached() {
  const client = useQueryClient();
  return (
    <button onClick={() => client.setQueryData(["payments"], "Aisha's")}>
      {(client.getQueryData(["payments"]) as string) ?? "empty"}
    </button>
  );
}
const app = () => (
  <QueryProvider>
    <Cached />
  </QueryProvider>
);
const as = (id: string | null) => vi.mocked(useAuth).mockReturnValue(authValue(id ? makeUser({ _id: id }) : null));

describe("QueryProvider", () => {
  it("keeps the cache while the same user is signed in, and starts empty for the next", () => {
    as("aisha");
    const { rerender } = render(app());
    screen.getByRole("button").click();
    as("aisha"); // a new user object, e.g. after editing the profile
    rerender(app());
    expect(screen.getByRole("button")).toHaveTextContent("Aisha's");

    as(null);
    rerender(app());
    expect(screen.getByRole("button")).toHaveTextContent("empty");
    as("omar");
    rerender(app());
    expect(screen.getByRole("button")).toHaveTextContent("empty");
  });
});
