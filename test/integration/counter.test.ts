import { SELF } from "cloudflare:test";
import { describe, expect, it } from "vitest";

const ORIGIN = "https://example.test";
const BASE = "https://counter.test/api/v1/sites/testsite";

interface VisitResponse {
    counted: boolean;
    totalVisits: number;
    totalPageViews: number;
}
interface CounterResponse {
    siteId: string;
    totalVisits: number;
    totalPageViews: number;
}

function sfetch(url: string, init?: RequestInit): Promise<Response> {
    return SELF.fetch(url, init);
}

function postVisit(sessionId: string, origin: string | null = ORIGIN): Promise<Response> {
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (origin) headers["Origin"] = origin;
    return sfetch(`${BASE}/visits`, {
        method: "POST",
        headers,
        body: JSON.stringify({ sessionId, path: "/" }),
    });
}

describe("TEST-SMOKE-001 · salud", () => {
    it("GET /healthz responde ok sin datos internos", async () => {
        const res = await sfetch("https://counter.test/healthz");
        expect(res.status).toBe(200);
        expect(await res.json()).toEqual({ status: "ok", service: "visitor-counter" });
    });
});

describe("TEST-INT-001 · lectura del contador", () => {
    it("empieza en cero y expone el contrato documentado", async () => {
        const res = await sfetch(`${BASE}/counter`, { headers: { Origin: ORIGIN } });
        expect(res.status).toBe(200);
        const data = (await res.json()) as CounterResponse;
        expect(data.siteId).toBe("testsite");
        expect(data.totalVisits).toBe(0);
        expect(data.totalPageViews).toBe(0);
        expect(res.headers.get("X-Content-Type-Options")).toBe("nosniff");
        expect(res.headers.get("Access-Control-Allow-Origin")).toBe(ORIGIN);
    });
});

describe("TEST-INT-002 · deduplicación de sesión", () => {
    it("misma sesión: 1 visita; las recargas suman solo page views", async () => {
        const sid = crypto.randomUUID();
        const first = (await (await postVisit(sid)).json()) as VisitResponse;
        expect(first.counted).toBe(true);
        expect(first.totalVisits).toBe(1);

        const second = (await (await postVisit(sid)).json()) as VisitResponse;
        expect(second.counted).toBe(false);
        expect(second.totalVisits).toBe(1);
        expect(second.totalPageViews).toBe(2);
    });
    it("sesiones distintas incrementan visitas", async () => {
        await postVisit(crypto.randomUUID());
        await postVisit(crypto.randomUUID());
        const res = await sfetch(`${BASE}/counter`, { headers: { Origin: ORIGIN } });
        expect(((await res.json()) as CounterResponse).totalVisits).toBe(2);
    });
});

describe("TEST-INT-003 · concurrencia (casos A, B y C)", () => {
    it("A: N solicitudes concurrentes con la MISMA sesión → +1 exacto", async () => {
        const sid = crypto.randomUUID();
        await Promise.all(Array.from({ length: 10 }, () => postVisit(sid)));
        const res = await sfetch(`${BASE}/counter`, { headers: { Origin: ORIGIN } });
        expect(((await res.json()) as CounterResponse).totalVisits).toBe(1);
    });
    it("B: N sesiones concurrentes distintas → +N exacto", async () => {
        await Promise.all(Array.from({ length: 12 }, () => postVisit(crypto.randomUUID())));
        const res = await sfetch(`${BASE}/counter`, { headers: { Origin: ORIGIN } });
        expect(((await res.json()) as CounterResponse).totalVisits).toBe(12);
    });
    it("C: mezcla de repetidas y únicas → incremento = sesiones nuevas", async () => {
        const repetida = crypto.randomUUID();
        const unicas = Array.from({ length: 5 }, () => crypto.randomUUID());
        await Promise.all([
            postVisit(repetida), postVisit(repetida), postVisit(repetida),
            ...unicas.map((s) => postVisit(s)),
            ...unicas.map((s) => postVisit(s)), // repetición de las únicas
        ]);
        const res = await sfetch(`${BASE}/counter`, { headers: { Origin: ORIGIN } });
        expect(((await res.json()) as CounterResponse).totalVisits).toBe(6); // 1 + 5
    });
});

