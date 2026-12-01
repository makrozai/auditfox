import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { detectStack } from './detect-stack.mjs';

/**
 * Lightweight competitor comparison: one Lighthouse run on the homepage
 * plus public headers/stack. It never crawls the competitor's full site.
 */
export async function runCompetitorAudit({ url, lighthouseBin, outDir }) {
  const target = /^https?:\/\//i.test(url) ? url : `https://${url}`;
  let parsed;
  try {
    parsed = new URL(target);
  } catch {
    return { url: target, host: target, error: 'URL de competidor inválida' };
  }
  if (!/^https?:$/.test(parsed.protocol)) {
    return { url: target, host: target, error: 'La URL del competidor debe ser http o https.' };
  }
  const host = parsed.host;

  const dir = path.join(outDir, 'raw', 'competitor');
  fs.mkdirSync(dir, { recursive: true });
  const jsonPath = path.join(dir, `${host.replace(/[:]/g, '_')}.json`);
  const chromeFlags = '--headless=new --no-sandbox --disable-gpu';

  const res = spawnSync(
    process.execPath,
    [
      lighthouseBin,
      target,
      '--output=json',
      `--output-path=${jsonPath}`,
      '--quiet',
      `--chrome-flags=${chromeFlags}`,
      '--only-categories=performance,accessibility,best-practices,seo',
    ],
    { stdio: 'inherit' }
  );

  if (res.status !== 0 || !fs.existsSync(jsonPath)) {
    return { url: target, host, error: 'No se pudo medir el competidor (Lighthouse falló).' };
  }

  let report;
  try {
    report = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
  } catch {
    return { url: target, host, error: 'No se pudo leer el resultado del competidor.' };
  }

  const score = (key) => {
    const value = report.categories?.[key]?.score;
    return typeof value === 'number' ? Math.round(value * 100) : null;
  };
  const metric = (key) => report.audits?.[key]?.numericValue ?? null;
  const display = (key) => report.audits?.[key]?.displayValue ?? '—';

  let headers = {};
  let html = '';
  try {
    const home = await fetch(target, {
      redirect: 'follow',
      headers: { 'user-agent': 'makrozai-audit/1.0 (+https://github.com/makrozai)' },
      signal: AbortSignal.timeout(15000),
    });
    headers = Object.fromEntries(home.headers.entries());
    html = (await home.text()).slice(0, 500000);
  } catch {
    /* headers are optional */
  }

  return {
    url: target,
    host,
    scores: {
      performance: score('performance'),
      accessibility: score('accessibility'),
      bestPractices: score('best-practices'),
      seo: score('seo'),
    },
    metrics: {
      fcpMs: metric('first-contentful-paint'),
      lcpMs: metric('largest-contentful-paint'),
      cls: metric('cumulative-layout-shift'),
      tbtMs: metric('total-blocking-time'),
      fcpText: display('first-contentful-paint'),
      lcpText: display('largest-contentful-paint'),
      clsText: display('cumulative-layout-shift'),
      tbtText: display('total-blocking-time'),
    },
    server: headers.server || null,
    technology: detectStack({ url: target, headers, html }),
  };
}
