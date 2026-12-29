import { lazy, type ComponentType } from "react";

/** The files of a page couldn't be fetched: not a crash of the page itself. */
export class PageLoadError extends Error {}

const RELOADED_AT = "orderpools.reloadedAt";
const RELOAD_AGAIN_AFTER_MS = 60_000;

// A tab left open during a deploy asks for files that were replaced; a
// reload fetches the new ones. Not twice in a row, and not while offline,
// where it would swap our message for the browser's own error page.
function reloadForNewVersion(): boolean {
  try {
    const last = Number(sessionStorage.getItem(RELOADED_AT));
    if (!navigator.onLine || Date.now() - last < RELOAD_AGAIN_AFTER_MS) return false;
    sessionStorage.setItem(RELOADED_AT, String(Date.now()));
  } catch {
    return false; // nowhere to remember it: it could reload forever
  }
  window.location.reload();
  return true;
}

/**
 * The pages of one module, as components that fetch it when the first of
 * them is opened: `lazyPages(() => import("@/pages/admin"))` is a function
 * from an export's name to its page.
 */
export function lazyPages<Pages extends object>(load: () => Promise<Pages>) {
  return <Name extends keyof Pages>(name: Name) =>
    lazy(async () => {
      try {
        return { default: (await load())[name] as Pages[Name] & ComponentType<any> }; // eslint-disable-line @typescript-eslint/no-explicit-any
      } catch (cause) {
        if (reloadForNewVersion()) return new Promise<never>(() => {}); // still loading, until the reload
        throw new PageLoadError("The page could not be loaded", { cause });
      }
    });
}
