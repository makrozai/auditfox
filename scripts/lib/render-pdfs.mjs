import path from 'node:path';
import puppeteer from 'puppeteer';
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
  deep: '#180726',
  text: '#f6f1fa',
  textMuted: '#c9a9dd',
  textBody: '#e6d9f2',
};

const esc = (s) =>
  String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const PRIORITY = {
  P0: { label: 'P0 · Urgente', color: C.alert },
  P1: { label: 'P1 · Importante', color: C.accent },
  P2: { label: 'P2 · Mejora', color: C.highlight },
  P3: { label: 'P3 · Mejora menor', color: C.soft },
};

function tone(score) {
  if (score === null || score === undefined) return { label: 'Sin datos', color: C.soft };
  if (score >= 80) return { label: 'Bien', color: C.highlight };
  if (score >= 55) return { label: 'Mejorable', color: C.soft };
  return { label: 'Urgente', color: C.alert };
}

function chunk(arr, size) {
  const out = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
}

function seconds(ms) {
  if (typeof ms !== 'number' || Number.isNaN(ms)) return null;
  return ms / 1000;
}

function speedRows({ mobile, desktop }) {
  const rows = [
    { label: 'Primer vistazo en celular', value: seconds(mobile.averages.fcpMs), ideal: 1.8 },
    { label: 'Página completa en celular', value: seconds(mobile.averages.lcpMs), ideal: 2.5 },
    { label: 'Primer vistazo en computadora', value: seconds(desktop.averages.fcpMs), ideal: 1.8 },
    { label: 'Página completa en computadora', value: seconds(desktop.averages.lcpMs), ideal: 2.5 },
  ];
  return rows.map((r) => {
    const value = r.value ?? 0;
    const max = Math.max(r.ideal * 2.2, value * 1.15, 3);
    return {
      ...r,
      value,
      empty: r.value === null,
      width: Math.min(100, Math.max(3, (value / max) * 100)),
      idealLeft: Math.min(97, Math.max(2, (r.ideal / max) * 100)),
      ok: value <= r.ideal,
    };
  });
}

function renderSpeedBlock(model, { compact = false } = {}) {
  return `<div class="speed">
    ${speedRows(model)
      .map(
        (r) => `<div class="speed-row">
          <div class="speed-head">
            <span>${esc(r.label)}</span>
            <span><strong>${r.empty ? 'Sin datos' : `${r.value.toFixed(1)} s`}</strong> <em>· ideal ≤ ${r.ideal} s</em></span>
          </div>
          <div class="speed-track">
            <span class="speed-fill" style="width:${r.width}%;background:${r.ok ? C.highlight : C.alert};"></span>
            <span class="speed-ideal" style="left:${r.idealLeft}%;"></span>
          </div>
        </div>`
      )
      .join('')}
    ${compact ? '' : `<div class="speed-note">La marca vertical indica el tiempo ideal. Si la barra la supera, hay margen de mejora.</div>`}
  </div>`;
}

/* ------------------------------------------------------------------ */
/* Shared fragments                                                    */
/* ------------------------------------------------------------------ */

function pageHead(model, kicker) {
  const { signature } = model;
  return `<header class="pg-head">
    <div class="pg-brand">
      ${signature.logoPng ? `<img src="${signature.logoPng}" class="pg-logo" alt="makrozai">` : ''}
      <span class="pg-word">makrozai</span>
    </div>
    <span class="pg-kicker">${esc(kicker)}</span>
  </header>`;
}

function pageFoot(model) {
  const { signature } = model;
  return `<footer class="pg-foot">
    <span>${esc(model.host)}</span>
    <span>${esc(signature.name)} · <strong>${esc(signature.url)}</strong></span>
  </footer>`;
}

function page({ model, kicker, body, cls = '' }) {
  return `<section class="page ${cls}">
    ${pageHead(model, kicker)}
    <div class="pg-body">${body}</div>
    ${pageFoot(model)}
  </section>`;
}

/* ------------------------------------------------------------------ */
/* A4 report                                                           */
/* ------------------------------------------------------------------ */

