// Copyright (c) 2026 Juan Jose Alvarado Lagunes.
export function pagina(visitas: number, vistas: number): string {
    return `<!doctype html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Contador de visitas · Demo local</title>
<style>
:root{font:18px/1.5 "Source Sans 3",system-ui,sans-serif;color:#1e292d;background:#f4f3ed}
*{box-sizing:border-box}body{max-width:54rem;margin:auto;padding:clamp(1rem,5vw,4rem)}
header{padding-bottom:1rem;border-bottom:2px solid #396961;color:#365652;font-weight:700}
h1{font-size:clamp(2.4rem,7vw,4.6rem);letter-spacing:-.055em;line-height:1.05;margin:2.5rem 0 1rem}
p{max-width:38rem}dl{display:grid;grid-template-columns:repeat(auto-fit,minmax(12rem,1fr));gap:1rem}
dl div{background:#e2ebe4;padding:1.4rem}dd{font-size:3rem;font-weight:700;margin:0;font-variant-numeric:tabular-nums}
button{font:inherit;font-weight:650;background:#204e48;color:white;padding:.7rem 1.2rem;border:0;border-radius:.3rem}
button:focus-visible{outline:3px solid #975621;outline-offset:3px}
</style></head><body><header>Demo local · Analítica web</header><main>
<h1>Contador de visitas</h1><p>Simula una visita para registrar una sesión ficticia en la base local.
Consultar esta página conserva el contador.</p>
<dl><div><dt>Sesiones de muestra</dt><dd>${visitas}</dd></div>
<div><dt>Vistas registradas</dt><dd>${vistas}</dd></div></dl>
<form action="/registrar" method="post"><button>Simular una visita</button></form>
</main></body></html>`;
}
