/** Thin fetch wrapper for the Korshongi API. The session lives in an httpOnly cookie, so no token handling here. */

export class ApiError extends Error {
  constructor(
    public status: number,
    public detail: string,
    /** Form input the error is about, e.g. "contacts.1.phone". */
    public field: string | null = null,
  ) {
    super(detail);
  }
}

/** Fired when any call (other than the login check itself) finds the session gone, so the app can return to login. */
export const LOGGED_OUT_EVENT = "korshongi:logged-out";

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api/v1${path}`, {
      credentials: "same-origin",
      ...init,
      headers: { Accept: "application/json", ...(init.body ? { "Content-Type": "application/json" } : {}), ...init.headers },
    });
  } catch {
    throw new ApiError(0, "network");
  }
  if (!res.ok) {
    let detail = "unknown";
    let field: string | null = null;
    try {
      const body = await res.json();
      if (typeof body?.detail === "string") detail = body.detail;
      if (typeof body?.field === "string") field = body.field;
    } catch {
      /* not JSON (e.g. proxy error page) */
    }
    if (res.status === 401 && path !== "/auth/me" && path !== "/auth/login") {
      window.dispatchEvent(new Event(LOGGED_OUT_EVENT));
    }
    // A proxy with no backend behind it answers 502/504: treat it like no connection.
    throw new ApiError(res.status, res.status >= 502 && detail === "unknown" ? "network" : detail, field);
  }
  return (res.status === 204 ? undefined : await res.json()) as T;
}
