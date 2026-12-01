import fs from 'node:fs';
import path from 'node:path';

const PALETTE = {
  bg: '#250d3a',
  surface: '#371357',
  surfaceAlt: '#5e1d89',
  accent: '#b342e8',
  soft: '#eb99ff',
  highlight: '#fffaca',
  alert: '#ff7a9c',
};

function loadBrandConfig() {
  const root = process.cwd();
  const brandPath = path.resolve(root, 'config', 'brand.json');
  const logoSvgPath = path.resolve(root, 'logo.svg');
  const logoPngPath = path.resolve(root, 'logo.png');
  const defaults = {
    author: 'makrozai',
    name: 'Marco Condori',
    company: 'makrozai',
    github: 'https://github.com/makrozai',
    avatarUrl: 'https://avatars.githubusercontent.com/u/21272079?v=4',
    role: 'Front Developer & UX Designer · Performance, SEO & Experiencia Web',
    experience: 'En GitHub desde 2016 · 55 repositorios públicos',
    ctaLabel: 'Contactar en GitHub (@makrozai)',
    ctaUrl: 'https://github.com/makrozai',
    palette: PALETTE,
  };

  let config = defaults;
  if (fs.existsSync(brandPath)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(brandPath, 'utf8'));
      config = { ...defaults, ...parsed, palette: { ...PALETTE, ...(parsed.palette || {}) } };
    } catch {
      config = defaults;
    }
  }

  // The public profile is the only valid contact route for the generated reports.
  if (!/^https?:\/\//i.test(String(config.ctaUrl || ''))) {
    config.ctaUrl = config.github;
  }

  let logoSvg = '';
  if (fs.existsSync(logoSvgPath)) {
    logoSvg = fs
      .readFileSync(logoSvgPath, 'utf8')
      .replace(/<\?xml[^>]*\?>\s*/i, '')
      .replace(/<defs>[\s\S]*?<\/defs>/i, '')
      .replace(/class="cls-1"/g, `fill="${PALETTE.accent}"`)
      .replace(/\s+id="[^"]*"/g, '')
      .replace(/\s+data-name="[^"]*"/g, '')
      .replace(/<svg\s/i, '<svg role="img" aria-label="makrozai" ');
  }

  let logoPng = '';
  if (fs.existsSync(logoPngPath)) {
    logoPng = `data:image/png;base64,${fs.readFileSync(logoPngPath).toString('base64')}`;
  }

  return { ...config, logoSvg, logoPng };
}

/**
 * Builds route metrics, plain-language findings (P0-P3), a phase-based roadmap
 * with no time estimates, and the makrozai contribution model.
 */
