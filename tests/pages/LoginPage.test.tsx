import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { LoginPage } from "@/pages/auth/LoginPage";
import { ApiError } from "@/lib/http";

// vi.hoisted: vi.mock below is moved above every import and declaration.
const { login } = vi.hoisted(() => ({ login: vi.fn() }));

vi.mock("@/context/AuthContext", () => ({
  useAuth: () => ({ user: null, isLoading: false, login }),
}));

async function submit(email: string, password: string) {
  render(
    <MemoryRouter>
      <LoginPage />
    </MemoryRouter>,
  );
  const user = userEvent.setup();
  await user.type(screen.getByLabelText(/email/i), email);
  await user.type(screen.getByLabelText(/password/i), password);
  await user.click(screen.getByRole("button", { name: /sign in/i }));
}

// restoreMocks (vitest.config.ts) clears `login` between tests.
describe("LoginPage errors", () => {
  it("shows the backend's one message for a wrong email or password", async () => {
    login.mockRejectedValue(
      new ApiError("Email or password is incorrect", 401),
    );

    await submit("a@b.com", "wrong-pass");

    expect(
      await screen.findByText("Email or password is incorrect"),
    ).toBeInTheDocument();
  });

  it("shows the field message of a 400, not a bare 'Validation Error'", async () => {
    login.mockRejectedValue(
      new ApiError("Validation Error", 400, { email: ["Invalid Email"] }),
    );

    await submit("a@b.com", "x");

    expect(await screen.findByText("Invalid Email")).toBeInTheDocument();
    expect(screen.queryByText("Validation Error")).not.toBeInTheDocument();
  });

  it("falls back to a generic message when the request never got an answer", async () => {
    login.mockRejectedValue(new TypeError("Failed to fetch"));

    await submit("a@b.com", "x");

    expect(
      await screen.findByText("Could not sign in. Please try again."),
    ).toBeInTheDocument();
  });
});
