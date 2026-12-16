import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { homepageContent } from '../src/data/homepageContent.js';
import { servicesData } from '../src/data/servicesData.js';
import { vehiclesData } from '../src/data/vehiclesData.js';
import { blogPosts } from '../src/data/blogData.js';
import { livePagesContent } from '../src/data/livePagesContent.js';
import { googleRatingSummary, verifiedCustomerReviews } from '../src/data/reviewsData.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const distDir = path.resolve(__dirname, '..', 'dist');
const distIndexPath = path.join(distDir, 'index.html');

const SITE_ORIGIN = 'https://www.ajtravelspune.com';
const BUSINESS_ID = `${SITE_ORIGIN}/#business`;
const DEFAULT_IMAGE = `${SITE_ORIGIN}/assets/pune-to-mumbai-premium-travel-banner.webp`;

const NAP = {
  name: 'AJ Travels',
  legalName: 'AJ Tours & Travels Pune',
  phoneDisplay: '+91 7447443536',
  phoneHref: 'tel:+917447443536',
  secondaryPhoneDisplay: '+91 8421051299',
  email: 'ajtravelpune@gmail.com',
  address:
    'Sagar Corner, Laxman Krupa Housing Society, Old Mumbai–Pune Highway, Nashik Phata, Kasarwadi, Pimpri-Chinchwad, Pune, Maharashtra 411034',
  mapsUrl: 'https://maps.google.com/?cid=16619934373345355876',
};

