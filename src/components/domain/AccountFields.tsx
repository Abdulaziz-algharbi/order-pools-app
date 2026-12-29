import { FieldWrapper, Input } from "@/components/ui/Field";
import type { AccountFieldsValue } from "@/lib/account-forms";

interface AccountFieldsProps {
  /** Keeps the inputs' ids unique on the page. */
  idPrefix: string;
  value: AccountFieldsValue;
  onChange: (next: AccountFieldsValue) => void;
  /** An admin filling it in for someone else: no autofill of their own details. */
  forSomeoneElse?: boolean;
}

/** Who an account belongs to: signing up, and an admin adding a supplier. */
export function AccountFields({ idPrefix, value, onChange, forSomeoneElse }: AccountFieldsProps) {
  const field = (name: keyof AccountFieldsValue, id: string) => ({
    id: `${idPrefix}-${id}`,
    value: value[name],
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => onChange({ ...value, [name]: e.target.value }),
  });

  return (
    <>
      <div className="grid grid-cols-2 gap-4">
        <FieldWrapper label="First name" htmlFor={`${idPrefix}-firstName`} required>
          <Input {...field("firstName", "firstName")} />
        </FieldWrapper>
        <FieldWrapper label="Last name" htmlFor={`${idPrefix}-lastName`} required>
          <Input {...field("lastName", "lastName")} />
        </FieldWrapper>
      </div>
      <FieldWrapper label="Company name" htmlFor={`${idPrefix}-company`} required>
        <Input {...field("companyName", "company")} />
      </FieldWrapper>
      <FieldWrapper label="Email" htmlFor={`${idPrefix}-email`} required>
        <Input {...field("email", "email")} type="email" autoComplete={forSomeoneElse ? "off" : "email"} />
      </FieldWrapper>
      <div className="grid grid-cols-2 gap-4">
        <FieldWrapper label="Phone" htmlFor={`${idPrefix}-phone`} required>
          <Input {...field("phoneNumber", "phone")} />
        </FieldWrapper>
        <FieldWrapper label={forSomeoneElse ? "Temporary password" : "Password"} htmlFor={`${idPrefix}-password`} required>
          <Input {...field("password", "password")} type="password" autoComplete="new-password" />
        </FieldWrapper>
      </div>
    </>
  );
}
