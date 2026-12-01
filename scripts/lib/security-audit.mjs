/**
 * Passive, non-intrusive security posture check.
 * It never attempts logins, brute force, exploitation or payload delivery.
 * It only requests public URLs (GET) and reads response headers.
 */

import tls from 'node:tls';

const UA = 'makrozai-audit/1.0 (+https://github.com/makrozai)';

function timeoutSignal(ms) {
  return AbortSignal.timeout(ms);
}

async function readFirstBytes(res, max = 4096) {
  if (!res.body) return '';
  const reader = res.body.getReader();
  const chunks = [];
  let size = 0;
  try {
    while (size < max) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(Buffer.from(value));
      size += value.length;
    }
  } finally {
    try {
      await reader.cancel();
    } catch {
      /* ignore */
    }
  }
  return Buffer.concat(chunks).subarray(0, max).toString('utf8');
}

async function get(url, { timeout = 9000, redirect = 'manual' } = {}) {
  try {
    const res = await fetch(url, {
      redirect,
      headers: { 'user-agent': UA, accept: '*/*' },
      signal: timeoutSignal(timeout),
    });
    const ct = res.headers.get('content-type') || '';
    const body = /text|html|json|xml|javascript/i.test(ct) ? await readFirstBytes(res) : '';
    return { status: res.status, headers: res.headers, body, contentType: ct, location: res.headers.get('location') || null };
  } catch (err) {
    return { status: null, headers: null, body: '', contentType: '', error: err.message };
  }
}

function inspectTls(hostname) {
  return new Promise((resolve) => {
    const socket = tls.connect(
      { host: hostname, port: 443, servername: hostname, rejectUnauthorized: false, timeout: 9000 },
      () => {
        const cert = socket.getPeerCertificate();
        const validTo = cert?.valid_to ? new Date(cert.valid_to) : null;
        const daysLeft = validTo ? Math.round((validTo.getTime() - Date.now()) / 86400000) : null;
        resolve({
          available: true,
          authorized: socket.authorized,
          authorizationError: socket.authorizationError || null,
          issuer: cert?.issuer?.O || cert?.issuer?.CN || null,
          subject: cert?.subject?.CN || null,
          validFrom: cert?.valid_from || null,
          validTo: cert?.valid_to || null,
          daysLeft,
        });
        socket.end();
      }
    );
    socket.on('error', (err) => resolve({ available: false, error: err.message }));
    socket.on('timeout', () => {
      resolve({ available: false, error: 'timeout' });
      socket.destroy();
    });
  });
}

const EXPOSURE_CHECKS = [
  { path: '/.env', id: 'env', label: 'Archivo de variables (.env)', severity: 'high', verify: (b) => /(APP_KEY|DB_PASSWORD|DB_HOST|SECRET_KEY)\s*=/i.test(b) },
  { path: '/.git/config', id: 'git', label: 'Repositorio Git expuesto', severity: 'high', verify: (b) => /\[core\]/i.test(b) },
  { path: '/backup.zip', id: 'backup', label: 'Copia de seguridad (.zip)', severity: 'high', verify: (b, ct) => /zip/i.test(ct) || b.startsWith('PK') },
  { path: '/phpinfo.php', id: 'phpinfo', label: 'Página phpinfo()', severity: 'high', verify: (b) => /phpinfo|PHP Version/i.test(b) },
  { path: '/.DS_Store', id: 'dsstore', label: 'Metadatos .DS_Store', severity: 'medium', verify: (b) => /Bud1/i.test(b) },
  { path: '/server-status', id: 'serverstatus', label: 'Estado del servidor', severity: 'medium', verify: (b) => /Apache Server Status|Server Status/i.test(b) },
  { path: '/composer.json', id: 'composer', label: 'Dependencias PHP (composer.json)', severity: 'medium', verify: (b) => /"(require|name)"\s*:/i.test(b) },
  { path: '/package.json', id: 'npm', label: 'Dependencias JS (package.json)', severity: 'medium', verify: (b) => /"(dependencies|devDependencies|name)"\s*:/i.test(b) },
  { path: '/wp-login.php', id: 'wplogin', label: 'Acceso a WordPress', severity: 'panel', verify: (b) => /<form|user_login|wp-submit/i.test(b) },
  { path: '/admin', id: 'admin', label: 'Panel /admin', severity: 'panel', verify: (b) => /<form|password|login|admin/i.test(b) },
  { path: '/login', id: 'login', label: 'Acceso /login', severity: 'panel', verify: (b) => /<form|password|login/i.test(b) },
];