function buildA4Pages(model) {
  const {
    targetUrl, host, auditedAt, generatedAt, client, signature, executiveDiagnosis, pillars, visibility,
    roadmap, services, benefits, prosCons, quadrants, technology, security, competitor, links, qr,
    crawlie, mobile, desktop, routes, findings,
  } = model;

  const pages = [];

  // Cover
  const perfMobile = mobile.averages.performance ?? '—';
  const geoScore = crawlie.summary.geoScore ?? '—';
  pages.push(`<section class="page cover">
    <div class="cover-mark">${signature.logoSvg || ''}</div>
    <div class="cover-top">
      ${signature.logoPng ? `<img src="${signature.logoPng}" class="cover-avatar" alt="makrozai">` : ''}
      <div>
        <div class="cover-word">makrozai</div>
        <div class="cover-role">${esc(signature.role)}</div>
      </div>
    </div>
    <div class="cover-main">
      <span class="tag">Diagnóstico web y plan de mejora</span>
      <h1>Tu web puede<br>traerte más clientes</h1>
      <div class="url">${esc(targetUrl)}</div>
      <p class="cover-lead">Un informe claro, sin tecnicismos, sobre cómo ven tu sitio tus clientes, Google y las Inteligencias Artificiales. Revisamos <strong>${crawlie.pages.length} páginas</strong> y <strong>${routes.length} rutas</strong> reales.</p>
      ${client ? `<div class="cover-client">Preparado para <strong>${esc(client)}</strong></div>` : ''}
    </div>
    <div class="cover-stats">
      <div><span>Velocidad en celular</span><strong style="color:${tone(perfMobile).color};">${perfMobile}<em>/100</em></strong></div>
      <div><span>Páginas revisadas</span><strong>${crawlie.pages.length}</strong></div>
      <div><span>Preparación para IA</span><strong style="color:${tone(geoScore).color};">${geoScore}<em>/100</em></strong></div>
    </div>
    <div class="cover-highlights">
      ${findings
        .slice(0, 3)
        .map((f) => {
          const pr = PRIORITY[f.priority] || PRIORITY.P2;
          return `<div class="hl"><i style="background:${pr.color};"></i><strong>${esc(f.shortTitle)}</strong><span>${esc(f.priority)} · ${esc(f.category)}</span></div>`;
        })
        .join('')}
    </div>
    <div class="cover-toc">
      <div class="toc-title">Contenido</div>
      <div class="toc-grid">
        <span><b>1</b> Cómo está tu web hoy</span>
        <span><b>2</b> Tu web como la ve tu cliente</span>
        <span><b>3</b> Balance a favor y en contra</span>
        <span><b>4</b> Qué te frena y cómo lo resolvemos</span>
        <span><b>5</b> Plan de acción, paso a paso</span>
        <span><b>6</b> Tecnología y seguridad</span>
        ${competitor ? '<span><b>7</b> Competencia</span>' : ''}
        <span><b>${competitor ? '8' : '7'}</b> Cómo te acompaño</span>
        <span><b>A</b> Anexo técnico</span>
      </div>
    </div>
    <div class="cover-meta">
      <div><span class="meta-lbl">Generado</span><strong>${esc(generatedAt || auditedAt)}</strong></div>
      <div><span class="meta-lbl">Elaborado por</span><strong>${esc(signature.name)} · ${esc(signature.author)}</strong></div>
      <div><span class="meta-lbl">Contacto</span><strong>${esc(signature.url)}</strong></div>
    </div>
  </section>`);

  // Page 1 — state of the site
  const sev = {
    p0: findings.filter((f) => f.priority === 'P0').length,
    p1: findings.filter((f) => f.priority === 'P1').length,
    p2: findings.filter((f) => f.priority === 'P2').length,
    p3: findings.filter((f) => f.priority === 'P3').length,
  };
  pages.push(
    page({
      model,
      kicker: 'Estado actual',
      body: `
      <h2 class="h2">${svgIcon('eye', C.highlight, 19)} 1 · Cómo está tu web hoy</h2>
      <p class="section-sub">Una foto rápida, en palabras simples, de lo que ve quien entra a tu sitio.</p>
      <div class="diag">${esc(executiveDiagnosis)}</div>
      <div class="pillars">
        ${pillars
          .map((p) => {
            const t = tone(p.score);
            return `<div class="pillar">
              <div class="pillar-top">
                <span class="pillar-ic">${svgIcon(p.icon, C.soft, 15)} ${esc(p.name)}</span>
                <span class="st" style="color:${t.color};border:1px solid ${t.color};">${esc(p.status || t.label)}</span>
              </div>
              <div class="pillar-score" style="color:${t.color};">${p.score}<span>/100</span></div>
              <div class="bar"><i style="width:${Math.max(0, Math.min(100, p.score || 0))}%;background:${t.color};"></i></div>
              <p>${esc(p.summary)}</p>
            </div>`;
          })
          .join('')}
      </div>
      <div class="sev">
        <span><i class="dot" style="background:${C.alert};"></i><strong>${sev.p0}</strong> urgentes</span>
        <span><i class="dot" style="background:${C.accent};"></i><strong>${sev.p1}</strong> importantes</span>
        <span><i class="dot" style="background:${C.highlight};"></i><strong>${sev.p2}</strong> mejoras</span>
        <span><i class="dot" style="background:${C.soft};"></i><strong>${sev.p3}</strong> a vigilar</span>
        <span class="sev-note">${findings.length} puntos detectados en ${crawlie.pages.length} páginas reales.</span>
      </div>
      <div class="legend">
        <div class="legend-title">Cómo leer los puntajes</div>
        <div class="legend-row">
          <span><i class="dot" style="background:${C.alert};"></i><strong>0–54 · Urgente:</strong> frena resultados hoy.</span>
          <span><i class="dot" style="background:${C.soft};"></i><strong>55–79 · Mejorable:</strong> hay margen claro.</span>
          <span><i class="dot" style="background:${C.highlight};"></i><strong>80–100 · Bien:</strong> mantener y vigilar.</span>
        </div>
      </div>
      <div class="keystats">
        <div><span>Tiempo de respuesta</span><strong>${crawlie.summary.avgResponseMs ?? '—'} ms</strong></div>
        <div><span>Páginas visibles para Google</span><strong>${visibility.indexable}<em>/${visibility.total}</em></strong></div>
        <div><span>Imágenes sin describir</span><strong>${crawlie.totalImagesMissingAlt}</strong></div>
        <div><span>Rutas medidas</span><strong>${routes.length}</strong></div>
      </div>`,
    })
  );

  // Page 2 — what the customer sees + speed
  const shot = (data, label) =>
    data
      ? `<div class="shot"><div class="shot-lbl">${esc(label)}</div><img src="${data}" alt="${esc(label)}"></div>`
      : '';
  pages.push(
    page({
      model,
      kicker: 'Experiencia real',
      body: `
      <h2 class="h2">${svgIcon('zap', C.highlight, 19)} 2 · Tu web como la ve tu cliente</h2>
      <p class="section-sub">Así se ve en una pantalla real y cuánto tiene que esperar para ver lo importante.</p>
      <div class="shots">
        ${shot(mobile.screenshotBase64, 'Vista en celular')}
        ${shot(desktop.screenshotBase64, 'Vista en computadora')}
      </div>
      ${renderSpeedBlock(model)}
      <div class="takeaway"><strong>Lo primero a resolver:</strong> ${esc(findings[0]?.title || 'Abrir el acceso a Google y la IA')}.</div>
      <div class="wait">
        <div class="wait-title">Qué pasa mientras tu cliente espera</div>
        <div class="wait-grid">
          <div><strong>0–1 s</strong><p>Decide si el sitio parece confiable.</p></div>
          <div><strong>1–3 s</strong><p>Si no ve lo que busca, vuelve a Google.</p></div>
          <div><strong>+3 s</strong><p>Cada segundo extra suma visitas perdidas.</p></div>
        </div>
      </div>`,
    })
  );

  // Page 3 — balance: strengths, weaknesses and priorities
  pages.push(
    page({
      model,
      kicker: 'Balance',
      body: `
      <h2 class="h2">${svgIcon('trending', C.highlight, 19)} 3 · Balance: lo que ya funciona y lo que te frena</h2>
      <p class="section-sub">Una lectura honesta: tus fortalezas actuales y los frenos que conviene resolver.</p>
      <div class="balance-grid">
        <div class="balance-col good">
          <div class="balance-title">${svgIcon('check', C.highlight, 15)} A favor</div>
          ${(prosCons.pros.length ? prosCons.pros : [{ icon: 'check', title: 'Base publicada', detail: 'El sitio está online y es accesible.' }])
            .map((p) => `<div class="balance-item">${svgIcon(p.icon, C.highlight, 13)}<div><strong>${esc(p.title)}</strong><p>${esc(p.detail)}</p></div></div>`)
            .join('')}
        </div>
        <div class="balance-col bad">
          <div class="balance-title">${svgIcon('alert', C.alert, 15)} En contra</div>
          ${(prosCons.cons.length ? prosCons.cons : [{ icon: 'alert', title: 'Sin hallazgos críticos', detail: 'No se detectaron frenos importantes.', priority: 'P3' }])
            .map((c) => `<div class="balance-item">${svgIcon(c.icon || 'alert', PRIORITY[c.priority]?.color || C.alert, 13)}<div><strong>${esc(c.title)}</strong><p>${esc(c.detail)}</p></div></div>`)
            .join('')}
        </div>
      </div>
      <div class="matrix">
        <div class="matrix-title">Prioridades: impacto vs. esfuerzo</div>
        <div class="matrix-grid">
          ${quadrants
            .map(
              (q) => `<div class="quad" style="border-left-color:${q.color};">
                <div class="quad-head"><strong>${esc(q.title)}</strong><span>${esc(q.hint)}</span></div>
                ${(q.items.length
                  ? q.items.map((f) => `<div class="quad-item"><b>${esc(f.priority)}</b><span>${esc(f.shortTitle)}</span></div>`).join('')
                  : '<div class="quad-empty">Sin puntos en este cuadrante.</div>')}
              </div>`
            )
            .join('')}
        </div>
      </div>
      ${links.broken.length || links.redirects.length
        ? `<div class="plan-note" style="margin-top:4mm;"><strong>Enlaces a revisar:</strong> ${links.broken.length} con error${links.broken.length === 1 ? '' : 'es'} y ${links.redirects.length} con redirecciones internas. El detalle está en el anexo técnico.</div>`
        : ''}`,
    })
  );

  // Findings pages
  const findingCards = (items, offset) =>
    items
      .map((f, i) => {
        const pr = PRIORITY[f.priority] || PRIORITY.P2;
        return `<article class="finding" style="border-left-color:${pr.color};">
          <div class="f-top">
            <span class="pill" style="color:${pr.color};border:1px solid ${pr.color};">${esc(pr.label)}</span>
            <span class="f-where">${esc(f.affected)}</span>
          </div>
          <h3><span class="f-num">${offset + i + 1}</span> ${esc(f.title)}</h3>
          <p class="f-lead">${esc(f.businessProblem)}</p>
          <div class="f-line"><span class="f-lbl" style="color:${C.alert};">Por qué importa</span><p>${esc(f.businessImpact)}</p></div>
          <div class="f-line"><span class="f-lbl" style="color:${C.highlight};">Cómo lo resolvemos</span><p>${esc(f.howWeFix)}</p></div>
          <div class="f-line f-keep"><span class="f-lbl">Para mantenerlo</span><p>${esc(f.futureRecommendation)}</p></div>
        </article>`;
      })
      .join('');

  chunk(findings, 3).forEach((group, pageIdx) => {
    pages.push(
      page({
        model,
        kicker: `Puntos en contra · ${pageIdx + 1}`,
        body: `
        <h2 class="h2">${svgIcon('alert', C.highlight, 19)} 4 · Qué te frena y cómo lo resolvemos</h2>
        <p class="section-sub">Cada punto explica el problema en simple y la solución concreta.</p>
        <div class="findings-fill">${findingCards(group, pageIdx * 3)}</div>`,
      })
    );
  });

  // Plan page
  const phaseSvg = svgPhasePath({ phases: roadmap });
  pages.push(
    page({
      model,
      kicker: 'Plan de acción',
      body: `
      <h2 class="h2">${svgIcon('rocket', C.highlight, 19)} 5 · Plan de acción, paso a paso</h2>
      <p class="section-sub">Tres fases ordenadas por impacto. Sin fechas ni plazos: solo el orden que conviene seguir.</p>
      <div class="phase-path">${phaseSvg}</div>
      <div class="phase-grid">
        ${roadmap
          .map(
            (r) => `<div class="phase-card" style="border-top-color:${r.color};">
              <div class="phase-ic">${svgIcon(r.icon, r.color, 17)}</div>
              <h3>${esc(r.phase)}</h3>
              <p class="goal">${esc(r.goal)}</p>
              <div class="why">${svgIcon('alert', r.color, 11)}<span>${esc(r.why || '')}</span></div>
              ${(r.items.length ? r.items : ['Seguimos controlando la calidad de tu sitio.'])
                .map((it) => `<div class="chk">${svgIcon('check', r.color, 12)}<span>${esc(it)}</span></div>`)
                .join('')}
              <div class="phase-out" style="color:${r.color};">${esc(r.outcome || '')}</div>
            </div>`
          )
          .join('')}
      </div>
      <div class="plan-note"><strong>El orden importa:</strong> sin el Paso 1, las mejoras del Paso 2 no se notan en Google. Cada fase se valida con una nueva medición antes de avanzar.</div>
      <div class="benefits">
        ${benefits
          .map(
            (b) => `<div class="benefit">
              ${svgIcon(b.icon, C.highlight, 16)}
              <h4>${esc(b.title)}</h4>
              <p>${esc(b.text)}</p>
            </div>`
          )
          .join('')}
      </div>
      <div class="closing">No se trata de hacer más, sino de hacer primero lo que mueve la aguja.</div>`,
    })
  );

  // Page 6 — technology and security
  const techItems = technology?.items?.length
    ? technology.items
    : [{ name: 'No identificado', category: 'Plataforma', icon: 'code', evidence: 'sin huellas públicas' }];
  const mainTech =
    techItems.find((t) => ['CMS', 'Ecommerce', 'Framework'].includes(t.category))?.name ||
    techItems.find((t) => t.category === 'Servidor')?.name ||
    techItems[0]?.name ||
    'No identificada';
  const analytics = techItems.filter((t) => t.category === 'Analítica').map((t) => t.name);
  const secChecks = security?.checks?.length
    ? security.checks
    : [
        { label: 'Conexión segura (HTTPS)', status: String(targetUrl).startsWith('https:') ? 'ok' : 'fail', detail: String(targetUrl).startsWith('https:') ? 'activa' : 'sin HTTPS' },
        { label: 'HSTS', status: model.probe?.headers?.['strict-transport-security'] ? 'ok' : 'warn', detail: model.probe?.headers?.['strict-transport-security'] ? 'activo' : 'header ausente' },
        { label: 'CSP', status: model.probe?.headers?.['content-security-policy'] ? 'ok' : 'warn', detail: model.probe?.headers?.['content-security-policy'] ? 'activo' : 'header ausente' },
        { label: 'X-Frame-Options', status: model.probe?.headers?.['x-frame-options'] ? 'ok' : 'warn', detail: model.probe?.headers?.['x-frame-options'] || 'header ausente' },
        { label: 'X-Content-Type-Options', status: model.probe?.headers?.['x-content-type-options'] ? 'ok' : 'warn', detail: model.probe?.headers?.['x-content-type-options'] || 'header ausente' },
      ];
  const secStatusIcon = (status) => {
    const color = status === 'ok' ? C.highlight : status === 'fail' ? C.alert : status === 'warn' ? C.soft : '#a97fc4';
    return svgIcon(status === 'ok' ? 'check' : 'alert', color, 11);
  };
  const gradeColor = (g) => (g === 'A' ? C.highlight : g === 'B' ? C.soft : C.alert);
  const exposureList = (security?.exposures || []).filter((e) => ['exposed', 'panel', 'inconclusive'].includes(e.status)).slice(0, 6);

  pages.push(
    page({
      model,
      kicker: 'Tecnología y seguridad',
      body: `
      <h2 class="h2">${svgIcon('server', C.highlight, 19)} 6 · Tecnología y seguridad</h2>
      <p class="section-sub">Con qué está hecha tu web y qué tan expuesta está su superficie pública.</p>
      <div class="tech-grid">
        <div class="tech-card">
          <h3>${svgIcon('code', C.soft, 15)} Con qué está hecha tu web</h3>
          <div class="chips">
            ${techItems
              .map((t) => `<span class="chip">${svgIcon(t.icon || 'code', C.soft, 11)} <span>${esc(t.name)}</span> <b>${esc(t.category)}</b></span>`)
              .join('')}
          </div>
          <table class="tech-table">
            <thead><tr><th>Tecnología</th><th>Categoría</th><th>Evidencia</th></tr></thead>
            <tbody>
              ${techItems
                .slice(0, 8)
                .map((t) => `<tr><td>${esc(t.name)}</td><td>${esc(t.category)}</td><td>${esc(t.evidence || '—')}</td></tr>`)
                .join('')}
            </tbody>
          </table>
          <div class="tech-note"><strong style="color:${C.soft};">Servidor:</strong> ${esc(technology?.server || model.probe?.headers?.server || 'no identificado')}</div>
        </div>
        <div class="tech-card">
          <div class="sec-head">
            <h3 style="margin:0;">${svgIcon('shield', C.soft, 15)} Postura de seguridad</h3>
            ${security?.authorized
              ? `<div class="sec-grade" style="background:${gradeColor(security.grade)};">${esc(security.grade || '—')}</div>`
              : `<span style="font-size:7.4pt;color:${C.textMuted};">no solicitado</span>`}
          </div>
          <div class="sec-list">
            ${secChecks
              .slice(0, 7)
              .map((c) => `<div class="sec-row"><b>${secStatusIcon(c.status)}</b><span>${esc(c.label)}<br><em>${esc(c.detail || '')}</em></span></div>`)
              .join('')}
          </div>
          ${exposureList.length
            ? `<div class="tech-note"><strong style="color:${C.soft};">Rutas públicas revisadas:</strong> ${exposureList
                .map((e) => `${esc(e.path)} (${esc(e.status)})`)
                .join(' · ')}</div>`
            : security?.authorized
              ? `<div class="tech-note"><strong style="color:${C.highlight};">Sin archivos sensibles expuestos en las rutas revisadas.</strong></div>`
              : `<div class="tech-note">El chequeo de exposición (<code>/admin</code>, <code>/.env</code>, <code>/.git</code>) se activa con autorización del propietario.</div>`}
        </div>
      </div>
      <div class="stack-map">
        ${['Servidor', 'CMS', 'Ecommerce', 'Framework', 'Analítica', 'Marketing', 'Soporte', 'Pagos', 'CDN']
          .map((cat) => {
            const names = techItems.filter((t) => t.category === cat).map((t) => t.name);
            return `<div><span>${esc(cat)}</span><strong>${names.length ? esc(names.join(', ')) : 'No detectado'}</strong></div>`;
          })
          .join('')}
      </div>
      <div class="insights">
        <div><span>Base técnica</span><strong>${esc(mainTech)}</strong><p>Permite planificar las mejoras sin rehacer el sitio.</p></div>
        <div><span>Medición</span><strong>${esc(analytics.length ? analytics.join(', ') : 'Sin analítica detectada')}</strong><p>Sin medición no se puede saber qué mejora funciona.</p></div>
        <div><span>Seguridad</span><strong>${security?.authorized ? `${esc(security.grade || '—')} · ${security.score}/100` : 'No solicitada'}</strong><p>Los headers faltantes son la mejora más rápida de aplicar.</p></div>
      </div>
      <div class="sec-note">${esc(security?.note || 'Chequeo pasivo y no invasivo: solo se solicitan URLs públicas y se leen cabeceras. No se intentan accesos, fuerza bruta ni explotación.')}</div>`,
    })
  );

  // Page 7 — competitor
  if (competitor) {
    const own = mobile.averages;
    const cmp = competitor.scores || {};
    const row = (label, a, b, num = true) => `<tr><td>${esc(label)}</td><td class="num">${a ?? '—'}</td><td class="num">${b ?? '—'}</td></tr>`;
    if (competitor.error) {
      pages.push(
        page({
          model,
          kicker: 'Competencia',
          body: `
          <h2 class="h2">${svgIcon('target', C.highlight, 19)} 7 · Comparación con tu competencia</h2>
          <div class="plan-note">${esc(competitor.error)} Probá con otra URL o volvé a ejecutar la auditoría con conexión estable.</div>`,
        })
      );
    } else {
      const homeRoute = mobile.routes.find((r) => r.path === '/') || mobile.routes[0];
      const ownAvg = Math.round(((own.performance || 0) + (own.accessibility || 0) + (own.bestPractices || 0) + (own.seo || 0)) / 4);
      const cmpAvg = Math.round(((cmp.performance || 0) + (cmp.accessibility || 0) + (cmp.bestPractices || 0) + (cmp.seo || 0)) / 4);
      const diff = ownAvg - cmpAvg;
      const gaps = [
        { label: 'Rendimiento', own: own.performance, comp: cmp.performance },
        { label: 'Accesibilidad', own: own.accessibility, comp: cmp.accessibility },
        { label: 'Buenas prácticas', own: own.bestPractices, comp: cmp.bestPractices },
        { label: 'SEO', own: own.seo, comp: cmp.seo },
      ].map((g) => ({ ...g, delta: Math.round((g.own || 0) - (g.comp || 0)) }));
      const better = [];
      if ((cmp.performance || 0) > (own.performance || 0)) better.push(`Rendimiento: ${cmp.performance} vs ${own.performance}`);
      if ((cmp.accessibility || 0) > (own.accessibility || 0)) better.push(`Accesibilidad: ${cmp.accessibility} vs ${own.accessibility}`);
      if ((cmp.bestPractices || 0) > (own.bestPractices || 0)) better.push(`Buenas prácticas: ${cmp.bestPractices} vs ${own.bestPractices}`);
      if ((cmp.seo || 0) > (own.seo || 0)) better.push(`SEO: ${cmp.seo} vs ${own.seo}`);
      if ((competitor.metrics?.lcpMs || 99999) < (homeRoute?.cwv?.lcpMs || 99999)) better.push(`Carga más rápido: ${competitor.metrics?.lcpText} vs ${homeRoute?.cwv?.lcpText}`);
      const compTech = competitor.technology?.items || [];
      pages.push(
        page({
          model,
          kicker: 'Competencia',
          body: `
          <h2 class="h2">${svgIcon('target', C.highlight, 19)} 7 · Comparación con tu competencia</h2>
          <p class="section-sub">Medición equivalente en celular sobre la portada de cada sitio.</p>
          <div class="gaps">
            ${gaps
              .map((g) => `<div><span>${esc(g.label)}</span><strong style="color:${g.delta >= 0 ? C.highlight : C.alert};">${g.delta > 0 ? '+' : ''}${g.delta}</strong><em>${g.own ?? '—'} vs ${g.comp ?? '—'}</em></div>`)
              .join('')}
          </div>
          <table class="compare" style="margin-top:5mm;">
            <thead><tr><th>Indicador</th><th>Tú (${esc(host)})</th><th>${esc(competitor.host)}</th></tr></thead>
            <tbody>
              ${row('Rendimiento', own.performance, cmp.performance)}
              ${row('Accesibilidad', own.accessibility, cmp.accessibility)}
              ${row('Buenas prácticas', own.bestPractices, cmp.bestPractices)}
              ${row('SEO', own.seo, cmp.seo)}
              ${row('LCP celular', homeRoute?.cwv?.lcpText || '—', competitor.metrics?.lcpText || '—', false)}
              ${row('FCP celular', homeRoute?.cwv?.fcpText || '—', competitor.metrics?.fcpText || '—', false)}
              ${row('CLS', homeRoute?.cwv?.clsText || '—', competitor.metrics?.clsText || '—', false)}
              ${row('TBT', homeRoute?.cwv?.tbtText || '—', competitor.metrics?.tbtText || '—', false)}
              ${row('Servidor', technology?.server || model.probe?.headers?.server || '—', competitor.server || '—', false)}
            </tbody>
          </table>
          <div class="verdict"><strong>Lectura:</strong> ${
            diff > 5
              ? `tu sitio está ${diff} puntos por encima del competidor en promedio. La oportunidad está en sostener la ventaja y cerrar los frenos del informe.`
              : diff < -5
                ? `el competidor está ${Math.abs(diff)} puntos por encima en promedio. Con el plan de este informe podés cerrar esa brecha y superarlo.`
                : 'están parejos en promedio. La diferencia la van a marcar la velocidad, el contenido y la confianza.'
          }</div>
          <div class="tech-grid" style="margin-top:5mm;">
            <div class="tech-card">
              <h3>Lo que hacen mejor</h3>
              <ul class="compare-list">
                ${(better.length ? better : ['No se detectaron ventajas claras en los indicadores medidos.'])
                  .map((b) => `<li>${svgIcon('arrow', C.alert, 11)}<span>${esc(b)}</span></li>`)
                  .join('')}
              </ul>
            </div>
            <div class="tech-card">
              <h3>Tecnologías del competidor</h3>
              <div class="chips">
                ${(compTech.length ? compTech : [{ name: 'No identificadas', category: 'Stack', icon: 'code' }])
                  .slice(0, 8)
                  .map((t) => `<span class="chip">${svgIcon(t.icon || 'code', C.soft, 11)} <span>${esc(t.name)}</span> <b>${esc(t.category)}</b></span>`)
                  .join('')}
              </div>
              <div class="tech-note"><strong style="color:${C.soft};">Servidor:</strong> ${esc(competitor.server || 'no identificado')}</div>
            </div>
          </div>`,
        })
      );
    }
  }

  // Contribution page
  pages.push(
    page({
      model,
      kicker: 'Cómo te acompaño',
      body: `
      <h2 class="h2">${svgIcon('users', C.highlight, 19)} ${competitor ? '8' : '7'} · Cómo te acompaño</h2>
      <p class="section-sub">Puedo dejar el informe en manos de tu equipo o implementar las mejoras de principio a fin.</p>
      <div class="service-grid">
        ${services
          .map(
            (s) => `<div class="service">
              <div style="display:flex;align-items:center;gap:6px;color:${C.highlight};">${svgIcon(s.icon || 'check', C.highlight, 15)}<h3>${esc(s.tier)}</h3></div>
              <p>${esc(s.scope)}</p>
              <div class="outcome">${svgIcon('check', C.highlight, 12)} ${esc(s.outcome)}</div>
            </div>`
          )
          .join('')}
      </div>
      <div class="start-flow">
        <div class="start-step"><span>1</span><div><strong>Revisamos juntos</strong><p>Elegimos por dónde empezar según tu prioridad de negocio.</p></div></div>
        <div class="start-step"><span>2</span><div><strong>Implementamos</strong><p>Aplicamos las mejoras sin frenar tu operación diaria.</p></div></div>
        <div class="start-step"><span>3</span><div><strong>Validamos</strong><p>Medimos de nuevo y te mostramos qué cambió.</p></div></div>
      </div>
      <div class="faq">
        <div class="faq-item"><strong>¿Tengo que rehacer mi web?</strong><p>No. La mayoría de estas mejoras se aplican sobre lo que ya tenés.</p></div>
        <div class="faq-item"><strong>¿Qué necesitan de mi lado?</strong><p>Acceso al gestor del sitio y una persona de contacto para validar.</p></div>
        <div class="faq-item"><strong>¿Cómo sé que funcionó?</strong><p>Repetimos la misma medición y comparamos antes y después.</p></div>
      </div>
      <div class="cta">
        <div>
          <h3>¿Llevamos estas mejoras a tu sitio?</h3>
          <p>Implementación directa, con una nueva auditoría de validación incluida.</p>
        </div>
        <a href="${esc(signature.ctaUrl)}">${esc(signature.ctaLabel)} →</a>
      </div>
      <div class="closing-row">
        <div class="profile" style="margin-top:0;padding-top:0;border-top:0;">
          ${signature.logoPng ? `<img src="${signature.logoPng}" alt="makrozai">` : ''}
          <div>
            <strong>${esc(signature.name)} · ${esc(signature.author)}</strong>
            <span>${esc(signature.role)} · ${esc(signature.experience)}</span>
          </div>
        </div>
        ${qr ? `<div class="qrbox"><img src="${qr.dataUrl}" alt="Código QR"><span>${esc(qr.caption)}</span></div>` : ''}
      </div>
      <div class="closing">Una web clara, rápida y confiable no es un gasto técnico: es tu mejor vendedor trabajando todo el día.</div>`,
    })
  );

  // Annex: routes table
  const routeRows = routes
    .map(
      (r) => `<tr>
        <td class="mono">${esc(r.path)}</td>
        <td class="num">${r.mobile?.performance ?? '—'}</td>
        <td class="num">${r.desktop?.performance ?? '—'}</td>
        <td class="num">${esc(r.mobile?.cwv?.lcpText ?? '—')}</td>
        <td class="num">${esc(r.desktop?.cwv?.lcpText ?? '—')}</td>
        <td class="num">${esc(r.mobile?.cwv?.fcpText ?? '—')}</td>
        <td class="num">${esc(r.mobile?.cwv?.clsText ?? '—')}</td>
        <td class="num">${esc(r.mobile?.cwv?.tbtText ?? '—')}</td>
        <td class="num">${r.mobile?.accessibility ?? r.desktop?.accessibility ?? '—'}</td>
        <td class="num">${r.mobile?.seo ?? r.desktop?.seo ?? '—'}</td>
      </tr>`
    )
    .join('');

  pages.push(
    page({
      model,
      kicker: 'Anexo técnico',
      body: `
      <h2 class="h2">${svgIcon('search', C.highlight, 19)} Anexo · Detalle por ruta</h2>
      <p class="section-sub">Datos para tu equipo de desarrollo. El resto del informe está pensado para cualquier persona.</p>
      <table>
        <thead><tr><th>Ruta</th><th>Perf. celular</th><th>Perf. PC</th><th>LCP celular</th><th>LCP PC</th><th>FCP celular</th><th>CLS</th><th>TBT</th><th>Accesibilidad</th><th>SEO</th></tr></thead>
        <tbody>${routeRows}</tbody>
      </table>
      <h3 class="h3">Señales técnicas del sitio</h3>
      <div class="signals">
        <div><span>HTTPS / HSTS</span><strong>${model.probe?.headers?.['strict-transport-security'] ? 'Activo' : 'Ausente'}</strong></div>
        <div><span>Política de seguridad (CSP)</span><strong>${model.probe?.headers?.['content-security-policy'] ? 'Activa' : 'Ausente'}</strong></div>
        <div><span>Protección de marco</span><strong>${model.probe?.headers?.['x-frame-options'] ? esc(model.probe.headers['x-frame-options']) : 'Ausente'}</strong></div>
        <div><span>X-Robots-Tag</span><strong>${esc(model.probe?.headers?.['x-robots-tag'] || 'No presente')}</strong></div>
        <div><span>Imágenes sin descripción</span><strong>${crawlie.totalImagesMissingAlt}</strong></div>
        <div><span>Datos estructurados</span><strong>${Object.keys(crawlie.schemaCounts || {}).length ? Object.keys(crawlie.schemaCounts).length + ' tipos' : 'Ninguno'}</strong></div>
      </div>
      <div class="tech-grid" style="margin-top:6mm;">
        <div class="tech-card">
          <h3>Enlaces internos</h3>
          ${links.broken.length
            ? `<table class="tech-table"><thead><tr><th>Ruta</th><th>Estado</th></tr></thead><tbody>${links.broken.slice(0, 6).map((l) => `<tr><td class="mono">${esc(l.url)}</td><td>HTTP ${l.status}</td></tr>`).join('')}</tbody></table>`
            : `<div class="tech-note" style="border:0;margin:0;padding:0;">Sin enlaces internos rotos detectados.<br>${links.redirects.length} rutas con redirecciones internas.</div>`}
        </div>
        <div class="tech-card">
          <h3>Cómo se mide</h3>
          <div class="tech-note" style="border:0;margin:0;padding:0;">
            • crawlie: ${crawlie.pages.length} páginas rastreadas<br>
            • Unlighthouse: ${routes.length} rutas en celular y PC<br>
            • Seguridad pasiva: ${security?.authorized ? `${security.exposures.length} rutas públicas revisadas` : 'no solicitada'}<br>
            • Generado: ${esc(generatedAt || auditedAt)}
          </div>
        </div>
      </div>`,
    })
  );

  // Annex: code snippets, grouped by estimated printed lines so each page stays balanced.
  const snippetGroups = [];
  {
    let current = [];
    let lines = 0;
    for (const f of findings) {
      const cost = String(f.code).split('\n').length + 4;
      if (current.length && lines + cost > 90) {
        snippetGroups.push(current);
        current = [];
        lines = 0;
      }
      current.push(f);
      lines += cost;
    }
    if (current.length) snippetGroups.push(current);
  }
  snippetGroups.forEach((group, idx) => {
    pages.push(
      page({
        model,
        kicker: `Anexo técnico · Soluciones ${idx + 1}`,
        body: `
        <h2 class="h2">${svgIcon('link', C.highlight, 19)} Soluciones listas para aplicar</h2>
        <p class="section-sub">Código de referencia para cada punto. El equipo técnico puede copiarlo tal cual.</p>
        ${group
          .map(
            (f) => `<div class="snippet">
              <div class="snippet-head"><span class="pill" style="color:${(PRIORITY[f.priority] || PRIORITY.P2).color};border:1px solid ${(PRIORITY[f.priority] || PRIORITY.P2).color};">${esc(f.priority)}</span><strong>${esc(f.title)}</strong></div>
              <pre><code>${esc(f.code)}</code></pre>
            </div>`
          )
          .join('')}`,
      })
    );
  });

  return pages;
}

