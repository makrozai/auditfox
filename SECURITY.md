# Seguridad y uso responsable

## Versiones soportadas

| Versión | Soporte |
| :--- | :--- |
| 0.1.x | Sí |

## Reportar una vulnerabilidad en Auditfox

Si encontrás un problema de seguridad **en la herramienta**, no abras un issue público con detalles explotables. Usá una [GitHub Security Advisory](https://github.com/makrozai/auditfox/security/advisories/new) del repositorio.

Incluí:

- Versión de Auditfox y de Node.
- Sistema operativo.
- Pasos mínimos para reproducir.
- Impacto esperado.

## Uso del módulo de seguridad

Auditfox incluye un chequeo **pasivo** de seguridad (`--security --authorized`). Está pensado exclusivamente para sitios propios o con autorización escrita del propietario.

- Solo solicita URLs públicas con `GET`/`HEAD`.
- Lee cabeceras, certificado TLS, cookies y rutas públicas típicas.
- **No** intenta iniciar sesión, probar contraseñas, hacer fuerza bruta ni explotar vulnerabilidades.
- **No** modifica nada en el sitio auditado.

Qué significa `--authorized`: confirmás que tenés permiso para ejecutar esas solicitudes contra el sitio. Si no lo tenés, no uses el módulo.

## Interpretación de resultados

- Un login público (`/admin`, `/login`) no es una vulnerabilidad por sí mismo.
- Un archivo sensible expuesto (`.env`, `.git/config`, backups) sí es una señal roja.
- Un `200` en una ruta puede ser un soft-404; Auditfox lo detecta y lo marca como `inconclusive`.
- El resultado es una **señal** para revisar, no un veredicto de auditoría de seguridad profunda.

## Datos de clientes

La carpeta `reports/` está ignorada por Git a propósito: contiene capturas, PDFs y datos del sitio auditado. No la subas a un repositorio público sin permiso del cliente.

## Licencia y marca

El código se distribuye bajo licencia MIT (ver `LICENSE`). El logo, la marca makrozai/Auditfox y los assets de `logo.svg` / `logo.png` no se licencian bajo MIT; son propiedad de su autor.
