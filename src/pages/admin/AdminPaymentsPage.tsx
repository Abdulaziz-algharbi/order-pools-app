import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLinkedItem } from "@/hooks/useLinkedItem";
import { LinkedItemNotice } from "@/components/domain/LinkedItemNotice";
import { confirmRefund, getUserById, retryRefund } from "@/services/api";
import { loadState } from "@/hooks/loadState";
import { queries } from "@/services/queries";
import { PageHeader } from "@/components/layout/PageHeader";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Button } from "@/components/ui/Button";
import { ErrorState } from "@/components/ui/ErrorState";
import { formatDate } from "@/lib/utils";
import { apiErrorMessage } from "@/lib/http";
import { formatOmrAmount } from "@/lib/pool-pricing";
import type { Payment } from "@/types/domain";

// Every payment platform-wide (listPayments == listMyPayments, but ADMIN
// sees everyone's server-side — see payments.controller.ts). This page
// exists mainly for the two refund follow-up actions below; Thawani's
// refund-status response schema isn't confirmed from documentation, so
// confirming one completed is a deliberate manual admin action rather
// than an automatic poll (see thawani.gateway.ts).
export function AdminPaymentsPage() {
  const paymentsQuery = useQuery(queries.payments());
  const payments = paymentsQuery.data;
  const poolsQuery = useQuery(queries.pools());
  const pools = poolsQuery.data;
  const { isLoading, isSettled, error, retry } = loadState(paymentsQuery, poolsQuery);
  const [userNames, setUserNames] = useState<Map<string, string>>(new Map());
  const [actionId, setActionId] = useState<string | null>(null);
  // Why the last retry/confirm was refused (the payment provider's own
  // message, or another admin having got there first).
  const [actionError, setActionError] = useState<string | null>(null);
  // A PAYMENT_REFUND_FAILED or PAYMENTS_STUCK notification links here with
  // ?payment=<id>: the refund to retry, or a payment to look into.
  const linked = useLinkedItem(
    "payment",
    !isSettled || error ? null : (payments ?? []).filter((p) => p.status === "REFUND_FAILED" || p.attentionAt).map((p) => p._id),
  );

  useEffect(() => {
    if (!payments || payments.length === 0) return;
    const uniqueIds = [...new Set(payments.map((p) => p.user_ref))];
    Promise.all(uniqueIds.map((id) => getUserById(id).catch(() => null))).then((users) => {
      setUserNames(
        new Map(users.filter((u): u is NonNullable<typeof u> => !!u).map((u) => [u._id, u.companyName])),
      );
    });
  }, [payments]);

  const poolName = (poolId: string) => (pools ?? []).find((p) => p._id === poolId)?.productName ?? poolId;

  const runAction = async (payment: Payment, action: (id: string) => Promise<Payment>, failed: string) => {
    setActionId(payment._id);
    setActionError(null);
    try {
      await action(payment._id);
    } catch (e) {
      const retailer = userNames.get(payment.user_ref) ?? "this retailer";
      setActionError(`${failed} for ${retailer}: ${apiErrorMessage(e, "please try again.")}`);
    } finally {
      setActionId(null);
      // Even a refused one: its status may have changed under us.
      void paymentsQuery.refetch();
    }
  };

  const handleRetry = (payment: Payment) => runAction(payment, retryRefund, "Couldn't retry the refund");
  const handleConfirm = (payment: Payment) => runAction(payment, confirmRefund, "Couldn't confirm the refund");

  const columns: Column<Payment>[] = [
    {
      key: "retailer",
      header: "Retailer",
      render: (p) => userNames.get(p.user_ref) ?? "…",
    },
    { key: "pool", header: "Pool", render: (p) => poolName(p.pool_ref), hideOnMobileCard: true },
    { key: "amount", header: "Amount", render: (p) => formatOmrAmount(p.amount) },
    { key: "status", header: "Status", render: (p) => (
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
        if (p.status === "REFUND_FAILED") {
          return (
            <Button size="sm" variant="outline" onClick={() => handleRetry(p)} isLoading={actionId === p._id}>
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
            <Button size="sm" onClick={() => handleConfirm(p)} isLoading={actionId === p._id}>
              Confirm refunded
            </Button>
          );
        }
        return null;
      },
    },
  ];

  return (
    <div>
      <PageHeader
        title="Payments"
        description="Every retailer payment platform-wide, and refund follow-up for the ones that need it."
      />

      {linked.notFound && (
        <LinkedItemNotice>
          This payment doesn't need you any more — another admin may have handled it, or it completed. Its current
          status is in the list below.
          {payments?.some((p) => p.attentionAt) && " Others marked as waiting too long are listed there too."}
        </LinkedItemNotice>
      )}

      {actionError && (
        <p role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {actionError}
        </p>
      )}

      {error ? (
        <ErrorState error={error} onRetry={retry} />
      ) : (
        <DataTable
          columns={columns}
          data={payments ?? []}
          rowKey={(p) => p._id}
          isLoading={isLoading}
          emptyTitle="No payments yet"
          renderMobileTitle={(p) => userNames.get(p.user_ref) ?? poolName(p.pool_ref)}
          isRowLinked={(p) => linked.isLinked(p._id)}
        />
      )}
    </div>
  );
}
