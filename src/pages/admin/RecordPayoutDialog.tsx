import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { FieldWrapper, Input, Select } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";
import { useAction } from "@/hooks/useAction";
import { formatOmrAmount } from "@/lib/pool-pricing";
import { recordPayout, type RecordPayoutInput } from "@/services/api";
import type { SupplierPayout, SupplierPayoutStatus } from "@/types/domain";

const STATUS_LABEL: Record<SupplierPayoutStatus, string> = {
  PENDING: "Pending",
  PROCESSING: "Processing",
  COMPLETED: "Completed (paid)",
  FAILED: "Failed",
};

// What a payout may be moved to: the backend's PAYOUT_TRANSITIONS
// (supplier.payout.transitions.ts). A paid one is final.
const NEXT_STATUSES: Record<SupplierPayoutStatus, SupplierPayoutStatus[]> = {
  PENDING: ["PROCESSING", "COMPLETED", "FAILED"],
  PROCESSING: ["COMPLETED", "FAILED"],
  FAILED: ["PROCESSING", "COMPLETED"],
  COMPLETED: [],
};

/** Mounted while it's open, so it starts from the payout as it is then. */
export function RecordPayoutDialog({ payout, onClose }: { payout: SupplierPayout; onClose: () => void }) {
  const [status, setStatus] = useState<SupplierPayoutStatus>(
    payout.status === "PENDING" ? "PROCESSING" : payout.status,
  );
  const [reference, setReference] = useState(payout.transactionReference ?? "");
  const save = useAction((input: RecordPayoutInput) => recordPayout(payout._id, input), {
    failed: "Could not update payout.",
    onDone: onClose,
  });

  const handleSave = () => {
    const transactionReference = reference.trim();
    if (status === "COMPLETED" && !transactionReference) {
      save.refuse("A transaction reference is required to mark this paid.");
      return;
    }
    save.run({
      // Unchanged: only the reference is being corrected.
      ...(status !== payout.status ? { status } : {}),
      ...(transactionReference ? { transactionReference } : {}),
    });
  };

  return (
    <Modal
      open
      onClose={() => !save.isBusy && onClose()}
      title="Record payout"
      description={`${payout.productName ?? "This pool"} — ${formatOmrAmount(payout.amount)} owed.`}
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={save.isBusy}>
            Cancel
          </Button>
          <Button onClick={handleSave} isLoading={save.isBusy}>
            Save
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <FieldWrapper label="Status" htmlFor="payout-status">
          <Select id="payout-status" value={status} onChange={(e) => setStatus(e.target.value as SupplierPayoutStatus)}>
            {[payout.status, ...NEXT_STATUSES[payout.status]].map((s) => (
              <option key={s} value={s}>
                {STATUS_LABEL[s]}
              </option>
            ))}
          </Select>
        </FieldWrapper>
        <FieldWrapper
          label="Transaction reference"
          htmlFor="payout-reference"
          hint="Your bank transfer reference — required to mark this Completed."
          error={save.error ?? undefined}
        >
          <Input
            id="payout-reference"
            value={reference}
            onChange={(e) => setReference(e.target.value)}
            hasError={!!save.error}
          />
        </FieldWrapper>
      </div>
    </Modal>
  );
}
