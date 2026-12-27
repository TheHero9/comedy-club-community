/**
 * Typed fetch wrapper around the Django-Ninja API.
 *
 * Design constraints:
 * - Works unchanged in Server Components, Route Handlers and Client Components.
 *   It only uses the global `fetch`, which exists in both runtimes.
 * - Every failure surfaces as one shape: `ApiError`. Callers never have to
 *   distinguish a thrown TypeError from a 500.
 * - Response types come from `@ccc/api-types`, which is generated from the
 *   API's OpenAPI schema. No API shape is ever hand-written.
 * - Auth is a seam, not an implementation. Wave 8 supplies a `getToken`
 *   function to `createApiClient`; nothing else has to change.
 */
import type { ApiOperations, OperationResponse } from "@ccc/api-types";

import { getActiveDictionary } from "@/lib/copy";

/** Default when NEXT_PUBLIC_API_URL is unset, matching docker-compose local dev. */
const FALLBACK_API_URL = "http://localhost:8000";

/**
 * Read directly off `process.env` so Next can inline the value into the client
 * bundle at build time. Destructuring or dynamic access would break inlining.
 */
export const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL ?? FALLBACK_API_URL
).replace(/\/+$/, "");

/** Requests give up after this long unless the caller overrides it. */
const DEFAULT_TIMEOUT_MS = 10_000;

export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

/**
 * Methods that carry no intent to change anything.
 *
 * Mirrors the API's own throttle exemption in `podcast/api/throttling.py`: the
 * two sides must agree on what counts as a write, or a request one of them
 * treats as harmless is the one the other guards.
 */
const SAFE_METHODS: ReadonlySet<string> = new Set(["GET", "HEAD", "OPTIONS"]);

function isSafeMethod(method: HttpMethod): boolean {
  return SAFE_METHODS.has(method);
}

/** Machine-readable classification carried by every ApiError. */
export type ApiErrorKind =
  | "network"
  | "timeout"
  | "aborted"
  | "http"
  | "parse"
  /**
   * A write was refused BEFORE it was sent, because the client had no viewer
   * token. Distinct from `http` 401: that one means the server rejected us,
   * this one means we never asked. See the guard in `request`.
   */
  | "unauthenticated";

export type QueryValue = string | number | boolean | null | undefined;
export type QueryParams = Record<string, QueryValue | QueryValue[]>;

/**
 * Next.js fetch options. Typed locally rather than imported so this module has
 * no framework dependency and stays usable from a plain browser context.
 */
export interface NextFetchOptions {
  revalidate?: number | false;
  tags?: string[];
}

export interface ApiRequestOptions {
  method?: HttpMethod;
  /** Serialized as JSON. Omit for GET/DELETE. */
  body?: unknown;
  query?: QueryParams;
  headers?: Record<string, string>;
  signal?: AbortSignal;
  /** Milliseconds before the request is aborted. Pass `false` to disable. */
  timeoutMs?: number | false;
  cache?: RequestCache;
  next?: NextFetchOptions;
  /**
   * Bearer token for this single call. Usually supplied by the client factory
   * instead, see `createApiClient`.
   */
  token?: string | null;
}

/** The one error shape the whole app deals with. */
export class ApiError extends Error {
  readonly kind: ApiErrorKind;
  /** HTTP status, or 0 when the request never got a response. */
  readonly status: number;
  readonly method: HttpMethod;
  readonly url: string;
  /** Parsed response body, when there was one. */
  readonly body: unknown;
  /** Message safe to show a user. Comes from `copy.errors`. */
  readonly userMessage: string;

  constructor(init: {
    kind: ApiErrorKind;
    status: number;
    method: HttpMethod;
    url: string;
    body?: unknown;
    message: string;
    userMessage: string;
    cause?: unknown;
  }) {
    super(init.message, { cause: init.cause });
    this.name = "ApiError";
    this.kind = init.kind;
    this.status = init.status;
    this.method = init.method;
    this.url = init.url;
    this.body = init.body;
    this.userMessage = init.userMessage;
  }
}

export function isApiError(value: unknown): value is ApiError {
  return value instanceof ApiError;
}

/**
 * Normalize anything thrown during a request into an ApiError, so callers in
 * both runtimes only ever handle one type.
 */
