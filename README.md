<p align="center">
  <img src="logo.png" width="96" alt="Auditfox">
</p>

<h1 align="center">Auditfox</h1>

<p align="center">
  <strong>Auditorías web que se entienden.</strong><br>
  Rendimiento, SEO, IA, accesibilidad, tecnología, seguridad pasiva y competencia en un solo informe.
</p>

<p align="center">
  <a href="https://github.com/makrozai/auditfox/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/makrozai/auditfox/actions/workflows/ci.yml/badge.svg"></a>
  <a href="LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-250d3a"></a>
  <img alt="Node 22.19+" src="https://img.shields.io/badge/node-%3E%3D22.19-250d3a">
  <img alt="Version" src="https://img.shields.io/badge/version-0.1.0-b342e8">
</p>

---

## Qué es Auditfox

Auditfox convierte una URL en un informe listo para el cliente. Mide el sitio, detecta su tecnología, revisa su superficie pública y arma un plan de acción en lenguaje simple.

Genera, en una sola corrida:

- **Informe A4** en PDF, editorial y full-bleed oscuro.
- **Presentación 16:9** en PDF para reuniones.
- **Dashboard HTML** con pestañas, filtros, animaciones y botones de copiar.
- **Markdown** editable con todo el contenido.
- **ZIP** opcional con los entregables.
- **Datos crudos** de crawlie, Unlighthouse, Lighthouse y probe.

No usa modelos de IA: todo sale de datos medidos y reglas determinísticas.

## Capturas

<p align="center">
  <img src="docs/dashboard.png" alt="Dashboard de Auditfox" width="92%">
</p>

<p align="center">
  <img src="docs/informe-a4.png" alt="Informe A4" width="42%">
</p>

<p align="center">
  <img src="docs/presentacion.png" alt="Presentación 16:9" width="82%">
</p>

## Requisitos

- **Node.js 22.19 o superior** (`node -v`). Recomendado: Node 24.
- **npm**.
- **Chrome/Chromium** para Lighthouse. Puppeteer lo descarga al instalar; si falta, se resuelve con un comando.
- Conexión a internet para auditar un sitio en vivo.

## Instalación

```bash
git clone https://github.com/makrozai/auditfox.git
cd auditfox
npm install
npm run check
```

`npm run check` valida la sintaxis de todos los módulos.

## Uso rápido

```bash
npm run report -- https://cliente.com
```

Ese comando hace todo: probe de cabeceras, crawl con crawlie, Lighthouse móvil y desktop, detección de tecnología, compilación del modelo y generación de Markdown, dashboard y PDFs en una carpeta nueva con fecha y hora.

### El comando completo

En PowerShell (Windows), usá el acento grave `` ` `` al final de cada línea:

```powershell
npm run report -- https://cliente.com `
  --client "Nombre del cliente" `
  --security --authorized `
  --competitor https://competencia.com `
  --zip --open
```

En cmd.exe, macOS o Linux, todo en una línea:

```bash
npm run report -- https://cliente.com --client "Nombre del cliente" --security --authorized --competitor https://competencia.com --zip --open
```

### Regenerar sin volver a crawlear

Útil cuando solo cambió el diseño, el copy o la marca:

```bash
npm run report -- --from-existing reports/www.cliente.com-2026-12-01-05-30
```

### Versión rápida

```bash
npm run report -- https://cliente.com --fast
```

Limita el crawl a 25 páginas. Ideal para una primera revisión.

## Opciones

| Opción | Qué hace |
| :--- | :--- |
| `--client "Nombre"` | Muestra “Preparado para …” en portada, dashboard y presentación. |
| `--report-url https://...` | URL pública del dashboard. El QR del informe abre esa URL. Si no se indica, el QR abre el sitio auditado. |
| `--competitor https://...` | Corre Lighthouse sobre la portada del competidor y agrega una sección comparativa. |
| `--security` | Activa el chequeo pasivo de seguridad. **Exige `--authorized`.** |
| `--authorized` | Confirma que tenés autorización del propietario del sitio para el chequeo de seguridad. |
| `--open` | Abre el dashboard al terminar. |
| `--zip` | Genera `reporte-completo.zip` dentro de la carpeta de salida. |
| `--fast` | Reduce el crawl a 25 páginas para iterar rápido. |
| `--max-pages N` | Límite de páginas del crawl (por defecto 500). |
| `--out <carpeta>` | Carpeta de salida. Si no se indica, se crea `reports/<host>-<fecha>-<hora>`. |
| `--from-existing <carpeta>` | Regenera desde una auditoría existente sin volver a crawlear. |
| `--lang es` | Reservado para futuras traducciones. El contenido actual está en español. |

