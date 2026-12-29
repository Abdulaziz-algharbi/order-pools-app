import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { useAction } from "@/hooks/useAction";
import { createOffer } from "@/services/api";
import { EmailVerificationRequired } from "@/components/domain/EmailVerification";
import { ImageUploader } from "@/components/domain/ImageUploader";
import { OfferFields } from "@/components/domain/OfferFields";
import { Card, CardContent } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { ErrorText } from "@/components/ui/ErrorText";
import { FieldWrapper } from "@/components/ui/Field";
import { MAX_OFFER_IMAGES } from "@/lib/cloudinary";
import { emptyOfferForm, offerFormErrors, offerInput } from "@/lib/offer-form";
import type { UploadedImage } from "@/types/domain";

export function CreateOfferPage() {
  const navigate = useNavigate();
  const { user } = useAuth();

  const [form, setForm] = useState(emptyOfferForm);
  // Uploaded as soon as they're picked; sent with the offer, in order.
  const [images, setImages] = useState<UploadedImage[]>([]);
  const [uploading, setUploading] = useState(false);
  // Shown from the first try on, each until it's put right.
  const [tried, setTried] = useState(false);
  const errors = tried ? offerFormErrors(form) : {};
  const submit = useAction(createOffer, {
    failed: "Could not submit offer.",
    onDone: () => navigate("/supplier/offers"),
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    submit.reset();
    setTried(true);
    if (Object.keys(offerFormErrors(form)).length === 0) submit.run({ ...offerInput(form), images });
  };

  return (
    <div className="mx-auto max-w-2xl">
      <Link to="/supplier/offers" className="mb-4 inline-block text-sm font-medium text-tertiary hover:underline">
        &larr; Back to offers
      </Link>

      <Card>
        <CardContent>
          <h2 className="mb-1 font-heading text-xl font-semibold text-primary">New supplier offer</h2>
          <p className="mb-6 text-sm text-slate-500">
            This will be sent to an administrator for review before it can become an active pool.
          </p>

          <form className="space-y-4" onSubmit={handleSubmit} noValidate>
            <OfferFields
              value={form}
              onChange={setForm}
              errors={errors}
              images={
                <FieldWrapper
                  label="Product images"
                  htmlFor="offer-images"
                  hint={`Optional, up to ${MAX_OFFER_IMAGES}. The cover is shown on the pool's card; retailers see them all on the pool's page.`}
                >
                  <ImageUploader
                    id="offer-images"
                    purpose="offer"
                    max={MAX_OFFER_IMAGES}
                    value={images}
                    onChange={setImages}
                    onUploadingChange={setUploading}
                    disabled={!user?.isVerified || submit.isBusy}
                  />
                </FieldWrapper>
              }
            />

            <ErrorText>{submit.error}</ErrorText>
            {uploading && <p className="text-sm text-slate-500">Waiting for images to finish uploading…</p>}
            {!user?.isVerified && <EmailVerificationRequired action="submit an offer" />}

            <div className="flex justify-end gap-3 pt-2">
              <Button type="button" variant="outline" onClick={() => navigate("/supplier/offers")} disabled={submit.isBusy}>
                Cancel
              </Button>
              <Button type="submit" isLoading={submit.isBusy} disabled={!user?.isVerified || uploading}>
                Submit offer
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
