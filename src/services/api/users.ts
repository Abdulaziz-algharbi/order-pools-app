import { request } from "@/lib/http";
import type { RegisterInput } from "./auth";
import { type Paged, create, getPage } from "./shared";
import type { AppUser, UserRole } from "@/types/domain";

// ADMIN only: the accounts holding a role, removed ones left out.
export async function listUsersPage(role: UserRole, page: number, limit: number): Promise<Paged<AppUser>> {
  return getPage<AppUser>("/users", { role }, page, limit);
}

// ADMIN only. Such an account is a supplier and verified from the start, so
// it skips the supplier-request review.
export async function createSupplierAccount(input: RegisterInput): Promise<AppUser> {
  return create<AppUser>("/users", { body: { ...input, roles: ["SUPPLIER"] } });
}

export async function deleteUser(id: string): Promise<void> {
  await request(`/users/${id}`, { method: "DELETE" });
}