function classifyExposure(check, res, soft404) {
  if (res.status === null) return { status: 'unknown', detail: res.error || 'sin respuesta' };
  if (res.status === 404 || res.status === 410) return { status: 'absent', detail: `HTTP ${res.status}` };
  if (res.status === 401 || res.status === 403) return { status: 'protected', detail: `HTTP ${res.status} (restringido)` };
  if (res.status >= 300 && res.status < 400) return { status: 'redirect', detail: `HTTP ${res.status} → ${res.location || 'otra ruta'}` };
  if (res.status >= 500) return { status: 'unknown', detail: `HTTP ${res.status}` };
  if (res.status === 200) {
    const verified = check.verify(res.body, res.contentType);
    if (verified) return { status: 'exposed', detail: `HTTP 200 con contenido esperado de ${check.path}` };
    if (soft404) return { status: 'inconclusive', detail: 'HTTP 200, pero el sitio devuelve 200 en rutas inexistentes (soft-404)' };
    if (check.severity === 'panel') return { status: 'panel', detail: 'Formulario de acceso público (normal si tiene protección y MFA)' };
    return { status: 'inconclusive', detail: 'HTTP 200 sin firma reconocible; confirmar manualmente' };
  }
  return { status: 'unknown', detail: `HTTP ${res.status}` };
}