export function toApiError(
  error: unknown,
  context: { method: HttpMethod; url: string },
): ApiError {
  if (isApiError(error)) {
    return error;
  }

  const isAbort =
    error instanceof DOMException && error.name === "AbortError";
  const isTimeout =
    error instanceof DOMException && error.name === "TimeoutError";

  if (isTimeout) {
    return new ApiError({
      kind: "timeout",
      status: 0,
      method: context.method,
      url: context.url,
      message: `Request timed out: ${context.method} ${context.url}`,
      userMessage: getActiveDictionary().errors.timeout,
      cause: error,
    });
  }

  if (isAbort) {
    return new ApiError({
      kind: "aborted",
      status: 0,
      method: context.method,
      url: context.url,
      message: `Request aborted: ${context.method} ${context.url}`,
      userMessage: getActiveDictionary().errors.generic,
      cause: error,
    });
  }

  return new ApiError({
    kind: "network",
    status: 0,
    method: context.method,
    url: context.url,
    message: `Network request failed: ${context.method} ${context.url}`,
    userMessage: getActiveDictionary().errors.network,
    cause: error,
  });
}

function userMessageForStatus(status: number): string {
  if (status === 401) return getActiveDictionary().errors.unauthorized;
  if (status === 403) return getActiveDictionary().errors.forbidden;
  if (status === 404) return getActiveDictionary().errors.notFound;
  if (status === 429) return getActiveDictionary().errors.rateLimited;
  if (status >= 500) return getActiveDictionary().errors.server;
  return getActiveDictionary().errors.generic;
}