describe("TEST-SEC-001 · validación de entrada", () => {
    it("UUID inválido → 400 con error saneado", async () => {
        const res = await postVisit("no-un-uuid");
        expect(res.status).toBe(400);
        const body = (await res.json()) as { error: { code: string; message: string } };
        expect(body.error.code).toBe("INVALID_SESSION_ID");
        expect(JSON.stringify(body)).not.toMatch(/stack|sqlite|Error:/i);
    });
    it("Content-Type incorrecto → 415", async () => {
        const res = await sfetch(`${BASE}/visits`, {
            method: "POST",
            headers: { "Content-Type": "text/plain", Origin: ORIGIN },
            body: "hola",
        });
        expect(res.status).toBe(415);
    });
    it("body gigante → 413", async () => {
        const res = await sfetch(`${BASE}/visits`, {
            method: "POST",
            headers: { "Content-Type": "application/json", Origin: ORIGIN },
            body: JSON.stringify({ sessionId: crypto.randomUUID(), path: "/x".repeat(600) }),
        });
        expect(res.status).toBe(413);
    });
    it("siteId fuera de la allowlist → 404", async () => {
        const res = await sfetch("https://counter.test/api/v1/sites/intruso/counter", {
            headers: { Origin: ORIGIN },
        });
        expect(res.status).toBe(404);
    });
    it("el cliente no puede fijar el valor del contador (payload ignorado)", async () => {
        const res = await sfetch(`${BASE}/visits`, {
            method: "POST",
            headers: { "Content-Type": "application/json", Origin: ORIGIN },
            body: JSON.stringify({ sessionId: crypto.randomUUID(), totalVisits: 999999 }),
        });
        const data = (await res.json()) as VisitResponse;
        expect(data.totalVisits).toBe(1);
    });
});

describe("TEST-SEC-002 · orígenes y métodos", () => {
    it("mutación sin Origin → 403", async () => {
        const res = await postVisit(crypto.randomUUID(), null);
        expect(res.status).toBe(403);
    });
    it("Origin no permitido → 403", async () => {
        const res = await postVisit(crypto.randomUUID(), "https://atacante.example");
        expect(res.status).toBe(403);
        expect(res.headers.get("Access-Control-Allow-Origin")).toBeNull();
    });
    it("método incorrecto → 405 con Allow", async () => {
        const res = await sfetch(`${BASE}/counter`, { method: "POST", headers: { Origin: ORIGIN } });
        expect(res.status).toBe(405);
        expect(res.headers.get("Allow")).toContain("GET");
    });
    it("preflight OPTIONS de origen permitido → 204 con CORS acotado", async () => {
        const res = await sfetch(`${BASE}/visits`, { method: "OPTIONS", headers: { Origin: ORIGIN } });
        expect(res.status).toBe(204);
        expect(res.headers.get("Access-Control-Allow-Origin")).toBe(ORIGIN);
        expect(res.headers.get("Access-Control-Allow-Origin")).not.toBe("*");
    });
});

describe("TEST-SEC-003 · no existe administración pública", () => {
    it("no hay endpoint de reset/set/delete", async () => {
        for (const path of ["/reset", "/set", "/admin", "/delete"]) {
            const res = await sfetch(`${BASE}${path}`, { method: "POST", headers: { Origin: ORIGIN } });
            expect(res.status).toBe(404);
        }
    });
});


describe("Página local", () => {
    it("registra desde el formulario y vuelve a la lectura persistida", async () => {
        const url = "http://127.0.0.1:8787";
        const home = await sfetch(url);
        expect(await home.text()).toContain('action="/registrar"');
        const result = await sfetch(url + "/registrar", {
            method: "POST", headers: { Origin: url }, redirect: "manual"
        });
        expect(result.status).toBe(303);
        expect(result.headers.get("Location")).toBe("/");
        const page = await sfetch(url);
        expect(await page.text()).toContain("<dd>1</dd>");
    });

    it("rechaza el formulario enviado desde otro origen", async () => {
        const res = await sfetch("http://127.0.0.1:8787/registrar", {
            method: "POST", headers: { Origin: "https://otro.example" }
        });
        expect(res.status).toBe(403);
    });
});