> Cada corrida crea una carpeta nueva con fecha y hora. Nunca pisa un informe anterior.

## Qué se genera

```
reports/<host>-<fecha>-<hora>/
├── AUDITORIA_COMPLETA.md      Texto completo, editable
├── dashboard.html             Panel interactivo con pestañas
├── informe-a4.pdf             Informe editorial A4
├── presentacion-cliente.pdf   Presentación 16:9
├── tailwind-runtime.js        Estilos offline del dashboard
├── reporte-completo.zip       Entregables (con --zip)
└── raw/
    ├── crawlie/
    ├── unlighthouse-mobile/
    ├── unlighthouse-desktop/
    ├── competitor/
    └── probe.json
```

> `reports/` está ignorada por Git a propósito: contiene capturas y datos del sitio auditado. No la subas a un repositorio público sin permiso del cliente.

Si compartís el dashboard, compartí también `tailwind-runtime.js`: así se ve bien incluso sin internet.

## Cómo leer el informe

| Sección | Qué responde |
| :--- | :--- |
| 1 · Estado actual | Cómo está el sitio hoy, en cuatro pilares y números clave. |
| 2 · Experiencia real | Cómo se ve en celular/PC y cuánto tarda en abrir. |
| 3 · Balance | Qué ya funciona (a favor), qué frena (en contra) y la matriz impacto/esfuerzo. |
| 4 · Hallazgos | Cada problema con “qué pasa”, “por qué importa” y “cómo lo resolvemos”. |
| 5 · Plan de acción | Tres fases ordenadas por impacto. Sin fechas ni plazos. |
| 6 · Tecnología y seguridad | Stack detectado, headers, TLS, cookies, contenido mixto y rutas sensibles. |
| 7 · Competencia | Comparación opcional contra un competidor. |
| 8 · Cómo te acompaño | Servicios, pasos de trabajo, FAQ y contacto. |
| Anexo técnico | Tabla por ruta, señales técnicas, enlaces y snippets de código. |

El PDF y la presentación están pensados para personas no técnicas. El código y los detalles técnicos viven en el anexo y en el dashboard.

## Seguridad pasiva

El módulo de seguridad **solo corre con `--security --authorized`**. Está diseñado para usarse únicamente en sitios propios o con autorización escrita del propietario.

Qué revisa:

- HTTPS, HSTS, CSP, X-Frame-Options, X-Content-Type-Options, Referrer-Policy y Permissions-Policy.
- Certificado TLS (emisor y vencimiento).
- Cookies de sesión (`Secure`, `HttpOnly`, `SameSite`).
- Contenido mixto.
- Rutas públicas típicas: `/.env`, `/.git/config`, `/backup.zip`, `/phpinfo.php`, `/server-status`, `/composer.json`, `/package.json`, `/wp-login.php`, `/admin`, `/login`.
- Soft-404 para no generar falsos positivos.

Qué **no** hace:

- No intenta iniciar sesión.
- No prueba contraseñas ni fuerza bruta.
- No explota vulnerabilidades.
- No modifica nada en el sitio.

Leé [`SECURITY.md`](SECURITY.md) antes de usar el módulo. Un login público no es una vulnerabilidad por sí mismo; un archivo sensible expuesto sí es una señal roja.

## Competencia

Con `--competitor https://...` se corre **un solo Lighthouse** sobre la portada del competidor y se detecta su stack público. No se crawlea su sitio completo ni se guarda contenido extenso.

La comparación es orientativa: misma métrica, misma condición (celular), portada contra portada.

## Personalización

### Marca y contacto

Editá `config/brand.json`:

```json
{
  "author": "makrozai",
  "name": "Marco Condori",
  "company": "makrozai",
  "github": "https://github.com/makrozai",
  "role": "Front Developer & UX Designer · Performance, SEO & Experiencia Web",
  "experience": "En GitHub desde 2016 · 55 repositorios públicos",
  "ctaLabel": "Contactar en GitHub (@makrozai)",
  "ctaUrl": "https://github.com/makrozai",
  "palette": {
    "bg": "#250d3a",
    "surface": "#371357",
    "surfaceAlt": "#5e1d89",
    "accent": "#b342e8",
    "soft": "#eb99ff",
    "highlight": "#fffaca"
  }
}
```

