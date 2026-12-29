import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLinkedItem } from "@/hooks/useLinkedItem";
import { LinkedItemNotice } from "@/components/domain/LinkedItemNotice";
import { confirmRefund, retryRefund } from "@/services/api";
import { loadState } from "@/hooks/loadState";
import { useAction } from "@/hooks/useAction";
import { usePagedList } from "@/hooks/usePagedList";
import { queries } from "@/services/queries";
import { PageHeader } from "@/components/layout/PageHeader";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Button } from "@/components/ui/Button";
import { ErrorState } from "@/components/ui/ErrorState";
import { Pagination } from "@/components/ui/Pagination";
import { formatDate } from "@/lib/utils";
import { formatOmrAmount } from "@/lib/pool-pricing";
import type { Payment } from "@/types/domain";

const PAGE_SIZE = 20;

/**
 * Every payment, a page at a time, under the ones an admin should look
 * into: those are always listed in full, however old. A refund is checked
 * with the provider by the backend; confirming one by hand is for when an
 * admin saw it completed on the provider's own dashboard.
 */
export function AdminPaymentsPage() {
  const attentionQuery = useQuery(queries.paymentsNeedingAttention());
  const needsYou = attentionQuery.data ?? [];
  const attention = loadState(attentionQuery);
  const all = usePagedList((n) => queries.paymentsPage(n, PAGE_SIZE), { sectionId: "all-payments" });

  // A PAYMENT_REFUND_FAILED or PAYMENTS_STUCK notification links here with
  // ?payment=<id>: the refund to retry, or a payment to look into.
  const linked = useLinkedItem("payment", attention.isSettled ? needsYou.map((p) => p._id) : null);

  // What was tried last, so a refusal can say what and for whom.
  const [attempt, setAttempt] = useState("");
  const act = useAction(
    (input: { id: string; send: (id: string) => Promise<Payment> }) => input.send(input.id),
    { failed: "please try again." },
  );
  const run = (payment: Payment, send: (id: string) => Promise<Payment>, failed: string) => {
    setAttempt(`${failed} for ${payment.companyName ?? "this retailer"}`);
    act.run({ id: payment._id, send });
  };

  const columns: Column<Payment>[] = [
    { key: "retailer", header: "Retailer", render: (p) => p.companyName ?? "Removed account" },
    { key: "pool", header: "Pool", render: (p) => p.productName ?? "Removed pool", hideOnMobileCard: true },
    { key: "amount", header: "Amount", render: (p) => formatOmrAmount(p.amount) },
    {
      key: "status",
      header: "Status",
      render: (p) => (
        <>
          <StatusBadge status={p.status} />
          {p.attentionAt && <p className="mt-1 text-xs text-amber-700">Waiting too long: check the provider's dashboard</p>}
        </>
      ),
    },
    { key: "since", header: "Since", render: (p) => formatDate(p.waitingSince) },
    {
      key: "actions",
      header: "",
      render: (p) => {
        const busy = { isLoading: act.busyWith?.id === p._id, disabled: act.isBusy };
        if (p.status === "REFUND_FAILED") {
          return (
            <Button size="sm" variant="outline" onClick={() => run(p, retryRefund, "Couldn't retry the refund")} {...busy}>
              Retry refund
            </Button>
          );
        }
        // The provider hasn't confirmed having this refund: there's nothing
        // to confirm yet, and the backend asks for it again by itself.
        if (p.status === "REFUND_PENDING" && !p.thawaniPaymentId) {
          return <span className="text-sm text-slate-500">Will be requested again automatically</span>;
        }
        if (p.status === "REFUND_PENDING") {
          return (
            <Button size="sm" onClick={() => run(p, confirmRefund, "Couldn't confirm the refund")} {...busy}>
              Confirm refunded
            </Button>
          );
        }
        return null;
      },
    },
  ];

  const table = {
    columns,
    rowKey: (p: Payment) => p._id,
    renderMobileTitle: (p: Payment) => p.companyName ?? p.productName,
    isRowLinked: (p: Payment) => linked.isLinked(p._id),
  };

  return (
    <div className="space-y-8">
      <div>
        <PageHeader
          title="Payments"
          description="Every retailer payment platform-wide, and refund follow-up for the ones that need it."
        />

        {linked.notFound && (
          <LinkedItemNotice>
            This payment doesn't need you any more — another admin may have handled it, or it completed.
            {needsYou.length > 0 && " Others that do are listed below."}
          </LinkedItemNotice>
        )}

        {act.error && (
          <p role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {attempt}: {act.error}
          </p>
        )}

        {attention.error && (
          <ErrorState title="Couldn't check which payments need you" error={attention.error} onRetry={attention.retry} />
        )}
        {needsYou.length > 0 && (
          <section aria-label="Needs you">
            <h2 className="mb-3 font-heading text-lg font-semibold text-primary">Needs you</h2>
            <DataTable {...table} data={needsYou} />
          </section>
        )}
      </div>

      <section id="all-payments" aria-label="All payments">
        <h2 className="mb-3 font-heading text-lg font-semibold text-primary">All payments</h2>
        {all.error ? (
          <ErrorState error={all.error} onRetry={all.retry} />
        ) : (
          <>
            <DataTable {...table} data={all.items} isLoading={all.isLoading} emptyTitle="No payments yet" />
            <Pagination page={all.page} pageCount={all.pageCount} onPageChange={all.goToPage} />
          </>
        )}
      </section>
    </div>
  );
}
