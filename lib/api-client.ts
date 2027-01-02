import { CSRF_COOKIE } from "./cookies";

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly code: string,
    public readonly fields: Record<string, string[] | undefined> = {},
  ) {
    super(message);
    this.name = "ApiError";
  }
}

const OFFLINE = "You seem to be offline. Check your connection and try again.";

function csrf(): string {
  const m = document.cookie.match(new RegExp(`(?:^|; )${CSRF_COOKIE}=([^;]+)`));
  return m?.[1] ? decodeURIComponent(m[1]) : "";
}

type Init = { method?: "GET" | "POST" | "PATCH"; body?: unknown; idempotencyKey?: string; signal?: AbortSignal };

async function send(path: string, init: Init): Promise<Response> {
  const method = init.method ?? "GET";
  try {
    return await fetch(`/api/v1${path}`, {
      method,
      signal: init.signal,
      cache: "no-store",
      headers: {
        ...(method !== "GET" ? { "content-type": "application/json", "x-csrf-token": csrf() } : {}),
        ...(init.idempotencyKey ? { "idempotency-key": init.idempotencyKey } : {}),
      },
      body: method !== "GET" ? JSON.stringify(init.body ?? {}) : undefined,
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") throw err;
    throw new ApiError(OFFLINE, 0, "OFFLINE");
  }
}

let refreshing: Promise<boolean> | null = null;
/** One refresh at a time, shared by every request that is waiting for it. */
const refresh = () => (refreshing ??= send("/auth/refresh", { method: "POST" }).then((r) => r.ok, () => false).finally(() => (refreshing = null)));

/** Sends a request, renews an expired session once, and turns failures into readable errors. */
export async function apiRaw(path: string, init: Init = {}): Promise<Response> {
  let res = await send(path, init);
  if (res.status === 401 && !path.startsWith("/auth/") && (await refresh())) res = await send(path, init);
  if (res.ok) return res;
  const body = (await res.json().catch(() => null)) as { error?: { code?: string; message?: string; fields?: Record<string, string[]> } } | null;
  throw new ApiError(body?.error?.message ?? "Something went wrong. Please try again.", res.status, body?.error?.code ?? "UNKNOWN", body?.error?.fields);
}

export async function api<T>(path: string, init: Init = {}): Promise<T> {
  return ((await (await apiRaw(path, init)).json()) as { data: T }).data;
}

export const errorText = (err: unknown) => (err instanceof ApiError ? err.message : "Something went wrong. Please try again.");
