// Copyright (c) 2026 Juan Jose Alvarado Lagunes.
import { DurableObject } from "cloudflare:workers";

// Implementación de demostración; la versión completa es privada.
// Cada UUID inventado representa una visita. Los reenvíos aumentan sus vistas.
export class VisitorCounterDO extends DurableObject {
    constructor(ctx: DurableObjectState, env: Env) {
        super(ctx, env);
        ctx.storage.sql.exec("CREATE TABLE IF NOT EXISTS visitas (id TEXT PRIMARY KEY, vistas INTEGER NOT NULL)");
    }

    async fetch(request: Request): Promise<Response> {
        const sql = this.ctx.storage.sql;
        let counted: boolean | undefined;
        if (request.method === "POST") {
            const id = await request.text();
            const row = sql.exec<{ vistas: number }>(
                "INSERT INTO visitas(id, vistas) VALUES (?, 1) " +
                "ON CONFLICT(id) DO UPDATE SET vistas = vistas + 1 RETURNING vistas", id
            ).one();
            counted = row.vistas === 1;
        }
        const totals = sql.exec<{ totalVisits: number; totalPageViews: number }>(
            "SELECT COUNT(*) AS totalVisits, COALESCE(SUM(vistas), 0) AS totalPageViews FROM visitas"
        ).one();
        return Response.json({ ...totals, counted });
    }
}
