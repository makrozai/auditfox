# Contribuir

Gracias por querer mejorar Auditfox.

## Antes de abrir un issue

- Revisá que no exista uno igual.
- Incluí versión de Node, sistema operativo y el comando exacto que ejecutaste.
- Si es un problema visual, adjuntá captura del dashboard o del PDF.

## Pull requests

1. Hacé un fork y creá una rama descriptiva.
2. Mantené el alcance chico: un cambio por PR.
3. Ejecutá `npm run check` antes de abrir el PR.
4. Si agregás una funcionalidad, actualizá el README y los ejemplos.
5. No incluyas la carpeta `reports/` ni datos de clientes.

## Estilo

- JavaScript moderno (ESM) en `scripts/`.
- Copy del informe en español claro, sin jerga innecesaria.
- Código y comentarios técnicos en inglés.
- Colores de marca centralizados en `config/brand.json`, `scripts/lib/svg-charts.mjs` y el objeto `C` de los renderers.

## Seguridad

No publiques detalles explotables en issues. Seguí `SECURITY.md`.
