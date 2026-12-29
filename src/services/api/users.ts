import { request } from "@/lib/http";
import { type CreateAddressInput, createUnlinkedAddress } from "./addresses";
import { create, getAll } from "./shared";
import type { AppUser } from "@/types/domain";

async function listUsers(): Promise<AppUser[]> {
  return getAll<AppUser>("/users");
}

export async function getUserById(id: string): Promise<AppUser> {
  const res = await request<{ message: string; data: AppUser }>(`/users/${id}`);
  return res.data;
}

export async function listSuppliers(): Promise<AppUser[]> {
  const users = await listUsers();
  return users.filter((u) => u.roles.includes("SUPPLIER"));
}

export async function listRetailers(): Promise<AppUser[]> {
  const users = await listUsers();
  return users.filter((u) => u.roles.includes("RETAILER"));
}

export interface CreateSupplierAccountInput {
  firstName: string;
  lastName: string;
  email: string;
  phoneNumber: string;
  companyName: string;
  password: string;
  address: CreateAddressInput;
}

// Admin-created supplier accounts are pre-approved (skip the
// supplier-request review flow) — the backend requires at least one
// address on account creation, so this creates one (unlinked) first.
export async function createSupplierAccount(input: CreateSupplierAccountInput): Promise<AppUser> {
  const address = await createUnlinkedAddress(input.address);
  return create<AppUser>("/users", {
    body: {
      roles: ["SUPPLIER"],
      firstName: input.firstName,
      lastName: input.lastName,
      email: input.email,
      phoneNumber: input.phoneNumber,
      companyName: input.companyName,
      password: input.password,
      addresses: [address._id],
    },
  });
}

export async function deleteUser(id: string): Promise<void> {
  await request(`/users/${id}`, { method: "DELETE" });
}