export function buildAuditModel({
  crawlie,
  mobile,
  desktop,
  probe,
  lang = 'es',
  ctaUrl = null,
  technology = null,
  security = null,
  competitor = null,
  client = null,
}) {
  const brand = loadBrandConfig();
  if (ctaUrl) brand.ctaUrl = ctaUrl;

  const mobMap = new Map(mobile.routes.map((r) => [r.path, r]));
  const dskMap = new Map(desktop.routes.map((r) => [r.path, r]));
  const allPaths = [...new Set([...mobMap.keys(), ...dskMap.keys()])];

  const routes = allPaths.map((p) => {
    const m = mobMap.get(p);
    const d = dskMap.get(p);
    const mScore = m?.overall ?? null;
    const dScore = d?.overall ?? null;
    const avgScore =
      mScore !== null && dScore !== null
        ? Math.round((mScore + dScore) / 2)
        : (mScore ?? dScore ?? 0);

    return { path: p, mobile: m || null, desktop: d || null, avgScore };
  });

  routes.sort((a, b) => a.avgScore - b.avgScore);

  const findings = [];
  const totalPages = crawlie.summary.totalPages || crawlie.pages.length;
  // crawlie may return an array of blocked agents instead of a boolean.
  const robotsBlocked = Array.isArray(crawlie.robotsBlocked)
    ? crawlie.robotsBlocked.length > 0
    : Boolean(crawlie.robotsBlocked);
  const PHASE_1 = 'Paso 1 · Hacerte visible';
  const PHASE_2 = 'Paso 2 · Ganar velocidad';
  const PHASE_3 = 'Paso 3 · Crecer en confianza';

  // P0: Indexability block
  if (crawlie.pagesWithNoindex > 0 || (crawlie.summary.indexablePages === 0 && totalPages > 0)) {
    findings.push({
      priority: 'P0',
      step: PHASE_1,
      icon: 'eye',
      category: 'Visibilidad',
      impact: 'Alto',
      effort: 'Bajo',
      title: 'Tus páginas le piden a Google que no las muestre',
      shortTitle: 'Quitar el aviso de «no mostrar»',
      affected: `${crawlie.pagesWithNoindex} de ${totalPages} páginas`,
      businessProblem: 'Cada página pública envía hoy un aviso automático de «no me muestres» a los buscadores.',
      businessImpact: 'Aunque tu web esté publicada, Google la oculta y pierde visitas gratuitas todos los días.',
      howWeFix: 'Quitamos ese aviso en las páginas comerciales y lo dejamos solo en las privadas, como el login o los pagos.',
      futureRecommendation: 'Agregar una comprobación automática antes de publicar para que el aviso no vuelva por error.',
      codeLang: 'php',
      code: `if (app()->environment('production')) {\n    header_remove('X-Robots-Tag');\n}\n// <meta name="robots" content="index, follow, max-image-preview:large">`,
    });
  }

  // P0: robots.txt Disallow: /
  if (robotsBlocked || (probe?.robotsTxt || '').includes('Disallow: /')) {
    findings.push({
      priority: 'P0',
      step: PHASE_1,
      icon: 'lock',
      category: 'Acceso',
      impact: 'Alto',
      effort: 'Bajo',
      title: 'Google y la IA no pueden entrar a tu web',
      shortTitle: 'Abrir el acceso a Google y la IA',
      affected: 'Permiso de acceso (/robots.txt)',
      businessProblem: 'El archivo que da la bienvenida a los buscadores tiene hoy la orden «prohibido entrar a todo el sitio».',
      businessImpact: 'Si Google no puede entrar, tu negocio no aparece cuando alguien busca lo que ofrecés. Y las IA no pueden recomendarte.',
      howWeFix: 'Abrimos la puerta a Google y a los buscadores de IA en tus páginas públicas, y dejamos cerradas solo las privadas.',
      futureRecommendation: 'Revisar este permiso cada vez que se publique una sección nueva.',
      codeLang: 'txt',
      code: `User-agent: *\nAllow: /\nDisallow: /ingresar\nDisallow: /checkout/\n\nUser-agent: GPTBot\nAllow: /\n\nUser-agent: PerplexityBot\nAllow: /\n\nSitemap: ${new URL('/sitemap.xml', crawlie.targetUrl).href}`,
    });
  }

  // P1: GEO / llms.txt
  if (!crawlie.llmsTxtFound || (crawlie.summary.geoScore ?? 0) < 50) {
    findings.push({
      priority: 'P1',
      step: PHASE_1,
      icon: 'bot',
      category: 'IA',
      impact: 'Alto',
      effort: 'Bajo',
      title: 'Las Inteligencias Artificiales no saben qué vendés',
      shortTitle: 'Publicar tu ficha para la IA',
      affected: `Preparación para IA: ${crawlie.summary.geoScore ?? 0}/100`,
      businessProblem: 'Falta un resumen corto y claro de tu negocio para que asistentes como ChatGPT entiendan rápido qué ofrecés.',
      businessImpact: 'Cada vez más personas preguntan a una IA antes de comprar. Si no te entiende, recomienda a otro.',
      howWeFix: 'Publicamos una ficha simple con qué hacés, a quién ayudás y tus enlaces principales.',
      futureRecommendation: 'Sumar respuestas claras a las preguntas más frecuentes de tus clientes.',
      codeLang: 'markdown',
      code: `# Resumen de Marca y Oferta\n\n> Qué hacemos, a quién ayudamos y enlaces principales.\n\n- Sitio principal: ${crawlie.targetUrl}\n- Mapa del sitio: ${new URL('/sitemap.xml', crawlie.targetUrl).href}`,
    });
  }

  // P1: Slow LCP / Mobile & Desktop performance
  const lcpMobSec = (mobile.averages.lcpMs ?? 0) / 1000;
  const slowRoutes = routes.filter(
    (r) => (typeof r.desktop?.performance === 'number' && r.desktop.performance < 80) ||
           (typeof r.mobile?.performance === 'number' && r.mobile.performance < 80)
  );
  if (slowRoutes.length > 0 || lcpMobSec > 2.5) {
    findings.push({
      priority: 'P1',
      step: PHASE_2,
      icon: 'zap',
      category: 'Velocidad',
      impact: 'Alto',
      effort: 'Medio',
      title: lcpMobSec > 4
        ? `Tu web tarda ${lcpMobSec.toFixed(1)} segundos en abrir completa en el celular`
        : 'Algunas páginas tardan más de lo ideal en abrir',
      shortTitle: 'Acelerar la carga en celulares',
      affected: `${slowRoutes.length || routes.length} páginas analizadas`,
      businessProblem: 'Las imágenes pesadas hacen que el visitante espere antes de ver lo que vino a buscar.',
      businessImpact: 'Quien entra desde el celular suele cerrar la página si tarda demasiado, y esa venta se pierde.',
      howWeFix: 'Aligeramos las imágenes principales y mostramos primero lo que el cliente necesita ver.',
      futureRecommendation: 'Poner un límite de peso a las imágenes nuevas antes de subirlas.',
      codeLang: 'html',
      code: `<link rel="preload" as="image" href="/images/hero.webp" fetchpriority="high">\n<img src="/images/hero.webp" width="1200" height="630" decoding="async" fetchpriority="high" alt="...">`,
    });
  }

  // P1: Security CSP
  const cspHeader = probe?.headers?.['content-security-policy'];
  if (!cspHeader) {
    findings.push({
      priority: 'P1',
      step: PHASE_2,
      icon: 'shield',
      category: 'Seguridad',
      impact: 'Medio',
      effort: 'Bajo',
      title: 'Falta una protección extra en tu servidor',
      shortTitle: 'Reforzar la seguridad del sitio',
      affected: 'Configuración del servidor',
      businessProblem: 'Tu web ya tiene candado (HTTPS), pero el servidor todavía no limita qué programas externos pueden ejecutarse.',
      businessImpact: 'Una capa más de seguridad protege a tus clientes y da confianza a las empresas que te evalúan.',
      howWeFix: 'Activamos una regla de seguridad equilibrada que no rompe tus formularios ni tu analítica.',
      futureRecommendation: 'Revisarla cada vez que sumes una herramienta nueva: chat, píxel o pasarela de pagos.',
      codeLang: 'caddy',
      code: `header {\n    Strict-Transport-Security "max-age=31536000; includeSubDomains; preload"\n    X-Content-Type-Options "nosniff"\n    X-Frame-Options "SAMEORIGIN"\n    Content-Security-Policy "default-src 'self'; script-src 'self' 'unsafe-inline' https:; style-src 'self' 'unsafe-inline' https:; img-src 'self' data: https:;"\n}`,
    });
  }

  // P2: Images missing alt
  if (crawlie.totalImagesMissingAlt > 0) {
    findings.push({
      priority: 'P2',
      step: PHASE_2,
      icon: 'image',
      category: 'Accesibilidad',
      impact: 'Medio',
      effort: 'Medio',
      title: `Hay ${crawlie.totalImagesMissingAlt} imágenes que no explican qué muestran`,
      shortTitle: 'Describir las imágenes',
      affected: `${crawlie.totalImagesMissingAlt} imágenes en ${crawlie.pagesWithMissingAlt} páginas`,
      businessProblem: 'Muchas fotos y gráficos no tienen un texto breve que diga qué se ve.',
      businessImpact: 'Google no puede mostrar esas fotos en su buscador de imágenes, y las personas con baja visión pierden contexto.',
      howWeFix: 'Completamos las descripciones usando el nombre del producto, servicio o artículo de cada foto.',
      futureRecommendation: 'Pedir esa descripción breve al subir cada imagen nueva.',
      codeLang: 'tsx',
      code: `<img src={item.image} alt={\`\${item.title} — \${brandName}\`} loading="lazy" />`,
    });
  }

  // P2: Long titles
  const titleTooLong = crawlie.topRules.find((r) => r.rule === 'title-too-long');
  if (titleTooLong) {
    findings.push({
      priority: 'P2',
      step: PHASE_2,
      icon: 'search',
      category: 'Google',
      impact: 'Medio',
      effort: 'Bajo',
      title: `Hay ${titleTooLong.count} títulos que Google corta en el celular`,
      shortTitle: 'Acortar los títulos',
      affected: `${titleTooLong.count} páginas`,
      businessProblem: 'El título de tu página es tan largo que Google lo corta con «...» antes de terminar.',
      businessImpact: 'Un mensaje incompleto recibe menos clics que uno claro y directo.',
      howWeFix: 'Reescribimos los títulos para que se lean completos y empiecen por lo más importante.',
      futureRecommendation: 'Revisar en Search Console qué títulos reciben más clics.',
      codeLang: 'html',
      code: `<title>Servicio Principal Claro | Tu Marca</title>`,
    });
  }

  // P3: Schema.org E-E-A-T
  if (crawlie.schemaMissingRecommended.length > 0 || (crawlie.summary.geoScore ?? 0) < 80) {
    findings.push({
      priority: 'P3',
      step: PHASE_3,
      icon: 'users',
      category: 'Marca',
      impact: 'Medio',
      effort: 'Medio',
      title: 'Falta la ficha de identidad de tu empresa',
      shortTitle: 'Ordenar la identidad de tu marca',
      affected: 'Datos de marca en el sitio',
      businessProblem: 'Faltan datos que confirmen quién está detrás del negocio y cuáles son sus redes oficiales.',
      businessImpact: 'Google y las IA muestran resultados más completos cuando conocen y confían en tu marca.',
      howWeFix: 'Conectamos los datos de tu empresa con sus perfiles oficiales y sus reseñas reales.',
      futureRecommendation: 'Acompañarlo con casos de clientes y contenido útil para tu público.',
      codeLang: 'json',
      code: `{\n  "@type": "Organization",\n  "name": "Tu Empresa",\n  "sameAs": ["https://www.linkedin.com/company/tu-empresa"]\n}`,
    });
  }

  const blocked = (crawlie.summary.indexablePages ?? 0) === 0 || robotsBlocked;
  const indexablePct = Math.round((((blocked ? 0 : crawlie.summary.indexablePages) ?? 0) / Math.max(totalPages, 1)) * 100);
  const perfScoreAvg = Math.round(((mobile.averages.performance ?? 0) + (desktop.averages.performance ?? 0)) / 2);
  const visibility = {
    blocked,
    indexable: blocked ? 0 : (crawlie.summary.indexablePages ?? 0),
    total: totalPages,
  };

  const pillars = [
    {
      name: 'Aparecer en Google',
      shortName: 'Google',
      icon: 'search',
      score: crawlie.summary.healthScore ?? 0,
      status: blocked ? 'Urgente' : (crawlie.summary.healthScore ?? 0) >= 80 ? 'Bien' : 'Mejorable',
      summary: blocked
        ? 'Hoy hay un bloqueo que impide que Google muestre tus páginas.'
        : `${indexablePct}% de tus páginas está listo para aparecer. Podemos pulir títulos y fotos.`,
    },
    {
      name: 'Velocidad en celular',
      shortName: 'Velocidad',
      icon: 'zap',
      score: perfScoreAvg,
      status: perfScoreAvg >= 85 ? 'Bien' : perfScoreAvg >= 65 ? 'Mejorable' : 'Urgente',
      summary: lcpMobSec > 4
        ? `Tarda ${lcpMobSec.toFixed(1)} s en abrir completa; lo ideal es menos de 2.5 s.`
        : `Abre bien en general: ${mobile.averages.performance ?? '—'}/100 en celular y ${desktop.averages.performance ?? '—'}/100 en PC.`,
    },
    {
      name: 'Recomendación en IA',
      shortName: 'IA',
      icon: 'bot',
      score: crawlie.summary.geoScore ?? 0,
      status: (crawlie.summary.geoScore ?? 0) >= 70 ? 'Bien' : 'Urgente',
      summary: (crawlie.summary.geoScore ?? 0) >= 70
        ? 'Tu sitio está bien ordenado para que las IA entiendan y recomienden tu marca.'
        : 'Las IA todavía no reciben un resumen claro de tu negocio para poder citarte.',
    },
    {
      name: 'Confianza y seguridad',
      shortName: 'Confianza',
      icon: 'shield',
      score: mobile.averages.accessibility ?? 0,
      status: !cspHeader ? 'Mejorable' : ((mobile.averages.accessibility ?? 0) >= 85 ? 'Bien' : 'Mejorable'),
      summary: `Tu web es fácil de leer (${mobile.averages.accessibility ?? '—'}/100) y usa conexión segura HTTPS.`,
    },
  ];

  const roadmap = [
    {
      phase: PHASE_1,
      title: 'Hacerte visible',
      subtitle: 'Que te encuentren',
      icon: 'search',
      color: PALETTE.alert,
      goal: 'Que Google y la IA puedan encontrar y entender tu negocio.',
      why: 'Sin este paso, Google no ve nada de lo que hagas después.',
      outcome: 'Resultado: tus páginas públicas vuelven a aparecer en las búsquedas.',
      items: findings.filter((f) => f.step === PHASE_1).map((f) => f.shortTitle),
    },
    {
      phase: PHASE_2,
      title: 'Ganar velocidad',
      subtitle: 'Que se queden',
      icon: 'zap',
      color: PALETTE.accent,
      goal: 'Que tu web abra rápido y dé seguridad a quien entra.',
      why: 'Cada segundo de espera se traduce en visitas que se van.',
      outcome: 'Resultado: menos visitas perdidas y una experiencia más confiable.',
      items: findings.filter((f) => f.step === PHASE_2).map((f) => f.shortTitle),
    },
    {
      phase: PHASE_3,
      title: 'Crecer en confianza',
      subtitle: 'Que te elijan',
      icon: 'trending',
      color: PALETTE.highlight,
      goal: 'Que tu marca inspire confianza y se sostenga en el tiempo.',
      why: 'La confianza es lo que convierte una visita en cliente.',
      outcome: 'Resultado: una marca reconocible que Google y las IA citan.',
      items: findings.filter((f) => f.step === PHASE_3).map((f) => f.shortTitle),
    },
  ];

  const services = [
    {
      tier: '1 · Puesta a punto',
      icon: 'check',
      scope: 'Destrabamos el acceso, ordenamos los permisos y confirmamos que Google y la IA te vean.',
      outcome: 'Tu web queda visible y lista para recibir visitas.',
    },
    {
      tier: '2 · Velocidad y experiencia',
      icon: 'zap',
      scope: 'Aceleramos la carga, mejoramos imágenes y títulos, y reforzamos la seguridad.',
      outcome: 'Más visitantes se quedan y terminan contactándote.',
    },
    {
      tier: '3 · Crecimiento continuo',
      icon: 'trending',
      scope: 'Ordenamos la identidad de tu marca y revisamos tu web después de cada cambio.',
      outcome: 'Tu web se mantiene rápida, segura y competitiva.',
    },
  ];

  const benefits = [
    {
      icon: 'search',
      title: 'Más clientes te encuentran',
      text: 'Aparecer en Google justo cuando buscan lo que ofrecés.',
    },
    {
      icon: 'zap',
      title: 'Menos visitas perdidas',
      text: 'Una web que abre rápido evita que cierren la pestaña.',
    },
    {
      icon: 'bot',
      title: 'La IA te recomienda',
      text: 'ChatGPT y Perplexity entienden tu negocio y pueden citarte.',
    },
    {
      icon: 'shield',
      title: 'Más confianza',
      text: 'Un sitio seguro y claro transmite solidez a tus clientes.',
    },
  ];

  const executiveDiagnosis = blocked
    ? 'Tu web funciona, pero hoy está escondida: Google y las Inteligencias Artificiales no pueden entrar. Por eso pierde oportunidades cada vez que alguien busca lo que ofrecés. Con unos ajustes concretos puede empezar a traerte clientes sin sumar publicidad.'
    : `Tu web ya tiene una base sólida. Hoy obtiene ${mobile.averages.performance ?? '—'}/100 de velocidad en celular y ${crawlie.summary.healthScore ?? '—'}/100 en salud ante Google. Con este plan paso a paso va a abrir más rápido, inspirar más confianza y aparecer mejor en Google y en las IA.`;

  const quadrantFor = (impact, effort) => {
    const high = impact === 'Alto';
    const low = effort === 'Bajo';
    if (high && low) return 'quick';
    if (high) return 'project';
    if (low) return 'fill';
    return 'later';
  };
  for (const f of findings) f.quadrant = quadrantFor(f.impact, f.effort);

  const quadrants = [
    { id: 'quick', title: 'Hacer ya', hint: 'Alto impacto · bajo esfuerzo', color: PALETTE.highlight },
    { id: 'project', title: 'Planificar', hint: 'Alto impacto · más esfuerzo', color: PALETTE.accent },
    { id: 'fill', title: 'Rápido', hint: 'Impacto medio · bajo esfuerzo', color: PALETTE.soft },
    { id: 'later', title: 'Después', hint: 'Impacto medio · más esfuerzo', color: '#a97fc4' },
  ].map((q) => ({ ...q, items: findings.filter((f) => f.quadrant === q.id) }));

  const tech = technology || { server: probe?.headers?.server || null, items: [] };
  const sec =
    security || {
      requested: false,
      authorized: false,
      score: null,
      grade: null,
      checks: [],
      exposures: [],
      exposedSensitive: [],
      exposedPanels: [],
      https: String(crawlie.targetUrl || '').startsWith('https:'),
      note: 'Chequeo de seguridad no solicitado.',
    };

  const legalRoute = routes.find((r) => /(terminos|privacidad|politica|legal|cookies)/i.test(r.path));
  const contactRoute = routes.find((r) => /(contacto|contact|nosotros)/i.test(r.path));
  const canonicalRatio = crawlie.pages.length
    ? crawlie.pages.filter((p) => Boolean(p.canonical)).length / crawlie.pages.length
    : 0;
  const viewportRatio = crawlie.pages.length
    ? crawlie.pages.filter((p) => p.hasViewport).length / crawlie.pages.length
    : 0;
  const schemaCount = Object.keys(crawlie.schemaCounts || {}).length;
  const hasWhatsApp = (tech.items || []).some((i) => i.name === 'WhatsApp');

  const pros = [];
  const addPro = (ok, icon, title, detail) => {
    if (ok && pros.length < 6) pros.push({ icon, title, detail });
  };
  addPro(String(crawlie.targetUrl || '').startsWith('https:'), 'shield', 'Conexión segura', 'El sitio usa HTTPS y protege los datos del visitante.');
  addPro(Boolean(crawlie.sitemapFound), 'link', 'Mapa del sitio publicado', 'Google puede descubrir tus páginas desde el sitemap.');
  addPro(viewportRatio >= 0.9, 'type', 'Diseño adaptado a celulares', 'Tus páginas se ajustan a pantallas pequeñas.');
  addPro(schemaCount > 0, 'search', 'Datos estructurados', 'Google entiende mejor tu negocio con la información publicada.');
  addPro((desktop.averages.performance ?? 0) >= 80, 'zap', 'Buen rendimiento en PC', `Obtiene ${desktop.averages.performance}/100 en computadoras.`);
  addPro((crawlie.summary.a11yScore ?? 0) >= 85, 'users', 'Accesibilidad cuidada', `Nivel ${crawlie.summary.a11yScore}/100 para personas con dificultad visual.`);
  addPro(crawlie.totalImagesMissingAlt === 0, 'image', 'Imágenes descritas', 'Las fotos explican qué muestran.');
  addPro(canonicalRatio >= 0.8, 'check', 'Canónicas configuradas', 'Evitan contenido duplicado en Google.');
  addPro(Boolean(legalRoute), 'check', 'Páginas legales publicadas', 'Privacidad, términos o cookies disponibles.');
  addPro(Boolean(contactRoute), 'chat', 'Contacto visible', 'Hay una vía clara para que el cliente te escriba.');
  addPro(hasWhatsApp, 'chat', 'WhatsApp integrado', 'El visitante puede escribirte sin salir del sitio.');
  addPro((sec.score ?? 0) >= 80, 'lock', 'Buena postura de seguridad', `Calificación ${sec.grade || '—'} en el chequeo pasivo.`);

  const cons = findings.slice(0, 6).map((f) => ({
    icon: f.icon,
    title: f.shortTitle,
    detail: f.businessImpact,
    priority: f.priority,
  }));

  const brokenLinks = [];
  const redirectRoutes = [];
  for (const node of crawlie.linkGraph?.nodes || []) {
    if (typeof node.status === 'number' && node.status >= 400) brokenLinks.push({ url: node.url, status: node.status });
  }
  for (const p of crawlie.pages) {
    if (typeof p.status === 'number' && p.status >= 400) brokenLinks.push({ url: p.url, status: p.status });
    if (Array.isArray(p.redirectChain) && p.redirectChain.length > 1) {
      redirectRoutes.push({ url: p.url, chain: p.redirectChain });
    }
  }
  const uniqueBroken = [...new Map(brokenLinks.map((l) => [l.url + l.status, l])).values()];

  const generatedAt = new Date().toISOString().slice(0, 16).replace('T', ' ');

  return {
    targetUrl: crawlie.targetUrl,
    host: safeHost(crawlie.targetUrl),
    auditedAt: new Date().toISOString().slice(0, 10),
    generatedAt,
    client: client || null,
    signature: {
      author: brand.author,
      name: brand.name,
      company: brand.company,
      url: brand.github,
      avatarUrl: brand.avatarUrl,
      logoSvg: brand.logoSvg,
      logoPng: brand.logoPng,
      role: brand.role,
      experience: brand.experience,
      ctaLabel: brand.ctaLabel,
      ctaUrl: brand.ctaUrl,
      palette: brand.palette,
    },
    executiveDiagnosis,
    pillars,
    visibility,
    roadmap,
    services,
    benefits,
    prosCons: { pros, cons },
    quadrants,
    technology: tech,
    security: sec,
    competitor: competitor || null,
    links: { broken: uniqueBroken, redirects: redirectRoutes },
    crawlie,
    mobile,
    desktop,
    probe,
    routes,
    findings,
  };
}

function safeHost(url) {
  try {
    return new URL(url).host;
  } catch {
    return url;
  }
}