function escapeHtml(value) {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeJsonLd(data) {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}

function normalizeUrl(input) {
  if (!input || typeof input !== 'string') return `${SITE_ORIGIN}/`;
  const fixedHost = input
    .trim()
    .replace(/^https?:\/\/ajtravelsagency\.vercel\.app/i, SITE_ORIGIN)
    .replace(/^https?:\/\/(www\.)?ajtravelspune\.com/i, SITE_ORIGIN);
  if (fixedHost.startsWith('/')) {
    const cleanPath = fixedHost === '/' ? '/' : `/${fixedHost.replace(/^\/+|\/+$/g, '')}/`;
    return `${SITE_ORIGIN}${cleanPath}`;
  }
  try {
    const parsed = new URL(fixedHost);
    const cleanPath = parsed.pathname === '/' ? '/' : `${parsed.pathname.replace(/\/+$/, '')}/`;
    return `${SITE_ORIGIN}${cleanPath}`;
  } catch {
    const slug = fixedHost.replace(/^\/+|\/+$/g, '');
    return slug ? `${SITE_ORIGIN}/${slug}/` : `${SITE_ORIGIN}/`;
  }
}

function normalizeImageUrl(img) {
  if (!img || typeof img !== 'string') return DEFAULT_IMAGE;
  if (img.startsWith('http://') || img.startsWith('https://')) {
    return img
      .replace(/^https?:\/\/ajtravelsagency\.vercel\.app/i, SITE_ORIGIN)
      .replace(/^https?:\/\/ajtravelspune\.com/i, SITE_ORIGIN);
  }
  const cleanPath = img.startsWith('/') ? img : `/${img}`;
  return `${SITE_ORIGIN}${cleanPath}`;
}

function extractBaseBusinessNode(templateHtml) {
  const match = templateHtml.match(/<script\s+type=["']application\/ld\+json["']>([\s\S]*?)<\/script>/i);
  if (!match) return null;
  try {
    const parsed = JSON.parse(match[1]);
    if (Array.isArray(parsed?.['@graph']) && parsed['@graph'].length > 0) {
      return parsed['@graph'][0];
    }
  } catch {
    return null;
  }
  return null;
}

function replaceMetaByNameOrProp(html, attrName, attrVal, content) {
  const escapedContent = escapeHtml(content);
  const regex = new RegExp(
    `(<meta\\s+[^>]*${attrName}=["']${attrVal}["'][^>]*content=)["'][^"']*["']([^>]*>)`,
    'i'
  );
  if (regex.test(html)) {
    return html.replace(regex, `$1"${escapedContent}"$2`);
  }
  return html;
}

function renderContentBlocks(blocks = []) {
  return blocks
    .map((block) => {
      if (!block || typeof block !== 'object') return '';
      if (block.type === 'intro' || block.type === 'paragraph') {
        return `<p>${escapeHtml(block.text)}</p>`;
      }
      if (block.type === 'heading') {
        const headingText = block.title || block.text;
        return headingText ? `<h2>${escapeHtml(headingText)}</h2>` : '';
      }
      if (block.type === 'points' && Array.isArray(block.items)) {
        return `<ul>${block.items.map((item) => `<li>${escapeHtml(item)}</li>`).join('')}</ul>`;
      }
      if (block.type === 'table' && Array.isArray(block.headers) && Array.isArray(block.rows)) {
        const ths = block.headers.map((h) => `<th>${escapeHtml(h)}</th>`).join('');
        const trs = block.rows
          .map((row) => `<tr>${row.map((cell) => `<td>${escapeHtml(cell)}</td>`).join('')}</tr>`)
          .join('');
        return `<table><thead><tr>${ths}</tr></thead><tbody>${trs}</tbody></table>`;
      }
      return '';
    })
    .join('\n');
}

function renderReviewsTrustHtml() {
  const reviewItems =
    verifiedCustomerReviews.length > 0
      ? `<ul>${verifiedCustomerReviews
          .map(
            (r) =>
              `<li><strong>${escapeHtml(r.reviewerName)}</strong> (${escapeHtml(r.rating || 5)}/5${r.route ? ` — ${escapeHtml(r.route)}` : ''}): ${escapeHtml(r.text)}</li>`
          )
          .join('')}</ul>`
      : `<ul>${googleRatingSummary.highlights
          .map((h) => `<li><strong>${escapeHtml(h.title)}:</strong> ${escapeHtml(h.detail)}</li>`)
          .join('')}</ul>`;

  return `
    <section aria-label="Verified Google Rating">
      <h2>Rated ${escapeHtml(googleRatingSummary.rating)}★ on Google (${escapeHtml(googleRatingSummary.reviewCount)} Verified Reviews)</h2>
      <p><a href="${escapeHtml(googleRatingSummary.profileUrl)}">View AJ Travels Google Business Profile &amp; Kasarwadi Dispatch Reviews</a></p>
      ${reviewItems}
    </section>
  `;
}

function renderFaqSection(faqs = []) {
  if (!Array.isArray(faqs) || faqs.length === 0) return '';
  return `
    <section aria-label="Frequently Asked Questions">
      <h2>Frequently Asked Questions</h2>
      ${faqs
        .map(
          (f) => `<details open><summary><strong>${escapeHtml(f.q)}</strong></summary><p>${escapeHtml(f.a)}</p></details>`
        )
        .join('\n')}
    </section>
  `;
}

function buildPrerenderShell({ routePath = '/', h1, subtitle, eyebrow, bodyHtml, faqs = [], relatedLinks = [] }) {
  const isHome = routePath === '/';
  const relatedSection =
    Array.isArray(relatedLinks) && relatedLinks.length > 0
      ? `<nav aria-label="Related Routes" class="aj-pre-card"><h2>Related Routes &amp; Guides</h2><ul>${relatedLinks
          .map((link) => {
            const href = link.slug ? `/${String(link.slug).replace(/^\/+|\/+$/g, '')}/` : link.href || '/';
            const label = link.title || link.label || href;
            return `<li><a href="${escapeHtml(href)}">${escapeHtml(label)}</a></li>`;
          })
          .join('')}</ul></nav>`
      : '';

  const scopedStyles = `
    <style>
      [data-prerender-seo="true"]{font-family:Inter,system-ui,-apple-system,sans-serif;color:#0F172A;background:#F8F7F4;line-height:1.65;min-height:100vh}
      [data-prerender-seo="true"] *{box-sizing:border-box}
      .aj-pre-nav-wrap{position:sticky;top:0;z-index:20;padding:12px 16px;background:transparent}
      .aj-pre-nav{max-width:1180px;margin:0 auto;padding:10px 20px;border-radius:999px;background:rgba(15,23,42,.72);backdrop-filter:blur(12px);border:1px solid rgba(255,255,255,.16);display:flex;flex-wrap:wrap;gap:16px;justify-content:space-between;align-items:center}
      .aj-pre-brand{display:inline-flex;align-items:center;gap:10px;color:#FFFFFF;font-weight:700;font-size:1rem;text-decoration:none}
      .aj-pre-brand img{height:34px;width:auto;object-fit:contain}
      .aj-pre-links{display:flex;flex-wrap:wrap;gap:16px;align-items:center}
      .aj-pre-links a{color:#E2E8F0;font-size:.9rem;font-weight:500;text-decoration:none}
      .aj-pre-links a:hover{color:#FFFFFF}
      .aj-pre-hero-home{position:relative;min-height:92vh;display:flex;align-items:center;padding:88px 16px 64px;margin-top:-78px;background:linear-gradient(125deg,rgba(10,18,36,.88) 0%,rgba(23,50,77,.80) 55%,rgba(11,22,45,.86) 100%),url('/assets/hero-luxury-cars.webp') center/cover no-repeat;color:#FFFFFF}
      @media(max-width:768px){.aj-pre-hero-home{background:linear-gradient(180deg,rgba(10,18,36,.88) 0%,rgba(23,50,77,.84) 100%),url('/assets/hero-luxury-cars-mobile.webp') center/cover no-repeat;min-height:85vh;padding:96px 16px 48px}.aj-pre-links{display:none}}
      .aj-pre-hero-inner{max-width:1180px;margin:0 auto;width:100%;display:grid;grid-template-columns:1.15fr .85fr;gap:32px;align-items:center}
      @media(max-width:900px){.aj-pre-hero-inner{grid-template-columns:1fr}}
      .aj-pre-eyebrow{display:inline-block;padding:6px 14px;border-radius:999px;font-size:.78rem;font-weight:700;letter-spacing:.04em;background:rgba(37,99,235,.22);border:1px solid rgba(96,165,250,.4);color:#BFDBFE;margin-bottom:14px}
      .aj-pre-hero-home h1{font-family:Outfit,Inter,sans-serif;font-size:clamp(1.9rem,3.6vw,3.1rem);line-height:1.15;margin:0 0 14px;color:#FFFFFF;font-weight:800}
      .aj-pre-hero-home .aj-pre-sub{font-size:1.05rem;color:#CBD5E1;margin:0 0 22px}
      .aj-pre-chips{display:flex;flex-wrap:wrap;gap:10px;margin-bottom:22px}
      .aj-pre-chip{background:rgba(255,255,255,.10);border:1px solid rgba(255,255,255,.16);color:#F8FAFC;font-size:.82rem;font-weight:600;padding:6px 12px;border-radius:999px}
      .aj-pre-cta-box{background:rgba(255,255,255,.97);color:#0F172A;border-radius:22px;padding:24px;box-shadow:0 24px 48px rgba(0,0,0,.28)}
      .aj-pre-cta-box h2{font-size:1.15rem;margin:0 0 8px;color:#17324D}
      .aj-pre-cta-box p{font-size:.9rem;color:#475569;margin:0 0 16px}
      .aj-pre-btn-row{display:flex;flex-wrap:wrap;gap:10px}
      .aj-pre-btn-primary{display:inline-block;padding:11px 18px;border-radius:12px;background:#2563EB;color:#FFFFFF;font-weight:700;font-size:.9rem;text-decoration:none}
      .aj-pre-btn-ghost{display:inline-block;padding:11px 16px;border-radius:12px;background:#EFF6FF;color:#1D4ED8;font-weight:700;font-size:.9rem;text-decoration:none}
      .aj-pre-subhero{background:linear-gradient(180deg,#F8FAFC 0%,#EFF6FF 100%);border-bottom:1px solid #E2E8F0;padding:42px 16px 32px}
      .aj-pre-subhero-inner,.aj-pre-body,.aj-pre-footer-inner{max-width:1080px;margin:0 auto}
      .aj-pre-subhero h1{font-family:Outfit,Inter,sans-serif;font-size:clamp(1.65rem,3vw,2.4rem);line-height:1.2;margin:0 0 10px;color:#0F172A;font-weight:800}
      .aj-pre-subhero .aj-pre-sub{font-size:1.02rem;color:#475569;margin:0}
      .aj-pre-body{padding:32px 16px}
      .aj-pre-card{background:#FFFFFF;border:1px solid #E2E8F0;border-radius:16px;padding:22px 24px;margin-bottom:20px}
      .aj-pre-body h2{font-size:1.3rem;color:#17324D;margin:20px 0 10px}
      .aj-pre-body ul{padding-left:20px;margin:10px 0}
      .aj-pre-body li{margin-bottom:6px;color:#334155}
      .aj-pre-body a{color:#2563EB;text-decoration:none;font-weight:600}
      .aj-pre-body table{width:100%;border-collapse:collapse;margin:14px 0;font-size:.92rem;background:#FFFFFF;border:1px solid #E2E8F0}
      .aj-pre-body th,.aj-pre-body td{padding:10px 12px;border-bottom:1px solid #E2E8F0;text-align:left}
      .aj-pre-body th{background:#F8FAFC;color:#0F172A}
      .aj-pre-body details{background:#FFFFFF;border:1px solid #E2E8F0;border-radius:12px;padding:12px 16px;margin-bottom:10px}
      .aj-pre-footer{background:#0B162D;color:#CBD5E1;padding:28px 16px;font-size:.88rem}
      .aj-pre-footer a{color:#93C5FD;text-decoration:none}
    </style>
  `;

  const navHeader = `
    <div class="aj-pre-nav-wrap">
      <header class="aj-pre-nav">
        <a href="/" class="aj-pre-brand" aria-label="AJ Travels Home">
          <img src="/assets/aj-travels-logo.webp" alt="AJ Travels Pune" width="150" height="32" />
        </a>
        <nav aria-label="Main Navigation" class="aj-pre-links">
          <a href="/">Home</a>
          <a href="/about-us/">About Us</a>
          <a href="/services/">Services</a>
          <a href="/vehicles/">Fleet</a>
          <a href="/fare/">Fares</a>
          <a href="/blog/">Travel Guides</a>
          <a href="/contact-us/">Contact</a>
        </nav>
      </header>
    </div>
  `;

  const heroSection = isHome
    ? `
      <section class="aj-pre-hero-home">
        <div class="aj-pre-hero-inner">
          <div>
            ${eyebrow ? `<span class="aj-pre-eyebrow">${escapeHtml(eyebrow)}</span>` : ''}
            <h1>${escapeHtml(h1)}</h1>
            ${subtitle ? `<p class="aj-pre-sub">${escapeHtml(subtitle)}</p>` : ''}
            <div class="aj-pre-chips">
              <span class="aj-pre-chip">★ 4.9 Google Rated (130+ Reviews)</span>
              <span class="aj-pre-chip">Expressway Tolls Included</span>
              <span class="aj-pre-chip">24/7 Doorstep Pickup</span>
            </div>
          </div>
          <div class="aj-pre-cta-box">
            <h2>Instant Intercity Cab &amp; Airport Fare Desk</h2>
            <p>Check fixed Pune ↔ Mumbai cabs, BOM &amp; PNQ airport transfers, and outstation packages with zero advance required.</p>
            <div class="aj-pre-btn-row">
              <a href="/fare/" class="aj-pre-btn-primary">Check Live Fares</a>
              <a href="/booking/" class="aj-pre-btn-ghost">Book Cab Online</a>
              <a href="${NAP.phoneHref}" class="aj-pre-btn-ghost">Call ${escapeHtml(NAP.phoneDisplay)}</a>
            </div>
          </div>
        </div>
      </section>
    `
    : `
      <section class="aj-pre-subhero">
        <div class="aj-pre-subhero-inner">
          ${eyebrow ? `<p style="font-size:0.8rem;font-weight:700;color:#2563EB;text-transform:uppercase;letter-spacing:0.04em;margin:0 0 8px;">${escapeHtml(eyebrow)}</p>` : ''}
          <h1>${escapeHtml(h1)}</h1>
          ${subtitle ? `<p class="aj-pre-sub">${escapeHtml(subtitle)}</p>` : ''}
        </div>
      </section>
    `;

  return `
    <div data-prerender-seo="true">
      ${scopedStyles}
      ${navHeader}
      <main>
        ${heroSection}
        <div class="aj-pre-body">
          <div class="aj-pre-card">
            ${bodyHtml || ''}
          </div>
          ${renderFaqSection(faqs)}
          ${relatedSection}
        </div>
      </main>
      <footer class="aj-pre-footer">
        <div class="aj-pre-footer-inner">
          <p><strong>${escapeHtml(NAP.name)}</strong> (${escapeHtml(NAP.legalName)})</p>
          <p>${escapeHtml(NAP.address)}</p>
          <p>Phone: <a href="${NAP.phoneHref}">${escapeHtml(NAP.phoneDisplay)}</a> | Secondary: ${escapeHtml(NAP.secondaryPhoneDisplay)} | Email: <a href="mailto:${NAP.email}">${escapeHtml(NAP.email)}</a> | <a href="${NAP.mapsUrl}">Google Maps Location</a></p>
          <p><a href="/privacy-policy/">Privacy Policy</a> | <a href="/terms/">Terms &amp; Conditions</a> | <a href="/sitemap/">HTML Sitemap</a></p>
        </div>
      </footer>
    </div>
  `.trim();
}

function buildHtmlDocument(templateHtml, businessNode, pageSpec) {
  const canonicalUrl = normalizeUrl(pageSpec.canonicalUrl || pageSpec.routePath);
  const ogType = pageSpec.ogType || 'website';
  const imageUrl = normalizeImageUrl(pageSpec.image);
  const robots = pageSpec.robots || 'index, follow';

  let html = templateHtml;
  html = html.replace(/<title>[^<]*<\/title>/i, `<title>${escapeHtml(pageSpec.title)}</title>`);
  html = replaceMetaByNameOrProp(html, 'name', 'title', pageSpec.title);
  html = replaceMetaByNameOrProp(html, 'name', 'description', pageSpec.description);
  html = replaceMetaByNameOrProp(html, 'name', 'robots', robots);
  html = html.replace(
    /(<link\s+[^>]*rel=["']canonical["'][^>]*href=)["'][^"']*["']([^>]*>)/i,
    `$1"${escapeHtml(canonicalUrl)}"$2`
  );

  html = replaceMetaByNameOrProp(html, 'property', 'og:type', ogType);
  html = replaceMetaByNameOrProp(html, 'property', 'og:url', canonicalUrl);
  html = replaceMetaByNameOrProp(html, 'property', 'og:title', pageSpec.title);
  html = replaceMetaByNameOrProp(html, 'property', 'og:description', pageSpec.description);
  html = replaceMetaByNameOrProp(html, 'property', 'og:image', imageUrl);

  html = replaceMetaByNameOrProp(html, 'property', 'twitter:url', canonicalUrl);
  html = replaceMetaByNameOrProp(html, 'property', 'twitter:title', pageSpec.title);
  html = replaceMetaByNameOrProp(html, 'property', 'twitter:description', pageSpec.description);
  html = replaceMetaByNameOrProp(html, 'property', 'twitter:image', imageUrl);

  const mainGraph = [
    ...(businessNode ? [businessNode] : []),
    ...(Array.isArray(pageSpec.graphNodes) ? pageSpec.graphNodes : []),
  ];

  const mainJsonLdScript = `<script type="application/ld+json">${safeJsonLd({
    '@context': 'https://schema.org',
    '@graph': mainGraph,
  })}</script>`;

  html = html.replace(
    /<script\s+type=["']application\/ld\+json["']>[\s\S]*?<\/script>/i,
    mainJsonLdScript
  );

  if (Array.isArray(pageSpec.extraScripts) && pageSpec.extraScripts.length > 0) {
    const extraScriptTags = pageSpec.extraScripts
      .map((item) => `<script id="${escapeHtml(item.id)}" type="application/ld+json">${safeJsonLd(item.data)}</script>`)
      .join('\n    ');
    html = html.replace('</head>', `    ${extraScriptTags}\n  </head>`);
  }

  const innerHtml = buildPrerenderShell({ ...pageSpec.body, routePath: pageSpec.routePath });
  html = html.replace(/<div\s+id=["']root["']><\/div>/i, `<div id="root">${innerHtml}</div>`);

  return html;
}

function makeBreadcrumbGraphNode(items) {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: item.name,
      item: normalizeUrl(item.url),
    })),
  };
}

function makeFaqNode(id, faqs) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    ...(id ? { '@id': id } : {}),
    mainEntity: faqs.map((f) => ({
      '@type': 'Question',
      name: f.q,
      acceptedAnswer: {
        '@type': 'Answer',
        text: f.a,
      },
    })),
  };
}

function createBlogPageSpec(post, routePath = `/${post.slug}/`) {
  const canonicalUrl = `${SITE_ORIGIN}/${post.slug}/`;
  const imageUrl = normalizeImageUrl(post.featuredImage);

  return {
    title: post.metaTitle || `${post.title} | AJ Travels`,
    description: post.metaDesc || post.summary,
    canonicalUrl,
    ogType: 'article',
    image: post.featuredImage,
    extraScripts: [
      {
        id: 'blog-post-schema',
        data: {
          '@context': 'https://schema.org',
          '@type': 'BlogPosting',
          headline: post.title,
          description: post.metaDesc || post.summary,
          image: imageUrl,
          author: { '@type': 'Organization', name: post.author || 'AJ Travels Editorial Team' },
          publisher: { '@id': BUSINESS_ID },
          datePublished: post.publishedDate || '2026-03-15',
          mainEntityOfPage: { '@type': 'WebPage', '@id': canonicalUrl },
        },
      },
      {
        id: 'blog-breadcrumb-schema',
        data: {
          '@context': 'https://schema.org',
          ...makeBreadcrumbGraphNode([
            { name: 'Home', url: '/' },
            { name: 'Blog', url: '/blog/' },
            { name: post.title, url: routePath },
          ]),
        },
      },
      ...(Array.isArray(post.faqs) && post.faqs.length > 0
        ? [{ id: 'blog-faq-schema', data: makeFaqNode(null, post.faqs) }]
        : []),
    ],
    body: {
      eyebrow: `${post.category || 'Travel Guide'} • ${post.readTime || '5 min read'}`,
      h1: post.title,
      subtitle: post.summary,
      bodyHtml: renderContentBlocks(post.content),
      faqs: post.faqs || [],
      relatedLinks:
        post.slug.includes('pune-to-mumbai') || post.slug.includes('pune-airport')
          ? [
              { title: 'Pune to Mumbai Taxi Service', slug: 'pune-to-mumbai-taxi' },
              { title: 'Mumbai to Pune Taxi Service', slug: 'mumbai-to-pune-taxi' },
            ]
          : [],
    },
  };
}

function collectRoutes() {
  const routes = new Map();
  const addRoute = (routePath, spec) => {
    const cleanPath = routePath === '/' ? '/' : `/${routePath.replace(/^\/+|\/+$/g, '')}/`;
    if (!routes.has(cleanPath)) {
      routes.set(cleanPath, { ...spec, routePath: cleanPath });
    }
  };

  // 1. Homepage
  const homeFaqNode = {
    '@type': 'FAQPage',
    '@id': `${SITE_ORIGIN}/#faq`,
    mainEntity: homepageContent.faqs.map((f) => ({
      '@type': 'Question',
      name: f.q,
      acceptedAnswer: { '@type': 'Answer', text: f.a },
    })),
  };

  addRoute('/', {
    title: homepageContent.seo.pageTitle,
    description: homepageContent.seo.metaDescription,
    canonicalUrl: `${SITE_ORIGIN}/`,
    graphNodes: [homeFaqNode],
    body: {
      eyebrow: '24/7 Chauffeur-Driven Car Rental & Intercity Cabs in Pune',
      h1: homepageContent.seo.h1Title,
      subtitle: homepageContent.seo.h1Subtitle,
      bodyHtml: `
        <section>
          <h2>Core Services &amp; Popular Routes</h2>
          <ul>
            ${servicesData
              .map(
                (s) =>
                  `<li><a href="${s.slug.endsWith('-taxi') ? `/${s.slug}/` : `/services/${s.slug}/`}">${escapeHtml(s.title)}</a> — ${escapeHtml(s.tagline)}</li>`
              )
              .join('')}
          </ul>
        </section>
        <section>
          <h2>Fleet Options (Pune &amp; Mumbai)</h2>
          <ul>
            ${vehiclesData
              .map(
                (v) =>
                  `<li><a href="/vehicles/${v.slug}/">${escapeHtml(v.name)} (${escapeHtml(v.models)})</a> — ${escapeHtml(v.passengers)} | Starting ${escapeHtml(v.fareStarting)}</li>`
              )
              .join('')}
          </ul>
        </section>
        ${renderReviewsTrustHtml()}
      `,
      faqs: homepageContent.faqs,
    },
  });

  // 2. Core Static Pages
  const staticPages = [
    {
      path: '/about-us/',
      title: 'About AJ Travels Pune | Chauffeur Car & Cab Agency',
      description:
        'Discover AJ Travels, Pune’s trusted agency for chauffeur-driven car rental, intercity outstation cabs, and Tempo Travellers with transparent pricing.',
      h1: 'About AJ Travels — Trusted Car Rental Agency in Pune',
      subtitle:
        'Operating 24/7 from Kasarwadi, Pimpri-Chinchwad, AJ Travels delivers reliable chauffeur-driven cabs, expressway transfers, and Tempo Travellers across Maharashtra.',
      bodyHtml:
        '<p>AJ Travels specializes in Pune to Mumbai Expressway cabs, Mumbai &amp; Pune airport pickups (BOM &amp; PNQ), corporate mobility, and outstation pilgrimage/family tours across Lonavala, Mahabaleshwar, Shirdi, and Nashik with verified chauffeurs and all-inclusive toll pricing.</p>',
    },
    {
      path: '/contact-us/',
      title: 'Contact AJ Travels Pune | 24/7 Cab Dispatch Desk',
      description:
        'Call +91 7447443536 or WhatsApp AJ Travels Pune for 24/7 car rental with driver, airport pickups (BOM/PNQ), outstation cabs, and Tempo Travellers.',
      h1: 'Contact AJ Travels Pune — 24/7 Cab & Fleet Dispatch',
      subtitle: 'Instant booking support via phone, WhatsApp, and online fare reservation.',
      bodyHtml: `<p>Visit our Kasarwadi dispatch office at ${escapeHtml(NAP.address)} or call ${escapeHtml(NAP.phoneDisplay)} anytime for Sedan, Ertiga, Innova Crysta, or Tempo Traveller reservations.</p>`,
    },
    {
      path: '/services/',
      title: 'Car Rental & Intercity Cab Services Pune | AJ Travels',
      description:
        'Explore chauffeur-driven car rental in Pune: Pune to Mumbai taxis, 24/7 airport transfers (BOM & PNQ), outstation tours, and corporate cabs.',
      h1: 'Chauffeur-Driven Car Rental & Intercity Cab Services in Pune',
      subtitle: 'All-inclusive toll pricing, punctual doorstep pickups, and 24/7 highway dispatch.',
      bodyHtml: `<ul>${servicesData
        .map(
          (s) =>
            `<li><a href="${s.slug.endsWith('-taxi') ? `/${s.slug}/` : `/services/${s.slug}/`}">${escapeHtml(s.title)}</a>: ${escapeHtml(s.overview)}</li>`
        )
        .join('')}</ul>`,
    },
    {
      path: '/vehicles/',
      title: 'Rental Cars, SUVs & Tempo Travellers Pune | AJ Travels',
      description:
        'Hire chauffeur-driven cars in Pune: Swift Dzire, 6-seater Ertiga, Innova Crysta, and 13–20 seater Force Tempo Travellers for outstation & airport trips.',
      h1: 'Executive Rental Cars, SUVs & Tempo Travellers in Pune',
      subtitle: 'Commercial-permit AC vehicles inspected before every highway departure.',
      bodyHtml: `<ul>${vehiclesData
        .map(
          (v) =>
            `<li><a href="/vehicles/${v.slug}/">${escapeHtml(v.name)} (${escapeHtml(v.models)})</a> — ${escapeHtml(v.overview)}</li>`
        )
        .join('')}</ul>`,
    },
    {
      path: '/packages/',
      title: 'Tour & Travel Packages from Pune | AJ Travels',
      description:
        'Explore curated pilgrimage, hill station, and weekend tour packages from Pune including Ashtavinayak Darshan, Shirdi & Shani Shingnapur, and Mahabaleshwar.',
      h1: 'Pilgrimage & Outstation Tour Packages',
      subtitle: 'Private chauffeur-driven tour packages from Pune with clean AC vehicles, experienced drivers, and transparent custom quotes.',
    },
    {
      path: '/fare/',
      title: 'Cab Fleet & Fare Calculator | AJ Tours & Travels',
      description:
        'Calculate transparent Pune to Mumbai, BOM/PNQ airport, and outstation cab fares online. Expressway tolls included, Sedan/SUV/Innova Crysta rates & zero advance.',
      h1: 'Cab Fleet & Fare Calculator',
      subtitle: 'Instant route pricing for Sedans, 6-Seater SUVs, Innova Crysta, and Tempo Travellers with tolls included.',
      bodyHtml:
        '<p>Compare fixed corridor fares and per-kilometer outstation rates across Swift Dzire, Maruti Ertiga, Toyota Innova Crysta, and 13–20 seater Tempo Travellers. One-way expressway fares cover tolls upfront with zero advance deposit required.</p>',
    },
    {
      path: '/booking/',
      title: 'Book Pune to Mumbai Cab Online | AJ Travels',
      description:
        'Reserve chauffeur-driven cabs, airport pickups, or Tempo Travellers online with AJ Travels Pune. Zero advance deposit, OTP confirmation & 24/7 dispatch.',
      h1: 'Book Your Chauffeur-Driven Cab Online — AJ Travels',
      subtitle: 'Select pickup point, vehicle category, and schedule for instant dispatch.',
      bodyHtml:
        '<p>Complete your cab reservation online or call +91 7447443536 for immediate confirmation across Pune, Pimpri-Chinchwad, Mumbai, and Mumbai Airport (T1/T2). Pay directly to your chauffeur on arrival.</p>',
    },
    {
      path: '/blog/',
      title: 'Travel Guides & Cab Rental Advice | AJ Travels Pune',
      description:
        'Read Maharashtra travel guides, Pune to Mumbai cab travel tips, Tempo Traveller rental advice, and weekend getaway itineraries from AJ Travels.',
      h1: 'Maharashtra Travel Guides & Highway Cab Advice',
      subtitle: 'Expressway tips, route timings, fare breakdowns, and group travel planning.',
      bodyHtml: `<ul>${blogPosts
        .map((p) => `<li><a href="/blog/${p.slug}/">${escapeHtml(p.title)}</a> — ${escapeHtml(p.summary)}</li>`)
        .join('')}</ul>`,
    },
    {
      path: '/privacy-policy/',
      title: 'Privacy Policy & Data Protection | AJ Travels Pune',
      description:
        'Read the privacy policy of AJ Travels Pune covering passenger privacy, WhatsApp OTP phone verification security, and booking data protection.',
      h1: 'Privacy Policy — AJ Travels Pune',
      subtitle: 'How AJ Travels collects, protects, and uses passenger trip and booking information.',
      bodyHtml:
        '<p>AJ Travels respects passenger privacy and collects only essential pickup, contact, and itinerary details required to coordinate safe chauffeur dispatch and billing.</p>',
    },
    {
      path: '/terms/',
      title: 'Terms & Conditions | Booking Policy - AJ Travels',
      description:
        'Terms of service and cab booking conditions for AJ Travels Pune. Details on transparent toll inclusions, outstation limits, and cancellation terms.',
      h1: 'Terms & Conditions — AJ Travels Booking Policies',
      subtitle: 'Transparent fare structure, toll/parking inclusions, and trip cancellation terms.',
      bodyHtml:
        '<p>Review standard outstation, expressway corridor, and airport transfer terms including driver allowances, toll inclusions, extra-kilometer rates, and cancellation notice windows.</p>',
    },
    {
      path: '/sitemap/',
      title: 'Sitemap | Complete Website Directory - AJ Travels Pune',
      description:
        'Browse the complete customer-friendly sitemap of AJ Travels Pune. Easily navigate our intercity cab services, vehicle fleet, fare calculation tools, travel guides, and contact information.',
      h1: 'Complete Website Directory & HTML Sitemap — AJ Travels',
      subtitle: 'Direct links to every corridor service, vehicle option, locality page, and travel guide.',
      bodyHtml: `<p>Browse ${servicesData.length} corridor services, ${vehiclesData.length} fleet classes, and ${Object.keys(livePagesContent).length} local and highway guides.</p>`,
      useSitemapSchema: true,
    },
  ];

  for (const page of staticPages) {
    const canonicalUrl = `${SITE_ORIGIN}${page.path}`;
    if (page.useSitemapSchema) {
      addRoute(page.path, {
        title: page.title,
        description: page.description,
        canonicalUrl,
        extraScripts: [
          {
            id: 'sitemap-page-schema',
            data: {
              '@context': 'https://schema.org',
              '@graph': [
                {
                  '@type': 'WebPage',
                  '@id': `${canonicalUrl}#webpage`,
                  url: canonicalUrl,
                  name: page.title,
                  description: page.description,
                  breadcrumb: makeBreadcrumbGraphNode([
                    { name: 'Home', url: '/' },
                    { name: 'Sitemap', url: '/sitemap/' },
                  ]),
                },
              ],
            },
          },
        ],
        body: {
          eyebrow: 'AJ Travels Directory',
          h1: page.h1,
          subtitle: page.subtitle,
          bodyHtml: page.bodyHtml,
        },
      });
    } else {
      addRoute(page.path, {
        title: page.title,
        description: page.description,
        canonicalUrl,
        graphNodes: [
          {
            '@type': 'WebPage',
            '@id': `${canonicalUrl}#webpage`,
            url: canonicalUrl,
            name: page.title,
            description: page.description,
            isPartOf: { '@id': BUSINESS_ID },
          },
          makeBreadcrumbGraphNode([
            { name: 'Home', url: '/' },
            { name: page.h1, url: page.path },
          ]),
        ],
        body: {
          eyebrow: 'AJ Travels Pune',
          h1: page.h1,
          subtitle: page.subtitle,
          bodyHtml: page.bodyHtml,
        },
      });
    }
  }

  // 3. Services (/services/<slug>/ + root corridor routes ending in -taxi)
  for (const service of servicesData) {
    const isRootTaxi = service.slug.endsWith('-taxi');
    const canonicalPath = isRootTaxi ? `/${service.slug}/` : `/services/${service.slug}/`;
    const canonicalUrl = `${SITE_ORIGIN}${canonicalPath}`;

    const bodyHtml = `
      <p>${escapeHtml(service.overview)}</p>
      ${
        Array.isArray(service.highlights)
          ? `<h2>Service Highlights</h2><ul>${service.highlights
              .map((h) =>
                typeof h === 'string'
                  ? `<li>${escapeHtml(h)}</li>`
                  : `<li><strong>${escapeHtml(h.title)}:</strong> ${escapeHtml(h.desc)}</li>`
              )
              .join('')}</ul>`
          : ''
      }
      ${
        Array.isArray(service.popularStops)
          ? `<h2>Popular Pickup &amp; Drop Points</h2><ul>${service.popularStops
              .map((stop) => `<li>${escapeHtml(stop)}</li>`)
              .join('')}</ul>`
          : ''
      }
      ${service.slug === 'pune-to-mumbai-taxi' || service.slug === 'mumbai-to-pune-taxi' ? renderReviewsTrustHtml() : ''}
    `;

    const graphNodes = [
      {
        '@type': 'Service',
        name: service.title,
        description: service.metaDesc,
        url: canonicalUrl,
        provider: { '@id': BUSINESS_ID },
        areaServed: ['Pune', 'Mumbai', 'Maharashtra'],
      },
      makeBreadcrumbGraphNode([
        { name: 'Home', url: '/' },
        { name: 'Services', url: '/services/' },
        { name: service.title, url: canonicalPath },
      ]),
      ...(Array.isArray(service.faqs) && service.faqs.length > 0
        ? [makeFaqNode(`${canonicalUrl}#faq`, service.faqs)]
        : []),
    ];

    const spec = {
      title: service.metaTitle,
      description: service.metaDesc,
      canonicalUrl,
      image: service.heroImg,
      graphNodes,
      body: {
        eyebrow: 'AJ Travels Corridor Service',
        h1: service.title,
        subtitle: service.tagline,
        bodyHtml,
        faqs: service.faqs || [],
      },
    };

    addRoute(canonicalPath, spec);
  }

  // 4. Vehicles (/vehicles/<slug>/)
  for (const vehicle of vehiclesData) {
    const routePath = `/vehicles/${vehicle.slug}/`;
    const canonicalUrl = `${SITE_ORIGIN}${routePath}`;
    const bodyHtml = `
      <p>${escapeHtml(vehicle.overview)}</p>
      <p><strong>Models:</strong> ${escapeHtml(vehicle.models)} | <strong>Capacity:</strong> ${escapeHtml(vehicle.passengers)} | <strong>Luggage:</strong> ${escapeHtml(vehicle.luggage)} | <strong>Starting Fare:</strong> ${escapeHtml(vehicle.fareStarting)}</p>
      ${
        Array.isArray(vehicle.features)
          ? `<h2>Included Amenities</h2><ul>${vehicle.features.map((f) => `<li>${escapeHtml(f)}</li>`).join('')}</ul>`
          : ''
      }
      ${
        Array.isArray(vehicle.idealFor)
          ? `<h2>Ideal For</h2><ul>${vehicle.idealFor.map((i) => `<li>${escapeHtml(i)}</li>`).join('')}</ul>`
          : ''
      }
    `;

    addRoute(routePath, {
      title: vehicle.metaTitle,
      description: vehicle.metaDesc,
      canonicalUrl,
      image: vehicle.image,
      graphNodes: [
        {
          '@type': 'Service',
          name: `${vehicle.name} Rental in Pune (${vehicle.models})`,
          description: vehicle.metaDesc,
          url: canonicalUrl,
          provider: { '@id': BUSINESS_ID },
        },
        makeBreadcrumbGraphNode([
          { name: 'Home', url: '/' },
          { name: 'Vehicles', url: '/vehicles/' },
          { name: vehicle.name, url: routePath },
        ]),
      ],
      body: {
        eyebrow: vehicle.category || 'Executive Fleet',
        h1: `${vehicle.name} — ${vehicle.models}`,
        subtitle: `${vehicle.passengers} • ${vehicle.luggage} • Starting ${vehicle.fareStarting}`,
        bodyHtml,
      },
    });
  }

  // 5. Curated Blog Posts (/blog/<slug>/ AND root fallback if not shadowed by livePagesContent commercial pages)
  for (const post of blogPosts) {
    addRoute(`/blog/${post.slug}/`, createBlogPageSpec(post, `/${post.slug}/`));
  }

  // 6. All Live Migrated Pages (matches RootSlugResolver priority order!)
  for (const [key, page] of Object.entries(livePagesContent)) {
    const slug = (page.slug || key).replace(/^\/+|\/+$/g, '');
    const routePath = `/${slug}/`;
    if (routes.has(routePath)) continue;

    // Preserve RootSlugResolver precedence: non-Travel-Guide live page wins over blogPosts at root;
    // if Travel Guide matches a blogPost, prefer curated blogPost at root too.
    const curatedPost = blogPosts.find((p) => p.slug === slug);
    if (page.category === 'Travel Guide' && curatedPost) {
      addRoute(routePath, createBlogPageSpec(curatedPost, routePath));
      continue;
    }

    const isGuide = page.category === 'Travel Guide';
    const canonicalUrl = normalizeUrl(page.canonicalUrl || routePath);
    addRoute(routePath, {
      title: page.metaTitle,
      description: page.metaDesc,
      canonicalUrl,
      ogType: isGuide ? 'article' : 'website',
      image: page.heroImg,
      extraScripts: [
        {
          id: 'live-page-schema',
          data: {
            '@context': 'https://schema.org',
            '@type': isGuide ? 'BlogPosting' : 'Service',
            headline: page.h1,
            name: page.h1,
            description: page.metaDesc,
            url: canonicalUrl,
            ...(isGuide
              ? { publisher: { '@id': BUSINESS_ID } }
              : { provider: { '@id': BUSINESS_ID } }),
          },
        },
      ],
      body: {
        eyebrow: `${page.category || 'AJ Travels'}${page.readTime ? ` • ${page.readTime}` : ''}`,
        h1: page.h1,
        subtitle: page.summary,
        bodyHtml: renderContentBlocks(page.content),
        faqs: page.faqs || [],
        relatedLinks: page.relatedLinks || [],
      },
    });
  }

  // 7. Curated blogPosts not yet added at root
  for (const post of blogPosts) {
    const routePath = `/${post.slug}/`;
    if (routes.has(routePath)) continue;
    addRoute(routePath, createBlogPageSpec(post, routePath));
  }

  return routes;
}

function inlineCriticalCss(html) {
  const cssLinkRegex = /<link\s+[^>]*rel=["']stylesheet["'][^>]*href=["'](\/assets\/index-[^"']+\.css)["'][^>]*>/i;
  const cssMatch = html.match(cssLinkRegex);
  if (!cssMatch) return html;
  const cssRelPath = cssMatch[1].replace(/^\/+/, '');
  const cssAbsPath = path.join(distDir, cssRelPath);
  if (!fs.existsSync(cssAbsPath)) return html;
  const cssText = fs.readFileSync(cssAbsPath, 'utf8').replace(/<\/style>/gi, '<\\/style>');
  return html.replace(cssLinkRegex, `<style data-inlined-vite-css="true">${cssText}</style>`);
}

function main() {
  if (!fs.existsSync(distIndexPath)) {
    console.error('prerender-routes: dist/index.html not found.');
    process.exit(1);
  }

  const startMs = Date.now();
  const rawTemplateHtml = fs.readFileSync(distIndexPath, 'utf8');
  const templateHtml = inlineCriticalCss(rawTemplateHtml);
  const businessNode = extractBaseBusinessNode(templateHtml);
  const routes = collectRoutes();

  let written = 0;
  for (const [routePath, spec] of routes.entries()) {
    const outHtml = buildHtmlDocument(templateHtml, businessNode, spec);
    if (routePath === '/') {
      fs.writeFileSync(distIndexPath, outHtml, 'utf8');
    } else {
      const targetDir = path.join(distDir, routePath.replace(/^\/+|\/+$/g, ''));
      fs.mkdirSync(targetDir, { recursive: true });
      fs.writeFileSync(path.join(targetDir, 'index.html'), outHtml, 'utf8');
    }
    written++;
  }

  const elapsedMs = Date.now() - startMs;
  console.log(`Prerendered ${written} static SEO HTML routes in ${elapsedMs}ms.`);
}

main();
