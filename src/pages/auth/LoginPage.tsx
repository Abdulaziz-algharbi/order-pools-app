import { Button } from "@/components/ui/Button";
import { ErrorText } from "@/components/ui/ErrorText";
import { FieldWrapper, Input } from "@/components/ui/Field";
import { useAuth } from "@/context/AuthContext";
import { apiErrorMessage } from "@/lib/http";
import { landingPath } from "@/lib/panel";
import { useState, type FormEvent } from "react";
import { Link, Navigate, useLocation } from "react-router-dom";

export function LoginPage() {
  const { user, login, isLoading } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const asked = useLocation().state as { from?: unknown; userId?: string } | null;

  if (!isLoading && user) {
    return <Navigate to={landingPath(user, asked)} replace />;
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);
    try {
      await login(email.trim(), password);
    } catch (err) {
      // A wrong password and an unknown email get the same 401 message
      // from the backend; a 400 carries its field messages ("Invalid
      // Email") in `errors`, which apiErrorMessage shows.
      setError(apiErrorMessage(err, "Could not sign in. Please try again."));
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
          <h1 className="font-heading text-2xl font-semibold text-white">
            Order Pool
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Wholesale group purchasing, made accessible.
          </p>
        </div>

        <div className="rounded-2xl bg-white p-6 shadow-xl sm:p-8">
          <h2 className="font-heading text-lg font-semibold text-primary">
            Sign in
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Enter your account email and password.
          </p>
          <form className="mt-6 space-y-4" onSubmit={handleSubmit}>
            <FieldWrapper label="Email" htmlFor="email" required>
              <Input
                id="email"
                type="email"
                autoComplete="email"
                placeholder="you@company.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </FieldWrapper>
            <FieldWrapper label="Password" htmlFor="password" required>
              <Input
                id="password"
                type="password"
                autoComplete="current-password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </FieldWrapper>
            <ErrorText>{error}</ErrorText>
            <Button type="submit" className="w-full" isLoading={isSubmitting}>
              Sign in
            </Button>
          </form>
          <p className="mt-4 text-center text-sm text-slate-500">
            New here?{" "}
            <Link
              to="/signup"
              className="font-medium text-tertiary hover:underline"
            >
              Create an account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
