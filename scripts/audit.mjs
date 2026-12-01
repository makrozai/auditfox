import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import QRCode from 'qrcode';
import { loadCrawlieData, loadUnlighthouseData } from './lib/extract-data.mjs';
import { buildAuditModel } from './lib/build-findings.mjs';
import { renderMarkdownReport } from './lib/render-markdown.mjs';
import { renderDashboardHtml } from './lib/render-dashboard.mjs';
import { generatePdfs } from './lib/render-pdfs.mjs';
import { detectStack } from './lib/detect-stack.mjs';
import { runSecurityAudit } from './lib/security-audit.mjs';
import { runCompetitorAudit } from './lib/competitor.mjs';

const UA = 'makrozai-audit/1.0 (+https://github.com/makrozai)';

function parseArgs(argv) {
  const args = {
    url: null,
    lang: 'es',
    maxPages: 500,
    out: null,
    fromExisting: null,
    client: null,
    reportUrl: null,
    competitor: null,
    security: false,
    authorized: false,
    open: false,
    zip: false,
    fast: false,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--lang' && argv[i + 1]) args.lang = argv[++i];
    else if (a === '--max-pages' && argv[i + 1]) args.maxPages = Number(argv[++i]) || 500;
    else if (a === '--out' && argv[i + 1]) args.out = argv[++i];
    else if (a === '--from-existing' && argv[i + 1]) args.fromExisting = argv[++i];
    else if (a === '--client' && argv[i + 1]) args.client = argv[++i];
    else if (a === '--report-url' && argv[i + 1]) args.reportUrl = argv[++i];
    else if (a === '--competitor' && argv[i + 1]) args.competitor = argv[++i];
    else if (a === '--security') args.security = true;
    else if (a === '--authorized') args.authorized = true;
    else if (a === '--open') args.open = true;
    else if (a === '--zip') args.zip = true;
    else if (a === '--fast') args.fast = true;
    else if (!a.startsWith('-') && !args.url) args.url = a;
  }
  return args;
}

function runBin(binPath, cmdArgs, label) {
  console.log(`\n▶ ${label}...`);
  // Run the JS entry point with Node, without a shell, so URL arguments cannot
  // be interpreted as shell commands on Windows.
  const res = spawnSync(process.execPath, [binPath, ...cmdArgs], { stdio: 'inherit' });
  if (res.status !== 0) {
    throw new Error(`${label} falló con código ${res.status}`);
  }
}

function resolveBin(rootDir, pkgName, binName) {
  const pkgPath = path.join(rootDir, 'node_modules', pkgName, 'package.json');
  const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
  const rel = typeof pkg.bin === 'string' ? pkg.bin : pkg.bin?.[binName];
  if (!rel) throw new Error(`No se encontró el binario ${binName} de ${pkgName}. Ejecutá npm install.`);
  return path.join(path.dirname(pkgPath), rel);
}

async function fetchText(url, { timeout = 20000, method = 'GET' } = {}) {
  try {
    const res = await fetch(url, {
      method,
      redirect: 'follow',
      headers: { 'user-agent': UA },
      signal: AbortSignal.timeout(timeout),
    });
    return res;
  } catch {
    return null;
  }
}

async function probeTarget(targetUrl) {
  const origin = new URL(targetUrl).origin;
  const result = {
    targetUrl,
    origin,
    headers: {},
    status: null,
    robotsTxt: '',
    sitemapFound: false,
    llmsFound: false,
  };

  const home = await fetchText(targetUrl, { timeout: 20000 });
  if (home) {
    result.status = home.status;
    result.headers = Object.fromEntries(home.headers.entries());
    try {
      await home.body?.cancel();
    } catch {
      /* ignore */
    }
  }

  const robots = await fetchText(`${origin}/robots.txt`, { timeout: 10000 });
  if (robots?.ok) result.robotsTxt = (await robots.text()) || '';

  const sitemap = await fetchText(`${origin}/sitemap.xml`, { timeout: 10000, method: 'HEAD' });
  result.sitemapFound = sitemap?.status === 200;
  try {
    await sitemap?.body?.cancel();
  } catch {
    /* ignore */
  }

  const llms = await fetchText(`${origin}/llms.txt`, { timeout: 10000, method: 'HEAD' });
  result.llmsFound = llms?.status === 200;
  try {
    await llms?.body?.cancel();
  } catch {
    /* ignore */
  }

  return result;
}

async function fetchHomepage(targetUrl) {
  const res = await fetchText(targetUrl, { timeout: 20000 });
  if (!res) return null;
  let html = '';
  try {
    html = (await res.text()).slice(0, 800000);
  } catch {
    html = '';
  }
  return {
    headers: Object.fromEntries(res.headers.entries()),
    html,
    cookies: res.headers.getSetCookie?.() || [],
  };
}

