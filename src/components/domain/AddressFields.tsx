import { useId } from "react";
import { FieldWrapper, Input } from "@/components/ui/Field";

export interface AddressFieldsValue {
  location: string;
  region: string;
  city: string;
  street: string;
}

export const emptyAddressFields: AddressFieldsValue = {
  location: "",
  region: "",
  city: "",
  street: "",
};

interface AddressFieldsProps {
  value: AddressFieldsValue;
  onChange: (next: AddressFieldsValue) => void;
  /** What the address is for. Left out where a heading already says it. */
  legend?: string;
  /** Shown above the inputs. */
  hint?: string;
}

// The address shape every account needs at least one of at registration
// (see AuthController.register), and every other form that takes one.
export function AddressFields({ value, onChange, legend, hint }: AddressFieldsProps) {
  const id = useId();
  const input = (name: keyof AddressFieldsValue) => ({
    id: `${id}-${name}`,
    value: value[name],
    onChange: (e: { target: { value: string } }) => onChange({ ...value, [name]: e.target.value }),
  });

  return (
    <fieldset className="space-y-3">
      {legend && <legend className="mb-2 text-sm font-semibold text-primary">{legend}</legend>}
      {hint && <p className="text-xs text-slate-500">{hint}</p>}
      <FieldWrapper label="Map link" htmlFor={`${id}-location`} hint="The address's link in Google Maps." required>
        <Input type="url" placeholder="https://maps.app.goo.gl/…" {...input("location")} />
      </FieldWrapper>
      <div className="grid grid-cols-2 gap-3">
        <FieldWrapper label="City" htmlFor={`${id}-city`} required>
          <Input {...input("city")} />
        </FieldWrapper>
        <FieldWrapper label="Region" htmlFor={`${id}-region`} required>
          <Input {...input("region")} />
        </FieldWrapper>
      </div>
      <FieldWrapper label="Street" htmlFor={`${id}-street`}>
        <Input {...input("street")} />
      </FieldWrapper>
    </fieldset>
  );
}
