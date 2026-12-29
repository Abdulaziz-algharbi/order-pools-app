import { useState } from "react";
import { ImageGallery } from "@/components/domain/ImageGallery";
import { Button } from "@/components/ui/Button";
import { ErrorText } from "@/components/ui/ErrorText";
import { FieldWrapper, Textarea } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";
import { useAction } from "@/hooks/useAction";
import { reviewOffer } from "@/services/api";
import type { ProductOffer } from "@/types/domain";

const COPY = {
  NEGOTIATION: {
    title: "Request negotiation",
    description: "Explain what needs to change before this offer can be accepted.",
    confirmLabel: "Send for negotiation",
  },
  REJECTED: {
    title: "Reject this offer?",
    description: "Explain why this offer is being rejected.",
    confirmLabel: "Reject offer",
  },
};

interface ReviewOfferDialogProps {
  offer: ProductOffer;
  decision: keyof typeof COPY;
  onClose: () => void;
}

/** Sending an offer back or refusing it, always with a note for the supplier. */
export function ReviewOfferDialog({ offer, decision, onClose }: ReviewOfferDialogProps) {
  const [note, setNote] = useState("");
  const review = useAction((adminComment: string) => reviewOffer(offer._id, { status: decision, adminComment }), {
    failed: "Could not process this decision.",
    onDone: onClose,
  });
  const copy = COPY[decision];

  return (
    <Modal
      open
      onClose={() => !review.isBusy && onClose()}
      title={copy.title}
      description={copy.description}
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={review.isBusy}>
            Cancel
          </Button>
          <Button
            variant={decision === "REJECTED" ? "danger" : "primary"}
            onClick={() => (note.trim() ? review.run(note.trim()) : review.refuse("A note is required."))}
            isLoading={review.isBusy}
          >
            {copy.confirmLabel}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {offer.images.length > 0 && <ImageGallery images={offer.images} name={offer.name} />}
        <FieldWrapper label="Note to supplier" htmlFor="admin-note" required>
          <Textarea id="admin-note" rows={4} value={note} onChange={(e) => setNote(e.target.value)} />
        </FieldWrapper>
        <ErrorText>{review.error}</ErrorText>
      </div>
    </Modal>
  );
}