export async function runSecurityAudit({ targetUrl, headers = {}, pages = [], authorized = false }) {
  if (!authorized) {
    return {
      requested: true,
      authorized: false,
      score: null,
      grade: null,
      note: 'El chequeo de seguridad solo se ejecuta con autorización explícita del propietario del sitio (--authorized).',
      checks: [],
      exposures: [],
      tls: null,
      cookies: [],
    };
  }

  const url = new URL(targetUrl);
  const origin = url.origin;
  const isHttps = url.protocol === 'https:';
  const hostname = url.hostname;

  // Soft-404 detection: a random path that also returns 200 means status codes are not reliable.
  const randomPath = `/__makrozai_probe_${Math.random().toString(36).slice(2, 10)}`;
  const softRes = await get(origin + randomPath, { timeout: 8000 });
  const soft404 = softRes.status === 200;

  const [tlsInfo, home] = await Promise.all([
    isHttps ? inspectTls(hostname) : Promise.resolve({ available: false, error: 'sitio sin HTTPS' }),
    get(origin + '/', { timeout: 10000, redirect: 'follow' }),
  ]);

  const setCookies = home.headers?.getSetCookie?.() || [];
  const cookies = setCookies.map((raw) => {
    const name = (raw.split('=')[0] || '').trim();
    const lower = raw.toLowerCase();
    const sessionLike = /sess|token|auth|login|csrf|laravel|phpsessid|jsessionid/i.test(name);
    return {
      name,
      secure: lower.includes('secure'),
      httpOnly: lower.includes('httponly'),
      sameSite: /samesite=(strict|lax|none)/i.exec(raw)?.[1] || null,
      sessionLike,
    };
  });

  const exposureResults = await Promise.all(
    EXPOSURE_CHECKS.map(async (check) => {
      const res = await get(origin + check.path, { timeout: 8000 });
      const classified = classifyExposure(check, res, soft404);
      return { ...check, ...classified, url: origin + check.path };
    })
  );

  const securityTxt = await get(origin + '/.well-known/security.txt', { timeout: 8000 });

  const hsts = Boolean(headers['strict-transport-security']);
  const csp = Boolean(headers['content-security-policy']);
  const xfo = Boolean(headers['x-frame-options']);
  const xcto = Boolean(headers['x-content-type-options']);
  const referrerPolicy = Boolean(headers['referrer-policy']);
  const permissionsPolicy = Boolean(headers['permissions-policy']);

  const mixedPages = pages.filter((p) => (p.mixedContent || 0) > 0);
  const insecureSessions = cookies.filter((c) => c.sessionLike && (!c.secure || !c.httpOnly));

  const checks = [];
  const add = (id, label, ok, detail, severity = 'warn') =>
    checks.push({ id, label, status: ok ? 'ok' : severity === 'fail' ? 'fail' : 'warn', detail });

  add('https', 'Conexión cifrada (HTTPS)', isHttps, isHttps ? 'activa' : 'el sitio no usa HTTPS', 'fail');
  add('hsts', 'HSTS (fuerza HTTPS)', hsts, hsts ? headers['strict-transport-security'] : 'header ausente');
  add('csp', 'Política de seguridad de contenido (CSP)', csp, csp ? 'header presente' : 'header ausente');
  add('xfo', 'Protección contra incrustación (X-Frame-Options)', xfo, xfo ? headers['x-frame-options'] : 'header ausente');
  add('xcto', 'Tipo de contenido restringido (X-Content-Type-Options)', xcto, xcto ? headers['x-content-type-options'] : 'header ausente');
  add('referrer', 'Política de referencia (Referrer-Policy)', referrerPolicy, referrerPolicy ? headers['referrer-policy'] : 'header ausente');
  add('permissions', 'Permisos del navegador (Permissions-Policy)', permissionsPolicy, permissionsPolicy ? 'header presente' : 'header ausente');
  if (tlsInfo.available) {
    const days = tlsInfo.daysLeft;
    add('tls', 'Certificado TLS vigente', days !== null && days > 14, days === null ? 'sin datos' : `vence en ${days} días (${tlsInfo.validTo || '—'})`, 'fail');
  } else {
    add('tls', 'Certificado TLS', false, tlsInfo.error || 'no se pudo leer', 'fail');
  }
  add('mixed', 'Sin contenido mixto (HTTP dentro de HTTPS)', mixedPages.length === 0, mixedPages.length === 0 ? 'sin mezcla detectada' : `${mixedPages.length} páginas con recursos HTTP`);
  add('cookies', 'Cookies de sesión protegidas', insecureSessions.length === 0, insecureSessions.length === 0 ? 'Secure + HttpOnly presentes' : `${insecureSessions.length} cookies de sesión sin Secure/HttpOnly`);
  add('securitytxt', 'Contacto de seguridad publicado', securityTxt.status === 200, securityTxt.status === 200 ? '/.well-known/security.txt' : 'no publicado');

  const exposedSensitive = exposureResults.filter((e) => e.status === 'exposed' && e.severity !== 'panel');
  const exposedPanels = exposureResults.filter((e) => e.status === 'panel');
  const inconclusive = exposureResults.filter((e) => e.status === 'inconclusive');

  let score = 100;
  if (!isHttps) score -= 35;
  if (!hsts) score -= 8;
  if (!csp) score -= 10;
  if (!xfo) score -= 4;
  if (!xcto) score -= 4;
  if (!referrerPolicy) score -= 2;
  if (!permissionsPolicy) score -= 2;
  if (tlsInfo.available && tlsInfo.daysLeft !== null) {
    if (tlsInfo.daysLeft <= 0) score -= 25;
    else if (tlsInfo.daysLeft <= 14) score -= 10;
  }
  if (mixedPages.length) score -= 8;
  if (insecureSessions.length) score -= 6;
  score -= Math.min(40, exposedSensitive.reduce((acc, e) => acc + (e.severity === 'high' ? 20 : 8), 0));
  score = Math.max(0, Math.min(100, score));
  const grade = score >= 90 ? 'A' : score >= 75 ? 'B' : score >= 60 ? 'C' : 'D';

  return {
    requested: true,
    authorized: true,
    score,
    grade,
    note: 'Chequeo pasivo y no invasivo: solo se solicitan URLs públicas y se leen cabeceras. No se intentan accesos, fuerza bruta ni explotación.',
    checks,
    exposures: exposureResults,
    exposedSensitive,
    exposedPanels,
    inconclusive,
    soft404,
    securityTxt: securityTxt.status === 200,
    mixedPages: mixedPages.map((p) => p.url).slice(0, 5),
    cookies,
    insecureSessions,
    tls: tlsInfo,
    https: isHttps,
  };
}
