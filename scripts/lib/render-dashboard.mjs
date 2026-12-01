import { svgIcon, svgPhasePath } from './svg-charts.mjs';

const C = {
  bg: '#250d3a',
  surface: '#371357',
  surfaceDeep: '#2b0f45',
  line: '#4d1874',
  lineSoft: '#5e1d89',
  accent: '#b342e8',
  soft: '#eb99ff',
  highlight: '#fffaca',
  alert: '#ff7a9c',
};

const PRIORITY = {
  P0: { label: 'P0 · Urgente', color: C.alert, badge: 'bg-[#ff7a9c]/15 text-[#ffd0dc] border border-[#ff7a9c]/60' },
  P1: { label: 'P1 · Importante', color: C.accent, badge: 'bg-[#b342e8]/25 text-[#fffaca] border border-[#b342e8]' },
  P2: { label: 'P2 · Mejora', color: C.highlight, badge: 'bg-[#fffaca]/15 text-[#fffaca] border border-[#fffaca]/40' },
  P3: { label: 'P3 · Mejora menor', color: C.soft, badge: 'bg-[#eb99ff]/15 text-[#eb99ff] border border-[#eb99ff]/40' },
};

function tone(score) {
  if (score === null || score === undefined) return { label: 'Sin datos', color: C.soft };
  if (score >= 80) return { label: 'Bien', color: C.highlight };
  if (score >= 55) return { label: 'Mejorable', color: C.soft };
  return { label: 'Urgente', color: C.alert };
}

function seconds(ms) {
  if (typeof ms !== 'number' || Number.isNaN(ms)) return null;
  return ms / 1000;
}

function speedRows({ mobile, desktop }) {
  return [
    { label: 'Primer vistazo en celular', value: seconds(mobile.averages.fcpMs), ideal: 1.8 },
    { label: 'Página completa en celular', value: seconds(mobile.averages.lcpMs), ideal: 2.5 },
    { label: 'Primer vistazo en computadora', value: seconds(desktop.averages.fcpMs), ideal: 1.8 },
    { label: 'Página completa en computadora', value: seconds(desktop.averages.lcpMs), ideal: 2.5 },
  ].map((r) => {
    const value = r.value ?? 0;
    const max = Math.max(r.ideal * 2.2, value * 1.15, 3);
    return {
      ...r,
      empty: r.value === null,
      width: Math.min(100, Math.max(3, (value / max) * 100)),
      idealLeft: Math.min(97, Math.max(2, (r.ideal / max) * 100)),
      ok: value <= r.ideal,
    };
  });
}