export function buildA4Html(model) {
  return `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8">
<title>Diagnóstico web · ${esc(model.host)}</title>
<style>
  @page { size: A4; margin: 0; }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body { background: ${C.bg}; }
  body { font-family: 'Segoe UI', system-ui, -apple-system, sans-serif; color: ${C.text}; font-size: 9.6pt; line-height: 1.45; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  body::before { content: ''; position: fixed; inset: -6mm; background: ${C.bg}; z-index: -1; }
  .page { position: relative; width: 210mm; height: 297mm; padding: 13mm 14mm 11mm; overflow: hidden; display: flex; flex-direction: column; page-break-after: always; break-after: page; background: ${C.bg}; }
  .page:last-child { page-break-after: auto; break-after: auto; }
  .page::before { content: ''; position: absolute; top: -46mm; right: -46mm; width: 150mm; height: 150mm; background: radial-gradient(circle, rgba(94,29,137,0.55) 0%, rgba(37,13,58,0) 68%); pointer-events: none; }
  .page > * { position: relative; z-index: 1; }

  .pg-head { display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid ${C.lineSoft}; padding-bottom: 3.5mm; margin-bottom: 5.5mm; }
  .pg-brand { display: flex; align-items: center; gap: 6px; }
  .pg-logo { width: 21px; height: 21px; border-radius: 6px; }
  .pg-word { font-weight: 900; letter-spacing: 0.14em; font-size: 8pt; color: #fff; text-transform: uppercase; }
  .pg-kicker { font-size: 7.6pt; color: ${C.textMuted}; letter-spacing: 0.05em; }
  .pg-body { flex: 1; min-height: 0; display: flex; flex-direction: column; }
  .pg-foot { margin-top: auto; padding-top: 3.5mm; border-top: 1px solid ${C.lineSoft}; display: flex; justify-content: space-between; gap: 8mm; font-size: 7.2pt; color: ${C.textMuted}; }
  .pg-foot strong { color: ${C.highlight}; font-weight: 600; }

  .h2 { display: flex; align-items: center; gap: 7px; font-size: 15pt; font-weight: 900; color: #fff; letter-spacing: -0.01em; }
  .section-sub { font-size: 9.4pt; color: ${C.textMuted}; margin: 2mm 0 5mm; }

  .diag { background: linear-gradient(135deg, ${C.surface} 0%, ${C.surfaceDeep} 100%); border-left: 4px solid ${C.accent}; border-radius: 4mm; padding: 5mm 6mm; font-size: 11pt; line-height: 1.55; color: #fff; }

  .pillars { display: grid; grid-template-columns: 1fr 1fr; gap: 4mm; margin-top: 5mm; }
  .pillar { background: ${C.surface}; border: 1px solid ${C.line}; border-radius: 4mm; padding: 5mm 5.5mm; display: flex; flex-direction: column; }
  .pillar-top { display: flex; justify-content: space-between; align-items: center; gap: 3mm; }
  .pillar-ic { display: flex; align-items: center; gap: 5px; font-weight: 800; font-size: 8.4pt; color: ${C.soft}; }
  .st { font-size: 6.8pt; font-weight: 900; padding: 1mm 2.4mm; border-radius: 999px; white-space: nowrap; }
  .pillar-score { font-size: 25pt; font-weight: 900; line-height: 1; margin: 2.5mm 0 1.5mm; }
  .pillar-score span { font-size: 9pt; color: #a97fc4; font-weight: 600; }
  .bar { height: 2.4mm; background: #241033; border-radius: 999px; overflow: hidden; }
  .bar > i { display: block; height: 100%; border-radius: 999px; }
  .pillar p { font-size: 9.4pt; color: ${C.textBody}; margin-top: 2.6mm; line-height: 1.55; }

  .sev { display: flex; align-items: center; gap: 6mm; margin-top: 5mm; padding: 3mm 4mm; background: ${C.surfaceDeep}; border: 1px solid ${C.line}; border-radius: 3mm; font-size: 8pt; color: ${C.textBody}; }
  .sev strong { color: #fff; }
  .sev-note { margin-left: auto; color: ${C.textMuted}; font-size: 7.4pt; }
  .dot { width: 2.4mm; height: 2.4mm; border-radius: 50%; display: inline-block; margin-right: 1.6mm; }

  .legend { margin-top: 4mm; padding: 4mm 5mm; border-radius: 3mm; background: ${C.surfaceDeep}; border: 1px solid ${C.line}; }
  .legend-title { font-size: 7pt; text-transform: uppercase; letter-spacing: 0.12em; color: ${C.soft}; font-weight: 800; margin-bottom: 2.4mm; }
  .legend-row { display: flex; justify-content: space-between; gap: 5mm; font-size: 8pt; color: ${C.textBody}; }
  .legend-row strong { color: #fff; }

  .keystats { display: grid; grid-template-columns: repeat(4, 1fr); gap: 3mm; margin-top: 4mm; }
  .keystats > div { background: ${C.surface}; border: 1px solid ${C.line}; border-radius: 3mm; padding: 3.2mm 4mm; }
  .keystats span { display: block; font-size: 6.6pt; text-transform: uppercase; letter-spacing: 0.08em; color: ${C.textMuted}; margin-bottom: 1.2mm; }
  .keystats strong { font-size: 11pt; color: #fff; font-weight: 900; }
  .keystats strong em { font-style: normal; font-size: 8pt; color: #a97fc4; font-weight: 600; }

  .shots { display: grid; grid-template-columns: 1fr 1fr; gap: 4mm; }
  .shot { background: ${C.surface}; border: 1px solid ${C.line}; border-radius: 3mm; padding: 2.5mm; }
  .shot-lbl { font-size: 7.4pt; font-weight: 800; color: ${C.soft}; margin-bottom: 2mm; }
  .shot img { width: 100%; height: 60mm; object-fit: cover; object-position: top; border-radius: 2mm; display: block; }

  .speed { background: ${C.surface}; border: 1px solid ${C.line}; border-radius: 4mm; padding: 4.5mm 5mm 3.5mm; margin-top: 4mm; }
  .speed-row { margin-bottom: 3mm; }
  .speed-head { display: flex; justify-content: space-between; font-size: 8.2pt; color: ${C.textBody}; margin-bottom: 1.6mm; }
  .speed-head strong { color: #fff; }
  .speed-head em { font-style: normal; color: ${C.textMuted}; }
  .speed-track { position: relative; height: 3mm; background: #241033; border-radius: 999px; }
  .speed-fill { position: absolute; left: 0; top: 0; height: 100%; border-radius: 999px; }
  .speed-ideal { position: absolute; top: -1mm; width: 0.5mm; height: 5mm; background: ${C.soft}; border-radius: 2px; }
  .speed-note { font-size: 7.2pt; color: ${C.textMuted}; border-top: 1px solid ${C.line}; padding-top: 2mm; margin-top: 1mm; }

  .benefits { display: grid; grid-template-columns: repeat(4, 1fr); gap: 3mm; margin-top: 5mm; }
  .benefit { background: ${C.surfaceDeep}; border: 1px solid ${C.line}; border-radius: 3mm; padding: 3.5mm; }
  .benefit h4 { font-size: 7.8pt; color: #fff; margin: 1.6mm 0 1mm; }
  .benefit p { font-size: 7.5pt; color: ${C.textMuted}; line-height: 1.45; }

  .takeaway { margin-top: 5mm; padding: 4mm 5mm; border-radius: 3mm; border: 1px solid ${C.accent}; background: rgba(179,66,232,0.14); font-size: 9.2pt; color: ${C.textBody}; }
  .takeaway strong { color: ${C.highlight}; }

  .wait { margin-top: 4mm; padding: 4mm 5mm; border-radius: 3mm; background: ${C.surfaceDeep}; border: 1px solid ${C.line}; }
  .wait-title { font-size: 7pt; text-transform: uppercase; letter-spacing: 0.12em; color: ${C.soft}; font-weight: 800; margin-bottom: 2.4mm; }
  .wait-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 4mm; }
  .wait-grid strong { display: block; font-size: 11pt; color: ${C.highlight}; font-weight: 900; }
  .wait-grid p { font-size: 8pt; color: ${C.textMuted}; margin-top: 0.8mm; line-height: 1.4; }

  .finding { background: ${C.surface}; border: 1px solid ${C.line}; border-left: 4px solid ${C.accent}; border-radius: 4mm; padding: 5.5mm 6mm; page-break-inside: avoid; }
  .findings-fill { display: flex; flex-direction: column; gap: 4mm; }
  .findings-fill .finding { margin-bottom: 0; }
  .f-top { display: flex; justify-content: space-between; align-items: center; gap: 4mm; margin-bottom: 2mm; }
  .pill { font-size: 6.8pt; font-weight: 900; padding: 0.9mm 2.4mm; border-radius: 999px; white-space: nowrap; }
  .f-where { font-size: 7.2pt; color: ${C.textMuted}; }
  .finding h3 { font-size: 12pt; color: #fff; line-height: 1.25; margin-bottom: 2mm; }
  .f-num { display: inline-block; min-width: 5mm; color: ${C.soft}; }
  .f-lead { font-size: 9.6pt; color: #f1e8f9; margin-bottom: 2.4mm; line-height: 1.5; }
  .f-line { display: flex; gap: 3mm; font-size: 9pt; margin-top: 2mm; line-height: 1.55; }
  .f-lbl { min-width: 33mm; font-weight: 800; }
  .f-line p { color: ${C.textBody}; }
  .f-keep { margin-top: auto; padding-top: 3mm; border-top: 1px solid ${C.line}; font-size: 8.2pt; }
  .f-keep .f-lbl { color: ${C.soft}; }

  .phase-path { background: ${C.surface}; border: 1px solid ${C.line}; border-radius: 4mm; padding: 3mm 4mm 0; margin-bottom: 5mm; }
  .phase-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 4mm; }
  .phase-card { background: ${C.surface}; border: 1px solid ${C.line}; border-top: 3px solid ${C.accent}; border-radius: 4mm; padding: 5mm 5.5mm; display: flex; flex-direction: column; }
  .phase-ic { margin-bottom: 2mm; }
  .phase-card h3 { font-size: 9.8pt; color: #fff; line-height: 1.25; }
  .phase-card .goal { font-size: 8.1pt; color: ${C.textMuted}; margin: 2mm 0 3mm; line-height: 1.45; }
  .why { display: flex; gap: 2mm; align-items: flex-start; font-size: 7.8pt; color: ${C.soft}; line-height: 1.4; margin-bottom: 2.5mm; }
  .why svg { margin-top: 0.4mm; }
  .chk { display: flex; gap: 2mm; font-size: 8pt; color: ${C.textBody}; margin-top: 1.8mm; line-height: 1.4; }
  .chk svg { margin-top: 0.5mm; }
  .phase-out { margin-top: auto; padding-top: 3.5mm; border-top: 1px solid ${C.line}; font-size: 7.9pt; font-weight: 700; line-height: 1.45; }
  .plan-note { margin-top: 5mm; padding: 4mm 5mm; border-radius: 3mm; background: ${C.surfaceDeep}; border: 1px solid ${C.line}; font-size: 8.6pt; color: ${C.textBody}; }
  .plan-note strong { color: ${C.highlight}; }
  .closing { margin-top: 5mm; padding: 4mm 5mm; border-left: 3px solid ${C.soft}; background: rgba(235,153,255,0.08); border-radius: 0 3mm 3mm 0; font-size: 9pt; color: ${C.textBody}; font-style: italic; }

  .service-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 4mm; }
  .service { background: ${C.surface}; border: 1px solid ${C.line}; border-top: 3px solid ${C.accent}; border-radius: 4mm; padding: 5mm 5.5mm; display: flex; flex-direction: column; }
  .service h3 { font-size: 9.8pt; color: ${C.highlight}; }
  .service p { font-size: 8.8pt; color: ${C.textBody}; margin: 2.5mm 0; line-height: 1.55; }
  .outcome { font-size: 8.2pt; color: ${C.highlight}; font-weight: 700; display: flex; gap: 1.6mm; align-items: flex-start; margin-top: auto; padding-top: 2.5mm; border-top: 1px solid ${C.line}; }

  .start-flow { display: grid; grid-template-columns: repeat(3, 1fr); gap: 4mm; margin-top: 5mm; }
  .start-step { display: flex; gap: 3mm; align-items: flex-start; }
  .start-step > span { flex-shrink: 0; width: 7mm; height: 7mm; border-radius: 50%; background: ${C.accent}; color: #fff; font-weight: 900; font-size: 9pt; display: flex; align-items: center; justify-content: center; }
  .start-step strong { display: block; font-size: 8.6pt; color: #fff; }
  .start-step p { font-size: 7.8pt; color: ${C.textMuted}; line-height: 1.45; margin-top: 0.6mm; }

  .faq { display: grid; grid-template-columns: repeat(3, 1fr); gap: 4mm; margin-top: 5mm; }
  .faq-item { background: ${C.surfaceDeep}; border: 1px solid ${C.line}; border-radius: 3mm; padding: 3.5mm 4mm; }
  .faq-item strong { display: block; font-size: 8.4pt; color: ${C.highlight}; margin-bottom: 1.2mm; }
  .faq-item p { font-size: 8.4pt; color: ${C.textMuted}; line-height: 1.45; }

  .cta { margin-top: 6mm; background: linear-gradient(100deg, ${C.lineSoft} 0%, ${C.accent} 100%); border-radius: 4mm; padding: 5mm 6mm; display: flex; justify-content: space-between; align-items: center; gap: 6mm; }
  .cta h3 { font-size: 12pt; color: #fff; margin-bottom: 1.2mm; }
  .cta p { font-size: 8.3pt; color: #f3e9fb; }
  .cta a { background: ${C.highlight}; color: ${C.bg}; font-weight: 900; font-size: 8.4pt; text-decoration: none; padding: 3mm 5mm; border-radius: 2.5mm; white-space: nowrap; }

  .profile { display: flex; align-items: center; gap: 4mm; margin-top: 6mm; padding-top: 4mm; border-top: 1px solid ${C.lineSoft}; }
  .profile img { width: 12mm; height: 12mm; border-radius: 3mm; }
  .profile strong { display: block; font-size: 9pt; color: #fff; }
  .profile span { font-size: 7.6pt; color: ${C.textMuted}; }

  table { width: 100%; border-collapse: collapse; font-size: 7.2pt; margin-top: 2mm; }
  thead { display: table-header-group; }
  th { background: ${C.deep}; color: ${C.soft}; text-align: left; padding: 1.8mm 2mm; font-weight: 700; border-bottom: 1px solid ${C.lineSoft}; }
  td { padding: 1.5mm 2mm; border-bottom: 1px solid #40125f; color: ${C.textBody}; }
  tr:nth-child(even) td { background: ${C.surfaceDeep}; }
  .mono { font-family: Consolas, monospace; font-size: 6.8pt; color: #fff; }
  .num { text-align: center; font-weight: 700; }

  .snippet { margin-bottom: 4mm; page-break-inside: avoid; }
  .snippet-head { display: flex; align-items: center; gap: 3mm; margin-bottom: 2mm; }
  .snippet-head strong { font-size: 8.6pt; color: #fff; }
  pre { background: ${C.deep}; border: 1px solid #40125f; border-radius: 2.5mm; padding: 3mm 4mm; font-size: 6.8pt; color: ${C.highlight}; white-space: pre-wrap; word-break: break-word; line-height: 1.5; }
  code { font-family: Consolas, 'Courier New', monospace; }
  .h3 { font-size: 10.5pt; color: #fff; margin: 7mm 0 3mm; }
  .signals { display: grid; grid-template-columns: repeat(3, 1fr); gap: 3mm; }
  .signals > div { background: ${C.surfaceDeep}; border: 1px solid ${C.line}; border-radius: 3mm; padding: 3mm 4mm; }
  .signals span { display: block; font-size: 6.6pt; text-transform: uppercase; letter-spacing: 0.08em; color: ${C.textMuted}; margin-bottom: 1mm; }
  .signals strong { font-size: 9.2pt; color: #fff; font-weight: 700; }

  .balance-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 4mm; }
  .balance-col { background: ${C.surface}; border: 1px solid ${C.line}; border-radius: 4mm; padding: 4.5mm 5mm; }
  .balance-col.good { border-top: 3px solid ${C.highlight}; }
  .balance-col.bad { border-top: 3px solid ${C.alert}; }
  .balance-title { font-size: 9pt; font-weight: 900; color: #fff; margin-bottom: 2.5mm; display: flex; align-items: center; gap: 2mm; }
  .balance-item { display: flex; gap: 2.5mm; margin-top: 2.2mm; font-size: 8.2pt; line-height: 1.45; color: ${C.textBody}; }
  .balance-item strong { display: block; color: #fff; font-size: 8.4pt; }
  .balance-item p { color: ${C.textMuted}; font-size: 7.6pt; margin-top: 0.4mm; }
  .balance-item svg { margin-top: 0.4mm; }

  .matrix { margin-top: 5mm; }
  .matrix-title { font-size: 7pt; text-transform: uppercase; letter-spacing: 0.12em; color: ${C.soft}; font-weight: 800; margin-bottom: 2.4mm; }
  .matrix-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 3mm; }
  .quad { background: ${C.surfaceDeep}; border: 1px solid ${C.line}; border-left-width: 3px; border-radius: 3mm; padding: 3mm 3.5mm; min-height: 24mm; }
  .quad-head { display: flex; align-items: baseline; justify-content: space-between; gap: 3mm; margin-bottom: 1.6mm; }
  .quad-head strong { font-size: 8.6pt; color: #fff; }
  .quad-head span { font-size: 6.6pt; color: ${C.textMuted}; }
  .quad-item { font-size: 7.6pt; color: ${C.textBody}; margin-top: 1.1mm; display: flex; gap: 2mm; }
  .quad-item b { color: ${C.highlight}; font-size: 6.8pt; }
  .quad-empty { font-size: 7.2pt; color: ${C.textMuted}; }

  .tech-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 5mm; }
  .tech-card { background: ${C.surface}; border: 1px solid ${C.line}; border-radius: 4mm; padding: 4.5mm 5mm; }
  .tech-card h3 { font-size: 10pt; color: #fff; margin-bottom: 3mm; }
  .chips { display: flex; flex-wrap: wrap; gap: 2mm; }
  .chip { display: inline-flex; align-items: center; gap: 1.5mm; background: ${C.surfaceDeep}; border: 1px solid ${C.lineSoft}; border-radius: 999px; padding: 1.2mm 2.6mm; font-size: 7.4pt; color: ${C.textBody}; }
  .chip b { color: ${C.soft}; font-weight: 700; font-size: 6.2pt; text-transform: uppercase; letter-spacing: 0.06em; }
  .tech-note { margin-top: 3mm; padding-top: 2.4mm; border-top: 1px solid ${C.line}; font-size: 7.4pt; color: ${C.textMuted}; }
  .tech-table { width: 100%; border-collapse: collapse; font-size: 7.1pt; margin-top: 3.5mm; }
  .tech-table th { text-align: left; padding: 1.4mm 2mm; background: ${C.deep}; color: ${C.soft}; font-weight: 700; }
  .tech-table td { padding: 1.3mm 2mm; border-bottom: 1px solid #40125f; color: ${C.textBody}; }
  .tech-table tr:nth-child(even) td { background: ${C.surfaceDeep}; }
  .insights { display: grid; grid-template-columns: repeat(3, 1fr); gap: 3mm; margin-top: 5mm; }
  .stack-map { display: grid; grid-template-columns: repeat(3, 1fr); gap: 2.5mm; margin-top: 5mm; }
  .stack-map > div { background: ${C.surfaceDeep}; border: 1px solid ${C.line}; border-radius: 2.5mm; padding: 2.6mm 3.5mm; }
  .stack-map span { display: block; font-size: 6.4pt; text-transform: uppercase; letter-spacing: 0.08em; color: ${C.textMuted}; margin-bottom: 0.8mm; }
  .stack-map strong { font-size: 8pt; color: #fff; font-weight: 700; }
  .insights > div { background: ${C.surfaceDeep}; border: 1px solid ${C.line}; border-radius: 3mm; padding: 3.5mm 4mm; }
  .insights span { display: block; font-size: 6.6pt; text-transform: uppercase; letter-spacing: 0.08em; color: ${C.textMuted}; margin-bottom: 1.2mm; }
  .insights strong { display: block; font-size: 9pt; color: #fff; }
  .insights p { font-size: 7.4pt; color: ${C.textMuted}; margin-top: 1mm; line-height: 1.4; }

  .sec-head { display: flex; align-items: center; justify-content: space-between; gap: 3mm; margin-bottom: 3mm; }
  .sec-grade { width: 12mm; height: 12mm; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 15pt; font-weight: 900; color: ${C.bg}; }
  .sec-list { display: flex; flex-direction: column; gap: 1.6mm; }
  .sec-row { display: flex; align-items: flex-start; gap: 2mm; font-size: 7.6pt; color: ${C.textBody}; line-height: 1.4; }
  .sec-row b { min-width: 3.4mm; font-weight: 900; }
  .sec-row span { flex: 1; }
  .sec-row em { font-style: normal; color: ${C.textMuted}; font-size: 6.8pt; }
  .sec-note { margin-top: 3mm; padding-top: 2.4mm; border-top: 1px solid ${C.line}; font-size: 6.8pt; color: ${C.textMuted}; line-height: 1.45; }

  .compare { width: 100%; border-collapse: collapse; font-size: 8pt; }
  .compare th { background: ${C.deep}; color: ${C.soft}; text-align: left; padding: 2.4mm 3mm; }
  .compare td { padding: 2.2mm 3mm; border-bottom: 1px solid #40125f; color: ${C.textBody}; }
  .compare td.num { text-align: center; font-weight: 800; color: #fff; }
  .compare tr:nth-child(even) td { background: ${C.surfaceDeep}; }
  .verdict { margin-top: 5mm; padding: 4mm 5mm; border-radius: 3mm; border-left: 3px solid ${C.accent}; background: rgba(179,66,232,0.12); font-size: 9pt; color: ${C.textBody}; }
  .verdict strong { color: ${C.highlight}; }
  .gaps { display: grid; grid-template-columns: repeat(4, 1fr); gap: 3mm; }
  .gaps > div { background: ${C.surfaceDeep}; border: 1px solid ${C.line}; border-radius: 3mm; padding: 3.2mm 4mm; }
  .gaps span { display: block; font-size: 6.6pt; text-transform: uppercase; letter-spacing: 0.08em; color: ${C.textMuted}; margin-bottom: 1mm; }
  .gaps strong { font-size: 13pt; font-weight: 900; display: block; line-height: 1.1; }
  .gaps em { font-style: normal; font-size: 6.8pt; color: ${C.textMuted}; }
  .compare-list { margin-top: 2.5mm; padding: 0; list-style: none; }
  .compare-list li { font-size: 7.8pt; color: ${C.textBody}; margin-top: 1.6mm; display: flex; gap: 2mm; }
  .compare-list li b { color: ${C.highlight}; }

  .closing-row { display: flex; align-items: center; justify-content: space-between; gap: 6mm; margin-top: 5mm; padding-top: 4mm; border-top: 1px solid ${C.lineSoft}; }
  .qrbox { display: flex; align-items: center; gap: 3mm; flex-shrink: 0; }
  .qrbox img { width: 24mm; height: 24mm; border-radius: 2mm; background: #fff; padding: 1mm; }
  .qrbox span { font-size: 7.2pt; color: ${C.textMuted}; max-width: 40mm; line-height: 1.45; }
  .cover-client { margin-top: 3mm; font-size: 8.6pt; color: ${C.textMuted}; }
  .cover-client strong { color: ${C.highlight} !important; }

  .cover { padding: 19mm 18mm; background: radial-gradient(circle at 78% 10%, ${C.lineSoft} 0%, ${C.bg} 58%); }
  .cover-mark { position: absolute; right: -28mm; bottom: -22mm; width: 132mm; opacity: 0.07; }
  .cover-mark svg { width: 100%; height: auto; display: block; }
  .cover-top { display: flex; align-items: center; gap: 5mm; }
  .cover-avatar { width: 16mm; height: 16mm; border-radius: 4mm; border: 1px solid rgba(235,153,255,0.5); }
  .cover-word { font-size: 15pt; font-weight: 900; letter-spacing: 0.16em; text-transform: uppercase; color: #fff; }
  .cover-role { font-size: 8.2pt; color: ${C.textMuted}; margin-top: 1mm; }
  .cover-main { flex: 0 0 auto; display: flex; flex-direction: column; justify-content: center; max-width: 145mm; margin-top: 26mm; }
  .tag { display: inline-block; align-self: flex-start; background: ${C.accent}; color: #fff; font-size: 7.2pt; font-weight: 900; letter-spacing: 0.16em; text-transform: uppercase; padding: 2mm 4mm; border-radius: 999px; }
  .cover h1 { font-size: 33pt; line-height: 1.06; font-weight: 900; color: #fff; margin: 7mm 0 4mm; letter-spacing: -0.015em; }
  .url { display: inline-block; align-self: flex-start; font-family: Consolas, monospace; font-size: 10pt; color: ${C.highlight}; background: ${C.surfaceDeep}; border: 1px solid ${C.lineSoft}; padding: 2.6mm 4mm; border-radius: 2.5mm; }
  .cover-lead { font-size: 10.8pt; color: #e8d9f3; line-height: 1.6; margin-top: 5mm; max-width: 126mm; }
  .cover-stats { display: grid; grid-template-columns: repeat(3, 1fr); gap: 4mm; margin-top: 16mm; }
  .cover-stats > div { background: rgba(55,19,87,0.75); border: 1px solid ${C.lineSoft}; border-radius: 3mm; padding: 3.5mm 4mm; }
  .cover-stats span { display: block; font-size: 6.8pt; text-transform: uppercase; letter-spacing: 0.1em; color: ${C.textMuted}; margin-bottom: 1.6mm; }  .cover-stats strong { font-size: 17pt; font-weight: 900; color: #fff; line-height: 1; }
  .cover-stats strong em { font-style: normal; font-size: 8pt; color: #a97fc4; font-weight: 600; }
  .cover-highlights { margin-top: 6mm; display: flex; flex-direction: column; gap: 2.4mm; }
  .hl { display: flex; align-items: center; gap: 2.5mm; font-size: 8.8pt; color: ${C.textBody}; }
  .hl i { width: 2.4mm; height: 2.4mm; border-radius: 50%; flex-shrink: 0; }
  .hl strong { color: #fff; font-weight: 700; }
  .hl span { color: ${C.textMuted}; font-size: 7.4pt; }
  .cover-toc { margin-top: 8mm; padding-top: 4mm; border-top: 1px solid ${C.lineSoft}; }
  .toc-title { font-size: 6.8pt; text-transform: uppercase; letter-spacing: 0.14em; color: ${C.soft}; font-weight: 800; margin-bottom: 2.6mm; }
  .toc-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 1.8mm 6mm; font-size: 8.4pt; color: ${C.textBody}; }
  .toc-grid b { display: inline-block; width: 5mm; color: ${C.highlight}; font-weight: 900; }
  .cover-meta { display: flex; justify-content: space-between; gap: 6mm; border-top: 1px solid ${C.lineSoft}; padding-top: 4mm; margin-top: auto; font-size: 8pt; color: ${C.textMuted}; }
  .cover-meta strong { color: #fff; font-weight: 700; }
  .meta-lbl { display: block; font-size: 6.4pt; letter-spacing: 0.14em; text-transform: uppercase; color: #9b6cbb; margin-bottom: 1.2mm; }
</style>
</head>
<body>
${buildA4Pages(model).join('\n')}
</body>
</html>`;
}

