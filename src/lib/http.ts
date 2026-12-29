/**
 * Thin axios wrapper around the backend API. Callers get back whatever
 * JSON body the endpoint sent; taking what's inside (`{message,data}`, or
 * `{user}` for /auth/me) is each `services/api/` function's job, not this
 * layer's.
 *
 * Auth is entirely cookie-based (httpOnly access/refresh tokens set by the
 * backend, see order-pools-backend/src/utils/cookies.util.ts) — this
 * module never sees a token itself. `withCredentials` sends those cookies
 * on every request; `withXSRFToken` is required in addition to
 * `withCredentials` for axios to attach the CSRF header cross-origin
 * (api./app. are different subdomains in production, hence different
 * origins even though they're the same site) — axios's default
 * same-origin-only XSRF behavior (its fix for CVE-2023-45857) would
 * otherwise silently drop the header there. `xsrfCookieName`/
 * `xsrfHeaderName` are left at axios's defaults (`XSRF-TOKEN` /
 * `X-XSRF-TOKEN`), which the backend's csrf.middleware.ts matches.
 *
 * Handles transparently retrying once after a silent refresh on a 401
 * (concurrent 401s share one in-flight refresh rather than each racing
 * the refresh endpoint separately, and tabs take turns through a Web
 * Lock; see refreshSession).
 */
import axios, { AxiosError, type AxiosRequestConfig } from "axios";

const BASE_URL = import.meta.env.VITE_API_BASE_URL;

export class ApiError extends Error {
  status: number;
  errors?: unknown;

  constructor(message: string, status: number, errors?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.errors = errors;
  }
}

/**
 * The message to show for a failed request. A backend validation failure
 * comes back as a bare "Validation Error" with the specifics in `errors`
 * (`{ field: [messages], _root?: [messages] }`), so those are surfaced
 * instead of the generic text.
 */
export function apiErrorMessage(error: unknown, fallback: string): string {
  if (!(error instanceof ApiError)) return fallback;
  if (error.errors && typeof error.errors === "object") {
    const details = Object.values(error.errors as Record<string, unknown>)
      .flatMap((messages) => (Array.isArray(messages) ? messages : []))
      .filter((m): m is string => typeof m === "string");
    if (details.length > 0) return details.join(" ");
  }
  return error.message;
}

// A little longer than CloudFront waits for the backend (60 s, then a 504):
// closing a pool asks the payment provider once or more per retailer.
const REQUEST_TIMEOUT_MS = 65_000;

const client = axios.create({
  baseURL: BASE_URL,
  withCredentials: true,
  withXSRFToken: true,
  timeout: REQUEST_TIMEOUT_MS,
  // Otherwise a timeout has the same code as a request the browser dropped.
  transitional: { clarifyTimeoutError: true },
});

interface RequestOptions {
  method?: "GET" | "POST" | "PATCH" | "DELETE";
  body?: unknown;
  query?: Record<string, string | number | boolean | undefined>;
  /** Set false for the auth endpoints (login/register/anonymous address
   *  creation) where a 401 is a real failure, not an expired session to
   *  silently retry after refreshing. */
  auth?: boolean;
  /** As nobody, even when someone is signed in: no cookies are sent. */
  anonymous?: boolean;
}

/** The session goes on, is over, or nobody could tell (then: why not). */
type Refreshed = "ok" | "over" | ApiError;

let refreshPromise: Promise<Refreshed> | null = null;

// Runs `fn` while holding a lock that every tab of this site shares (Web
// Locks API). A refresh token works once, and all tabs send the same
// cookie: two tabs refreshing at the same moment would make one of them
// lose. With the lock the second tab waits, then refreshes with the new
// cookie the first one just received. Where Web Locks is missing (very
// old browsers, the jsdom test environment) `fn` simply runs.
function withRefreshLock<T>(fn: () => Promise<T>): Promise<T> {
  const locks = typeof navigator === "undefined" ? undefined : navigator.locks;
  return locks ? locks.request("order-pool:refresh", fn) : fn();
}

// Refreshes the session at most once for any number of concurrent 401s —
// every caller awaits the same in-flight attempt instead of each racing
// the refresh endpoint separately. No request/response body involved —
// the refresh token is the httpOnly cookie the browser already sent.
//
// A 409 means another tab refreshed this same session a moment ago (the
// backend keeps the session and leaves the cookies alone): the new
// cookies are already in the shared jar, so it counts as refreshed and
// the original request is retried instead of signing the user out.
//
// Only a refusal means the session is over. No answer, a busy or a broken
// server doesn't: the refresh cookie is still good, so signing the user out
// would be wrong (and a reload would sign them in again).
async function refreshSession(): Promise<Refreshed> {
  if (!refreshPromise) {
    refreshPromise = withRefreshLock(() => client.post("/auth/refresh"))
      .then((): Refreshed => "ok")
      .catch((reason: unknown): Refreshed => {
        const error = toApiError(reason);
        if (error.status === 409) return "ok";
        const unanswered = error.status === 0 || error.status === 429 || error.status >= 500;
        return unanswered ? error : "over";
      })
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
}

// For an answer without a message of ours: none at all, or an error page
// from the servers in front of the API.
function withoutMessage(status: number, code?: string): string {
  // It may have worked all the same: never suggest simply trying again.
  if (code === AxiosError.ETIMEDOUT || status === 504) {
    return "The server took too long to answer. Reload the page to see whether it worked.";
  }
  if (status === 0) return "Couldn't reach the server. Check your connection and try again.";
  if (status >= 500) return "The server had a problem. Please try again in a moment.";
  return `The request was refused (${status}).`;
}

function toApiError(error: unknown): ApiError {
  if (axios.isAxiosError(error)) {
    const status = error.response?.status ?? 0;
    const data = error.response?.data as
      | { message?: unknown; errors?: unknown }
      | undefined;
    const message =
      typeof data?.message === "string" ? data.message : withoutMessage(status, error.code);
    return new ApiError(message, status, data?.errors);
  }
  return new ApiError(
    error instanceof Error ? error.message : "Unknown error",
    0,
  );
}

export async function request<T>(
  path: string,
  options: RequestOptions = {},
): Promise<T> {
  const { method = "GET", body, query, anonymous = false, auth = !anonymous } = options;

  const config: AxiosRequestConfig = {
    url: path,
    method,
    params: query,
    data: body,
    withCredentials: !anonymous,
  };

  try {
    const res = await client.request<T>(config);
    return res.data;
  } catch (error) {
    const status = axios.isAxiosError(error)
      ? (error as AxiosError).response?.status
      : undefined;

    if (status === 401 && auth) {
      const refreshed = await refreshSession();
      if (refreshed instanceof ApiError) throw refreshed;
      if (refreshed === "ok") {
        try {
          const retryRes = await client.request<T>(config);
          return retryRes.data;
        } catch (retryError) {
          throw toApiError(retryError);
        }
      }
      window.dispatchEvent(new Event("order-pool:session-expired"));
    }

    throw toApiError(error);
  }
}
