import { request } from "@/lib/http";
import type { AppUser, UploadedImage } from "@/types/domain";

// Access/refresh tokens are set as httpOnly cookies by the backend — the
// response body carries no token for this layer to return.
export async function login(email: string, password: string): Promise<void> {
  await request("/auth/login", { method: "POST", body: { email, password }, auth: false });
}

export interface RegisterInput {
  firstName: string;
  lastName: string;
  email: string;
  phoneNumber: string;
  companyName: string;
  password: string;
  /** Backend requires at least one already-created address id at registration time. */
  addresses: string[];
}

// Every account starts RETAILER-only (see AuthController.register) — there
// is no way to self-register as SUPPLIER; that's a separate promotion via
// createSupplierRequest() once signed in.
export async function register(input: RegisterInput): Promise<void> {
  await request("/auth/register", { method: "POST", body: input, auth: false });
}

export async function logout(): Promise<void> {
  await request("/auth/logout", { method: "POST" });
}

// The token from the emailed link. Public on the backend — the link may be
// opened while signed out, or on another device.
export async function verifyEmail(token: string): Promise<void> {
  await request("/auth/verify-email", { method: "POST", body: { token }, auth: false });
}

// Signed-in only. Rejects with 409 if already verified and 429 during the
// backend's resend cooldown — both carry a user-readable message.
export async function resendVerificationEmail(): Promise<string> {
  const res = await request<{ message: string }>("/auth/resend-verification", { method: "POST" });
  return res.message;
}

export async function fetchCurrentUser(): Promise<AppUser> {
  const res = await request<{ user: AppUser }>("/auth/me");
  return res.user;
}

export interface UpdateProfileInput {
  firstName?: string;
  lastName?: string;
  phoneNumber?: string;
  companyName?: string;
  password?: string;
  commercialRegistration?: string | null;
  vatNumber?: string | null;
  /** A new upload (`uploadImage(file, "profile")`), or null to remove the current one. */
  profileImage?: UploadedImage | null;
}

// Self-service only — never roles or email (see auth.schema.ts
// updateOwnProfileSchema). A supplied password is re-hashed server-side
// exactly as it is on register.
export async function updateMyProfile(patch: UpdateProfileInput): Promise<AppUser> {
  const res = await request<{ message: string; user: AppUser }>("/auth/me", {
    method: "PATCH",
    body: patch,
  });
  return res.user;
}

// A RETAILER-only caller is deleted immediately (deleted: true). An ADMIN,
// or anyone with unsettled pools, is refused (409). A caller
// holding SUPPLIER instead opens a SupplierRemoveRequest for admin review
// — their account is untouched until that's approved (deleted: false; see
// AuthController.remove).
export async function removeAccount(reason: string): Promise<{ deleted: boolean }> {
  const res = await request<{ message: string; data?: unknown }>("/auth/remove", {
    method: "DELETE",
    body: { reason },
  });
  return { deleted: !res.data };
}
