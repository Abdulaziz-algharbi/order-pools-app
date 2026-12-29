import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/Button";
import { ErrorText } from "@/components/ui/ErrorText";
import { FieldWrapper, Input, Select, Textarea } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";
import { loadState } from "@/hooks/loadState";
import { useAction } from "@/hooks/useAction";
import { apiErrorMessage } from "@/lib/http";
import { createComplaint } from "@/services/api";
import { queries } from "@/services/queries";

/** Mounted while it's open, so each one starts empty. */
export function NewComplaintDialog({ onClose, onSent }: { onClose: () => void; onSent: () => void }) {
  const poolsQuery = useQuery(queries.pools({ joined: true }));
  const pools = loadState(poolsQuery);
  const [poolId, setPoolId] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const submit = useAction(createComplaint, { failed: "Could not submit complaint.", onDone: onSent });

  const handleSubmit = () => {
    if (!title.trim() || !description.trim() || !poolId) {
      submit.refuse("Related pool, title, and description are required.");
      return;
    }
    submit.run({ pool_ref: poolId, title: title.trim(), description: description.trim() });
  };

  return (
    <Modal
      open
      onClose={() => !submit.isBusy && onClose()}
      title="New complaint"
      description="Tell us what happened — an administrator will review it."
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={submit.isBusy}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} isLoading={submit.isBusy}>
            Submit
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <FieldWrapper
          label="Related pool"
          htmlFor="pool"
          error={pools.error ? apiErrorMessage(pools.error, "Couldn't load your pools.") : undefined}
          required
        >
          <Select id="pool" value={poolId} onChange={(e) => setPoolId(e.target.value)}>
            <option value="">{pools.isLoading ? "Loading your pools…" : "Select a pool"}</option>
            {poolsQuery.data?.map((p) => (
              <option key={p._id} value={p._id}>
                {p.productName}
              </option>
            ))}
          </Select>
        </FieldWrapper>
        <FieldWrapper label="Title" htmlFor="title" required>
          <Input id="title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Brief summary" />
        </FieldWrapper>
        <FieldWrapper label="Description" htmlFor="description" required>
          <Textarea
            id="description"
            rows={4}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe the issue in detail"
          />
        </FieldWrapper>
        <ErrorText>{submit.error}</ErrorText>
      </div>
    </Modal>
  );
}
