const fs = require('fs');
const path = require('path');

const distHtmlPath = path.join(__dirname, '..', 'dist', 'index.html');
const dist404Path = path.join(__dirname, '..', 'dist', '404.html');

if (!fs.existsSync(distHtmlPath)) {
  console.error('build-404: dist/index.html not found.');
  process.exit(1);
}

let html = fs.readFileSync(distHtmlPath, 'utf8');

// 1. Replace <title> and <meta name="title">
html = html.replace(/<title>[^<]*<\/title>/i, '<title>Page Not Found | AJ Travels</title>');
html = html.replace(
  /(<meta\s[^>]*name=["']title["'][^>]*content=)["'][^"']*["']/i,
  '$1"Page Not Found | AJ Travels"'
);

// 2. Replace <meta name="description">
html = html.replace(
  /(<meta\s[^>]*name=["']description["'][^>]*content=)["'][^"']*["']/i,
  '$1"The requested page could not be found on AJ Travels Pune."'
);

// 3. Enforce noindex, nofollow
if (/<meta\s[^>]*name=["']robots["']/i.test(html)) {
  html = html.replace(
    /(<meta\s[^>]*name=["']robots["'][^>]*content=)["'][^"']*["']/i,
    '$1"noindex, nofollow"'
  );
} else {
  html = html.replace('</head>', '    <meta name="robots" content="noindex, nofollow" />\n  </head>');
}

// 4. Strip homepage canonical, og:url, twitter:url, og:title, twitter:title, and homepage JSON-LD
html = html
  .replace(/<link\s+[^>]*rel=["']canonical["'][^>]*\/?>\s*/gi, '')
  .replace(/<meta\s+[^>]*property=["']og:url["'][^>]*\/?>\s*/gi, '')
  .replace(/<meta\s+[^>]*property=["']twitter:url["'][^>]*\/?>\s*/gi, '')
  .replace(/<script\s+type=["']application\/ld\+json["']>[\s\S]*?<\/script>\s*/gi, '');

fs.writeFileSync(dist404Path, html, 'utf8');
console.log('Generated clean SEO-safe dist/404.html (noindex, nofollow, canonical stripped).');