export function renderDashboardHtml(model, { tailwindSrc = 'https://cdn.tailwindcss.com' } = {}) {
  const {
    targetUrl,
    host,
    auditedAt,
    generatedAt,
    client,
    signature,
    executiveDiagnosis,
    pillars,
    visibility,
    roadmap,
    services,
    benefits,
    prosCons,
    quadrants,
    technology,
    security,
    competitor,
    links,
    crawlie,
    mobile,
    desktop,
    routes,
    findings,
    qr,
  } = model;

  const esc = (s) =>
    String(s ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  const count = (value) => `<span class="count" data-count="${Number(value) || 0}">0</span>`;

  const pillarsHtml = pillars
    .map((p) => {
      const t = tone(p.score);
      return `<div class="rounded-2xl p-5 border border-[#4d1874] bg-[#371357]">
        <div class="flex items-center justify-between gap-2">
          <div class="flex items-center gap-2 text-[#eb99ff] font-bold text-sm">${svgIcon(p.icon, C.soft, 18)} <span>${esc(p.name)}</span></div>
          <span class="text-[11px] px-2.5 py-0.5 rounded-full border font-bold whitespace-nowrap" style="color:${t.color};border-color:${t.color};">${esc(p.status || t.label)}</span>
        </div>
        <div class="text-3xl font-black mt-2" style="color:${t.color};">${count(p.score)}<span class="text-sm text-[#eb99ff]/60 font-normal">/100</span></div>
        <div class="h-2 rounded-full bg-[#241033] overflow-hidden mt-2">
          <div class="h-full rounded-full bar-fill" style="width:${Math.max(0, Math.min(100, p.score || 0))}%;background:${t.color};"></div>
        </div>
        <p class="text-xs text-slate-200 leading-relaxed mt-3">${esc(p.summary)}</p>
      </div>`;
    })
    .join('');

  const findingsHtml = findings
    .map((f) => {
      const pr = PRIORITY[f.priority] || PRIORITY.P2;
      return `<div class="item-card ${esc(f.priority)} rounded-2xl p-5 space-y-3 border border-[#4d1874] bg-[#371357]" data-priority="${esc(f.priority)}">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <span class="${pr.badge} text-xs px-2.5 py-1 rounded-full font-bold">${esc(pr.label)} · ${esc(f.step)}</span>
          <span class="text-xs text-[#c9a9dd]">${esc(f.affected)}</span>
        </div>
        <h4 class="text-base font-bold text-white">${esc(f.title)}</h4>
        <div class="grid grid-cols-1 gap-2 text-xs text-slate-100">
          <div class="bg-[#250d3a]/80 p-2.5 rounded-lg border border-[#4d1874]"><strong class="text-[#fffaca]">Qué pasa:</strong> ${esc(f.businessProblem)}</div>
          <div class="bg-[#250d3a]/80 p-2.5 rounded-lg border border-[#4d1874]"><strong style="color:${C.alert};">Por qué importa:</strong> ${esc(f.businessImpact)}</div>
          <div class="bg-[#250d3a]/80 p-2.5 rounded-lg border border-[#4d1874]"><strong style="color:${C.highlight};">Cómo lo resolvemos:</strong> ${esc(f.howWeFix)}</div>
        </div>
        <details class="text-xs">
          <summary class="cursor-pointer text-[#eb99ff] hover:text-[#fffaca] font-semibold">Ver solución técnica para el equipo de desarrollo</summary>
          <div class="relative mt-2">
            <button data-copy="#code-${esc(f.priority)}-${findings.indexOf(f)}" class="copy-btn absolute top-2 right-2 text-[10px] px-2 py-1 rounded bg-[#5e1d89] text-white hover:bg-[#b342e8]">Copiar</button>
            <pre class="bg-[#180726] p-3 pt-9 rounded-lg text-xs text-[#fffaca] overflow-x-auto border border-[#4d1874]"><code id="code-${esc(f.priority)}-${findings.indexOf(f)}">${esc(f.code)}</code></pre>
          </div>
        </details>
      </div>`;
    })
    .join('');

  const speedHtml = speedRows(model)
    .map(
      (r) => `<div class="mb-3 last:mb-0">
        <div class="flex justify-between text-xs mb-1.5 text-slate-200">
          <span>${esc(r.label)}</span>
          <span><strong class="text-white">${r.empty ? 'Sin datos' : `${r.value.toFixed(1)} s`}</strong> <em class="not-italic text-[#c9a9dd]">· ideal ≤ ${r.ideal} s</em></span>
        </div>
        <div class="relative h-2.5 rounded-full bg-[#241033]">
          <div class="absolute left-0 top-0 h-full rounded-full bar-fill" style="width:${r.width}%;background:${r.ok ? C.highlight : C.alert};"></div>
          <div class="absolute -top-1 w-0.5 rounded bg-[#eb99ff]" style="left:${r.idealLeft}%;height:18px;"></div>
        </div>
      </div>`
    )
    .join('');

  const routesJson = JSON.stringify(
    routes.map((r) => ({
      path: r.path,
      perfM: r.mobile?.performance ?? null,
      perfD: r.desktop?.performance ?? null,
      lcpM: r.mobile?.cwv?.lcpText ?? '—',
      lcpD: r.desktop?.cwv?.lcpText ?? '—',
      fcpM: r.mobile?.cwv?.fcpText ?? '—',
      clsM: r.mobile?.cwv?.clsText ?? '—',
      tbtM: r.mobile?.cwv?.tbtText ?? '—',
      a11y: r.mobile?.accessibility ?? r.desktop?.accessibility ?? null,
      seo: r.mobile?.seo ?? r.desktop?.seo ?? null,
    }))
  );

  const techItems = technology?.items || [];
  const techCategories = [...new Set(techItems.map((t) => t.category))];
  const techHtml = techItems.length
    ? techItems
        .map(
          (t) => `<span class="inline-flex items-center gap-1.5 bg-[#2b0f45] border border-[#5e1d89] rounded-full px-3 py-1.5 text-xs text-slate-200">${svgIcon(t.icon || 'code', C.soft, 13)} <span>${esc(t.name)}</span> <b class="text-[9px] uppercase tracking-wide text-[#eb99ff]">${esc(t.category)}</b></span>`
        )
        .join('')
    : '<span class="text-xs text-[#c9a9dd]">No se pudieron identificar tecnologías públicas.</span>';

  const securityChecks = security?.checks?.length
    ? security.checks
    : [
        { label: 'Conexión segura (HTTPS)', status: String(targetUrl).startsWith('https:') ? 'ok' : 'fail', detail: 'cabecera del sitio' },
        { label: 'HSTS', status: model.probe?.headers?.['strict-transport-security'] ? 'ok' : 'warn', detail: 'header de seguridad' },
        { label: 'CSP', status: model.probe?.headers?.['content-security-policy'] ? 'ok' : 'warn', detail: 'header de seguridad' },
        { label: 'X-Frame-Options', status: model.probe?.headers?.['x-frame-options'] ? 'ok' : 'warn', detail: 'header de seguridad' },
      ];
  const secColor = (s) => (s === 'ok' ? C.highlight : s === 'fail' ? C.alert : C.soft);
  const secLabel = (s) => (s === 'ok' ? 'OK' : s === 'fail' ? 'Falla' : 'Revisar');
  const gradeColor = (g) => (g === 'A' ? C.highlight : g === 'B' ? C.soft : C.alert);
  const exposureRows = (security?.exposures || []).length
    ? security.exposures
        .map(
          (e) => `<tr class="hover:bg-[#5e1d89]/20">
            <td class="p-3 font-mono text-white">${esc(e.path)}</td>
            <td class="p-3" style="color:${e.status === 'exposed' ? C.alert : e.status === 'panel' ? C.soft : e.status === 'protected' || e.status === 'absent' ? C.highlight : '#a97fc4'};">${esc(e.status)}</td>
            <td class="p-3 text-[#c9a9dd]">${esc(e.detail)}</td>
          </tr>`
        )
        .join('')
    : `<tr><td class="p-3 text-[#c9a9dd]" colspan="3">${security?.authorized ? 'Sin rutas expuestas en la muestra revisada.' : 'Chequeo no solicitado. Se activa con --security --authorized.'}</td></tr>`;

  const compHtml = competitor
    ? competitor.error
      ? `<p class="text-sm text-[#c9a9dd]">${esc(competitor.error)}</p>`
      : (() => {
          const own = mobile.averages;
          const cmp = competitor.scores || {};
          const row = (label, a, b) => `<tr class="border-b border-[#4d1874]"><td class="p-3 text-slate-200">${esc(label)}</td><td class="p-3 text-center font-black text-white">${a ?? '—'}</td><td class="p-3 text-center font-black text-white">${b ?? '—'}</td></tr>`;
          const ownAvg = Math.round(((own.performance || 0) + (own.accessibility || 0) + (own.bestPractices || 0) + (own.seo || 0)) / 4);
          const cmpAvg = Math.round(((cmp.performance || 0) + (cmp.accessibility || 0) + (cmp.bestPractices || 0) + (cmp.seo || 0)) / 4);
          const diff = ownAvg - cmpAvg;
          return `<div class="overflow-x-auto rounded-xl border border-[#4d1874]">
            <table class="w-full text-xs">
              <thead class="bg-[#180726] text-[#eb99ff]"><tr><th class="p-3 text-left">Indicador</th><th class="p-3">Tú (${esc(host)})</th><th class="p-3">${esc(competitor.host)}</th></tr></thead>
              <tbody>
                ${row('Rendimiento', own.performance, cmp.performance)}
                ${row('Accesibilidad', own.accessibility, cmp.accessibility)}
                ${row('Buenas prácticas', own.bestPractices, cmp.bestPractices)}
                ${row('SEO', own.seo, cmp.seo)}
              </tbody>
            </table>
          </div>
          <p class="text-sm mt-4 p-3 rounded-lg border-l-2 border-[#b342e8] bg-[#b342e8]/10 text-slate-200"><strong class="text-[#fffaca]">Lectura:</strong> ${
            diff > 5
              ? `estás ${diff} puntos arriba en promedio. Sostené la ventaja y cerrá los frenos del informe.`
              : diff < -5
                ? `el competidor está ${Math.abs(diff)} puntos arriba. Con este plan podés cerrar la brecha.`
                : 'están parejos. La diferencia la marcan velocidad, contenido y confianza.'
          }</p>`;
        })()
    : `<div class="rounded-xl border border-[#4d1874] bg-[#2b0f45] p-4 text-sm text-[#c9a9dd]">La comparación con competencia no se solicitó. Se activa agregando <code class="text-[#fffaca]">--competitor https://sitio.com</code> al comando.</div>`;

  const tabs = [
    { id: 'resumen', label: 'Resumen' },
    { id: 'hallazgos', label: `Hallazgos (${findings.length})` },
    { id: 'plan', label: 'Plan' },
    { id: 'balance', label: 'Balance' },
    { id: 'tecnologia', label: 'Tecnología' },
    { id: 'seguridad', label: 'Seguridad' },
    ...(competitor ? [{ id: 'competencia', label: 'Competencia' }] : []),
    { id: 'anexo', label: 'Anexo' },
  ];

  const tabButtons = tabs
    .map(
      (t, i) => `<button data-tab-btn="${t.id}" class="tab-btn ${i === 0 ? 'active' : ''} px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap">${esc(t.label)}</button>`
    )
    .join('');

  return `<!DOCTYPE html>
<html lang="es" class="dark">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Diagnóstico web — ${esc(host)} | ${esc(signature.author)}</title>
  <script src="${esc(tailwindSrc)}"></script>
  <script>if (!window.tailwind) { var s = document.createElement('script'); s.src = 'https://cdn.tailwindcss.com'; document.head.appendChild(s); }</script>
  <style>
    body { background-color: ${C.bg}; color: #f6f1fa; font-family: system-ui, -apple-system, sans-serif; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    .tab-section { display: none; }
    .tab-section.active { display: block; }
    .tab-btn { color: #c9a9dd; border: 1px solid transparent; background: #2b0f45; }
    .tab-btn:hover { color: #fff; border-color: ${C.lineSoft}; }
    .tab-btn.active { color: ${C.bg}; background: ${C.highlight}; border-color: ${C.highlight}; }
    .bar-fill { transition: width 900ms ease; }
    @media print {
      .no-print { display: none !important; }
      .tab-section { display: block !important; }
      .tab-section + .tab-section { page-break-before: always; }
    }
  </style>
</head>
<body class="p-6 md:p-10 max-w-7xl mx-auto space-y-8">
  <header class="flex flex-col md:flex-row justify-between items-start md:items-center border-b border-[#5e1d89] pb-6 gap-4">
    <div class="flex items-center gap-4">
      ${signature.logoPng ? `<img src="${signature.logoPng}" alt="makrozai" class="w-12 h-12 rounded-xl border border-[#5e1d89]">` : ''}
      <div>
        <div class="text-xs font-bold tracking-wider text-[#eb99ff] uppercase">Diagnóstico web y plan de mejora · ${esc(generatedAt || auditedAt)}</div>
        <h1 class="text-2xl md:text-3xl font-extrabold tracking-tight mt-0.5 text-white">${esc(host)}</h1>
        <p class="text-[#c9a9dd] text-xs mt-1">Sitio: <code class="text-[#fffaca] bg-[#371357] px-2 py-0.5 rounded">${esc(targetUrl)}</code>${client ? ` · Preparado para <strong class="text-white">${esc(client)}</strong>` : ''} · Por <strong class="text-white">${esc(signature.name)}</strong></p>
      </div>
    </div>
    <div class="flex flex-wrap items-center gap-2 no-print">
      <button onclick="window.print()" class="inline-flex items-center gap-2 bg-[#371357] border border-[#5e1d89] hover:border-[#b342e8] text-white font-bold text-xs px-4 py-3 rounded-xl">${svgIcon('printer', C.soft, 15)} Imprimir / PDF</button>
      <button onclick="toggleFullscreen()" class="inline-flex items-center gap-2 bg-[#371357] border border-[#5e1d89] hover:border-[#b342e8] text-white font-bold text-xs px-4 py-3 rounded-xl">${svgIcon('eye', C.soft, 15)} Pantalla completa</button>
      <a href="${esc(signature.ctaUrl)}" target="_blank" rel="noopener" class="inline-flex items-center gap-2 bg-[#b342e8] hover:bg-[#9b2ed0] text-white font-bold text-xs px-5 py-3 rounded-xl shadow-lg">${svgIcon('github', '#ffffff', 16)} <span>${esc(signature.ctaLabel)}</span></a>
    </div>
  </header>

  <nav class="flex gap-2 overflow-x-auto pb-1 sticky top-0 z-10 bg-[#250d3a]/95 backdrop-blur py-2 no-print">${tabButtons}</nav>

  <main class="space-y-8">
    <section id="tab-resumen" class="tab-section active space-y-8">
      <div class="rounded-2xl p-6 space-y-4 border border-[#4d1874] bg-gradient-to-br from-[#371357] to-[#250d3a]">
        <h2 class="text-lg font-bold text-[#fffaca] flex items-center gap-2">${svgIcon('eye', C.highlight, 20)} Cómo está tu web hoy</h2>
        <p class="text-slate-100 text-sm md:text-base leading-relaxed">${esc(executiveDiagnosis)}</p>
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-2">${pillarsHtml}</div>
      </div>

      <div class="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div class="rounded-2xl p-4 border border-[#4d1874] bg-[#371357]"><div class="text-[10px] uppercase tracking-wider text-[#c9a9dd]">Velocidad celular</div><div class="text-2xl font-black text-white mt-1">${count(mobile.averages.performance ?? 0)}<span class="text-xs text-[#eb99ff]/60">/100</span></div></div>
        <div class="rounded-2xl p-4 border border-[#4d1874] bg-[#371357]"><div class="text-[10px] uppercase tracking-wider text-[#c9a9dd]">Páginas visibles</div><div class="text-2xl font-black text-white mt-1">${count(visibility.indexable)}<span class="text-xs text-[#eb99ff]/60">/${visibility.total}</span></div></div>
        <div class="rounded-2xl p-4 border border-[#4d1874] bg-[#371357]"><div class="text-[10px] uppercase tracking-wider text-[#c9a9dd]">Imágenes sin describir</div><div class="text-2xl font-black text-white mt-1">${count(crawlie.totalImagesMissingAlt)}</div></div>
        <div class="rounded-2xl p-4 border border-[#4d1874] bg-[#371357]"><div class="text-[10px] uppercase tracking-wider text-[#c9a9dd]">Rutas medidas</div><div class="text-2xl font-black text-white mt-1">${count(routes.length)}</div></div>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div class="rounded-2xl p-5 space-y-4 border border-[#4d1874] bg-[#371357]">
          <h3 class="text-xs font-bold text-[#eb99ff] uppercase tracking-wider">Cuánto tarda en abrir</h3>
          ${speedHtml}
          <p class="text-[11px] text-[#c9a9dd] border-t border-[#4d1874] pt-2">La marca vertical es el tiempo ideal. Si la barra la pasa, tu cliente espera de más.</p>
        </div>
        <div class="rounded-2xl p-5 space-y-3 border border-[#4d1874] bg-[#371357]">
          <h3 class="text-xs font-bold text-[#eb99ff] uppercase tracking-wider">Así lo ve tu cliente</h3>
          <div class="grid grid-cols-2 gap-3">
            ${mobile.screenshotBase64 ? `<div><div class="text-[11px] text-[#fffaca] mb-1 font-semibold">Celular</div><img src="${mobile.screenshotBase64}" alt="Vista en celular" class="rounded-lg border border-[#5e1d89] w-full object-cover max-h-52"></div>` : ''}
            ${desktop.screenshotBase64 ? `<div><div class="text-[11px] text-[#fffaca] mb-1 font-semibold">Computadora</div><img src="${desktop.screenshotBase64}" alt="Vista en computadora" class="rounded-lg border border-[#5e1d89] w-full object-cover max-h-52"></div>` : ''}
          </div>
        </div>
        <div class="rounded-2xl p-5 space-y-3 border border-[#4d1874] bg-[#371357]">
          <h3 class="text-xs font-bold text-[#eb99ff] uppercase tracking-wider">Lo que gana tu negocio</h3>
          <div class="grid grid-cols-2 gap-3">
            ${benefits
              .map(
                (b) => `<div class="bg-[#250d3a]/70 border border-[#4d1874] rounded-xl p-3">
                  <div class="text-[#fffaca]">${svgIcon(b.icon, C.highlight, 18)}</div>
                  <div class="text-xs font-bold text-white mt-2">${esc(b.title)}</div>
                  <div class="text-[11px] text-[#c9a9dd] mt-1 leading-snug">${esc(b.text)}</div>
                </div>`
              )
              .join('')}
          </div>
        </div>
      </div>

      <div class="rounded-2xl p-6 border-2 border-[#b342e8] bg-gradient-to-r from-[#371357] via-[#5e1d89]/60 to-[#371357] flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h3 class="text-xl font-black text-white">¿Llevamos estas mejoras a tu sitio?</h3>
          <p class="text-sm text-[#c9a9dd] mt-1">Implementación directa, con una nueva auditoría de validación incluida.</p>
        </div>
        <div class="flex items-center gap-4">
          ${qr ? `<img src="${qr.dataUrl}" alt="QR" class="w-20 h-20 bg-white p-1 rounded-lg">` : ''}
          <a href="${esc(signature.ctaUrl)}" target="_blank" rel="noopener" class="inline-flex items-center gap-2 bg-[#fffaca] hover:bg-white text-[#250d3a] font-black text-sm px-5 py-3 rounded-xl whitespace-nowrap">${svgIcon('github', C.bg, 16)} ${esc(signature.ctaLabel)} →</a>
        </div>
      </div>
    </section>

    <section id="tab-hallazgos" class="tab-section space-y-4">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <h2 class="text-xl font-bold text-white">Qué te frena y cómo lo resolvemos</h2>
        <div class="flex flex-wrap gap-2 no-print">
          <button onclick="filterPriority('all')" class="px-3 py-1 text-xs rounded-lg bg-[#5e1d89] text-white font-medium hover:bg-[#b342e8]">Todos (${findings.length})</button>
          <button onclick="filterPriority('P0')" class="px-3 py-1 text-xs rounded-lg font-medium" style="background:rgba(255,122,156,.15);color:#ffd0dc;border:1px solid #ff7a9c;">P0 Urgente</button>
          <button onclick="filterPriority('P1')" class="px-3 py-1 text-xs rounded-lg font-medium" style="background:rgba(179,66,232,.3);color:#fffaca;border:1px solid #b342e8;">P1 Importante</button>
          <button onclick="filterPriority('P2')" class="px-3 py-1 text-xs rounded-lg font-medium" style="background:rgba(255,250,202,.15);color:#fffaca;border:1px solid rgba(255,250,202,.4);">P2 Mejora</button>
          <button onclick="filterPriority('P3')" class="px-3 py-1 text-xs rounded-lg font-medium" style="background:rgba(235,153,255,.15);color:#eb99ff;border:1px solid rgba(235,153,255,.4);">P3 Mejora menor</button>
        </div>
      </div>
      <div class="grid grid-cols-1 md:grid-cols-2 gap-4">${findingsHtml}</div>
    </section>

    <section id="tab-plan" class="tab-section space-y-5">
      <h2 class="text-xl font-bold text-white">Plan de acción, paso a paso</h2>
      <p class="text-xs text-[#c9a9dd]">Tres fases ordenadas por impacto. Sin fechas ni plazos: solo el orden que conviene seguir.</p>
      <div class="rounded-xl border border-[#4d1874] bg-[#250d3a]/60 p-3">${svgPhasePath({ phases: roadmap })}</div>
      <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
        ${roadmap
          .map(
            (r) => `<div class="bg-[#250d3a]/80 border border-[#4d1874] rounded-xl p-4 space-y-2" style="border-top:3px solid ${r.color};">
              <div class="text-[11px] font-extrabold uppercase tracking-wider" style="color:${r.color};">${esc(r.phase)}</div>
              <p class="text-xs text-slate-200">${esc(r.goal)}</p>
              <div class="text-[11px]" style="color:${r.color};">${esc(r.why || '')}</div>
              <ul class="text-xs text-[#eb99ff]/90 list-disc pl-4 space-y-1">${(r.items.length ? r.items : ['Seguimos controlando la calidad de tu sitio.']).map((it) => `<li>${esc(it)}</li>`).join('')}</ul>
              <div class="text-[11px] font-bold pt-2 border-t border-[#4d1874]" style="color:${r.color};">${esc(r.outcome || '')}</div>
            </div>`
          )
          .join('')}
      </div>
      <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
        ${quadrants
          .map(
            (q) => `<div class="bg-[#2b0f45] border border-[#4d1874] rounded-xl p-3" style="border-left:3px solid ${q.color};">
              <div class="flex justify-between items-baseline gap-2"><strong class="text-xs text-white">${esc(q.title)}</strong><span class="text-[10px] text-[#c9a9dd]">${esc(q.hint)}</span></div>
              <div class="mt-2 space-y-1">${(q.items.length ? q.items.map((f) => `<div class="text-[11px] text-slate-200"><b style="color:${q.color};">${esc(f.priority)}</b> ${esc(f.shortTitle)}</div>`).join('') : '<div class="text-[11px] text-[#c9a9dd]">Sin puntos.</div>')}</div>
            </div>`
          )
          .join('')}
      </div>
    </section>

    <section id="tab-balance" class="tab-section space-y-5">
      <h2 class="text-xl font-bold text-white">Balance: a favor y en contra</h2>
      <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div class="rounded-2xl p-5 border border-[#4d1874] bg-[#371357]" style="border-top:3px solid ${C.highlight};">
          <h3 class="text-sm font-black text-white mb-3">${svgIcon('check', C.highlight, 16)} A favor</h3>
          ${(prosCons.pros.length ? prosCons.pros : [{ icon: 'check', title: 'Base publicada', detail: 'El sitio está online.' }])
            .map((p) => `<div class="flex gap-2 mt-3">${svgIcon(p.icon, C.highlight, 14)}<div><div class="text-xs font-bold text-white">${esc(p.title)}</div><div class="text-[11px] text-[#c9a9dd]">${esc(p.detail)}</div></div></div>`)
            .join('')}
        </div>
        <div class="rounded-2xl p-5 border border-[#4d1874] bg-[#371357]" style="border-top:3px solid ${C.alert};">
          <h3 class="text-sm font-black text-white mb-3">${svgIcon('alert', C.alert, 16)} En contra</h3>
          ${prosCons.cons
            .map((c) => `<div class="flex gap-2 mt-3">${svgIcon(c.icon || 'alert', C.alert, 14)}<div><div class="text-xs font-bold text-white">${esc(c.title)}</div><div class="text-[11px] text-[#c9a9dd]">${esc(c.detail)}</div></div></div>`)
            .join('')}
        </div>
      </div>
      <div class="rounded-2xl p-5 border border-[#4d1874] bg-[#2b0f45]">
        <h3 class="text-sm font-bold text-white mb-2">Enlaces a revisar</h3>
        <p class="text-xs text-[#c9a9dd]">${links.broken.length} enlaces con error y ${links.redirects.length} rutas con redirecciones internas. El detalle técnico está en el anexo.</p>
        ${links.broken.length ? `<ul class="mt-2 text-[11px] text-slate-200 space-y-1">${links.broken.slice(0, 8).map((l) => `<li class="font-mono">${esc(l.url)} · HTTP ${l.status}</li>`).join('')}</ul>` : ''}
      </div>
    </section>

    <section id="tab-tecnologia" class="tab-section space-y-5">
      <h2 class="text-xl font-bold text-white">Tecnología de tu web</h2>
      <p class="text-xs text-[#c9a9dd]">Huellas públicas detectadas en el HTML, las cabeceras y las cookies. No es una auditoría de código.</p>
      <div class="rounded-2xl p-5 border border-[#4d1874] bg-[#371357] space-y-4">
        <div class="flex flex-wrap gap-2">${techHtml}</div>
        <div class="pt-3 border-t border-[#4d1874] text-xs text-[#c9a9dd]"><strong class="text-[#eb99ff]">Servidor:</strong> ${esc(technology?.server || model.probe?.headers?.server || 'no identificado')}</div>
      </div>
      ${techCategories.length ? `<div class="grid grid-cols-2 md:grid-cols-4 gap-3">${techCategories.map((cat) => `<div class="rounded-xl p-3 border border-[#4d1874] bg-[#2b0f45]"><div class="text-[10px] uppercase tracking-wider text-[#c9a9dd]">${esc(cat)}</div><div class="text-xs text-white mt-1">${esc(techItems.filter((t) => t.category === cat).map((t) => t.name).join(', '))}</div></div>`).join('')}</div>` : ''}
    </section>

    <section id="tab-seguridad" class="tab-section space-y-5">
      <h2 class="text-xl font-bold text-white">Seguridad y exposición</h2>
      <div class="rounded-2xl p-5 border border-[#4d1874] bg-[#371357] flex flex-col md:flex-row gap-5 items-start">
        <div class="flex items-center gap-4">
          <div class="w-20 h-20 rounded-full flex items-center justify-center text-3xl font-black" style="background:${security?.authorized ? gradeColor(security.grade) : '#5e1d89'};color:${C.bg};">${security?.authorized ? esc(security.grade || '—') : '—'}</div>
          <div><div class="text-xs uppercase tracking-wider text-[#c9a9dd]">Postura</div><div class="text-2xl font-black text-white">${security?.authorized ? `${security.score}/100` : 'No solicitada'}</div></div>
        </div>
        <p class="text-xs text-[#c9a9dd] flex-1">${esc(security?.note || 'Chequeo pasivo, no invasivo. Solo se solicitan URLs públicas y se leen cabeceras.')}</p>
      </div>
      <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
        ${securityChecks
          .map(
            (c) => `<div class="rounded-xl p-3 border border-[#4d1874] bg-[#2b0f45] flex items-start gap-3">
              <span class="mt-0.5">${svgIcon(c.status === 'ok' ? 'check' : 'alert', secColor(c.status), 14)}</span>
              <div><div class="text-xs font-bold text-white">${esc(c.label)} <span class="text-[10px] font-bold" style="color:${secColor(c.status)};">· ${secLabel(c.status)}</span></div><div class="text-[11px] text-[#c9a9dd]">${esc(c.detail || '')}</div></div>
            </div>`
          )
          .join('')}
      </div>
      <div class="rounded-xl border border-[#4d1874] overflow-x-auto">
        <table class="w-full text-xs">
          <thead class="bg-[#180726] text-[#eb99ff]"><tr><th class="p-3 text-left">Ruta revisada</th><th class="p-3 text-left">Estado</th><th class="p-3 text-left">Detalle</th></tr></thead>
          <tbody class="divide-y divide-[#4d1874]">${exposureRows}</tbody>
        </table>
      </div>
      ${security?.soft404 ? `<p class="text-[11px] text-[#c9a9dd]">El sitio devuelve 200 en rutas inexistentes (soft-404); por eso algunas rutas quedan como “inconclusive” y requieren confirmación manual.</p>` : ''}
    </section>

    ${competitor ? `<section id="tab-competencia" class="tab-section space-y-5">
      <h2 class="text-xl font-bold text-white">Comparación con tu competencia</h2>
      <p class="text-xs text-[#c9a9dd]">Medición equivalente en celular sobre la portada de cada sitio.</p>
      ${compHtml}
    </section>` : ''}

    <section id="tab-anexo" class="tab-section space-y-5">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <h2 class="text-xl font-bold text-white">Anexo técnico: detalle por ruta (${routes.length} rutas)</h2>
        <input id="route-search" type="text" placeholder="Filtrar ruta..." class="bg-[#371357] border border-[#4d1874] rounded-lg px-3 py-1.5 text-xs text-white w-72 focus:outline-none focus:border-[#b342e8] no-print" />
      </div>
      <div class="rounded-xl overflow-x-auto border border-[#4d1874] bg-[#371357]">
        <table class="w-full text-left text-xs text-slate-200">
          <thead class="bg-[#180726] text-[#eb99ff] uppercase font-semibold border-b border-[#5e1d89]">
            <tr>
              <th class="p-3">Ruta</th><th class="p-3 text-center">Perf. celular</th><th class="p-3 text-center">Perf. PC</th>
              <th class="p-3 text-center">LCP celular</th><th class="p-3 text-center">LCP PC</th><th class="p-3 text-center">FCP celular</th>
              <th class="p-3 text-center">CLS</th><th class="p-3 text-center">TBT</th><th class="p-3 text-center">Accesibilidad</th><th class="p-3 text-center">SEO</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-[#5e1d89]/60" id="routes-table-body"></tbody>
        </table>
      </div>
      <div class="space-y-4">
        ${findings
          .map(
            (f, i) => `<div class="rounded-xl border border-[#4d1874] bg-[#371357] p-4">
              <div class="flex items-center justify-between gap-3 mb-2"><div class="text-xs font-bold text-[#fffaca]">${esc(f.priority)} · ${esc(f.shortTitle || f.title)}</div><button data-copy="#snippet-${i}" class="copy-btn no-print text-[10px] px-2 py-1 rounded bg-[#5e1d89] text-white hover:bg-[#b342e8]">Copiar</button></div>
              <pre class="bg-[#180726] p-3 rounded-lg text-[11px] text-[#fffaca] overflow-x-auto border border-[#4d1874]"><code id="snippet-${i}">${esc(f.code)}</code></pre>
            </div>`
          )
          .join('')}
      </div>
    </section>
  </main>

  <footer class="border-t border-[#5e1d89] pt-6 flex flex-col sm:flex-row justify-between items-center text-xs text-[#c9a9dd] gap-2">
    <div class="flex items-center gap-2">${signature.logoPng ? `<img src="${signature.logoPng}" alt="makrozai" class="w-6 h-6 rounded-md">` : ''} <span>Auditoría automatizada · crawlie + unlighthouse · Auditfox</span></div>
    <div>Elaborado por <strong class="text-[#fffaca]">${esc(signature.name)}</strong> · <a href="${esc(signature.url)}" target="_blank" rel="noopener" class="text-[#eb99ff] font-bold hover:underline">${esc(signature.url)}</a></div>
  </footer>

  <script>
    const routesData = ${routesJson};
    const tbody = document.getElementById('routes-table-body');
    const searchInput = document.getElementById('route-search');
    function clsScore(v) {
      if (v === null || v === undefined) return 'text-slate-400';
      if (v >= 90) return 'text-[#fffaca]';
      if (v >= 70) return 'text-[#eb99ff]';
      return 'text-[#ff9db6]';
    }
    function renderRows(filter = '') {
      const q = filter.toLowerCase().trim();
      const filtered = q ? routesData.filter(r => r.path.toLowerCase().includes(q)) : routesData;
      tbody.innerHTML = filtered.map(r => \`
        <tr class="hover:bg-[#5e1d89]/30">
          <td class="p-3 font-mono text-white">\${r.path}</td>
          <td class="p-3 text-center font-bold \${clsScore(r.perfM)}">\${r.perfM ?? '—'}</td>
          <td class="p-3 text-center font-bold \${clsScore(r.perfD)}">\${r.perfD ?? '—'}</td>
          <td class="p-3 text-center">\${r.lcpM}</td><td class="p-3 text-center">\${r.lcpD}</td>
          <td class="p-3 text-center">\${r.fcpM}</td><td class="p-3 text-center">\${r.clsM}</td>
          <td class="p-3 text-center">\${r.tbtM}</td>
          <td class="p-3 text-center font-bold \${clsScore(r.a11y)}">\${r.a11y ?? '—'}</td>
          <td class="p-3 text-center font-bold \${clsScore(r.seo)}">\${r.seo ?? '—'}</td>
        </tr>\`).join('');
    }
    if (searchInput) { searchInput.addEventListener('input', (e) => renderRows(e.target.value)); }
    renderRows();

    function animateCounters(root = document) {
      root.querySelectorAll('[data-count]').forEach((el) => {
        if (el.dataset.done) return;
        el.dataset.done = '1';
        const target = Number(el.dataset.count) || 0;
        const suffix = el.dataset.suffix || '';
        const t0 = performance.now();
        const duration = 900;
        function step(t) {
          const p = Math.min(1, (t - t0) / duration);
          const eased = 1 - Math.pow(1 - p, 3);
          el.textContent = Math.round(target * eased) + suffix;
          if (p < 1) requestAnimationFrame(step);
          else el.textContent = target + suffix;
        }
        requestAnimationFrame(step);
      });
    }
    animateCounters();

    const tabButtons = document.querySelectorAll('[data-tab-btn]');
    function showTab(id) {
      document.querySelectorAll('.tab-section').forEach((s) => s.classList.toggle('active', s.id === 'tab-' + id));
      tabButtons.forEach((b) => b.classList.toggle('active', b.dataset.tabBtn === id));
      const section = document.getElementById('tab-' + id);
      if (section) animateCounters(section);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
    tabButtons.forEach((b) => b.addEventListener('click', () => showTab(b.dataset.tabBtn)));

    function filterPriority(level) {
      document.querySelectorAll('.item-card').forEach((c) => {
        c.style.display = level === 'all' || c.classList.contains(level) ? 'block' : 'none';
      });
    }

    document.querySelectorAll('[data-copy]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const el = document.querySelector(btn.getAttribute('data-copy'));
        if (!el) return;
        try {
          await navigator.clipboard.writeText(el.textContent);
          const old = btn.textContent;
          btn.textContent = 'Copiado';
          setTimeout(() => { btn.textContent = old; }, 1500);
        } catch {
          /* clipboard unavailable */
        }
      });
    });

    function toggleFullscreen() {
      if (!document.fullscreenElement) document.documentElement.requestFullscreen?.();
      else document.exitFullscreen?.();
    }
  </script>
</body>
</html>`;
}
