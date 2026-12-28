import { useEffect } from "react";
import { useRouteError } from "react-router-dom";
import { Button } from "@/components/ui/Button";

/** Shown instead of the whole app when a page breaks while drawing itself. */
export function CrashPage() {
  const error = useRouteError();
  useEffect(() => {
    console.error("The page crashed", error);
  }, [error]);

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-neutral px-4 text-center">
      <h1 className="font-heading text-2xl font-semibold text-primary">This page stopped working</h1>
      <p className="max-w-sm text-slate-500">
        It's a problem on our side. Anything you had already submitted is not affected.
      </p>
      <div className="flex gap-3">
        <Button onClick={() => window.location.reload()}>Reload the page</Button>
        {/* A full load, not a link: the app's own state may be what broke. */}
        <Button variant="outline" onClick={() => window.location.assign("/")}>
          Go home
        </Button>
      </div>
    </div>
  );
}
