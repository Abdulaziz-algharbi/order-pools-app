import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { request } from "@/lib/http";
import { createAddress, createUnlinkedAddress } from "@/services/api";

vi.mock("@/lib/http", () => ({ request: vi.fn() }));
const mockedRequest = vi.mocked(request);
const body = { location: "https://maps.app.goo.gl/x", region: "Muscat", city: "Seeb" };

beforeEach(() => {
  mockedRequest.mockReset().mockResolvedValue({ message: "", data: { _id: "address-1" } });
});

afterEach(() => window.history.pushState({}, "", "/"));

describe("creating an address", () => {
  // The open route would answer 201 on an expired session, for nobody.
  // The panel goes with it: an ADMIN who is also a RETAILER adds their own.
  it("uses the route that needs a session when signed in", async () => {
    window.history.pushState({}, "", "/retailer/addresses");

    await createAddress(body);

    expect(mockedRequest).toHaveBeenCalledWith("/addresses/mine", {
      method: "POST",
      body,
      query: { as: "RETAILER" },
    });
  });

  it("saves the one for a new account as nobody, whoever is signed in", async () => {
    await createUnlinkedAddress(body);

    expect(mockedRequest).toHaveBeenCalledWith("/addresses", { method: "POST", body, anonymous: true });
  });
});