async function ensureTailwindRuntime(outDir) {
  const file = path.join(outDir, 'tailwind-runtime.js');
  if (fs.existsSync(file) && fs.statSync(file).size > 10000) return 'tailwind-runtime.js';
  try {
    const res = await fetchText('https://cdn.tailwindcss.com', { timeout: 20000 });
    if (!res?.ok) throw new Error('sin respuesta');
    const js = await res.text();
    if (js.length < 10000) throw new Error('respuesta inválida');
    fs.writeFileSync(file, js, 'utf8');
    return 'tailwind-runtime.js';
  } catch {
    return 'https://cdn.tailwindcss.com';
  }
}

async function makeQr(target, isPanel) {
  try {
    const dataUrl = await QRCode.toDataURL(target, {
      margin: 1,
      width: 320,
      color: { dark: '#250d3aff', light: '#ffffffff' },
    });
    return {
      dataUrl,
      target,
      caption: isPanel ? 'Escaneá para abrir el panel interactivo' : 'Escaneá para abrir el sitio',
    };
  } catch {
    return null;
  }
}

function zipDeliverables(outDir) {
  const files = ['AUDITORIA_COMPLETA.md', 'dashboard.html', 'informe-a4.pdf', 'presentacion-cliente.pdf', 'tailwind-runtime.js']
    .map((f) => path.join(outDir, f))
    .filter((f) => fs.existsSync(f));
  if (!files.length) return null;
  const zipPath = path.join(outDir, 'reporte-completo.zip');
  try {
    if (process.platform === 'win32') {
      const ps = (value) => `'${String(value).replace(/'/g, "''")}'`;
      const list = files.map(ps).join(',');
      const res = spawnSync(
        'powershell.exe',
        ['-NoProfile', '-Command', `Compress-Archive -Path ${list} -DestinationPath ${ps(zipPath)} -Force`],
        { stdio: 'inherit' }
      );
      if (res.status !== 0) return null;
    } else {
      const res = spawnSync('zip', ['-j', '-q', zipPath, ...files], { stdio: 'inherit' });
      if (res.status !== 0) return null;
    }
    return zipPath;
  } catch {
    return null;
  }
}