/* ------------------------------------------------------------------ */
/* Presentation (16:9)                                                 */
/* ------------------------------------------------------------------ */

function slide({ num, total, kicker, title, sub, body, footNote }) {
  return `<section class="slide ${num === total ? 'last' : ''}">
    <header class="s-head">
      <div class="s-brand">${kicker.logo ? `<img src="${kicker.logo}" class="s-logo" alt="makrozai">` : ''}<span class="s-word">makrozai</span></div>
      <span class="s-kicker">${esc(kicker.text)}</span>
      <span class="s-num">${String(num).padStart(2, '0')} / ${String(total).padStart(2, '0')}</span>
    </header>
    ${title ? `<h2 class="s-title">${title}</h2>` : ''}
    ${sub ? `<p class="s-sub">${sub}</p>` : ''}
    <div class="s-body">${body}</div>
    <footer class="s-foot"><span>${esc(footNote || '')}</span><a href="${esc(kicker.url)}">${esc(kicker.url)}</a></footer>
  </section>`;
}

function buildPptSlides(model) {
  const {
    targetUrl, host, auditedAt, client, signature, executiveDiagnosis, pillars, roadmap, services,
    benefits, prosCons, quadrants, technology, security, competitor, crawlie, mobile, desktop, routes, findings, qr,
  } = model;

  const hasCompetitor = Boolean(competitor);
  const total = 10 + (hasCompetitor ? 1 : 0);
  const num = {
    estado: 2,
    experiencia: 3,
    hallazgos: 4,
    balance: 5,
    plan: 6,
    tecnologia: 7,
    competencia: 8,
    beneficios: hasCompetitor ? 9 : 8,
    servicios: hasCompetitor ? 10 : 9,
    cierre: total,
  };
  const kicker = (text) => ({ text, logo: signature.logoPng, url: signature.url });
  const slides = [];

  slides.push(`<section class="slide cover">
    <div class="cover-mark">${signature.logoSvg || ''}</div>
    <div class="c-top">
      ${signature.logoPng ? `<img src="${signature.logoPng}" class="c-avatar" alt="makrozai">` : ''}
      <div><div class="c-word">makrozai</div><div class="c-role">${esc(signature.role)}</div></div>
    </div>
    <div class="c-main">
      <div class="c-tag">Diagnóstico web y plan de mejora</div>
      <h1>Tu web puede<br>traerte más clientes</h1>
      <p class="c-lead">Una lectura clara de tu sitio: cómo lo ven tus clientes, Google y las Inteligencias Artificiales.</p>
      ${client ? `<div class="c-client">Preparado para <strong>${esc(client)}</strong></div>` : ''}
      <div class="c-meta"><span>${esc(host)}</span><span>·</span><span>${esc(auditedAt)}</span><span>·</span><span>${esc(signature.name)}</span></div>
    </div>
    <div class="c-foot"><span>${esc(targetUrl)}</span><span>${esc(signature.url)}</span></div>
  </section>`);

  slides.push(
    slide({
      num: num.estado, total, kicker: kicker('Estado actual'),
      title: 'Cómo está tu web hoy',
      sub: 'Una foto rápida, sin tecnicismos.',
      footNote: 'Radiografía general de tu negocio online',
      body: `
      <div class="diag">${esc(executiveDiagnosis)}</div>
      <div class="pillars">
        ${pillars
          .map((p) => {
            const t = tone(p.score);
            return `<div class="pillar">
              <div class="p-top"><span class="p-ic">${svgIcon(p.icon, C.soft, 15)} ${esc(p.name)}</span><span class="p-st" style="color:${t.color};border:1px solid ${t.color};">${esc(p.status || t.label)}</span></div>
              <div class="p-score" style="color:${t.color};">${p.score}<span>/100</span></div>
              <div class="p-bar"><i style="width:${Math.max(0, Math.min(100, p.score || 0))}%;background:${t.color};"></i></div>
            </div>`;
          })
          .join('')}
      </div>`,
    })
  );

  slides.push(
    slide({
      num: num.experiencia, total, kicker: kicker('Experiencia real'),
      title: 'Tu web en los primeros segundos',
      sub: 'Así se ve y cuánto espera tu cliente antes de ver lo importante.',
      footNote: 'Medición real en celular y computadora',
      body: `<div class="two">
        <div class="shots">
          ${mobile.screenshotBase64 ? `<div class="shot"><span>Celular</span><img src="${mobile.screenshotBase64}" alt="Vista en celular"></div>` : ''}
          ${desktop.screenshotBase64 ? `<div class="shot"><span>Computadora</span><img src="${desktop.screenshotBase64}" alt="Vista en computadora"></div>` : ''}
        </div>
        <div class="speed-card">
          <h3>Cuánto tarda en abrir</h3>
          ${renderSpeedBlock(model, { compact: true })}
          <p class="hint">La marca vertical es el tiempo ideal. Si la barra la pasa, tu cliente espera de más.</p>
        </div>
      </div>`,
    })
  );

  const topFindings = findings.slice(0, 4);
  slides.push(
    slide({
      num: num.hallazgos, total, kicker: kicker('Qué te frena'),
      title: 'Lo que hoy te hace perder clientes',
      sub: 'Cada problema, con su solución en palabras simples.',
      footNote: 'Explicado en lenguaje de negocio',
      body: `<div class="findings">
        ${topFindings
          .map((f) => {
            const pr = PRIORITY[f.priority] || PRIORITY.P2;
            return `<div class="fcard" style="border-left-color:${pr.color};">
              <span class="pill" style="color:${pr.color};border:1px solid ${pr.color};">${esc(pr.label)}</span>
              <h4>${esc(f.title)}</h4>
              <p><strong>Por qué importa:</strong> ${esc(f.businessImpact)}</p>
              <p class="fix"><strong>Cómo lo resolvemos:</strong> ${esc(f.howWeFix)}</p>
            </div>`;
          })
          .join('')}
      </div>`,
    })
  );

  const quick = quadrants.find((q) => q.id === 'quick');
  slides.push(
    slide({
      num: num.balance, total, kicker: kicker('Balance'),
      title: 'Lo que ya funciona y lo que te frena',
      sub: 'Una lectura honesta antes de invertir.',
      footNote: 'Fortalezas actuales y frenos priorizados',
      body: `<div class="balance-cols">
        <div class="bcol good"><h3>${svgIcon('check', C.highlight, 18)} A favor</h3>
          ${(prosCons.pros.length ? prosCons.pros : [{ icon: 'check', title: 'Base publicada', detail: 'El sitio está online.' }])
            .slice(0, 4)
            .map((p) => `<div class="bitem">${svgIcon(p.icon, C.highlight, 14)}<div><strong>${esc(p.title)}</strong><p>${esc(p.detail)}</p></div></div>`)
            .join('')}
        </div>
        <div class="bcol bad"><h3>${svgIcon('alert', C.alert, 18)} En contra</h3>
          ${(prosCons.cons.length ? prosCons.cons : [{ icon: 'alert', title: 'Sin frenos críticos', detail: 'No se detectaron bloqueos graves.' }])
            .slice(0, 4)
            .map((c) => `<div class="bitem">${svgIcon(c.icon || 'alert', C.alert, 14)}<div><strong>${esc(c.title)}</strong><p>${esc(c.detail)}</p></div></div>`)
            .join('')}
        </div>
      </div>
      <div class="quick"><strong style="color:${C.highlight};">Empezá por acá:</strong> ${
        quick?.items.length ? quick.items.map((f) => esc(f.shortTitle)).join(' · ') : 'los bloqueos de visibilidad.'
      }</div>`,
    })
  );

  slides.push(
    slide({
      num: num.plan, total, kicker: kicker('Plan de acción'),
      title: 'Tres pasos, en el orden correcto',
      sub: 'Sin fechas ni plazos: primero lo que más impacto tiene.',
      footNote: 'Ordenado por impacto real en el negocio',
      body: `<div class="phase-path">${svgPhasePath({ phases: roadmap })}</div>
      <div class="phase-grid">
        ${roadmap
          .map(
            (r) => `<div class="pcard" style="border-top-color:${r.color};">
              <div class="p-kick" style="color:${r.color};">${esc(r.phase)}</div>
              <h4>${esc(r.goal)}</h4>
              ${(r.items.length ? r.items : ['Seguimos controlando la calidad de tu sitio.'])
                .map((it) => `<div class="chk">${svgIcon('check', r.color, 11)}<span>${esc(it)}</span></div>`)
                .join('')}
              <div class="p-out" style="color:${r.color};">${esc(r.outcome || '')}</div>
            </div>`
          )
          .join('')}
      </div>`,
    })
  );

  const techItems = technology?.items?.length
    ? technology.items.slice(0, 8)
    : [{ name: 'No identificado', category: 'Plataforma', icon: 'code' }];
  const secChecks = security?.checks?.length
    ? security.checks.slice(0, 7)
    : [
        { label: 'HTTPS', status: String(targetUrl).startsWith('https:') ? 'ok' : 'fail', detail: String(targetUrl).startsWith('https:') ? 'activo' : 'ausente' },
        { label: 'HSTS', status: model.probe?.headers?.['strict-transport-security'] ? 'ok' : 'warn', detail: 'cabecera' },
        { label: 'CSP', status: model.probe?.headers?.['content-security-policy'] ? 'ok' : 'warn', detail: 'cabecera' },
      ];
  const secColor = (s) => (s === 'ok' ? C.highlight : s === 'fail' ? C.alert : C.soft);
  const gradeColor = (g) => (g === 'A' ? C.highlight : g === 'B' ? C.soft : C.alert);

  slides.push(
    slide({
      num: num.tecnologia, total, kicker: kicker('Tecnología y seguridad'),
      title: 'Tu web por dentro',
      sub: 'Con qué está hecha y qué tan expuesta está su superficie pública.',
      footNote: 'Chequeo pasivo, no invasivo',
      body: `<div class="two">
        <div class="tcard">
          <h3>Con qué está hecha</h3>
          <div class="chips">
            ${techItems.map((t) => `<span class="chip">${svgIcon(t.icon || 'code', C.soft, 12)} <span>${esc(t.name)}</span> <b>${esc(t.category)}</b></span>`).join('')}
          </div>
          <div class="tnote"><strong style="color:${C.soft};">Servidor:</strong> ${esc(technology?.server || model.probe?.headers?.server || 'no identificado')}</div>
        </div>
        <div class="tcard">
          <div class="thead">
            <h3>Postura de seguridad</h3>
            ${security?.authorized ? `<div class="grade" style="background:${gradeColor(security.grade)};">${esc(security.grade || '—')}</div>` : `<span class="muted">no solicitado</span>`}
          </div>
          ${secChecks.map((c) => `<div class="sc">${svgIcon(c.status === 'ok' ? 'check' : 'alert', secColor(c.status), 12)}<span>${esc(c.label)}</span></div>`).join('')}
          <div class="tnote">${security?.authorized ? `${security.exposedSensitive?.length ? `${security.exposedSensitive.length} archivo(s) sensible(s) expuesto(s)` : 'Sin archivos sensibles expuestos'} · ${security.exposures.length} rutas revisadas` : 'El chequeo de exposición (/admin, /.env, /.git) se activa con autorización.'}</div>
        </div>
      </div>`,
    })
  );

  if (hasCompetitor) {
    if (competitor.error) {
      slides.push(
        slide({
          num: num.competencia, total, kicker: kicker('Competencia'),
          title: 'Comparación con tu competencia',
          sub: competitor.error,
          footNote: 'Sin datos del competidor',
          body: `<div class="quick">Probá con otra URL o volvé a ejecutar la auditoría con conexión estable.</div>`,
        })
      );
    } else {
      const own = mobile.averages;
      const cmp = competitor.scores || {};
      const ownAvg = Math.round(((own.performance || 0) + (own.accessibility || 0) + (own.bestPractices || 0) + (own.seo || 0)) / 4);
      const cmpAvg = Math.round(((cmp.performance || 0) + (cmp.accessibility || 0) + (cmp.bestPractices || 0) + (cmp.seo || 0)) / 4);
      const diff = ownAvg - cmpAvg;
      slides.push(
        slide({
          num: num.competencia, total, kicker: kicker('Competencia'),
          title: 'Cómo estás frente a tu competencia',
          sub: 'Medición equivalente en celular sobre la portada.',
          footNote: 'Comparativa de referencia',
          body: `<div class="brecha">
            <div><span>Rendimiento</span><strong>${own.performance ?? '—'}</strong><em>vs ${cmp.performance ?? '—'}</em></div>
            <div><span>Accesibilidad</span><strong>${own.accessibility ?? '—'}</strong><em>vs ${cmp.accessibility ?? '—'}</em></div>
            <div><span>Buenas prácticas</span><strong>${own.bestPractices ?? '—'}</strong><em>vs ${cmp.bestPractices ?? '—'}</em></div>
            <div><span>SEO</span><strong>${own.seo ?? '—'}</strong><em>vs ${cmp.seo ?? '—'}</em></div>
          </div>
          <table class="cmp" style="margin-top:14px;">
            <thead><tr><th>Indicador</th><th>${esc(host)}</th><th>${esc(competitor.host)}</th></tr></thead>
            <tbody>
              <tr><td>LCP celular</td><td>${(mobile.routes.find((r) => r.path === '/') || mobile.routes[0])?.cwv?.lcpText || '—'}</td><td>${competitor.metrics?.lcpText || '—'}</td></tr>
              <tr><td>Servidor</td><td>${esc(technology?.server || '—')}</td><td>${esc(competitor.server || '—')}</td></tr>
            </tbody>
          </table>
          <div class="verdict"><strong>Lectura:</strong> ${
            diff > 5
              ? `estás ${diff} puntos arriba en promedio. Sostené la ventaja y cerrá los frenos del informe.`
              : diff < -5
                ? `el competidor está ${Math.abs(diff)} puntos arriba. Con este plan podés cerrar la brecha.`
                : 'están parejos. La diferencia la marcan velocidad, contenido y confianza.'
          }</div>`,
        })
      );
    }
  }

  slides.push(
    slide({
      num: num.beneficios, total, kicker: kicker('Lo que gana tu negocio'),
      title: 'El beneficio, en simple',
      sub: 'Mejoras técnicas que se traducen en resultados concretos.',
      footNote: 'Tecnología al servicio del negocio',
      body: `<div class="benefits">
        ${benefits
          .map(
            (b) => `<div class="benefit">${svgIcon(b.icon, C.highlight, 26)}<h4>${esc(b.title)}</h4><p>${esc(b.text)}</p></div>`
          )
          .join('')}
      </div>`,
    })
  );

  slides.push(
    slide({
      num: num.servicios, total, kicker: kicker('Cómo trabajamos'),
      title: 'Cómo te acompaño',
      sub: 'Puedo dejar el informe en manos de tu equipo o implementar todo de principio a fin.',
      footNote: 'Implementación integral sin frenar tu operación',
      body: `<div class="services">
        ${services
          .map(
            (s) => `<div class="service">
              <div class="s-ic">${svgIcon(s.icon || 'check', C.highlight, 22)}</div>
              <h4>${esc(s.tier)}</h4>
              <p>${esc(s.scope)}</p>
              <div class="s-out">${svgIcon('check', C.highlight, 12)} ${esc(s.outcome)}</div>
            </div>`
          )
          .join('')}
      </div>`,
    })
  );

  slides.push(`<section class="slide final last">
    <div class="cover-mark">${signature.logoSvg || ''}</div>
    <div class="final-body">
      ${signature.logoPng ? `<img src="${signature.logoPng}" class="final-logo" alt="makrozai">` : ''}
      <h2>¿Llevamos ${esc(host)}<br>a su mejor versión?</h2>
      <p>Empezamos por el <strong>Paso 1</strong>: que Google y la IA puedan encontrar tu negocio.</p>
      <a class="final-btn" href="${esc(signature.ctaUrl)}">${svgIcon('github', C.bg, 20)} ${esc(signature.ctaLabel)}</a>
      ${qr ? `<div class="final-qr-wrap"><img class="final-qr" src="${qr.dataUrl}" alt="Código QR"><span>${esc(qr.caption)}</span></div>` : ''}
      <div class="final-meta">${esc(signature.name)} · ${esc(signature.author)} · ${esc(signature.url)}</div>
    </div>
    <div class="c-foot"><span>${esc(host)} · ${esc(auditedAt)}</span><span>${esc(signature.url)}</span></div>
  </section>`);

  return slides;
}

