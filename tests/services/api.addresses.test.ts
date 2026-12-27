import { beforeEach, describe, expect, it, vi } from "vitest";
import { request } from "@/lib/http";
import { createAddress, createUnlinkedAddress } from "@/services/api";

vi.mock("@/lib/http", () => ({ request: vi.fn() }));
const mockedRequest = vi.mocked(request);
const body = { location: "https://maps.app.goo.gl/x", region: "Muscat", city: "Seeb" };

beforeEach(() => {
  mockedRequest.mockReset().mockResolvedValue({ message: "", data: { _id: "address-1" } });
});

describe("creating an address", () => {
  // The open route would answer 201 on an expired session, for nobody.
  it("uses the route that needs a session when signed in", async () => {
    await createAddress(body);

    expect(mockedRequest).toHaveBeenCalledWith("/addresses/mine", { method: "POST", body });
  });

  it("uses the open route at sign-up, before there is an account", async () => {
    await createUnlinkedAddress(body);

    expect(mockedRequest).toHaveBeenCalledWith("/addresses", { method: "POST", body, auth: false });
  });
});
