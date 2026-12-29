import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { apiErrorMessage } from "@/lib/http";

/**
 * Something the user does that changes data on the server. Whatever the
 * outcome, everything on screen is read again (lib/query-client.ts), and
 * `error` says why it didn't work: always show it.
 *
 * `onDone` runs once it worked. `refuse` shows a message without calling
 * the server, for a form that isn't filled in.
 */
export function useAction<Input = void, Result = unknown>(
  action: (input: Input) => Promise<Result>,
  { failed, onDone }: { failed: string; onDone?: (result: Result) => void },
) {
  const mutation = useMutation({
    mutationFn: (input: Input) => action(input),
    onSuccess: (result) => onDone?.(result),
  });
  const [refusal, setRefusal] = useState<string | null>(null);

  return {
    run: (input: Input) => {
      setRefusal(null);
      mutation.mutate(input);
    },
    refuse: setRefusal,
    /** Forgets the last error, e.g. when its dialog opens again. */
    reset: () => {
      setRefusal(null);
      mutation.reset();
    },
    isBusy: mutation.isPending,
    /** What it's running for, to show the spinner on the right row. */
    busyWith: mutation.isPending ? mutation.variables : undefined,
    /** The error itself, for a form that shows parts of it on its fields. */
    cause: mutation.error,
    error: refusal ?? (mutation.error ? apiErrorMessage(mutation.error, failed) : null),
  };
}
