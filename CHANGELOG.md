# Changelog

Todas las versiones relevantes de Auditfox.

## [0.1.0] — 2026-12-01

Primera versión pública.

### Agregado

- Comando único `npm run report -- <url>`: crawl, Lighthouse móvil/desktop, compilación y render.
- Informe A4 full-bleed con portada, estado, experiencia, balance, hallazgos, plan, tecnología, seguridad, competencia y anexo.
- Presentación 16:9 generada desde los mismos datos.
- Dashboard HTML con pestañas, filtros, contadores animados, copiar snippets, imprimir y pantalla completa.
- Detección de stack (servidor, CMS, ecommerce, framework, CDN, analítica, marketing, soporte, pagos, fuentes).
- Balance a favor/en contra y matriz impacto/esfuerzo.
- Chequeo pasivo de seguridad con `--security --authorized`: headers, TLS, cookies, contenido mixto, soft-404 y rutas sensibles.
- Comparación opcional con un competidor vía Lighthouse (`--competitor`).
- QR configurable (`--report-url`) y ZIP de entregables (`--zip`).
- Tailwind local (`tailwind-runtime.js`) para que el dashboard funcione sin internet.
- README, SECURITY, CONTRIBUTING, LICENSE MIT y CI de GitHub Actions.

### Corregido

- `robotsBlocked` de crawlie se interpretaba como booleano cuando podía ser un arreglo vacío; los sitios sin bloqueo se marcaban como “escondidos”.
- Los CLIs de crawlie, Unlighthouse y Lighthouse se ejecutan con Node directamente, sin `shell`, para evitar inyección de comandos con URLs externas en Windows.
- Actualizado `cross-spawn` (vulnerabilidad crítica en Windows) mediante `npm audit fix`.
