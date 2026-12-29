import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { ErrorText } from "@/components/ui/ErrorText";
import { Modal } from "@/components/ui/Modal";
import { useAction } from "@/hooks/useAction";
import { cancelPool, expirePool, type ClosedPool } from "@/services/api";
import type { Pool } from "@/types/domain";

// Both close a pool and refund every retailer who paid (the backend's
// cancelAndRefund): expiring one that missed its end date, or an admin
// cancelling one still open or full but not yet in delivery.
export type CloseAction = "expire" | "cancel";

const CLOSE_TEXT: Record<CloseAction, { button: string; title: string; done: string }> = {
  expire: { button: "Expire pool", title: "Expire this pool?", done: "Pool expired" },
  cancel: { button: "Cancel pool", title: "Cancel this pool?", done: "Pool cancelled" },
};

function closeDescription(action: CloseAction, pool: Pool): string {
  const why =
    action === "expire"
      ? "This pool never reached its target before its end date."
      : "It closes for good: it can't be reopened, and the supplier is told.";
  const paid =
    pool.participantCount > 0
      ? `${pool.participantCount} retailer(s) have paid; each gets a full refund.`
      : "No retailer has paid yet, so there's nothing to refund.";
  return `${why} ${paid} Checkouts still in progress are cancelled.`;
}

function resultText({ refundsRequested, refundsWaiting, refundsFailed }: ClosedPool): string {
  const waiting =
    refundsWaiting > 0
      ? `, ${refundsWaiting} not answered by the payment provider yet (requested again automatically)`
      : "";
  const failed = refundsFailed > 0 ? `, ${refundsFailed} failed and need a retry from Payments` : "";
  return `Cancelled. ${refundsRequested} refund(s) requested${waiting}${failed}.`;
}

interface ClosePoolDialogProps {
  action: CloseAction;
  pool: Pool;
  onClose: () => void;
}

/** Asks first, then says what became of the refunds. */
export function ClosePoolDialog({ action, pool, onClose }: ClosePoolDialogProps) {
  const [result, setResult] = useState<ClosedPool | null>(null);
  const close = useAction(action === "expire" ? expirePool : cancelPool, {
    failed: "Something went wrong. Please try again.",
    onDone: setResult,
  });
  const text = CLOSE_TEXT[action];

  return (
    <Modal
      open
      onClose={() => !close.isBusy && onClose()}
      title={result ? text.done : text.title}
      description={result ? resultText(result) : closeDescription(action, pool)}
      footer={
        result ? (
          <Button onClick={onClose}>Done</Button>
        ) : (
          <>
            <Button variant="outline" onClick={onClose} disabled={close.isBusy}>
              Keep it open
            </Button>
            <Button variant="danger" onClick={() => close.run(pool._id)} isLoading={close.isBusy}>
              {text.button}
            </Button>
          </>
        )
      }
    >
      <ErrorText>{close.error}</ErrorText>
    </Modal>
  );
}
