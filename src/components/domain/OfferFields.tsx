import type { ReactNode } from "react";
import { FieldWrapper, Input, Select, Textarea } from "@/components/ui/Field";
import { unitPriceHint, type OfferFormErrors, type OfferFormValue } from "@/lib/offer-form";
import type { ProductOfferUnit } from "@/types/domain";

const UNITS: Record<ProductOfferUnit, string> = { PIECE: "Piece", KG: "Kg", BOX: "Box", CARTON: "Carton" };

interface OfferFieldsProps {
  value: OfferFormValue;
  onChange: (next: OfferFormValue) => void;
  errors: OfferFormErrors;
  /** The images field: what it allows differs between a new offer and an edit. */
  images: ReactNode;
}

/** What a supplier offers: a new offer, and editing one. */
export function OfferFields({ value, onChange, errors, images }: OfferFieldsProps) {
  const field = (name: keyof OfferFormValue) => ({
    id: `offer-${name}`,
    value: value[name],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
      onChange({ ...value, [name]: e.target.value }),
  });
  const checked = (name: keyof OfferFormValue) => ({ ...field(name), hasError: !!errors[name] });

  return (
    <>
      <FieldWrapper label="Product name" htmlFor="offer-name" error={errors.name} required>
        <Input {...checked("name")} />
      </FieldWrapper>
      <FieldWrapper label="Brand" htmlFor="offer-brand" hint="Optional">
        <Input {...field("brand")} />
      </FieldWrapper>
      <FieldWrapper label="Description" htmlFor="offer-description" error={errors.description} required>
        <Textarea rows={3} {...checked("description")} />
      </FieldWrapper>
      {images}
      <div className="grid grid-cols-2 gap-4">
        <FieldWrapper label="Quantity" htmlFor="offer-wholeQuantity" error={errors.wholeQuantity} required>
          <Input type="number" min={1} step={1} {...checked("wholeQuantity")} />
        </FieldWrapper>
        <FieldWrapper label="Unit" htmlFor="offer-unit" required>
          <Select {...field("unit")}>
            {Object.entries(UNITS).map(([unit, label]) => (
              <option key={unit} value={unit}>
                {label}
              </option>
            ))}
          </Select>
        </FieldWrapper>
      </div>
      <FieldWrapper
        label="Total wholesale price (OMR)"
        htmlFor="offer-totalWholesalePrice"
        error={errors.totalWholesalePrice}
        hint={unitPriceHint(value)}
        required
      >
        <Input type="number" min={0.001} step="0.001" {...checked("totalWholesalePrice")} />
      </FieldWrapper>
    </>
  );
}
