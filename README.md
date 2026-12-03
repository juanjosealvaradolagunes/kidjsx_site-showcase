# Contador de visitas de muestra

Una página local permite simular visitas y consultar dos cifras: sesiones distintas y vistas registradas. Un Worker recibe las solicitudes y un Durable Object conserva el recuento en SQLite, incluso después de reiniciar el emulador.

**Versión de portafolio. El código completo es privado; disponible para revisión en entrevista.** Esta edición utiliza identificadores ficticios y datos locales.

## Vista previa

`[CAPTURA_1]` · Contador inicial.  
`[CAPTURA_2]` · Resultado después de simular una visita.

## Ejecución local

Requisitos: Node.js y npm. La verificación de esta edición se realizó con Node.js 26.13.1 en Windows. El repositorio previsto para publicación manual es `kidjsx_site-showcase`. Una vez disponible allí:

```powershell
git clone https://github.com/juanjosealvaradolagunes/kidjsx_site-showcase.git
cd kidjsx_site-showcase
```

Desde la carpeta del proyecto:

```powershell
npm ci
Copy-Item .env.example .env
npm run dev
```

Abre `http://127.0.0.1:8787` y pulsa **Simular una visita**. Cada pulsación genera una sesión de muestra. Al consultar o recargar la página, las cifras se conservan. La configuración predeterminada ya incluye el sitio `demo` y los orígenes de desarrollo. La copia del archivo de ejemplo permite cambiarlos. Wrangler guarda el estado del emulador en `.wrangler/`, excluido de Git.

## Funcionalidades y arquitectura

| Entrada | Comportamiento |
|---|---|
| `GET /` | Muestra las sesiones y vistas del primer sitio configurado. |
| `POST /registrar` | Registra una visita ficticia desde el formulario y vuelve al contador. |
| `GET /api/v1/sites/demo/counter` | Devuelve el identificador de sitio y los dos totales. |
| `POST /api/v1/sites/demo/visits` | Acepta JSON con un `sessionId` de formato UUID y un `path` opcional. Repetir el UUID añade una vista a la misma sesión. |
| `GET /healthz` | Devuelve el estado de disponibilidad del Worker. |

Los envíos requieren un origen permitido. La API valida el sitio, el tipo de contenido, el tamaño de la petición y el identificador de sesión. La ruta normalizada se devuelve en la respuesta. El almacenamiento local contiene el UUID ficticio y el número de vistas asociadas.

```mermaid
flowchart LR
    P[Formulario local] --> W[Worker en TypeScript]
    A[Cliente HTTP] --> W
    W --> D[Durable Object por sitio]
    D --> S[(SQLite local)]
    W --> R[HTML o JSON]
```

**Stack:** TypeScript, Cloudflare Workers, Durable Objects, SQLite, Wrangler y Vitest. Las pruebas de integración usan el runtime local de Workers.

## Compilación y pruebas

```powershell
npm run build
npm test
```

La compilación genera las declaraciones de tipos, comprueba TypeScript y empaqueta en `dist/` mediante un ensayo local de Wrangler. La suite comprueba validación, orígenes, estados HTTP, reenvíos, concurrencia y envío del formulario. En Windows, si el emulador informa `SQLITE_CANTOPEN` desde una carpeta temporal muy profunda, configura una carpeta temporal local de ruta corta para esa sesión.

## Decisiones técnicas y aprendizaje

El UUID representa una sesión de muestra. SQLite aplica la unicidad del identificador y actualiza el número de vistas en una sola sentencia. Las pruebas concurrentes comprueban que dos solicitudes con el mismo UUID cuentan como una visita, mientras que dos UUID diferentes cuentan como dos. Separar estos totales hace visible la diferencia entre visitar y recargar.

El formulario usa una redirección después de registrar. Esto permite refrescar la confirmación visual sin reenviar el alta. La demo funciona sin analítica de producción ni cuentas externas.

## English

This local portfolio demo tracks fictional visits and page views with a TypeScript Worker and a SQLite-backed Durable Object. Run `npm ci` and `npm run dev`, then open `http://127.0.0.1:8787`. Use `npm run build` and `npm test` to verify the bundle and the HTTP behavior.

## Autor

Juan Jose Alvarado Lagunes · [Portafolio](https://universotjsx.com) · [GitHub](https://github.com/juanjosealvaradolagunes) · [LinkedIn](https://www.linkedin.com/in/juan-jose-alvarado-lagunes-16b56729b).

## Licencia

Todos los derechos reservados. Consulta [LICENSE](LICENSE).
