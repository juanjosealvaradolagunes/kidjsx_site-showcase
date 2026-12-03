// Copyright (c) 2026 Juan Jose Alvarado Lagunes.
export interface Env {
    COUNTER_DO: DurableObjectNamespace;
    ALLOWED_ORIGINS?: string;
    SITE_ALLOWLIST?: string;
}

const SITE_ID_RE = /^[a-z0-9][a-z0-9_-]{1,63}$/;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const PATH_RE = /^\/[a-zA-Z0-9\-._~/]{0,127}$/;

export function isValidSiteId(v: unknown): v is string {
    return typeof v === "string" && SITE_ID_RE.test(v);
}

export function isValidSessionId(v: unknown): v is string {
    return typeof v === "string" && v.length === 36 && UUID_RE.test(v);
}

/** Normaliza `path`: opcional; si no cumple la allowlist se degrada a "/". */
export function normalizePath(v: unknown): string {
    if (typeof v !== "string" || v.length === 0) return "/";
    const noQuery = v.split(/[?#]/)[0] ?? "/";
    return PATH_RE.test(noQuery) ? noQuery : "/";
}

export function parseAllowedOrigins(env: Env): string[] {
    return (env.ALLOWED_ORIGINS ?? "")
        .split(",")
        .map((s) => s.trim())
        .filter((s) => s.length > 0);
}

export function parseSiteAllowlist(env: Env): string[] {
    return (env.SITE_ALLOWLIST ?? "")
        .split(",")
        .map((s) => s.trim())
        .filter((s) => s.length > 0);
}

/** Cabeceras CORS solo para un origen previamente permitido. `null` si no aplica. */
export function corsHeadersFor(origin: string | null, allowed: string[]): Record<string, string> | null {
    if (!origin || !allowed.includes(origin)) return null;
    return {
        "Access-Control-Allow-Origin": origin,
        "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type",
        "Access-Control-Max-Age": "86400",
        "Vary": "Origin",
    };
}

export function baseJsonHeaders(requestId: string, cacheControl: string): Record<string, string> {
    return {
        "Content-Type": "application/json; charset=utf-8",
        "X-Content-Type-Options": "nosniff",
        "Referrer-Policy": "no-referrer",
        "Cache-Control": cacheControl,
        "X-Request-Id": requestId,
    };
}

export function jsonResponse(
    data: unknown,
    status: number,
    requestId: string,
    opts?: { cacheControl?: string; cors?: Record<string, string> | null },
): Response {
    const headers = new Headers(baseJsonHeaders(requestId, opts?.cacheControl ?? "no-store"));
    if (opts?.cors) for (const [k, v] of Object.entries(opts.cors)) headers.set(k, v);
    return new Response(JSON.stringify(data), { status, headers });
}

/** Error uniforme y saneado: nunca stack traces, SQL ni detalles internos. */
export function errorResponse(
    code: string,
    status: number,
    requestId: string,
    opts?: { cors?: Record<string, string> | null; retryAfterSeconds?: number },
): Response {
    const res = jsonResponse(
        { error: { code, message: "La solicitud no pudo procesarse.", requestId } },
        status,
        requestId,
        { cors: opts?.cors },
    );
    if (opts?.retryAfterSeconds) res.headers.set("Retry-After", String(opts.retryAfterSeconds));
    return res;
}