function buildUrl(path: string, query?: QueryParams): string {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${API_BASE_URL}${normalizedPath}`);

  if (query) {
    for (const [key, rawValue] of Object.entries(query)) {
      const values = Array.isArray(rawValue) ? rawValue : [rawValue];
      for (const value of values) {
        if (value === undefined || value === null) continue;
        url.searchParams.append(key, String(value));
      }
    }
  }

  return url.toString();
}

/**
 * Auth seam. Returns the Authorization header for a token, or nothing when
 * there is no token. Wave 8 (Clerk) is the first caller with a real token.
 */
export function bearerAuthHeader(
  token: string | null | undefined,
): Record<string, string> {
  return token ? { Authorization: `Bearer ${token}` } : {};
}

/** Long enough for a dropped connection to come back, short enough to miss. */
const RETRY_DELAY_MS = 300;

/** Combine caller `signal` with a timeout without leaking either. */
function resolveSignal(
  signal: AbortSignal | undefined,
  timeoutMs: number | false,
): AbortSignal | undefined {
  if (timeoutMs === false) return signal;
  const timeoutSignal = AbortSignal.timeout(timeoutMs);
  return signal ? AbortSignal.any([signal, timeoutSignal]) : timeoutSignal;
}

/**
 * ⚡ A signed-in read in the browser never uses `no-store`.
 *
 * Chrome bypasses its CORS preflight cache for `no-store` requests, so every
 * authenticated read paid a second round trip to the API (an `OPTIONS`) even
 * seconds after the same URL had been cleared. Freshness is unchanged: the API
 * answers these with `Cache-Control: private, no-store`
 * (`PrivateResponsesMiddleware`), and with no header at all a response without
 * a validator is not reused either.
 *
 * Server-side calls keep the mode they asked for: there it controls Next's
 * shared fetch cache, which must never hold a viewer's data.
 */
function browserCacheMode(
  cache: RequestCache | undefined,
  token: string | null,
): RequestCache | undefined {
  const authedInBrowser = typeof window !== "undefined" && token !== null;
  return authedInBrowser && cache === "no-store" ? undefined : cache;
}

async function readBody(response: Response): Promise<unknown> {
  const contentType = response.headers.get("content-type") ?? "";
  if (response.status === 204 || response.status === 205) return null;

  const text = await response.text();
  if (text.length === 0) return null;
  if (!contentType.includes("json")) return text;

  return JSON.parse(text) as unknown;
}

export type TokenProvider = () =>
  | string
  | null
  | undefined
  | Promise<string | null | undefined>;

export interface ApiClientOptions {
  /**
   * Ask once more when the connection itself drops (an API restart, a blip).
   *
   * 🚨 Score reads are uncached, so without this one dropped connection inside a
   * Server Component is a broken page. Reads only, and never after a timeout:
   * that would double the wait.
   */
  retryDroppedReads?: boolean;
  /**
   * Called once per request. Server Components will pass a Clerk server-side
   * token getter; Client Components will pass the browser equivalent.
   */
  getToken?: TokenProvider;
  /** Headers merged into every request from this client. */
  defaultHeaders?: Record<string, string>;
}

export interface ApiClient {
  request<TResponse>(path: string, options?: ApiRequestOptions): Promise<TResponse>;
  get<TResponse>(
    path: string,
    options?: Omit<ApiRequestOptions, "method" | "body">,
  ): Promise<TResponse>;
  post<TResponse>(
    path: string,
    body?: unknown,
    options?: Omit<ApiRequestOptions, "method" | "body">,
  ): Promise<TResponse>;
  put<TResponse>(
    path: string,
    body?: unknown,
    options?: Omit<ApiRequestOptions, "method" | "body">,
  ): Promise<TResponse>;
  patch<TResponse>(
    path: string,
    body?: unknown,
    options?: Omit<ApiRequestOptions, "method" | "body">,
  ): Promise<TResponse>;
  delete<TResponse>(
    path: string,
    options?: Omit<ApiRequestOptions, "method" | "body">,
  ): Promise<TResponse>;
}

export function createApiClient(clientOptions: ApiClientOptions = {}): ApiClient {
  async function request<TResponse>(
    path: string,
    options: ApiRequestOptions = {},
  ): Promise<TResponse> {
    const method = options.method ?? "GET";
    const url = buildUrl(path, options.query);
    const hasBody = options.body !== undefined;

    const token =
      options.token !== undefined
        ? options.token
        : ((await clientOptions.getToken?.()) ?? null);

    // 🚨 A WRITE NEVER GOES OUT ANONYMOUS.
    //
    // `viewerToken()` returns null on every failure it can hit - Clerk not
    // booted yet, a session that expired while the tab sat open, an offline
    // refresh - because for a READ an anonymous request genuinely beats a
    // crash. For a WRITE it is the opposite: the request is sent with no
    // Authorization header, the API correctly answers 401, and the member is
    // told "you need to sign in" about a form they were signed in to open.
    // That is exactly what ate two cast submissions on 2026-08-20, and the
    // only trace was a pair of 401s in the proxy log.
    //
    // Refusing here turns a silent round trip into a local, instant, typed
    // failure the composer can act on - and `useDraft` has already persisted
    // what they typed, so the retry after signing in costs one tap.
    //
    // ⚠️ Scoped to clients built WITH a `getToken` (that is `viewerApi`). The
    // public `api` client has none, so its writes - there are none today, and
    // this keeps it that way honestly - are unaffected rather than broken.
    if (clientOptions.getToken !== undefined && token === null && !isSafeMethod(method)) {
      throw new ApiError({
        kind: "unauthenticated",
        status: 0,
        method,
        url,
        message: `${method} ${url} refused: the viewer has no token`,
        userMessage: getActiveDictionary().errors.signedOut,
      });
    }

    const headers: Record<string, string> = {
      Accept: "application/json",
      ...(hasBody ? { "Content-Type": "application/json" } : {}),
      ...clientOptions.defaultHeaders,
      ...bearerAuthHeader(token),
      ...options.headers,
    };

    const send = () =>
      fetch(url, {
        method,
        headers,
        body: hasBody ? JSON.stringify(options.body) : undefined,
        signal: resolveSignal(
          options.signal,
          options.timeoutMs ?? DEFAULT_TIMEOUT_MS,
        ),
        cache: browserCacheMode(options.cache, token),
        // `next` is ignored outside the Next.js server runtime.
        next: options.next,
      } as RequestInit);

    let response: Response;
    try {
      response = await send();
    } catch (error) {
      const failure = toApiError(error, { method, url });
      const again =
        clientOptions.retryDroppedReads === true &&
        failure.kind === "network" &&
        isSafeMethod(method);
      if (!again) throw failure;

      await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));
      try {
        response = await send();
      } catch (secondError) {
        throw toApiError(secondError, { method, url });
      }
    }

    let body: unknown;
    try {
      body = await readBody(response);
    } catch (error) {
      throw new ApiError({
        kind: "parse",
        status: response.status,
        method,
        url,
        message: `Could not parse response body: ${method} ${url}`,
        userMessage: getActiveDictionary().errors.parse,
        cause: error,
      });
    }

    if (!response.ok) {
      throw new ApiError({
        kind: "http",
        status: response.status,
        method,
        url,
        body,
        message: `${method} ${url} responded ${response.status}`,
        userMessage: userMessageForStatus(response.status),
      });
    }

    return body as TResponse;
  }

  return {
    request,
    get: (path, options) => request(path, { ...options, method: "GET" }),
    post: (path, body, options) =>
      request(path, { ...options, method: "POST", body }),
    put: (path, body, options) =>
      request(path, { ...options, method: "PUT", body }),
    patch: (path, body, options) =>
      request(path, { ...options, method: "PATCH", body }),
    delete: (path, options) => request(path, { ...options, method: "DELETE" }),
  };
}

/**
 * The shared anonymous client. Safe in Server and Client Components.
 * Authenticated calls should use a client built by `createApiClient` with a
 * `getToken` provider once Wave 8 lands.
 */
export const api = createApiClient({ retryDroppedReads: true });

/**
 * Helper for endpoint modules: ties a call to a generated operationId so the
 * return type comes straight from the OpenAPI schema.
 */
export type ApiResponseOf<TOperation extends keyof ApiOperations> =
  OperationResponse<TOperation>;
