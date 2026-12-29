import { ErrorText } from "@/components/ui/ErrorText";
import { useState, type FormEvent } from "react";
import { Link, Navigate } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { defaultPanelFor } from "@/lib/panel";
import { apiErrorMessage } from "@/lib/http";
import { accountInput, addressInput, emptyAccountFields } from "@/lib/account-forms";
import { useAccountAddress } from "@/hooks/useAccountAddress";
import { Button } from "@/components/ui/Button";
import { AccountFields } from "@/components/domain/AccountFields";
import { AddressFields, emptyAddressFields } from "@/components/domain/AddressFields";

// Every account starts RETAILER-only — becoming a SUPPLIER is a separate,
// admin-approved request made after signing in (see AdminSuppliersPage /
// createSupplierRequest), never a choice made at signup time.
export function SignupPage() {
  const { user, signup, isLoading } = useAuth();
  const [account, setAccount] = useState(emptyAccountFields);
  const [address, setAddress] = useState(emptyAddressFields);
  const [error, setError] = useState<string | null>(null);
  const withAddress = useAccountAddress();
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isLoading && user) {
    const panel = defaultPanelFor(user);
    return <Navigate to={panel ? `/${panel}` : "/login"} replace />;
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const input = { account: accountInput(account), address: addressInput(address) };
    if (!input.account || !input.address) {
      setError("Please fill in every required field.");
      return;
    }
    const { account: accountToMake } = input;

    setError(null);
    setIsSubmitting(true);
    try {
      await withAddress(input.address, (id) => signup({ ...accountToMake, addresses: [id] }));
    } catch (err) {
      setError(apiErrorMessage(err, "Could not create your account. Please try again."));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-dvh items-center justify-center bg-primary px-4 py-12">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-secondary text-lg font-bold text-white">
            OP
          </div>
          <h1 className="font-heading text-2xl font-semibold text-white">Order Pool</h1>
          <p className="mt-1 text-sm text-slate-400">Wholesale group purchasing, made accessible.</p>
        </div>

        <div className="rounded-2xl bg-white p-6 shadow-xl sm:p-8">
          <h2 className="font-heading text-lg font-semibold text-primary">Create your account</h2>
          <p className="mt-1 text-sm text-slate-500">Every new account starts as a retailer.</p>
          <form className="mt-6 space-y-4" onSubmit={handleSubmit}>
            <AccountFields idPrefix="su" value={account} onChange={setAccount} />

            <div className="border-t border-slate-100 pt-4">
              <p className="mb-2 text-sm font-medium text-primary">
                Delivery address<span className="text-red-500"> *</span>
              </p>
              <AddressFields value={address} onChange={setAddress} />
            </div>

            <ErrorText>{error}</ErrorText>
            <Button type="submit" className="w-full" isLoading={isSubmitting}>
              Create account
            </Button>
          </form>
          <p className="mt-4 text-center text-sm text-slate-500">
            Already have an account?{" "}
            <Link to="/login" className="font-medium text-tertiary hover:underline">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
