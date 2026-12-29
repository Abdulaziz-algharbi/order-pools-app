import { useEffect, useRef } from "react";

/**
 * Focus for something that opens over the page (Modal, the mobile menu).
 * It must be rendered with createPortal into document.body: while it's
 * open, everything else there is `inert`, so neither Tab, a click nor a
 * screen reader reaches the page behind. Focus moves into it, and on
 * closing goes back to what opened it. Escape closes it.
 */
export function useDialogFocus<T extends HTMLElement>(open: boolean, onClose: () => void) {
  const ref = useRef<T>(null);
  // Often a new function on every render, which must not move the focus.
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });

  useEffect(() => {
    const dialog = ref.current;
    if (!open || !dialog) return;

    const opener = document.activeElement;
    const behind = [...document.body.children].filter((el) => !el.contains(dialog) && !el.hasAttribute("inert"));
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") close.current();
    };
    behind.forEach((el) => el.setAttribute("inert", ""));
    document.addEventListener("keydown", onKeyDown);
    document.body.style.overflow = "hidden";
    dialog.focus();

    return () => {
      behind.forEach((el) => el.removeAttribute("inert"));
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = "";
      // What opened it can be gone, e.g. the button of a deleted row.
      const back = opener?.isConnected && opener !== document.body ? opener : document.querySelector("main");
      (back as HTMLElement | null)?.focus();
    };
  }, [open]);

  return ref;
}
