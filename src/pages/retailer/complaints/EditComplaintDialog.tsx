import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { ErrorText } from "@/components/ui/ErrorText";
import { FieldWrapper, Input, Select, Textarea } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";
import { useAction } from "@/hooks/useAction";
import { updateOwnComplaint } from "@/services/api";
import type { Complaint, ComplaintPriority } from "@/types/domain";

/**
 * What its owner may change (title, description, priority): the status and
 * the response are the admin's. Mounted while it's open, so each edit
 * starts from the complaint as it is then.
 */
export function EditComplaintDialog({ complaint, onClose }: { complaint: Complaint; onClose: () => void }) {
  const [title, setTitle] = useState(complaint.title);
  const [description, setDescription] = useState(complaint.description);
  const [priority, setPriority] = useState<ComplaintPriority>(complaint.priority);
  const save = useAction(
    (input: { title: string; description: string; priority: ComplaintPriority }) =>
      updateOwnComplaint(complaint._id, input),
    { failed: "Could not update complaint.", onDone: onClose },
  );

  const handleSave = () => {
    if (!title.trim() || !description.trim()) {
      save.refuse("Title and description are required.");
      return;
    }
    save.run({ title: title.trim(), description: description.trim(), priority });
  };

  return (
    <Modal
      open
      onClose={() => !save.isBusy && onClose()}
      title="Edit complaint"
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
        <FieldWrapper label="Title" htmlFor="edit-title" required>
          <Input id="edit-title" value={title} onChange={(e) => setTitle(e.target.value)} />
        </FieldWrapper>
        <FieldWrapper label="Priority" htmlFor="edit-priority">
          <Select id="edit-priority" value={priority} onChange={(e) => setPriority(e.target.value as ComplaintPriority)}>
            <option value="LOW">Low</option>
            <option value="MEDIUM">Medium</option>
            <option value="HIGH">High</option>
          </Select>
        </FieldWrapper>
        <FieldWrapper label="Description" htmlFor="edit-description" required>
          <Textarea
            id="edit-description"
            rows={4}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </FieldWrapper>
        <ErrorText>{save.error}</ErrorText>
      </div>
    </Modal>
  );
}
