/**
 * Curated, non-invasive technology fingerprinting.
 * It only reads the public HTML, response headers and cookies of the audited page.
 */

const RULES = [
  // CMS / platforms
  { name: 'WordPress', category: 'CMS', icon: 'layout', test: (h) => /wp-content|wp-includes|wp-json/i.test(h), evidence: 'assets de WordPress' },
  { name: 'WooCommerce', category: 'Ecommerce', icon: 'cart', test: (h) => /woocommerce/i.test(h), evidence: 'assets de WooCommerce' },
  { name: 'Shopify', category: 'Ecommerce', icon: 'cart', test: (h, hd) => /cdn\.shopify\.com|shopify/i.test(h) || /shopify/i.test(hd['x-shopify-stage'] || ''), evidence: 'CDN/headers de Shopify' },
  { name: 'PrestaShop', category: 'Ecommerce', icon: 'cart', test: (h) => /prestashop/i.test(h), evidence: 'assets de PrestaShop' },
  { name: 'Magento', category: 'Ecommerce', icon: 'cart', test: (h) => /magento|mage\/cookies/i.test(h), evidence: 'assets de Magento' },
  { name: 'Drupal', category: 'CMS', icon: 'layout', test: (h, hd) => /drupal/i.test(h) || /drupal/i.test(hd['x-generator'] || ''), evidence: 'assets de Drupal' },
  { name: 'Joomla', category: 'CMS', icon: 'layout', test: (h) => /joomla/i.test(h), evidence: 'assets de Joomla' },
  { name: 'Webflow', category: 'CMS', icon: 'layout', test: (h) => /webflow/i.test(h), evidence: 'assets de Webflow' },
  { name: 'Wix', category: 'CMS', icon: 'layout', test: (h) => /wix\.com|wixstatic/i.test(h), evidence: 'assets de Wix' },
  { name: 'Squarespace', category: 'CMS', icon: 'layout', test: (h) => /squarespace/i.test(h), evidence: 'assets de Squarespace' },
  { name: 'Ghost', category: 'CMS', icon: 'layout', test: (h, hd) => /ghost/i.test(h) || /ghost/i.test(hd['x-powered-by'] || ''), evidence: 'assets de Ghost' },

  // Frameworks / runtimes
  { name: 'Next.js', category: 'Framework', icon: 'code', test: (h) => /__NEXT_DATA__|\/_next\//i.test(h), evidence: 'bundle de Next.js' },
  { name: 'Nuxt', category: 'Framework', icon: 'code', test: (h) => /__NUXT__|\/_nuxt\//i.test(h), evidence: 'bundle de Nuxt' },
  { name: 'Astro', category: 'Framework', icon: 'code', test: (h) => /astro-island|astro\/client/i.test(h), evidence: 'islas de Astro' },
  { name: 'Gatsby', category: 'Framework', icon: 'code', test: (h) => /___gatsby|gatsby-/i.test(h), evidence: 'bundle de Gatsby' },
  { name: 'React', category: 'Framework', icon: 'code', test: (h) => /data-reactroot|react\.production|react-dom/i.test(h), evidence: 'runtime de React' },
  { name: 'Vue.js', category: 'Framework', icon: 'code', test: (h) => /data-v-[a-f0-9]|vue\.runtime|vue\.js/i.test(h), evidence: 'runtime de Vue' },
  { name: 'Laravel', category: 'Framework', icon: 'code', test: (h, hd, c) => /laravel_session/i.test(c) || /laravel/i.test(hd['x-powered-by'] || ''), evidence: 'cookie Laravel' },
  { name: 'PHP', category: 'Lenguaje', icon: 'code', test: (h, hd, c) => /php/i.test(hd['x-powered-by'] || '') || /PHPSESSID/i.test(c), evidence: 'headers/cookie PHP' },
  { name: 'ASP.NET', category: 'Lenguaje', icon: 'code', test: (h, hd, c) => /asp\.net/i.test(hd['x-powered-by'] || '') || /ASP\.NET_SessionId/i.test(c), evidence: 'headers/cookie ASP.NET' },
  { name: 'Express', category: 'Framework', icon: 'code', test: (h, hd) => /express/i.test(hd['x-powered-by'] || ''), evidence: 'header de Express' },
  { name: 'Django', category: 'Framework', icon: 'code', test: (h, hd, c) => /csrftoken/i.test(c) && /django/i.test(hd['x-powered-by'] || h), evidence: 'cookie Django' },

  // Infra / CDN
  { name: 'Cloudflare', category: 'Infraestructura', icon: 'cloud', test: (h, hd) => Boolean(hd['cf-ray']) || /cloudflare/i.test(hd.server || ''), evidence: 'headers de Cloudflare' },
  { name: 'Vercel', category: 'Hosting', icon: 'cloud', test: (h, hd) => Boolean(hd['x-vercel-id']), evidence: 'headers de Vercel' },
  { name: 'Netlify', category: 'Hosting', icon: 'cloud', test: (h, hd) => Boolean(hd['x-nf-request-id']), evidence: 'headers de Netlify' },
  { name: 'Amazon CloudFront', category: 'CDN', icon: 'cloud', test: (h, hd) => Boolean(hd['x-amz-cf-id']), evidence: 'headers de CloudFront' },
  { name: 'Nginx', category: 'Servidor', icon: 'server', test: (h, hd) => /nginx/i.test(hd.server || ''), evidence: 'header Server' },
  { name: 'Apache', category: 'Servidor', icon: 'server', test: (h, hd) => /apache/i.test(hd.server || ''), evidence: 'header Server' },
  { name: 'LiteSpeed', category: 'Servidor', icon: 'server', test: (h, hd) => /litespeed/i.test(hd.server || ''), evidence: 'header Server' },

  // Analytics / marketing
  { name: 'Google Tag Manager', category: 'Analítica', icon: 'chart', test: (h) => /googletagmanager\.com\/gtm\.js|GTM-[A-Z0-9]+/i.test(h), evidence: 'script de GTM' },
  { name: 'Google Analytics 4', category: 'Analítica', icon: 'chart', test: (h) => /gtag\/js\?id=G-|googletagmanager\.com\/gtag/i.test(h), evidence: 'script de GA4' },
  { name: 'Meta Pixel', category: 'Marketing', icon: 'target', test: (h) => /connect\.facebook\.net|fbq\(/i.test(h), evidence: 'píxel de Meta' },
  { name: 'TikTok Pixel', category: 'Marketing', icon: 'target', test: (h) => /analytics\.tiktok\.com/i.test(h), evidence: 'píxel de TikTok' },
  { name: 'Hotjar', category: 'Analítica', icon: 'chart', test: (h) => /hotjar/i.test(h), evidence: 'script de Hotjar' },
  { name: 'Microsoft Clarity', category: 'Analítica', icon: 'chart', test: (h) => /clarity\.ms/i.test(h), evidence: 'script de Clarity' },
  { name: 'HubSpot', category: 'Marketing', icon: 'target', test: (h) => /hs-scripts|hubspot/i.test(h), evidence: 'script de HubSpot' },
  { name: 'Mailchimp', category: 'Marketing', icon: 'target', test: (h) => /mailchimp|list-manage\.com/i.test(h), evidence: 'script de Mailchimp' },

  // Support / chat
  { name: 'Intercom', category: 'Soporte', icon: 'chat', test: (h) => /intercom/i.test(h), evidence: 'widget de Intercom' },
  { name: 'Crisp', category: 'Soporte', icon: 'chat', test: (h) => /crisp\.chat/i.test(h), evidence: 'widget de Crisp' },
  { name: 'Tawk.to', category: 'Soporte', icon: 'chat', test: (h) => /tawk\.to/i.test(h), evidence: 'widget de Tawk.to' },
  { name: 'WhatsApp', category: 'Soporte', icon: 'chat', test: (h) => /wa\.me|api\.whatsapp\.com|whatsapp/i.test(h), evidence: 'enlaces de WhatsApp' },

  // Payments
  { name: 'Stripe', category: 'Pagos', icon: 'card', test: (h) => /js\.stripe\.com|stripe\.com\/v3/i.test(h), evidence: 'script de Stripe' },
  { name: 'Mercado Pago', category: 'Pagos', icon: 'card', test: (h) => /mercadopago/i.test(h), evidence: 'script de Mercado Pago' },
  { name: 'PayPal', category: 'Pagos', icon: 'card', test: (h) => /paypal\.com\/sdk|paypalobjects/i.test(h), evidence: 'script de PayPal' },

  // Frontend libraries
  { name: 'jQuery', category: 'Librería', icon: 'code', test: (h) => /jquery(\.min)?\.js|jquery-/i.test(h), evidence: 'script de jQuery' },
  { name: 'Bootstrap', category: 'Librería', icon: 'code', test: (h) => /bootstrap(\.min)?\.(css|js)/i.test(h), evidence: 'assets de Bootstrap' },
  { name: 'Tailwind CSS', category: 'Librería', icon: 'code', test: (h) => /tailwind/i.test(h), evidence: 'clases/estilos de Tailwind' },
  { name: 'Google Fonts', category: 'Tipografía', icon: 'type', test: (h) => /fonts\.googleapis\.com|fonts\.gstatic\.com/i.test(h), evidence: 'fuentes de Google' },
  { name: 'Font Awesome', category: 'Iconos', icon: 'star', test: (h) => /font-awesome|fontawesome/i.test(h), evidence: 'iconos Font Awesome' },
];

export function detectStack({ url, headers = {}, html = '', cookies = [] } = {}) {
  const h = String(html || '').toLowerCase();
  const cookieText = Array.isArray(cookies) ? cookies.join('; ') : String(cookies || '');
  const found = [];
  const seen = new Set();

  for (const rule of RULES) {
    let ok = false;
    try {
      ok = Boolean(rule.test(h, headers, cookieText));
    } catch {
      ok = false;
    }
    if (ok && !seen.has(rule.name)) {
      seen.add(rule.name);
      found.push({ name: rule.name, category: rule.category, icon: rule.icon, evidence: rule.evidence });
    }
  }

  const server = headers.server || headers['x-powered-by'] || null;
  if (server && !found.some((f) => f.category === 'Servidor')) {
    const label = String(server).split('/')[0].trim();
    if (label) found.unshift({ name: label, category: 'Servidor', icon: 'server', evidence: 'header Server' });
  }

  return {
    server: server || null,
    items: found,
    categories: [...new Set(found.map((f) => f.category))],
  };
}

export function stackForPeople(stack) {
  if (!stack || !stack.items?.length) {
    return [{ name: 'No identificado', category: 'Plataforma', icon: 'code', evidence: 'sin huellas públicas' }];
  }
  return stack.items.slice(0, 10);
}
