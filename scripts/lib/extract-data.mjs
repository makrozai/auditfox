import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

/**
 * Loads Unlighthouse payload.js (which assigns window.__unlighthouse_payload)
 * and falls back to ci-result.json if payload.js is unavailable.
 */
export function loadUnlighthouseData(dir) {
  const payloadPath = path.join(dir, 'assets', 'payload.js');
  const ciResultPath = path.join(dir, 'ci-result.json');

  let reports = [];
  if (fs.existsSync(payloadPath)) {
    const code = fs.readFileSync(payloadPath, 'utf8');
    const sandbox = { window: {} };
    vm.runInNewContext(code, sandbox);
    const payload = sandbox.window.__unlighthouse_payload;
    if (payload && Array.isArray(payload.reports)) {
      reports = payload.reports;
    }
  }

  let ciResults = [];
  if (fs.existsSync(ciResultPath)) {
    const parsedCi = JSON.parse(fs.readFileSync(ciResultPath, 'utf8'));
    ciResults = Array.isArray(parsedCi) ? parsedCi : (parsedCi.routes || parsedCi.reports || []);
  }

  const ciMap = new Map(ciResults.map((r) => [r.path, r]));

  const routes = reports.map((entry) => {
    const routePath = entry.route?.path || '/';
    const url = entry.route?.$url || entry.route?.url || routePath;
    const cats = entry.report?.categories || {};
    const audits = entry.report?.audits || {};
    const ci = ciMap.get(routePath) || {};

    const perf = toPct(cats.performance?.score ?? ci.categories?.performance?.score ?? ci.performance);
    const a11y = toPct(cats.accessibility?.score ?? ci.categories?.accessibility?.score ?? ci.accessibility);
    const bp = toPct(cats['best-practices']?.score ?? ci.categories?.['best-practices']?.score ?? ci['best-practices']);
    const seo = toPct(cats.seo?.score ?? ci.categories?.seo?.score ?? ci.seo);
    const overall = toPct(entry.report?.score ?? ci.score);

    return {
      path: routePath,
      url,
      overall,
      performance: perf,
      accessibility: a11y,
      bestPractices: bp,
      seo,
      cwv: {
        fcpMs: audits['first-contentful-paint']?.numericValue ?? null,
        fcpText: audits['first-contentful-paint']?.displayValue ?? '—',
        lcpMs: audits['largest-contentful-paint']?.numericValue ?? null,
        lcpText: audits['largest-contentful-paint']?.displayValue ?? '—',
        cls: audits['cumulative-layout-shift']?.numericValue ?? null,
        clsText: audits['cumulative-layout-shift']?.displayValue ?? '—',
        tbtMs: audits['total-blocking-time']?.numericValue ?? null,
        tbtText: audits['total-blocking-time']?.displayValue ?? '—',
        ttiMs: audits['interactive']?.numericValue ?? null,
        ttiText: audits['interactive']?.displayValue ?? '—',
        siMs: audits['speed-index']?.numericValue ?? null,
        siText: audits['speed-index']?.displayValue ?? '—',
        fidMs: audits['max-potential-fid']?.numericValue ?? null,
        fidText: audits['max-potential-fid']?.displayValue ?? '—',
      },
      isCrawlable: audits['is-crawlable']?.score !== 0,
      artifactPath: entry.artifactPath || '',
    };
  });

  // Fallback if payload.js was missing
  if (routes.length === 0 && ciResults.length > 0) {
    for (const ci of ciResults) {
      routes.push({
        path: ci.path,
        url: ci.path,
        overall: toPct(ci.score),
        performance: toPct(ci.performance),
        accessibility: toPct(ci.accessibility),
        bestPractices: toPct(ci['best-practices']),
        seo: toPct(ci.seo),
        cwv: {
          fcpMs: null, fcpText: '—',
          lcpMs: null, lcpText: '—',
          cls: null, clsText: '—',
          tbtMs: null, tbtText: '—',
          ttiMs: null, ttiText: '—',
          siMs: null, siText: '—',
          fidMs: null, fidText: '—',
        },
        isCrawlable: true,
        artifactPath: '',
      });
    }
  }

  const screenshotPath = path.join(dir, 'reports', 'screenshot.jpeg');
  const screenshotBase64 = fs.existsSync(screenshotPath)
    ? `data:image/jpeg;base64,${fs.readFileSync(screenshotPath).toString('base64')}`
    : null;

  return {
    routes,
    averages: {
      overall: avg(routes.map((r) => r.overall)),
      performance: avg(routes.map((r) => r.performance)),
      accessibility: avg(routes.map((r) => r.accessibility)),
      bestPractices: avg(routes.map((r) => r.bestPractices)),
      seo: avg(routes.map((r) => r.seo)),
      fcpMs: avg(routes.map((r) => r.cwv.fcpMs)),
      lcpMs: avg(routes.map((r) => r.cwv.lcpMs)),
      cls: avgFloat(routes.map((r) => r.cwv.cls), 3),
      tbtMs: avg(routes.map((r) => r.cwv.tbtMs)),
      ttiMs: avg(routes.map((r) => r.cwv.ttiMs)),
      siMs: avg(routes.map((r) => r.cwv.siMs)),
    },
    screenshotBase64,
  };
}

