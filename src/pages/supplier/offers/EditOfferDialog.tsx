import { useState } from "react";
import { ImageUploader } from "@/components/domain/ImageUploader";
import { OfferFields } from "@/components/domain/OfferFields";
import { Button } from "@/components/ui/Button";
import { ErrorText } from "@/components/ui/ErrorText";
import { FieldWrapper } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";
import { useAuth } from "@/context/AuthContext";
import { useAction } from "@/hooks/useAction";
import { MAX_OFFER_IMAGES } from "@/lib/cloudinary";
import { offerFormErrors, offerFormOf, offerInput } from "@/lib/offer-form";
import { updateOwnOffer, type UpdateOwnOfferInput } from "@/services/api";
import type { ImageRef, ProductOffer } from "@/types/domain";

/** Mounted while it's open, so each edit starts from the offer as it is then. */
export function EditOfferDialog({ offer, onClose }: { offer: ProductOffer; onClose: () => void }) {
  const { user } = useAuth();
  const [form, setForm] = useState(() => offerFormOf(offer));
  // The offer's current images plus any new uploads, in order.
  const [images, setImages] = useState<ImageRef[]>(offer.images);
  const [uploading, setUploading] = useState(false);
  // Shown from the first try on, each until it's put right.
  const [tried, setTried] = useState(false);
  const errors = tried ? offerFormErrors(form) : {};
  const save = useAction((input: UpdateOwnOfferInput) => updateOwnOffer(offer._id, input), {
    failed: "Could not update offer.",
    onDone: onClose,
  });

  const handleSave = () => {
    save.reset();
    setTried(true);
    if (Object.keys(offerFormErrors(form)).length === 0) save.run({ ...offerInput(form), images });
  };

  return (
    <Modal
      open
      onClose={() => !save.isBusy && onClose()}
      title="Edit offer"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={save.isBusy}>
            Cancel
          </Button>
          <Button onClick={handleSave} isLoading={save.isBusy} disabled={uploading}>
            Save
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <OfferFields
          value={form}
          onChange={setForm}
          errors={errors}
          images={
            <FieldWrapper
              label="Product images"
              htmlFor="offer-images"
              hint={
                user?.isVerified
                  ? `Up to ${MAX_OFFER_IMAGES}. The first is the cover.`
                  : "Verify your email address to change the images."
              }
            >
              <ImageUploader
                id="offer-images"
                purpose="offer"
                max={MAX_OFFER_IMAGES}
                value={images}
                onChange={setImages}
                onUploadingChange={setUploading}
                disabled={!user?.isVerified || save.isBusy}
              />
            </FieldWrapper>
          }
        />
        <ErrorText>{save.error}</ErrorText>
      </div>
    </Modal>
  );
}
