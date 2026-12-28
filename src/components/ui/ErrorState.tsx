import { Button } from "@/components/ui/Button";
import { apiErrorMessage } from "@/lib/http";

interface ErrorStateProps {
  /** What the failed request threw: its message is shown. */
  error: unknown;
  title?: string;
  onRetry: () => void;
}

export function ErrorState({ error, title = "Couldn't load this", onRetry }: ErrorStateProps) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center justify-center gap-3 rounded-xl border border-red-100 bg-red-50/50 px-6 py-16 text-center"
    >
      <div className="space-y-1">
        <p className="font-heading text-base font-semibold text-red-700">{title}</p>
        <p className="mx-auto max-w-sm text-sm text-red-600/80">
          {apiErrorMessage(error, "Please try again in a moment.")}
        </p>
      </div>
      <Button variant="outline" size="sm" onClick={onRetry}>
        Try again
      </Button>
    </div>
  );
}