/**
 * Extracts structured summary, rules, schema, and security signals from crawlie-report.json.
 */
export function loadCrawlieData(filePath) {
  const raw = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  const pages = raw.pages || [];
  const issues = raw.issues || [];
  const summary = raw.summary || {};

  // Aggregate rules by rule+severity
  const ruleMap = new Map();
  for (const issue of issues) {
    const key = `${issue.rule}::${issue.severity}`;
    if (!ruleMap.has(key)) {
      ruleMap.set(key, {
        rule: issue.rule,
        title: issue.title || issue.rule,
        category: issue.category || 'general',
        severity: issue.severity || 'notice',
        count: 0,
        sampleUrls: [],
      });
    }
    const item = ruleMap.get(key);
    item.count += 1;
    if (item.sampleUrls.length < 5 && issue.url) {
      item.sampleUrls.push(issue.url);
    }
  }
  const topRules = [...ruleMap.values()].sort((a, b) => b.count - a.count);

  // Aggregate Schema.org types and validation gaps
  const schemaCounts = {};
  const schemaMissingRecommended = new Set();
  const schemaMissingRequired = new Set();
  let invalidJsonldCount = 0;

  for (const p of pages) {
    if (Array.isArray(p.schemaTypes)) {
      for (const t of p.schemaTypes) {
        schemaCounts[t] = (schemaCounts[t] || 0) + 1;
      }
    }
    if (Array.isArray(p.schemaValidations)) {
      for (const v of p.schemaValidations) {
        (v.missingRecommended || []).forEach((f) => schemaMissingRecommended.add(`${v.typeName}.${f}`));
        (v.missingRequired || []).forEach((f) => schemaMissingRequired.add(`${v.typeName}.${f}`));
      }
    }
    invalidJsonldCount += p.invalidJsonld || 0;
  }

  const totalImagesMissingAlt = pages.reduce((acc, p) => acc + (p.imagesMissingAlt || 0), 0);
  const pagesWithMissingAlt = pages.filter((p) => (p.imagesMissingAlt || 0) > 0).length;
  const pagesWithHreflang = pages.filter((p) => Array.isArray(p.hreflang) && p.hreflang.length > 0).length;
  const pagesWithOg = pages.filter((p) => Boolean(p.ogTitle && p.ogImage)).length;
  const pagesWithHsts = pages.filter((p) => Boolean(p.hsts)).length;
  const pagesWithNoindex = pages.filter((p) =>
    (p.metaRobots || '').toLowerCase().includes('noindex') ||
    (p.xRobotsTag || '').toLowerCase().includes('noindex')
  ).length;

  return {
    targetUrl: raw.config?.url || pages[0]?.url || '',
    startedAt: raw.startedAt || new Date().toISOString(),
    robotsFound: Boolean(raw.robotsFound),
    robotsBlocked: Array.isArray(raw.robotsBlocked) ? raw.robotsBlocked.length > 0 : Boolean(raw.robotsBlocked),
    sitemapFound: Boolean(raw.sitemapFound),
    sitemapUrlsCount: Array.isArray(raw.sitemapUrls) ? raw.sitemapUrls.length : (raw.sitemapUrls || 0),
    llmsTxtFound: Boolean(raw.llmsTxtFound),
    summary,
    topRules,
    schemaCounts,
    schemaMissingRecommended: [...schemaMissingRecommended],
    schemaMissingRequired: [...schemaMissingRequired],
    invalidJsonldCount,
    totalImagesMissingAlt,
    pagesWithMissingAlt,
    pagesWithHreflang,
    pagesWithOg,
    pagesWithHsts,
    pagesWithNoindex,
    pages,
  };
}

function toPct(val) {
  if (typeof val !== 'number' || Number.isNaN(val)) return null;
  return Math.round(val * 100);
}

function avg(arr) {
  const valid = arr.filter((v) => typeof v === 'number' && !Number.isNaN(v));
  if (!valid.length) return null;
  return Number((valid.reduce((a, b) => a + b, 0) / valid.length).toFixed(1));
}

function avgFloat(arr, decimals = 3) {
  const valid = arr.filter((v) => typeof v === 'number' && !Number.isNaN(v));
  if (!valid.length) return null;
  return Number((valid.reduce((a, b) => a + b, 0) / valid.length).toFixed(decimals));
}
