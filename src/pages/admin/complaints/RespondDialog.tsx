import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { FieldWrapper, Select, Textarea } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";
import { useAction } from "@/hooks/useAction";
import { respondToComplaint } from "@/services/api";
import type { Complaint, ComplaintStatus } from "@/types/domain";

/** Mounted while it's open, so it starts from the complaint as it is then. */
export function RespondDialog({ complaint, onClose }: { complaint: Complaint; onClose: () => void }) {
  const [resolution, setResolution] = useState(complaint.resolution ?? "");
  const [status, setStatus] = useState<ComplaintStatus>(
    complaint.status === "OPEN" ? "UNDER REVIEW" : complaint.status,
  );
  const respond = useAction(
    (input: { resolution: string; status: ComplaintStatus }) => respondToComplaint(complaint._id, input),
    { failed: "Could not send the response.", onDone: onClose },
  );

  const handleRespond = () => {
    if (resolution.trim()) respond.run({ resolution: resolution.trim(), status });
    else respond.refuse("A response is required.");
  };

  return (
    <Modal
      open
      onClose={() => !respond.isBusy && onClose()}
      title="Respond to complaint"
      description={complaint.title}
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={respond.isBusy}>
            Cancel
          </Button>
          <Button onClick={handleRespond} isLoading={respond.isBusy}>
            Send response
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <FieldWrapper label="Resolution status" htmlFor="status" required>
          <Select id="status" value={status} onChange={(e) => setStatus(e.target.value as ComplaintStatus)}>
            <option value="UNDER REVIEW">Under review</option>
            <option value="RESOLVED">Resolved</option>
          </Select>
        </FieldWrapper>
        <FieldWrapper label="Response" htmlFor="resolution" error={respond.error ?? undefined} required>
          <Textarea
            id="resolution"
            rows={4}
            value={resolution}
            onChange={(e) => setResolution(e.target.value)}
            hasError={!!respond.error}
          />
        </FieldWrapper>
      </div>
    </Modal>
  );
}
