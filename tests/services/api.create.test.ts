import { beforeEach, describe, expect, it, vi } from "vitest";
import { request } from "@/lib/http";
import * as api from "@/services/api";

vi.mock("@/lib/http", () => ({ request: vi.fn() }));
const mockedRequest = vi.mocked(request);

beforeEach(() => {
  mockedRequest.mockReset().mockResolvedValue({ message: "Created", data: { _id: "new-1" } });
});

// The backend answers every create with { message, data }.
describe("services/api — what a create returns", () => {
  const input = {} as never;
  it.each([
    ["/addresses/mine", () => api.createAddress(input)],
    ["/addresses", () => api.createUnlinkedAddress(input)],
    ["/pools", () => api.createPool(input)],
    ["/deliveries", () => api.createDelivery("pool-1")],
    ["/offers", () => api.createOffer(input)],
    ["/complaints", () => api.createComplaint(input)],
    ["/supplier-requests", () => api.createSupplierRequest(input)],
  ])("%s: the new document itself", async (path, create) => {
    expect(await create()).toEqual({ _id: "new-1" });
    expect(mockedRequest).toHaveBeenCalledWith(path, expect.objectContaining({ method: "POST" }));
  });

  it("/users: gives the new supplier the address created first", async () => {
    mockedRequest
      .mockResolvedValueOnce({ message: "Created", data: { _id: "address-1" } })
      .mockResolvedValueOnce({ message: "Created", data: { _id: "user-1" } });

    expect(await api.createSupplierAccount({ address: {} } as never)).toEqual({ _id: "user-1" });
    expect(mockedRequest).toHaveBeenLastCalledWith("/users", {
      method: "POST",
      body: expect.objectContaining({ addresses: ["address-1"] }),
    });
  });
});
