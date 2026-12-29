import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { LinkedItemNotice } from "@/components/domain/LinkedItemNotice";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { ErrorState } from "@/components/ui/ErrorState";
import { ErrorText } from "@/components/ui/ErrorText";
import { FieldWrapper, Textarea } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";
import { loadState } from "@/hooks/loadState";
import { useAction } from "@/hooks/useAction";
import { LINKED_ITEM_CLASS, linkedItemAttrs, useLinkedItem } from "@/hooks/useLinkedItem";
import { cn, formatDate } from "@/lib/utils";
import { decideSupplierRequest } from "@/services/api";
import { queries } from "@/services/queries";
import type { SupplierRequest } from "@/types/domain";

/** Retailers asking to become a supplier too. Not shown when there are none. */
export function SupplierRequestsSection() {
  const requestsQuery = useQuery(queries.supplierRequests({ status: "PENDING" }));
  const requests = requestsQuery.data ?? [];
  const { isSettled, error, retry } = loadState(requestsQuery);
  // A notification's ?request=: the supplier request to approve or reject.
  const linked = useLinkedItem("request", isSettled ? requests.map((r) => r._id) : null);

  const [rejecting, setRejecting] = useState<SupplierRequest | null>(null);
  const approve = useAction((id: string) => decideSupplierRequest(id, { status: "APPROVED" }), {
    failed: "Could not approve the request.",
  });

  return (
    <>
      {linked.notFound && (
        <LinkedItemNotice>
          This supplier request has already been reviewed — another admin may have approved or rejected it.
        </LinkedItemNotice>
      )}
      {error && <ErrorState title="Couldn't load the supplier requests" error={error} onRetry={retry} />}

      {/* Outside the list: a request another admin decided first is gone from it. */}
      <ErrorText>{approve.error}</ErrorText>
      {requests.length > 0 && (
        <section>
          <PageHeader title="Pending supplier requests" description="Retailers who have requested to also become a supplier." />
          <div className="space-y-3">
            {requests.map((req) => (
              <Card
                key={req._id}
                {...linkedItemAttrs(linked.isLinked(req._id))}
                className={cn(linked.isLinked(req._id) && LINKED_ITEM_CLASS)}
              >
                <CardContent className="flex flex-wrap items-start justify-between gap-4">
                  <div className="min-w-0">
                    <p className="font-medium text-primary">{req.companyName ?? "Removed account"}</p>
                    <p className="mt-1 text-sm text-slate-600">{req.description}</p>
                    <dl className="mt-2 flex flex-wrap gap-x-6 gap-y-1 text-xs">
                      <div>
                        <dt className="inline text-slate-400">CR: </dt>
                        <dd className="inline font-medium text-primary">{req.commercialRegistration}</dd>
                      </div>
                      <div>
                        <dt className="inline text-slate-400">VAT: </dt>
                        <dd className="inline font-medium text-primary">{req.vatNumber ?? "Not provided"}</dd>
                      </div>
                    </dl>
                    <p className="mt-1 text-xs text-slate-400">Submitted {formatDate(req.createdAt)}</p>
                  </div>
                  <div className="flex shrink-0 gap-2">
                    <Button size="sm" variant="outline" onClick={() => {
                        approve.reset();
                        setRejecting(req);
                      }} disabled={approve.isBusy}>
                      Reject
                    </Button>
                    <Button
                      size="sm"
                      onClick={() => approve.run(req._id)}
                      isLoading={approve.busyWith === req._id}
                      disabled={approve.isBusy}
                    >
                      Approve
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>
      )}

      {rejecting && <RejectDialog request={rejecting} onClose={() => setRejecting(null)} />}
    </>
  );
}

function RejectDialog({ request, onClose }: { request: SupplierRequest; onClose: () => void }) {
  const [note, setNote] = useState("");
  // The note is optional but is shown to the retailer on their profile and
  // in their rejection notification, so they know what to fix before
  // requesting again.
  const reject = useAction(
    (adminComment: string) =>
      decideSupplierRequest(request._id, { status: "REJECTED", ...(adminComment && { adminComment }) }),
    { failed: "Could not reject the request.", onDone: onClose },
  );

  return (
    <Modal
      open
      onClose={() => !reject.isBusy && onClose()}
      title="Reject supplier request?"
      description={`${request.companyName ?? "The retailer"} will be notified and can request again later.`}
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={reject.isBusy}>
            Cancel
          </Button>
          <Button variant="danger" onClick={() => reject.run(note.trim())} isLoading={reject.isBusy}>
            Reject request
          </Button>
        </>
      }
    >
      <FieldWrapper
        label="Note to the retailer"
        htmlFor="reject-note"
        hint="Optional — shown to the retailer so they know what to change."
        error={reject.error ?? undefined}
      >
        <Textarea
          id="reject-note"
          rows={3}
          maxLength={2000}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="e.g. Please add your commercial registration number to your profile first."
          hasError={!!reject.error}
        />
      </FieldWrapper>
    </Modal>
  );
}