El CTA siempre cae a `github` si `ctaUrl` no es una URL válida.

### Logos

- `logo.svg`: marca transparente. Se usa como marca de agua y acento.
- `logo.png`: versión con fondo. Se usa como avatar/sello en portadas, headers y perfiles.

### Colores

La paleta vive en tres lugares y deben coincidir:

1. `config/brand.json` → `palette`.
2. `scripts/lib/svg-charts.mjs` → colores de iconos y gráficos.
3. `scripts/lib/render-pdfs.mjs` y `render-dashboard.mjs` → objeto `C`.

## Estructura del proyecto

```
scripts/
├── audit.mjs                 Orquestador: flags, crawl, seguridad, competencia, render, zip
├── check-syntax.mjs          Validación de sintaxis
└── lib/
    ├── build-findings.mjs    Modelo: hallazgos, pilares, balance, fases, matriz
    ├── detect-stack.mjs      Huellas de tecnologías (HTML, headers, cookies)
    ├── security-audit.mjs    Chequeo pasivo de seguridad
    ├── competitor.mjs        Lighthouse de la portada del competidor
    ├── extract-data.mjs      Lectura de crawlie y Unlighthouse
    ├── render-pdfs.mjs       Informe A4 y presentación 16:9
    ├── render-dashboard.mjs  Dashboard HTML interactivo
    ├── render-markdown.mjs   Informe Markdown
    └── svg-charts.mjs        Iconos y gráficos vectoriales
config/
└── brand.json                Marca, contacto y paleta
docs/                         Capturas para el README
logo.svg / logo.png           Marca
```

## Verificación y CI

```bash
npm run check
```

Valida la sintaxis de todos los módulos. GitHub Actions ejecuta lo mismo en cada push y pull request (`.github/workflows/ci.yml`).

Para una verificación funcional, generá un informe de prueba:

```bash
npm run report -- https://example.com --out reports/prueba
```

y abrí `reports/prueba/dashboard.html`.

## Problemas comunes

**Lighthouse o Unlighthouse fallan por Chrome.**
```bash
npx puppeteer browsers install chrome
```

**El dashboard se ve sin estilos.**
Falta `tailwind-runtime.js` al lado del HTML. Se descarga automáticamente en cada corrida; si no hay internet, el HTML cae al CDN. Mantené ambos archivos juntos.

**El chequeo de seguridad no corre.**
Necesita `--security --authorized`. Sin `--authorized`, el comando se detiene con un mensaje claro.

**Quiero regenerar sin internet.**
Usá `--from-existing`. El crawl y los PDFs se regeneran; el stack y la seguridad necesitan acceso al sitio y se muestran como “no solicitado” o “no identificado”.

**El ZIP no se crea.**
En Windows usa PowerShell (`Compress-Archive`); en macOS/Linux requiere `zip` instalado. El resto de los entregables se genera igual.

**Dos corridas el mismo día.**
No se pisan: cada salida lleva fecha y hora.

## Roadmap

- Tests con fixtures de crawlie/Unlighthouse (sin red).
- CLI global (`bin`) para `npx auditfox`.
- Publicación en npm como `@makrozai/auditfox`.
- Plantillas de marca por cliente.
- Historial comparativo entre auditorías de un mismo sitio.
- Exportación nativa a PPTX.
- Demo pública en GitHub Pages.

## Licencia

Código bajo **MIT** (ver [`LICENSE`](LICENSE)). Podés usarlo, modificarlo y distribuirlo manteniendo el aviso de copyright.

El logo, la marca **makrozai / Auditfox** y los assets `logo.svg` / `logo.png` **no** se licencian bajo MIT; son propiedad de su autor.

## Créditos

Hecho por [Marco Condori (makrozai)](https://github.com/makrozai). Se apoya en [crawlie](https://github.com/harlan-zw/crawlie), [Unlighthouse](https://unlighthouse.dev/), [Lighthouse](https://github.com/GoogleChrome/lighthouse), [Puppeteer](https://pptr.dev/) y [qrcode](https://github.com/soldair/node-qrcode).

<p align="center">
  <sub>Hecho con datos reales, no con promesas.</sub>
</p>
