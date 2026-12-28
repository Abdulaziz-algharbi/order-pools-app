import { cn } from "@/lib/utils";

/** Why something the user did was refused; read out by screen readers. */
export function ErrorText({ children, className }: { children: string | null; className?: string }) {
  if (!children) return null;
  return (
    <p role="alert" className={cn("text-sm text-red-600", className)}>
      {children}
    </p>
  );
}
