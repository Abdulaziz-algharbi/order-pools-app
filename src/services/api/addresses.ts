import { request } from "@/lib/http";
import { type Envelope, create, getAll } from "./shared";
import type { Address } from "@/types/domain";

export interface CreateAddressInput {
  location: string;
  region: string;
  city: string;
  street?: string;
}

export async function listMyAddresses(): Promise<Address[]> {
  return getAll<Address>("/addresses");
}

// "/mine" needs a session: an expired one is refreshed and retried, where
// the open POST /addresses would save the address for nobody.
export async function createAddress(input: CreateAddressInput): Promise<Address> {
  return create<Address>("/addresses/mine", { body: input });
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

// Unauthenticated on purpose — mirrors how a brand-new account creates its
// first address before it has a token (see AuthController.register). Used
// by register() (via SignupPage) and createSupplierAccount() below, both
// of which need an address id before a user/token exists to own it.
export async function createUnlinkedAddress(input: CreateAddressInput): Promise<Address> {
  return create<Address>("/addresses", { body: input, auth: false });
}
