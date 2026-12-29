import { request } from "@/lib/http";
import { type Envelope, create, getAll, panelScope } from "./shared";
import type { Address } from "@/types/domain";

export interface CreateAddressInput {
  location: string;
  region: string;
  city: string;
  /** null, when editing, removes it. */
  street?: string | null;
}

export async function listMyAddresses(): Promise<Address[]> {
  return getAll<Address>("/addresses");
}

// "/mine" needs a session: an expired one is refreshed and retried, where
// the open POST /addresses would save the address for nobody. The panel is
// sent because an ADMIN's address is always for someone else.
export async function createAddress(input: CreateAddressInput): Promise<Address> {
  return create<Address>("/addresses/mine", { body: input, query: panelScope() });
}

export async function updateAddress(
  id: string,
  patch: Partial<CreateAddressInput>,
): Promise<Address> {
  const res = await request<Envelope<Address>>(`/addresses/${id}`, {
    method: "PATCH",
    body: patch,
  });
  return res.data;
}

export async function deleteAddress(id: string): Promise<void> {
  await request(`/addresses/${id}`, { method: "DELETE" });
}

// Saved for nobody yet: useAccountAddress gives it to the account made next.
// Anonymous even from an ADMIN adding a supplier: the backend would ask them
// which existing user it's for.
export async function createUnlinkedAddress(input: CreateAddressInput): Promise<Address> {
  return create<Address>("/addresses", { body: input, anonymous: true });
}
