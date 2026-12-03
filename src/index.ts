// Copyright (c) 2026 Juan Jose Alvarado Lagunes.
import { pagina } from "./pagina";
import {
    corsHeadersFor, errorResponse, isValidSessionId, isValidSiteId, jsonResponse,
    normalizePath, parseAllowedOrigins, parseSiteAllowlist, type Env
} from "./shared";
export { VisitorCounterDO } from "./storage";

function store(env: Env, site: string) {
    return env.COUNTER_DO.get(env.COUNTER_DO.idFromName(site));
}

async function handle(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const id = crypto.randomUUID();
    const origin = request.headers.get("Origin");
    const cors = corsHeadersFor(origin, parseAllowedOrigins(env));
    const failure = (code: string, status: number) => errorResponse(code, status, id, { cors });
    const sites = parseSiteAllowlist(env);
    if (url.pathname === "/healthz")
        return jsonResponse({ status: "ok", service: "visitor-counter" }, 200, id);

    if (url.pathname === "/" && request.method === "GET") {
        const site = sites[0];
        if (!isValidSiteId(site)) return failure("INVALID_CONFIGURATION", 503);
        const state = await store(env, site).fetch("https://state.invalid/count");
        const counts = await state.json<{ totalVisits: number; totalPageViews: number }>();
        return new Response(pagina(counts.totalVisits, counts.totalPageViews), {
            headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store",
                "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'" }
        });
    }
    if (url.pathname === "/registrar" && request.method === "POST") {
        if (!cors) return failure("ORIGIN_DENIED", 403);
        const site = sites[0];
        if (!isValidSiteId(site)) return failure("INVALID_CONFIGURATION", 503);
        await store(env, site).fetch("https://state.invalid/count", {
            method: "POST", body: crypto.randomUUID()
        });
        return new Response(null, { status: 303, headers: { Location: "/" } });
    }

    const route = /^\/api\/v1\/sites\/([^/]+)\/(counter|visits)$/.exec(url.pathname);
    const site = route?.[1];
    if (!isValidSiteId(site) || !sites.includes(site)) return failure("NOT_FOUND", 404);
    const method = route?.[2] === "counter" ? "GET" : "POST";
    if (request.method === "OPTIONS")
        return cors ? new Response(null, { status: 204, headers: cors }) : failure("ORIGIN_DENIED", 403);
    if (request.method !== method) {
        const response = failure("METHOD_NOT_ALLOWED", 405);
        response.headers.set("Allow", method + ", OPTIONS");
        return response;
    }
    const state = store(env, site);
    if (method === "GET") {
        const counts = await (await state.fetch("https://state.invalid/count")).json<object>();
        return jsonResponse({ siteId: site, ...counts }, 200, id, { cors });
    }
    if (!cors) return failure("ORIGIN_DENIED", 403);
    if (request.headers.get("Content-Type")?.split(";")[0]?.trim() !== "application/json")
        return failure("UNSUPPORTED_MEDIA_TYPE", 415);
    const reader = request.body?.getReader();
    const bytes: number[] = [];
    if (reader) {
        while (true) {
            const chunk = await reader.read();
            if (chunk.done) break;
            if (bytes.length + chunk.value.length > 512) {
                await reader.cancel();
                return failure("PAYLOAD_TOO_LARGE", 413);
            }
            bytes.push(...chunk.value);
        }
    }
    let data;
    try { data = JSON.parse(new TextDecoder().decode(Uint8Array.from(bytes))); }
    catch { return failure("INVALID_JSON", 400); }
    if (!isValidSessionId(data?.sessionId)) return failure("INVALID_SESSION_ID", 400);
    const res = await state.fetch("https://state.invalid/count", { method: "POST", body: data.sessionId });
    return jsonResponse({ ...await res.json<object>(), path: normalizePath(data.path) }, 200, id, { cors });
}

export default {
    async fetch(request: Request, env: Env): Promise<Response> {
        try { return await handle(request, env); }
        catch { return errorResponse("UNAVAILABLE", 503, crypto.randomUUID()); }
    }
};
