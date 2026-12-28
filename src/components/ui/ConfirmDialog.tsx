import { Button } from "@/components/ui/Button";
import { ErrorText } from "@/components/ui/ErrorText";
import { Modal } from "@/components/ui/Modal";

interface ConfirmDialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  confirmLabel: string;
  cancelLabel?: string;
  /** For what can't be undone. */
  danger?: boolean;
  /** The useAction() it confirms. */
  action: { isBusy: boolean; error: string | null };
  onConfirm: () => void;
}

/** "Are you sure?" It stays open while the action runs, and if it fails, to say why. */
export function ConfirmDialog({
  open,
  onClose,
  title,
  description,
  confirmLabel,
  cancelLabel = "Cancel",
  danger,
  action,
  onConfirm,
}: ConfirmDialogProps) {
  return (
    <Modal
      open={open}
      onClose={() => !action.isBusy && onClose()}
      title={title}
      description={description}
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={action.isBusy}>
            {cancelLabel}
          </Button>
          <Button variant={danger ? "danger" : "primary"} onClick={onConfirm} isLoading={action.isBusy}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      <ErrorText>{action.error}</ErrorText>
    </Modal>
  );
}