export function buildPptHtml(model) {
  return `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8">
<title>Presentación · ${esc(model.host)}</title>
<style>
  @page { size: 1280px 720px; margin: 0; }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body { background: ${C.bg}; }
  body { font-family: 'Segoe UI', system-ui, -apple-system, sans-serif; color: ${C.text}; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  body::before { content: ''; position: fixed; inset: -12px; background: ${C.bg}; z-index: -1; }
  .slide { position: relative; width: 1280px; height: 720px; padding: 34px 52px 28px; overflow: hidden; display: flex; flex-direction: column; page-break-after: always; break-after: page; background: radial-gradient(circle at 84% 8%, ${C.lineSoft} 0%, ${C.bg} 56%); }
  .slide.last { page-break-after: auto; break-after: auto; }
  .slide::before { content: ''; position: absolute; top: -280px; right: -280px; width: 760px; height: 760px; background: radial-gradient(circle, rgba(179,66,232,0.22) 0%, rgba(37,13,58,0) 62%); }

  .s-head { display: flex; justify-content: space-between; align-items: center; gap: 24px; border-bottom: 1px solid ${C.lineSoft}; padding-bottom: 12px; }
  .s-brand { display: flex; align-items: center; gap: 8px; }
  .s-logo { width: 26px; height: 26px; border-radius: 7px; }
  .s-word { font-weight: 900; letter-spacing: 0.16em; font-size: 12px; text-transform: uppercase; color: #fff; }
  .s-kicker { font-size: 12px; font-weight: 800; letter-spacing: 0.16em; text-transform: uppercase; color: ${C.highlight}; }
  .s-num { font-size: 12px; font-weight: 700; color: ${C.textMuted}; }
  .s-title { font-size: 36px; font-weight: 900; letter-spacing: -0.015em; line-height: 1.1; color: #fff; margin: 18px 0 6px; }
  .s-sub { font-size: 15.5px; color: ${C.textMuted}; margin-bottom: 16px; }
  .s-body { flex: 1; min-height: 0; display: flex; flex-direction: column; justify-content: center; }
  .s-foot { display: flex; justify-content: space-between; align-items: center; gap: 20px; border-top: 1px solid ${C.lineSoft}; padding-top: 10px; font-size: 11.5px; color: ${C.textMuted}; }
  .s-foot a { color: ${C.highlight}; text-decoration: none; font-weight: 700; }

  .diag { background: linear-gradient(135deg, ${C.surface} 0%, ${C.surfaceDeep} 100%); border-left: 5px solid ${C.accent}; border-radius: 14px; padding: 16px 20px; font-size: 16.5px; line-height: 1.5; color: #fff; }

  .pillars { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; margin-top: 16px; }
  .pillar { background: ${C.surface}; border: 1px solid ${C.line}; border-radius: 14px; padding: 14px 16px; }
  .p-top { display: flex; justify-content: space-between; align-items: center; gap: 10px; }
  .p-ic { display: flex; align-items: center; gap: 7px; font-size: 13px; font-weight: 800; color: ${C.soft}; }
  .p-st { font-size: 10px; font-weight: 900; padding: 2px 8px; border-radius: 999px; white-space: nowrap; }
  .p-score { font-size: 34px; font-weight: 900; line-height: 1; margin: 8px 0 8px; }
  .p-score span { font-size: 13px; color: #a97fc4; font-weight: 600; }
  .p-bar { height: 8px; background: #241033; border-radius: 999px; overflow: hidden; }
  .p-bar > i { display: block; height: 100%; border-radius: 999px; }

  .two { display: grid; grid-template-columns: 1fr 1fr; gap: 22px; align-items: stretch; }
  .shots { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
  .shot { background: ${C.surface}; border: 1px solid ${C.line}; border-radius: 12px; padding: 8px; }
  .shot span { display: block; font-size: 10.5px; font-weight: 800; color: ${C.soft}; margin-bottom: 6px; text-transform: uppercase; letter-spacing: 0.08em; }
  .shot img { width: 100%; height: 330px; object-fit: cover; object-position: top; border-radius: 8px; display: block; }
  .speed-card { background: ${C.surface}; border: 1px solid ${C.line}; border-radius: 14px; padding: 16px 18px; }
  .speed-card h3 { font-size: 14px; font-weight: 900; color: #fff; margin-bottom: 10px; }
  .speed { background: transparent; border: 0; padding: 0; margin: 0; }
  .speed-row { margin-bottom: 12px; }
  .speed-head { display: flex; justify-content: space-between; font-size: 12.5px; color: ${C.textBody}; margin-bottom: 5px; }
  .speed-head strong { color: #fff; }
  .speed-head em { font-style: normal; color: ${C.textMuted}; }
  .speed-track { position: relative; height: 9px; background: #241033; border-radius: 999px; }
  .speed-fill { position: absolute; left: 0; top: 0; height: 100%; border-radius: 999px; }
  .speed-ideal { position: absolute; top: -3px; width: 2px; height: 15px; background: ${C.soft}; border-radius: 2px; }
  .hint { font-size: 10.5px; color: ${C.textMuted}; border-top: 1px solid ${C.line}; padding-top: 8px; margin-top: 2px; }

  .findings { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
  .fcard { background: ${C.surface}; border: 1px solid ${C.line}; border-left: 5px solid ${C.accent}; border-radius: 12px; padding: 13px 15px; }
  .pill { display: inline-block; font-size: 9.5px; font-weight: 900; padding: 2px 8px; border-radius: 999px; }
  .fcard h4 { font-size: 15px; color: #fff; line-height: 1.25; margin: 8px 0 6px; }
  .fcard p { font-size: 11.5px; line-height: 1.45; color: ${C.textBody}; margin-top: 4px; }
  .fcard p strong { color: ${C.alert}; }
  .fcard p.fix strong { color: ${C.highlight}; }

  .phase-path { background: ${C.surface}; border: 1px solid ${C.line}; border-radius: 14px; padding: 6px 14px 0; margin-bottom: 14px; }
  .slide .phase-path svg { max-height: 150px; }
  .phase-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; }
  .pcard { background: ${C.surface}; border: 1px solid ${C.line}; border-top: 4px solid ${C.accent}; border-radius: 12px; padding: 12px 14px; min-height: 196px; display: flex; flex-direction: column; }
  .p-out { margin-top: auto; padding-top: 9px; border-top: 1px solid ${C.line}; font-size: 10.5px; font-weight: 700; line-height: 1.35; }
  .p-kick { font-size: 10px; font-weight: 900; text-transform: uppercase; letter-spacing: 0.08em; margin-bottom: 5px; }
  .pcard h4 { font-size: 13px; color: #fff; line-height: 1.3; margin-bottom: 8px; }
  .chk { display: flex; gap: 6px; font-size: 11px; color: ${C.textBody}; margin-top: 5px; line-height: 1.35; }
  .chk svg { margin-top: 1px; }

  .benefits { display: grid; grid-template-columns: repeat(4, 1fr); gap: 14px; }
  .benefit { background: ${C.surface}; border: 1px solid ${C.line}; border-top: 4px solid ${C.accent}; border-radius: 14px; padding: 22px 18px; min-height: 240px; display: flex; flex-direction: column; justify-content: center; }
  .benefit h4 { font-size: 17px; color: #fff; line-height: 1.25; margin: 16px 0 8px; }
  .benefit p { font-size: 12.5px; color: ${C.textMuted}; line-height: 1.5; }

  .services { display: grid; grid-template-columns: repeat(3, 1fr); gap: 14px; }
  .service { background: ${C.surface}; border: 1px solid ${C.line}; border-top: 4px solid ${C.accent}; border-radius: 14px; padding: 18px; }
  .service h4 { font-size: 16px; color: ${C.highlight}; margin: 10px 0 8px; }
  .service p { font-size: 12.5px; color: ${C.textBody}; line-height: 1.5; }
  .s-out { font-size: 12px; font-weight: 700; color: ${C.highlight}; margin-top: 12px; display: flex; gap: 6px; align-items: flex-start; }

  .cover { justify-content: space-between; padding: 46px 58px 34px; background: radial-gradient(circle at 80% 8%, ${C.lineSoft} 0%, ${C.bg} 56%); }
  .cover .cover-mark, .final .cover-mark { position: absolute; right: -120px; bottom: -110px; width: 620px; opacity: 0.07; }
  .cover-mark svg { width: 100%; height: auto; display: block; }
  .c-top { display: flex; align-items: center; gap: 16px; }
  .c-main { flex: 1; display: flex; flex-direction: column; justify-content: center; }
  .c-avatar { width: 62px; height: 62px; border-radius: 16px; border: 1px solid rgba(235,153,255,0.5); }
  .c-word { font-size: 28px; font-weight: 900; letter-spacing: 0.16em; text-transform: uppercase; color: #fff; }
  .c-role { font-size: 13px; color: ${C.textMuted}; margin-top: 2px; }
  .c-tag { display: inline-block; align-self: flex-start; background: ${C.accent}; color: #fff; font-size: 11px; font-weight: 900; letter-spacing: 0.18em; text-transform: uppercase; padding: 7px 16px; border-radius: 999px; }
  .cover h1 { font-size: 62px; line-height: 1.03; font-weight: 900; letter-spacing: -0.02em; color: #fff; margin: 20px 0 14px; }
  .c-lead { font-size: 18px; color: #e8d9f3; max-width: 780px; line-height: 1.55; }
  .c-meta { display: flex; gap: 10px; align-items: center; font-size: 13px; color: ${C.soft}; margin-top: 22px; }
  .c-foot { display: flex; justify-content: space-between; gap: 20px; border-top: 1px solid ${C.lineSoft}; padding-top: 12px; font-size: 12px; color: ${C.textMuted}; }

  .final { justify-content: space-between; }
  .final-body { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; gap: 14px; }
  .final-logo { width: 92px; height: 92px; border-radius: 24px; border: 1px solid rgba(235,153,255,0.5); }
  .final h2 { font-size: 48px; line-height: 1.06; font-weight: 900; color: #fff; letter-spacing: -0.02em; }
  .final p { font-size: 17px; color: ${C.textMuted}; max-width: 680px; line-height: 1.5; }
  .final-btn { display: inline-flex; align-items: center; gap: 10px; background: ${C.highlight}; color: ${C.bg}; font-size: 17px; font-weight: 900; text-decoration: none; padding: 16px 32px; border-radius: 14px; margin-top: 8px; }
  .final-meta { font-size: 12.5px; color: ${C.textMuted}; }

  .c-client { font-size: 14px; color: ${C.textMuted}; margin-top: 10px; }
  .c-client strong { color: ${C.highlight}; }
  .balance-cols { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
  .bcol { background: ${C.surface}; border: 1px solid ${C.line}; border-radius: 14px; padding: 14px 16px; min-height: 250px; }
  .bcol.good { border-top: 4px solid ${C.highlight}; }
  .bcol.bad { border-top: 4px solid ${C.alert}; }
  .bcol h3 { font-size: 15px; color: #fff; display: flex; align-items: center; gap: 8px; margin-bottom: 8px; }
  .bitem { display: flex; gap: 8px; margin-top: 9px; }
  .bitem strong { display: block; font-size: 12.5px; color: #fff; line-height: 1.3; }
  .bitem p { font-size: 11px; color: ${C.textMuted}; line-height: 1.4; margin-top: 2px; }
  .quick { margin-top: 12px; padding: 10px 14px; background: rgba(179,66,232,0.14); border: 1px solid ${C.accent}; border-radius: 12px; font-size: 12.5px; color: ${C.textBody}; }
  .muted { color: ${C.textMuted}; font-size: 11px; }
  .tcard { background: ${C.surface}; border: 1px solid ${C.line}; border-radius: 14px; padding: 14px 16px; min-height: 270px; }
  .tcard h3 { font-size: 15px; color: #fff; margin-bottom: 10px; }
  .chips { display: flex; flex-wrap: wrap; gap: 7px; }
  .chip { display: inline-flex; align-items: center; gap: 5px; background: ${C.surfaceDeep}; border: 1px solid ${C.lineSoft}; border-radius: 999px; padding: 5px 10px; font-size: 11.5px; color: ${C.textBody}; }
  .chip b { font-size: 8.5px; color: ${C.soft}; text-transform: uppercase; letter-spacing: 0.06em; }
  .tnote { margin-top: 10px; padding-top: 8px; border-top: 1px solid ${C.line}; font-size: 10.5px; color: ${C.textMuted}; line-height: 1.4; }
  .thead { display: flex; justify-content: space-between; align-items: center; }
  .grade { width: 44px; height: 44px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 20px; font-weight: 900; color: ${C.bg}; }
  .sc { display: flex; gap: 8px; align-items: center; font-size: 12px; color: ${C.textBody}; margin-top: 7px; }
  .cmp { width: 100%; border-collapse: collapse; font-size: 13px; }
  .cmp th { background: ${C.deep}; color: ${C.soft}; text-align: left; padding: 9px 12px; }
  .cmp td { padding: 8px 12px; border-bottom: 1px solid #40125f; color: ${C.textBody}; }
  .cmp td:not(:first-child) { text-align: center; font-weight: 800; color: #fff; }
  .brecha { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; }
  .brecha > div { background: ${C.surfaceDeep}; border: 1px solid ${C.line}; border-radius: 12px; padding: 12px 14px; }
  .brecha span { display: block; font-size: 10px; text-transform: uppercase; letter-spacing: 0.08em; color: ${C.textMuted}; }
  .brecha strong { font-size: 26px; font-weight: 900; color: #fff; line-height: 1.1; }
  .brecha em { font-style: normal; font-size: 11px; color: ${C.textMuted}; }
  .verdict { margin-top: 14px; padding: 10px 14px; border-left: 3px solid ${C.accent}; background: rgba(179,66,232,0.12); border-radius: 0 10px 10px 0; font-size: 12.5px; color: ${C.textBody}; }
  .final-qr-wrap { display: flex; align-items: center; gap: 12px; margin-top: 10px; }
  .final-qr { width: 84px; height: 84px; background: #fff; padding: 4px; border-radius: 8px; }
  .final-qr-wrap span { font-size: 11px; color: ${C.textMuted}; max-width: 220px; text-align: left; }
</style>
</head>
<body>
${buildPptSlides(model).join('\n')}
</body>
</html>`;
}

/* ------------------------------------------------------------------ */
/* Puppeteer                                                           */
/* ------------------------------------------------------------------ */

export async function generatePdfs(model, outDir) {
  const browser = await puppeteer.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  });

  try {
    const a4Path = path.join(outDir, 'informe-a4.pdf');
    const pptPath = path.join(outDir, 'presentacion-cliente.pdf');

    const pageA4 = await browser.newPage();
    await pageA4.setContent(buildA4Html(model), { waitUntil: 'load', timeout: 60000 });
    await pageA4.pdf({
      path: a4Path,
      preferCSSPageSize: true,
      printBackground: true,
      displayHeaderFooter: false,
      margin: { top: 0, bottom: 0, left: 0, right: 0 },
    });
    await pageA4.close();

    const pagePpt = await browser.newPage();
    await pagePpt.setContent(buildPptHtml(model), { waitUntil: 'load', timeout: 60000 });
    await pagePpt.pdf({
      path: pptPath,
      preferCSSPageSize: true,
      printBackground: true,
      displayHeaderFooter: false,
      margin: { top: 0, bottom: 0, left: 0, right: 0 },
    });
    await pagePpt.close();

    return { a4Path, pptPath };
  } finally {
    await browser.close();
  }
}