function openPath(target) {
  try {
    if (process.platform === 'win32') {
      spawnSync('cmd', ['/c', 'start', '', target], { stdio: 'ignore' });
    } else {
      spawnSync(process.platform === 'darwin' ? 'open' : 'xdg-open', [target], { stdio: 'ignore' });
    }
  } catch {
    /* ignore */
  }
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!args.url && !args.fromExisting) {
    console.error('Uso: npm run report -- <url> [opciones]');
    console.error('  o: npm run report -- --from-existing <carpeta_reports> [opciones]');
    console.error('\nOpciones: --client "Nombre" --report-url https://... --competitor https://...');
    console.error('          --security --authorized --open --zip --fast --lang es|en --max-pages 500 --out <carpeta>');
    process.exit(1);
  }
  if (args.security && !args.authorized) {
    console.error('\n❌ El chequeo de seguridad exige autorización explícita del propietario del sitio.');
    console.error('   Volvé a ejecutar agregando --authorized cuando tengas esa autorización.');
    process.exit(1);
  }

  const rootDir = process.cwd();
  const crawlieBin = resolveBin(rootDir, 'crawlie', 'crawlie');
  const unlighthouseBin = resolveBin(rootDir, '@unlighthouse/cli', 'unlighthouse-ci');
  const lighthouseBin = resolveBin(rootDir, 'lighthouse', 'lighthouse');

  let crawlieJsonPath;
  let mobileDir;
  let desktopDir;
  let outDir;
  let probe = null;
  const stamp = new Date().toISOString().replace(/[:T]/g, '-').slice(0, 16);

  if (args.fromExisting) {
    const base = path.resolve(args.fromExisting);
    const rawRoot = fs.existsSync(path.join(base, 'raw', 'crawlie')) ? path.join(base, 'raw') : base;
    crawlieJsonPath = path.join(rawRoot, 'crawlie', 'crawlie-report.json');
    mobileDir = path.join(rawRoot, 'unlighthouse-mobile');
    desktopDir = path.join(rawRoot, 'unlighthouse-desktop');
    const crawlieTemp = loadCrawlieData(crawlieJsonPath);
    const probePath = path.join(rawRoot, 'probe.json');
    if (fs.existsSync(probePath)) {
      probe = JSON.parse(fs.readFileSync(probePath, 'utf8'));
    } else {
      probe = await probeTarget(crawlieTemp.targetUrl);
    }
    const host = new URL(crawlieTemp.targetUrl).host.replace(/[:]/g, '_');
    outDir = path.resolve(args.out || path.join(rootDir, 'reports', `${host}-${stamp}`));
  } else {
    const normalizedUrl = args.url.startsWith('http') ? args.url : `https://${args.url}`;
    const parsed = new URL(normalizedUrl);
    if (!/^https?:$/.test(parsed.protocol)) {
      throw new Error('Solo se admiten URLs http o https.');
    }
    const host = parsed.host.replace(/[:]/g, '_');
    outDir = path.resolve(args.out || path.join(rootDir, 'reports', `${host}-${stamp}`));

    const rawDir = path.join(outDir, 'raw');
    const crawlieDir = path.join(rawDir, 'crawlie');
    mobileDir = path.join(rawDir, 'unlighthouse-mobile');
    desktopDir = path.join(rawDir, 'unlighthouse-desktop');
    fs.mkdirSync(crawlieDir, { recursive: true });
    fs.mkdirSync(mobileDir, { recursive: true });
    fs.mkdirSync(desktopDir, { recursive: true });

    console.log(`\n🔍 Iniciando auditoría integral para: ${normalizedUrl}`);
    console.log(`📁 Carpeta de salida: ${outDir}`);

    probe = await probeTarget(normalizedUrl);
    fs.writeFileSync(path.join(rawDir, 'probe.json'), JSON.stringify(probe, null, 2));

    const maxPages = args.fast ? Math.min(args.maxPages, 25) : args.maxPages;
    crawlieJsonPath = path.join(crawlieDir, 'crawlie-report.json');
    const crawlieHtmlPath = path.join(crawlieDir, 'crawlie-report.html');

    runBin(crawlieBin, ['crawl', normalizedUrl, '--no-robots', '--max-pages', String(maxPages), '--format', 'json', '-o', crawlieJsonPath], 'Crawlie (JSON)');
    runBin(crawlieBin, ['crawl', normalizedUrl, '--no-robots', '--max-pages', String(maxPages), '--format', 'html', '-o', crawlieHtmlPath], 'Crawlie (HTML)');

    const commonUlArgs = [
      '--site', normalizedUrl,
      '--disable-robots-txt',
      '--disable-dynamic-sampling',
      '--build-static',
      '--reporter', 'jsonExpanded',
    ];
    if (probe.sitemapFound) {
      commonUlArgs.push('--sitemaps', `${parsed.origin}/sitemap.xml`);
    }

    runBin(unlighthouseBin, [...commonUlArgs, '--mobile', '--output-path', mobileDir], 'Unlighthouse Mobile');
    runBin(unlighthouseBin, [...commonUlArgs, '--desktop', '--output-path', desktopDir], 'Unlighthouse Desktop');
  }

  fs.mkdirSync(outDir, { recursive: true });
  console.log('\n📊 Compilando métricas, tecnología, seguridad, Markdown, Dashboard y PDFs...');

  const crawlie = loadCrawlieData(crawlieJsonPath);
  const mobile = loadUnlighthouseData(mobileDir);
  const desktop = loadUnlighthouseData(desktopDir);

  const home = await fetchHomepage(crawlie.targetUrl);
  const technology = home
    ? detectStack({
        url: crawlie.targetUrl,
        headers: { ...(probe?.headers || {}), ...(home.headers || {}) },
        html: home.html,
        cookies: home.cookies,
      })
    : detectStack({ url: crawlie.targetUrl, headers: probe?.headers || {}, html: '' });

  const security = args.security
    ? await runSecurityAudit({
        targetUrl: crawlie.targetUrl,
        headers: probe?.headers || home?.headers || {},
        pages: crawlie.pages,
        authorized: args.authorized,
      })
    : null;

  const competitor = args.competitor ? await runCompetitorAudit({ url: args.competitor, lighthouseBin, outDir }) : null;

  const model = buildAuditModel({
    crawlie,
    mobile,
    desktop,
    probe,
    lang: args.lang,
    technology,
    security,
    competitor,
    client: args.client,
  });

  model.qr = await makeQr(args.reportUrl || model.targetUrl, Boolean(args.reportUrl));
  const tailwindSrc = await ensureTailwindRuntime(outDir);

  const mdPath = path.join(outDir, 'AUDITORIA_COMPLETA.md');
  const htmlPath = path.join(outDir, 'dashboard.html');
  fs.writeFileSync(mdPath, renderMarkdownReport(model), 'utf8');
  fs.writeFileSync(htmlPath, renderDashboardHtml(model, { tailwindSrc }), 'utf8');

  const { a4Path, pptPath } = await generatePdfs(model, outDir);

  console.log('\n✅ Auditoría completa compilada:');
  console.log(`   - Informe Markdown:      ${mdPath}`);
  console.log(`   - Dashboard Interactivo: ${htmlPath}`);
  console.log(`   - PDF Editorial A4:      ${a4Path}`);
  console.log(`   - PDF Presentación:      ${pptPath}`);
  if (technology?.items?.length) console.log(`   - Tecnologías detectadas: ${technology.items.map((i) => i.name).join(', ')}`);
  if (security) console.log(`   - Postura de seguridad:  ${security.grade || '—'} (${security.score ?? '—'}/100)`);
  if (competitor && !competitor.error) console.log(`   - Competidor medido:     ${competitor.host}`);

  if (args.zip) {
    const zipPath = zipDeliverables(outDir);
    if (zipPath) console.log(`   - Paquete ZIP:           ${zipPath}`);
    else console.warn('   ⚠ No se pudo crear el ZIP (¿PowerShell/zip disponible?).');
  }

  if (args.open) openPath(htmlPath);
}

main().catch((err) => {
  console.error('\n❌ Error en la auditoría:', err.message);
  process.exit(1);
});
