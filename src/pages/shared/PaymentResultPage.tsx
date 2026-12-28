import { useEffect, useState } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { cancelPayment, confirmPayment } from "@/services/api";
import { Card, CardContent } from "@/components/ui/Card";
import { LinkButton } from "@/components/ui/LinkButton";
import { PageSpinner } from "@/components/ui/Spinner";
import { CheckIcon, AlertIcon } from "@/components/ui/icons";
import { formatOmrAmount } from "@/lib/pool-pricing";
import { ApiError, apiErrorMessage } from "@/lib/http";
import type { Payment } from "@/types/domain";

interface Outcome {
  tone: "good" | "waiting" | "bad";
  title: string;
  text: string;
}

const TONES: Record<Outcome["tone"], string> = {
  good: "bg-emerald-50 text-emerald-600",
  waiting: "bg-amber-50 text-amber-600",
  bad: "bg-red-50 text-red-600",
};

function couldNotCheck(reason: string): Outcome {
  return {
    tone: "bad",
    title: "We couldn't check this payment",
    text: `${reason.replace(/\.?$/, ".")} Its status is in My Joins; a payment you made is confirmed there automatically.`,
  };
}

const REFUND_WHY: Record<NonNullable<Payment["refundReason"]>, string> = {
  // Checkout left open too long, or cancelled and then paid all the same.
  PAID_LATE: "Your payment arrived after your reservation in this pool had expired, so you weren't added.",
  WITHDRAWN: "You left this pool.",
  POOL_CANCELLED: "This pool was cancelled.",
  POOL_EXPIRED: "This pool closed before reaching its target.",
};

// A payment that was already settled can't be cancelled (409): this page
// was reloaded, or the reservation ran out first. Then show how it stands.
function cancelOrRead(paymentId: string): Promise<Payment> {
  return cancelPayment(paymentId).catch((e: unknown) => {
    if (e instanceof ApiError && e.status === 409) return confirmPayment(paymentId);
    throw e;
  });
}

function outcomeOf(payment: Payment | null): Outcome {
  switch (payment?.status) {
    case "COMPLETED":
      return {
        tone: "good",
        title: "Payment successful",
        text: `Your contribution of ${formatOmrAmount(payment.amount)} has been confirmed.`,
      };
    case "PENDING":
      return {
        tone: "waiting",
        title: "Payment pending",
        text: "We're still waiting for confirmation from the payment provider. This can take a moment — check My Joins shortly.",
      };
    case "REFUND_PENDING":
    case "REFUND_FAILED":
      return {
        tone: "waiting",
        title: "Payment being refunded",
        text: `${REFUND_WHY[payment.refundReason ?? "PAID_LATE"]} Your payment of ${formatOmrAmount(payment.amount)} is being refunded.`,
      };
    case "REFUNDED":
      return {
        tone: "good",
        title: "Payment refunded",
        text: `Your payment of ${formatOmrAmount(payment.amount)} was refunded. Your bank can take a few days to show it.`,
      };
    default:
      return {
        tone: "bad",
        title: "Payment not completed",
        text: "This payment was cancelled or could not be completed. No charge was made.",
      };
  }
}

/**
 * Thawani redirects the browser here after checkout — the URL and outcome
 * query param are dictated by the backend's successUrl/cancelUrl
 * (see PoolParticipantController.create). This reconciles the payment
 * against Thawani's own record rather than trusting the query string.
 */
export function PaymentResultPage() {
  const { paymentId } = useParams<{ paymentId: string }>();
  const [searchParams] = useSearchParams();
  const outcome = searchParams.get("outcome");

  const [payment, setPayment] = useState<Payment | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (!paymentId) return;
    const reconcile = outcome === "cancelled" ? cancelOrRead(paymentId) : confirmPayment(paymentId);
    reconcile
      .then(setPayment)
      .catch((e) => setError(apiErrorMessage(e, "Could not check this payment's status.")))
      .finally(() => setIsLoading(false));
  }, [paymentId, outcome]);

  if (isLoading) return <PageSpinner label="Confirming your payment…" />;

  const { tone, title, text } = error ? couldNotCheck(error) : outcomeOf(payment);

  return (
    <div className="flex min-h-dvh items-center justify-center bg-neutral px-4 py-12">
      <Card className="w-full max-w-md">
        <CardContent className="space-y-4 text-center">
          <div className={`mx-auto flex h-12 w-12 items-center justify-center rounded-full ${TONES[tone]}`}>
            {tone === "good" ? <CheckIcon className="h-6 w-6" /> : <AlertIcon className="h-6 w-6" />}
          </div>
          <h1 className="font-heading text-xl font-semibold text-primary">{title}</h1>
          <p className="text-sm text-slate-500">{text}</p>
          <LinkButton to="/retailer/joins" className="w-full">
            Go to My Joins
          </LinkButton>
        </CardContent>
      </Card>
    </div>
  );
}
