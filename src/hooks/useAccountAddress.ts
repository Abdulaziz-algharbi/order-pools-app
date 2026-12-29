import { useRef } from "react";
import { ApiError } from "@/lib/http";
import { createUnlinkedAddress, type CreateAddressInput } from "@/services/api";

/**
 * An account needs an address when it's made, so its address is saved
 * first, belonging to nobody. This makes the account with it; trying again
 * (say, the email was taken) with the same address uses the one already
 * saved, instead of leaving another behind.
 */
export function useAccountAddress() {
  const saved = useRef<{ key: string; id: string } | null>(null);

  return async function withAddress<T>(input: CreateAddressInput, makeAccount: (id: string) => Promise<T>): Promise<T> {
    const key = JSON.stringify(input);
    if (saved.current?.key !== key) {
      saved.current = { key, id: (await createUnlinkedAddress(input))._id };
    }
    try {
      const account = await makeAccount(saved.current.id);
      saved.current = null; // it belongs to that account now
      return account;
    } catch (error) {
      // No clear answer: the account, with this address, may exist after all.
      if (!(error instanceof ApiError) || error.status === 0 || error.status >= 500) saved.current = null;
      throw error;
    }
  };
}
