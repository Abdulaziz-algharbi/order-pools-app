import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, expect, it, vi } from "vitest";
import { useAuth } from "@/context/AuthContext";
import { ApiError } from "@/lib/http";
import { SignupPage } from "@/pages/auth/SignupPage";
import { createUnlinkedAddress } from "@/services/api";
import type { Address } from "@/types/domain";
import { authValue } from "../../fixtures/auth";
import { render, screen } from "../../render";

vi.mock("@/context/AuthContext", () => ({ useAuth: vi.fn() }));
vi.mock("@/services/api", () => ({ createUnlinkedAddress: vi.fn() }));

const signup = vi.fn();
const mockedAddress = vi.mocked(createUnlinkedAddress);

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(useAuth).mockReturnValue(authValue(null, { signup }));
  let n = 0;
  mockedAddress.mockImplementation(async () => ({ _id: `address-${++n}` }) as Address);
});

it("trying again reuses the saved address, unless it was changed", async () => {
  signup.mockRejectedValue(new ApiError("An account with this email already exists", 409));
  render(
    <MemoryRouter>
      <SignupPage />
    </MemoryRouter>,
  );
  const user = userEvent.setup();
  for (const box of screen.getAllByRole("textbox")) {
    await user.type(box, ({ email: "a@b.co", url: "https://maps.test" })[box.getAttribute("type") ?? ""] ?? "x");
  }
  await user.type(screen.getByLabelText(/password/i), "long-enough");
  const submit = () => user.click(screen.getByRole("button", { name: /create|sign up/i }));

  await submit();
  expect(await screen.findByRole("alert")).toHaveTextContent("An account with this email already exists");
  await submit();
  await vi.waitFor(() => expect(signup).toHaveBeenCalledTimes(2));
  expect(mockedAddress).toHaveBeenCalledTimes(1);

  await user.type(screen.getByLabelText(/^City/), "y");
  await submit();
  await vi.waitFor(() => expect(signup).toHaveBeenCalledTimes(3));
  expect(signup.mock.calls.map(([input]) => input.addresses)).toEqual([["address-1"], ["address-1"], ["address-2"]]);

  // No answer: that account may exist, and own the address by now.
  signup.mockRejectedValueOnce(new ApiError("Couldn't reach the server.", 0));
  await submit();
  await submit();
  await vi.waitFor(() => expect(signup).toHaveBeenCalledTimes(5));
  expect(signup.mock.calls.map(([input]) => input.addresses[0]).slice(3)).toEqual(["address-2", "address-3"]);
});
