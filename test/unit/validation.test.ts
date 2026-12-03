import { describe, expect, it } from "vitest";
import {
    corsHeadersFor,
    isValidSessionId,
    isValidSiteId,
    normalizePath,
} from "../../src/shared";

describe("TEST-UNIT-001 · validación de siteId", () => {
    it("acepta formatos válidos", () => {
        expect(isValidSiteId("demo")).toBe(true);
        expect(isValidSiteId("mi-sitio_2")).toBe(true);
    });
    it("rechaza formatos inválidos", () => {
        expect(isValidSiteId("")).toBe(false);
        expect(isValidSiteId("A")).toBe(false);
        expect(isValidSiteId("Mayus")).toBe(false);
        expect(isValidSiteId("-empieza-mal")).toBe(false);
        expect(isValidSiteId("con espacios")).toBe(false);
        expect(isValidSiteId("x".repeat(80))).toBe(false);
        expect(isValidSiteId("../etc")).toBe(false);
        expect(isValidSiteId(123 as unknown as string)).toBe(false);
    });
});

describe("TEST-UNIT-002 · validación de sessionId (UUID)", () => {
    it("acepta UUID válidos", () => {
        expect(isValidSessionId(crypto.randomUUID())).toBe(true);
    });
    it("rechaza valores inválidos o demasiado largos", () => {
        expect(isValidSessionId("no-un-uuid")).toBe(false);
        expect(isValidSessionId("")).toBe(false);
        expect(isValidSessionId(crypto.randomUUID() + "x")).toBe(false);
        expect(isValidSessionId(null)).toBe(false);
    });
});

describe("TEST-UNIT-003 · normalización de path", () => {
    it("normaliza y limita por allowlist", () => {
        expect(normalizePath("/")).toBe("/");
        expect(normalizePath("/portafolio")).toBe("/portafolio");
        expect(normalizePath("/a?b=1#c")).toBe("/a");
        expect(normalizePath("sin-slash")).toBe("/");
        expect(normalizePath("/" + "x".repeat(500))).toBe("/");
        expect(normalizePath("/<script>")).toBe("/");
        expect(normalizePath(undefined)).toBe("/");
    });
});

describe("TEST-UNIT-005 · construcción de CORS", () => {
    const allowed = ["https://example.test", "http://localhost:8000"];
    it("refleja solo orígenes permitidos e incluye Vary: Origin", () => {
        const h = corsHeadersFor("https://example.test", allowed);
        expect(h).not.toBeNull();
        expect(h?.["Access-Control-Allow-Origin"]).toBe("https://example.test");
        expect(h?.["Vary"]).toBe("Origin");
    });
    it("devuelve null para orígenes no permitidos, ausentes o wildcard", () => {
        expect(corsHeadersFor("https://malo.example", allowed)).toBeNull();
        expect(corsHeadersFor(null, allowed)).toBeNull();
        expect(corsHeadersFor("*", allowed)).toBeNull();
    });
});
