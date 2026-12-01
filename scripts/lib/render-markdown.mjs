/**
 * Renders the client-friendly + technical Markdown report (AUDITORIA_COMPLETA.md).
 */
export function renderMarkdownReport(model) {
  const {
    targetUrl,
    host,
    auditedAt,
    signature,
    executiveDiagnosis,
    pillars,
    roadmap,
    services,
    crawlie,
    mobile,
    desktop,
    probe,
    routes,
    findings,
    visibility,
    prosCons,
    quadrants,
    technology,
    security,
    competitor,
  } = model;

  const avgResp = crawlie.summary.avgResponseMs ?? '—';

  const pillarsMd = pillars
    .map((p) => `| **${p.name}** | **${p.score}/100** | ${p.status} | ${p.summary} |`)
    .join('\n');

  const findingsCommercialMd = findings
    .map(
      (f, i) => `### ${i + 1}. [${f.priority}] ${f.title}
- **Dónde se detectó:** ${f.affected}
- **Qué está pasando:** ${f.businessProblem}
- **Por qué te perjudica:** ${f.businessImpact}
- **Cómo lo solucionamos:** ${f.howWeFix}
- **Para mantenerlo:** ${f.futureRecommendation}
`
    )
    .join('\n');

  const roadmapMd = roadmap
    .map(
      (r) => `### ${r.phase}
> ${r.goal}
${r.items.length ? r.items.map((it) => `- ${it}`).join('\n') : '- Seguimiento y control continuo de calidad.'}
`
    )
    .join('\n');

  const servicesMd = services
    .map((s) => `| **${s.tier}** | ${s.scope} | ${s.outcome} |`)
    .join('\n');

  const routeRows = routes
    .map((r) => {
      const m = r.mobile;
      const d = r.desktop;
      return `| \`${r.path}\` | ${m?.performance ?? '—'} | ${d?.performance ?? '—'} | ${m?.cwv?.lcpText ?? '—'} | ${d?.cwv?.lcpText ?? '—'} | ${m?.cwv?.fcpText ?? '—'} | ${m?.cwv?.clsText ?? '—'} | ${m?.cwv?.tbtText ?? '—'} | ${m?.accessibility ?? d?.accessibility ?? '—'} | ${m?.seo ?? d?.seo ?? '—'} |`;
    })
    .join('\n');

  const technicalAppendix = findings
    .map(
      (f, i) => `#### ${f.priority}.${i + 1} ${f.title}
\`\`\`${f.codeLang}
${f.code}
\`\`\`
`
    )
    .join('\n');

  const prosMd = (prosCons?.pros || []).map((p) => `- **${p.title}:** ${p.detail}`).join('\n') || '- Sin fortalezas registradas.';
  const consMd = (prosCons?.cons || []).map((c) => `- **${c.title}:** ${c.detail}`).join('\n') || '- Sin frenos registrados.';
  const matrixMd = (quadrants || [])
    .map((q) => `**${q.title}** (${q.hint}): ${q.items.length ? q.items.map((f) => `${f.priority} ${f.shortTitle}`).join(' · ') : 'sin puntos'}`)
    .join('\n\n');
  const techMd = (technology?.items || []).map((t) => `- **${t.name}** · ${t.category}`).join('\n') || '- No se pudieron identificar tecnologías públicas.';
  const securityMd = (security?.checks || [])
    .map((c) => `- **${c.label}:** ${c.status === 'ok' ? 'OK' : c.status === 'fail' ? 'Falla' : 'Revisar'} — ${c.detail || ''}`)
    .join('\n');
  const exposuresMd = (security?.exposures || [])
    .filter((e) => ['exposed', 'panel', 'inconclusive', 'protected'].includes(e.status))
    .map((e) => `- \`${e.path}\`: ${e.status} — ${e.detail}`)
    .join('\n');
  const competitorMd = competitor
    ? competitor.error
      ? competitor.error
      : `| Indicador | Tú (${host}) | ${competitor.host} |
| :--- | :---: | :---: |
| Rendimiento | ${mobile.averages.performance ?? '—'} | ${competitor.scores?.performance ?? '—'} |
| Accesibilidad | ${mobile.averages.accessibility ?? '—'} | ${competitor.scores?.accessibility ?? '—'} |
| Buenas prácticas | ${mobile.averages.bestPractices ?? '—'} | ${competitor.scores?.bestPractices ?? '—'} |
| SEO | ${mobile.averages.seo ?? '—'} | ${competitor.scores?.seo ?? '—'} |`
    : null;

  return `# Diagnóstico Web y Plan de Mejora Integral

**Sitio Auditado:** ${targetUrl}  
**Fecha de Emisión:** ${auditedAt}  
**Elaborado por:** **${signature.name}** ([${signature.author}](${signature.url})) — *${signature.role}*  
**Contacto / GitHub:** ${signature.url} · *${signature.experience}*  

---

## 1. ¿En qué estado está tu web hoy?

${executiveDiagnosis}

### Resumen por Pilares Clave

| Pilar Evaluado | Puntaje | Estado | Qué significa para tu negocio |
| :--- | :---: | :---: | :--- |
${pillarsMd}

### Indicadores Principales (${crawlie.pages.length} páginas revisadas · ${routes.length} rutas medidas)
- **Rendimiento Celular / PC:** **${mobile.averages.performance ?? '—'}/100** en celulares · **${desktop.averages.performance ?? '—'}/100** en computadoras
- **Tiempos promedio en celulares:** Primer vistazo **${fmtMs(mobile.averages.fcpMs)}** · Página lista **${fmtMs(mobile.averages.lcpMs)}**
- **Tiempo de respuesta del servidor:** **${avgResp} ms**
- **Páginas visibles para Google:** **${visibility?.indexable ?? crawlie.summary.indexablePages ?? 0}** de **${visibility?.total ?? crawlie.summary.totalPages ?? crawlie.pages.length}**${visibility?.blocked ? ' · acceso bloqueado hoy' : ''}

---

## 2. Experiencia real

- **Primer vistazo en celular:** ${fmtMs(mobile.averages.fcpMs)} · ideal ≤ 1.8 s
- **Página completa en celular:** ${fmtMs(mobile.averages.lcpMs)} · ideal ≤ 2.5 s
- **Primer vistazo en computadora:** ${fmtMs(desktop.averages.fcpMs)} · ideal ≤ 1.8 s
- **Página completa en computadora:** ${fmtMs(desktop.averages.lcpMs)} · ideal ≤ 2.5 s

El PDF incluye las capturas reales de celular y computadora, más el detalle visual de la espera.

---

## 3. Balance: a favor y en contra

### A favor
${prosMd}

### En contra
${consMd}

### Prioridades: impacto vs. esfuerzo

${matrixMd}

---

## 4. Puntos en Contra, Por Qué Importan y Cómo Mejorarlos

${findingsCommercialMd}

---

## 5. Plan de Acción Paso a Paso

Orden por impacto. Sin fechas ni plazos: solo las fases y sus pasos.

${roadmapMd}

---

## 6. Tecnología y seguridad

### Con qué está hecha tu web
${techMd}

### Postura de seguridad
${security ? securityMd : 'Chequeo no solicitado. Se activa con `--security --authorized`.'}

${security ? `### Rutas públicas revisadas\n${exposuresMd || '- Sin rutas sensibles en la muestra revisada.'}\n\n> ${security.note}` : ''}

---

${competitorMd ? `## 7. Comparación con tu competencia\n\n${competitorMd}\n\n---\n\n` : ''}

## ${competitorMd ? '8' : '7'}. ¿Cómo te acompaño? (**${signature.name} · ${signature.author}**)

Podés entregarle este documento a tu equipo interno, o trabajar directamente conmigo para implementar todas las mejoras de principio a fin sin frenar tu operación diaria.

| Etapa de Trabajo | Qué Incluye | Qué Logramos |
| :--- | :--- | :--- |
${servicesMd}

👉 **Siguiente paso:** [${signature.ctaLabel}](${signature.ctaUrl})

---

## Anexo Técnico (Detalle para Desarrolladores)

### A.1. Cabeceras HTTP y Datos Estructurales
- **HSTS:** \`${probe?.headers?.['strict-transport-security'] || 'Ausente'}\`
- **Content-Security-Policy:** \`${probe?.headers?.['content-security-policy'] || 'Ausente'}\`
- **X-Frame-Options:** \`${probe?.headers?.['x-frame-options'] || 'Ausente'}\`
- **X-Robots-Tag:** \`${probe?.headers?.['x-robots-tag'] || 'No presente'}\`
- **Imágenes sin atributo \`alt\`:** ${crawlie.totalImagesMissingAlt} en ${crawlie.pagesWithMissingAlt} páginas
- **Entidades Schema.org:** ${Object.entries(crawlie.schemaCounts).map(([k, v]) => `${k} (${v})`).join(', ') || 'Ninguna'}

### A.2. Salud Completa por Ruta (${routes.length} rutas)

| Ruta | Perf M | Perf D | LCP (M) | LCP (D) | FCP (M) | CLS (M) | TBT (M) | A11y | SEO |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
${routeRows}

### A.3. Soluciones Técnicas Listas para Aplicar

${technicalAppendix}

---

*Auditoría elaborada y firmada por **${signature.name} ([${signature.author}](${signature.url}))**. Generado con **Auditfox**.*
`;
}

function fmtMs(ms) {
  if (ms === null || ms === undefined) return '—';
  return ms >= 1000 ? `${(ms / 1000).toFixed(2)} s` : `${Math.round(ms)} ms`;
}
