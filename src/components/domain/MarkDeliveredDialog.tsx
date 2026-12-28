import { ConfirmDialog } from "@/components/ui/ConfirmDialog";

interface MarkDeliveredDialogProps {
  /** The pool's product; null while the dialog is closed. */
  productName: string | null;
  onClose: () => void;
  action: { isBusy: boolean; error: string | null };
  onConfirm: () => void;
}

/** The backend completes the pool and creates the supplier's payout with it, for good. */
export function MarkDeliveredDialog({ productName, onClose, action, onConfirm }: MarkDeliveredDialogProps) {
  return (
    <ConfirmDialog
      open={productName !== null}
      onClose={onClose}
      title="Mark as delivered?"
      description={`"${productName ?? ""}" is completed for good, and the payout owed to its supplier is created. This can't be undone.`}
      confirmLabel="Mark delivered"
      action={action}
      onConfirm={onConfirm}
    />
  );
}
