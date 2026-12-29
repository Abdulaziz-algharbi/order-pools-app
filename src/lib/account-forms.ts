// What the forms that make an account or an address have in common: their
// empty state, and the input to send, trimmed. null when a required field
// is still empty.
import type { AddressFieldsValue } from "@/components/domain/AddressFields";
import type { CreateAddressInput, RegisterInput } from "@/services/api";

export type AccountFieldsValue = Omit<RegisterInput, "addresses">;

export const emptyAccountFields: AccountFieldsValue = {
  firstName: "",
  lastName: "",
  email: "",
  phoneNumber: "",
  companyName: "",
  password: "",
};

export function accountInput(value: AccountFieldsValue): AccountFieldsValue | null {
  const input = {
    firstName: value.firstName.trim(),
    lastName: value.lastName.trim(),
    email: value.email.trim(),
    phoneNumber: value.phoneNumber.trim(),
    companyName: value.companyName.trim(),
    // Not trimmed: a space can be part of a password.
    password: value.password,
  };
  return Object.values(input).every(Boolean) ? input : null;
}

export function addressInput(value: AddressFieldsValue): CreateAddressInput | null {
  const input = { location: value.location.trim(), region: value.region.trim(), city: value.city.trim() };
  if (!Object.values(input).every(Boolean)) return null;
  return { ...input, street: value.street.trim() || undefined };
}
