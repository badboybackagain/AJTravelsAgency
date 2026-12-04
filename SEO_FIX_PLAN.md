# AJ Travels (`www.ajtravelspune.com`) — SEO Issue Breakdown & Non-Breaking Fix Plan

This document catalogs every technical, on-page, schema, content, and local SEO issue identified in the live site audit and codebase inspection, along with exact implementation steps to fix each issue **without modifying any core business logic (fare calculation, booking flow, OTP verification, WhatsApp dispatch, admin operations) or existing visual UI**.

---

## Core Preservation Rules

Before applying any fix in this document, the following behaviors must remain strictly untouched:
- **Pricing & Fare Calculation Logic:** `fareController.js`, `FarePage.jsx`, toll inclusion formulas, extra KM/hour calculations, and database pricing rules stay intact.
- **Booking, OTP & WhatsApp Dispatch Flow:** `HeroBooking.jsx`, `BookingPage.jsx`, WhatsApp slip formatting, and `otpService.js` stay intact.
- **Visual UI & Layout:** Existing components, responsive CSS, colors, typography, and interactive widgets remain visually consistent. All metadata, canonical, schema, redirect, and copy refinements happen at the configuration, HTML head, routing, or additive content layer.

---

## 1. Critical Crawling, Indexing & Hosting Architecture Issues

### Issue 1.1: 24+ Core Pages Set Canonical URLs to `ajtravelsagency.vercel.app`
- **Root Cause:** Multiple React page components, admin SEO defaults, and the static XML sitemap still hardcode `https://ajtravelsagency.vercel.app` instead of `https://www.ajtravelspune.com`. Because the `.vercel.app` copy also returns HTTP `200` to crawlers, Google is instructed to index the staging domain instead of the custom domain.
- **Affected Files:**
  - `travel-agency/src/pages/AboutPage.jsx`, `ContactPage.jsx`, `BookingPage.jsx`, `FarePage.jsx`, `ServicesPage.jsx`, `ServiceDetailPage.jsx`, `VehiclesPage.jsx`, `VehicleDetailPage.jsx`, `BlogPage.jsx`, `BlogPostPage.jsx`, `PrivacyPolicyPage.jsx`, `TermsPage.jsx`, `SitemapPage.jsx`
  - `travel-agency/src/components/admin/AdminSeo.jsx`, `AdminBlogForm.jsx`
  - `travel-agency/public/sitemap.xml`
- **How to Fix:**
  1. Replace every occurrence of `https://ajtravelsagency.vercel.app` across all page `usePageSeo(...)` calls, JSON-LD `BlogPosting` / `BreadcrumbList` objects, admin SEO domain fallbacks, and static `sitemap.xml` with `https://www.ajtravelspune.com`.
  2. Update any database rows in `SeoMeta` or `BlogPost` (`canonicalUrl` column) that still store `vercel.app` URLs.
  3. In **Vercel Project Settings → Domains**, configure a permanent `308` redirect from `ajtravelsagency.vercel.app` to `https://www.ajtravelspune.com` (or return `X-Robots-Tag: noindex, nofollow` specifically on requests whose `Host` is `*.vercel.app`).
- **Verification:** `site:ajtravelsagency.vercel.app` stops returning indexed pages and every `<link rel="canonical">` on the site begins with `https://www.ajtravelspune.com/`.

---

### Issue 1.2: 123 Canonicals Point to Non-`www` URLs That Redirect
- **Root Cause:** Static migrated page metadata (`livePagesContent.js` — 126 entries; `backend/src/data/migratedPagesSeo.json` — 146 entries) uses `https://ajtravelspune.com/...` without `www.`, while the live site redirects non-`www` traffic to `https://www.ajtravelspune.com/...`.
- **How to Fix:**
  1. Update all `canonicalUrl` and `canonical` values in `travel-agency/src/data/livePagesContent.js` and `backend/src/data/migratedPagesSeo.json` from `https://ajtravelspune.com/` to `https://www.ajtravelspune.com/`.
  2. Ensure `SITE_DOMAIN` in `backend/src/config/seoConfig.js` and `usePageSeo.js` always resolves canonicals with `https://www.ajtravelspune.com`.
- **Verification:** Every rendered `<link rel="canonical">` returns HTTP `200` directly without a `301`/`308` redirect hop.

---

### Issue 1.3: Raw HTML on Every Route Claims to Be the Homepage
- **Root Cause:** Root `vercel.json` sends all `/(.*)` page requests to the static `travel-agency` Vite build, and `travel-agency/vercel.json` rewrites `/(.*)` to `/index.html`. Consequently, Express `backend/src/middleware/seoHydrate.js` is bypassed, and Vercel serves byte-identical `index.html` containing homepage `<title>`, `<meta description>`, `<link rel="canonical" href="https://www.ajtravelspune.com/" />`, and homepage JSON-LD for every URL. React updates `<head>` only after client-side JavaScript executes, creating conflicting canonicals for Google and leaving non-JS AI bots (`GPTBot`, `ClaudeBot`, `PerplexityBot`) seeing only the homepage shell.
- **How to Fix (Without Changing React UI or Logic):**
  - **Recommended Approach — Build-Time Static Prerendering (SSG Snapshot):**
    1. Keep the existing React + Vite SPA code, routing, calculator, and UI completely unchanged.
    2. Add a build-time prerender step (e.g., `vite-ssg` or a post-build headless Playwright/Chromium prerender script executed right after `vite build`) over all canonical indexable routes.
    3. Write each prerendered HTML output into `dist/<route>/index.html` containing the route's true `<title>`, `<meta name="description">`, `<link rel="canonical">`, Open Graph tags, JSON-LD schema, and initial rendered `<h1>`/body content, while still loading the Vite JS bundle so full React interactivity hydrates cleanly on the client.
  - **Alternative Approach — Server-Side Head Hydration:**
    - Route non-asset document requests through an edge/serverless handler (using the existing `seoHydrate.js` pattern) extended to inject route-specific `<title>`, `<meta description>`, `<link rel="canonical">`, OG tags, and JSON-LD for every known route before returning HTML.
- **Verification:** Running `curl -s https://www.ajtravelspune.com/about-us/` returns the About Us `<title>`, `<meta description>`, and `https://www.ajtravelspune.com/about-us/` canonical directly in the raw HTML response.

---

### Issue 1.4: Missing Pages Return HTTP `200` Instead of Real `404` (Soft 404s)
- **Root Cause:** The blanket rewrite `{ "source": "/(.*)", "destination": "/index.html" }` in `travel-agency/vercel.json` returns HTTP `200 OK` (with homepage `<head>` tags) for any unknown or mistyped URL (e.g., `/zzz-not-real`), even though React displays `NotFoundPage.jsx` in the browser. Express's `get404Html()` status handler in `backend/src/app.js` is not invoked on Vercel.
- **How to Fix:**
  1. Remove the blanket catch-all `/(.*) -> /index.html` rewrite for unknown paths in `vercel.json`.
  2. Explicitly route only valid known SPA routes (and valid dynamic blog/service prefixes) to their prerendered HTML or `/index.html`.
  3. Serve a dedicated `404.html` error response with real **HTTP `404`** status, `<title>Page Not Found | AJ Travels</title>`, `<meta name="robots" content="noindex, nofollow" />`, and **no** homepage `<link rel="canonical">`.
  4. In `NotFoundPage.jsx`, keep the existing UI layout and ensure client-side navigation also strips any previous canonical tag and sets `noindex, nofollow`.
- **Verification:** `curl -I https://www.ajtravelspune.com/zzz-not-real` returns `HTTP/2 404` instead of `200`.

---

### Issue 1.5: Duplicate URLs in `sitemap.xml` (Trailing Slash Mismatches)
- **Root Cause:** In `backend/src/controllers/seoController.js` (`getSitemap()`), `urlMap` deduplicates entries by exact string equality. Core/DB `SeoMeta` entries without trailing slashes (e.g., `/about-us`) and `migratedPagesSeo.json` entries with trailing slashes (e.g., `/about-us/`) are treated as separate keys, resulting in 12 duplicate pairs in `/sitemap.xml` where both variants return HTTP `200`.
- **How to Fix:**
  1. Pick a single URL convention (standardize on trailing slash `/` for directory/article routes, and keep canonical consistency for root/tool routes like `/`, `/fare`, `/booking`, `/sitemap` — or enforce trailing slashes uniformly with `trailingSlash: true` / explicit `301`/`308` redirects in `vercel.json`).
  2. Configure `301`/`308` permanent redirects in `vercel.json` from the non-canonical slash version to the canonical version so both versions never return `200`.
  3. Update `getSitemap()` in `backend/src/controllers/seoController.js` to normalize paths before checking `urlMap`, ensuring each page appears exactly once using its exact canonical `https://www.ajtravelspune.com/...` URL.
  4. Exclude all `301`-redirected, merged, and `noindex` pages from `sitemap.xml` and `sitemapData.js`.
  5. Sync `travel-agency/public/sitemap.xml` (or remove stale fallback URLs) so both static and dynamic sitemaps match.
- **Verification:** Total `<url>` count has zero duplicate path pairs, zero non-canonical slash variants, and zero `vercel.app` or non-`www` URLs.

---

### Issue 1.6: Relative `og:image` / `twitter:image` Breaking Social Previews
- **Root Cause:** `travel-agency/index.html` defines `<meta property="og:image" content="/assets/pune-to-mumbai-premium-travel-banner.webp" />` and `<meta property="twitter:image" ... />` as relative paths, which WhatsApp, Facebook, and X/Twitter scrapers fail to resolve.
- **How to Fix:**
  1. Update `og:image` and `twitter:image` in `travel-agency/index.html` to the full absolute URL: `https://www.ajtravelspune.com/assets/pune-to-mumbai-premium-travel-banner.webp`.
  2. Ensure dynamic page metadata (e.g., `BlogPostPage.jsx`, `LiveMigratedPage.jsx`, `seoHydrate.js`) always prefixes relative image paths with `https://www.ajtravelspune.com`.
- **Verification:** Inspecting page source shows full `https://www.ajtravelspune.com/assets/...` in both `og:image` and `twitter:image`, and sharing links in WhatsApp/Meta Sharing Debugger renders the banner preview.

---

### Issue 1.7: Slow Loading / 30-Second Timeout on `/blog/` and `/vehicles/`
- **Root Cause:** `travel-agency/src/services/api.js` sets a `30000` ms Axios timeout. `BlogPage.jsx` and `VehiclesPage.jsx` initialize with `loading = true` and empty arrays, waiting on `/api/blogs` or `/api/vehicles` before falling back to static `blogPosts` and `vehiclesData`. If the backend database cold-starts or hangs, headless crawlers hit the 30s timeout on an empty loading screen.
- **How to Fix (Without Breaking Live DB Updates):**
  1. Initialize `BlogPage.jsx` and `VehiclesPage.jsx` state immediately with the verified static arrays (`blogPosts` / `vehiclesData`) and `loading = false` for initial render, then asynchronously refresh from the backend API in `useEffect` when live DB records arrive.
  2. Use a shorter public catalog request timeout (e.g., `5000`–`8000` ms) on read-only public listing calls so failed/slow API cold starts never stall page completion.
- **Verification:** `/blog/` and `/vehicles/` render full content immediately (<1s) even if the backend API is slow or unreachable, while still hydrating live DB updates once fetched.

---

## 2. NAP Consistency & Schema Consolidation Issues

### Issue 2.1: Mismatched Name, Address, PIN & Phone Numbers Across Sources
- **Root Cause:**
  - **PIN Conflict:** `business.config.ts`, `homepageContent.js`, `index.html`, `App.jsx`, `LiveMigratedPage.jsx`, and `PrivacyPolicyPage.jsx` list PIN **`411064`** (`Old Mumbai–Pune Highway, Nashik Fata, Kasarawadi, Pune`), whereas Google Business Profile lists **`411034`** (`Sagar Corner, Laxman Krupa Hsg Soc, Old Mumbai-Pune Hwy, Kasarwadi, Pimpri-Chinchwad`).
  - **Stale FAQ Phone:** `+91 91561 83915` is still hardcoded in `homepageContent.js` (FAQ #3), `backend/src/middleware/seoHydrate.js`, and `travel-agency/src/data/livePagesContent.js` (`contact-us` entry), while the primary website and header/footer use `+91 7447443536` (and Contact page also shows `+91 8421051299`).
  - **Missing Direct GBP Links:** `business.config.ts` sets `googleBusinessProfileUrl` and `googleReviewUrl` to generic `https://maps.google.com`.
- **How to Fix:**
  1. Confirm the official postal PIN against a utility/postal bill (`411034` vs `411064`) and verify whether `+91 91561 83915` should be removed completely.
  2. Standardize one exact NAP string across `business.config.ts`, `homepageContent.js`, `Footer.jsx`, `ContactPage.jsx`, `PrivacyPolicyPage.jsx`, `livePagesContent.js`, `seoHydrate.js`, `llms.txt`, and `index.html`:
     - **Name:** `AJ Travels`
     - **Address:** `Sagar Corner, Laxman Krupa Housing Society, Old Mumbai–Pune Highway, Nashik Phata, Kasarwadi, Pimpri-Chinchwad, Pune, Maharashtra 411034` *(assuming postal bill confirms `411034`)*
     - **Primary Phone:** `+91 7447443536` *(formatted consistently, replacing any obsolete `+91 91561 83915`)*
  3. Set `googleBusinessProfileUrl` to `https://maps.google.com/?cid=16619934373345355876` and set `googleReviewUrl` to the direct Google review submission URL in `business.config.ts`.
- **Verification:** Searching the entire repository for `411064` and `91561 83915` returns zero unintended occurrences, and footer, contact page, FAQs, schema, and Google Business Profile match identically.

---

### Issue 2.2: Two Conflicting Business Schemas on the Homepage
- **Root Cause:** `travel-agency/index.html` outputs an `Organization` + `TaxiService` graph (with `Old Mumbai–Pune Highway... 411064`), while `travel-agency/src/App.jsx` dynamically appends a second `TravelAgency` block (with `"Kasarwadi Hub", Old Mumbai-Pune Highway... 411064`) + `FAQPage`. Subpages (`LiveMigratedPage.jsx`, `BlogPostPage.jsx`) also create inline `TravelAgency` / `Organization` objects instead of referencing one canonical entity `@id`.
- **How to Fix:**
  1. Remove the duplicate `Organization` + `TaxiService` block from `index.html` and the duplicate `TravelAgency` block from `App.jsx`.
  2. Replace them with a **single unified `AutoRental` entity** (`@id: "https://www.ajtravelspune.com/#business"`) in the prerendered HTML / homepage schema:
     ```json
     {
       "@context": "https://schema.org",
       "@type": "AutoRental",
       "@id": "https://www.ajtravelspune.com/#business",
       "name": "AJ Travels",
       "alternateName": "AJ Tours & Travels Pune",
       "url": "https://www.ajtravelspune.com/",
       "telephone": "+917447443536",
       "email": "ajtravelpune@gmail.com",
       "priceRange": "₹₹",
       "address": {
         "@type": "PostalAddress",
         "streetAddress": "Sagar Corner, Laxman Krupa Housing Society, Old Mumbai–Pune Highway, Nashik Phata, Kasarwadi",
         "addressLocality": "Pimpri-Chinchwad",
         "addressRegion": "Maharashtra",
         "postalCode": "411034",
         "addressCountry": "IN"
       },
       "geo": {
         "@type": "GeoCoordinates",
         "latitude": 18.6067969,
         "longitude": 73.8229379
       },
       "hasMap": "https://maps.google.com/?cid=16619934373345355876",
       "openingHoursSpecification": {
         "@type": "OpeningHoursSpecification",
         "dayOfWeek": ["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"],
         "opens": "00:00",
         "closes": "23:59"
       },
       "areaServed": ["Pune","Pimpri-Chinchwad","Mumbai","Navi Mumbai","Thane","Lonavala","Mahabaleshwar","Shirdi","Nashik"],
       "sameAs": ["https://maps.google.com/?cid=16619934373345355876"]
     }
     ```
  3. Keep `FAQPage` on the homepage for AI answer engines.
  4. On `Service` (`LiveMigratedPage.jsx`) and `BlogPosting` (`BlogPostPage.jsx`) schemas, reference `{ "@id": "https://www.ajtravelspune.com/#business" }` for `provider` / `publisher` instead of duplicating business addresses.
  5. Add verified Facebook, Instagram, and Justdial URLs to `sameAs` once profiles are active.
- **Verification:** Google Rich Results Test on the homepage and subpages detects exactly **one** business entity (`AJ Travels`) with valid `AutoRental` markup and zero duplicate business warnings.

---

## 3. Keyword Cannibalization, Doorway Pages & Content Quality Issues

### Issue 3.1: ~10 Pages Competing for `"Pune to Mumbai taxi"`
- **Root Cause:** `servicesData.js` and `livePagesContent.js` contain ~10 separate URLs targeting the identical `"Pune to Mumbai"` commercial keyword (`/pune-to-mumbai-taxi`, `/services/pune-to-mumbai-cab`, `/pune-to-mumbai-one-way-cab`, `/pune-to-mumbai-pickup-and-drop-cab-service`, `/pune-to-mumbai-taxi-guide`, `/pune-to-mumbai-the-best-cab-service-for-your-journey`, 7-seater/9-seater pages, and the "why hire AJ Travels" post), with 5 sharing the exact same title tag. The same pattern exists for `"Mumbai to Pune"`.
- **How to Fix (Without Breaking Booking Navigation):**
  1. Designate **`/pune-to-mumbai-taxi/`** as the single primary commercial money page for Pune → Mumbai, and **`/mumbai-to-pune-taxi/`** as the single primary commercial money page for Mumbai → Pune.
  2. Configure permanent `301` redirects in `vercel.json` from near-duplicate commercial clones (`/services/pune-to-mumbai-cab`, `/pune-to-mumbai-one-way-cab/`, `/pune-to-mumbai-pickup-and-drop-cab-service/`, `/pune-to-mumbai-the-best-cab-service-for-your-journey/` and Mumbai → Pune equivalents) directly to the primary money page.
  3. Update all internal links (`Header.jsx`, `Footer.jsx`, `CategoryTransportBlocks.jsx`, `PuneToMumbaiSection.jsx`, `MumbaiToPuneSection.jsx`, `llms.txt`, `sitemap.xml`) to point directly to `/pune-to-mumbai-taxi/` and `/mumbai-to-pune-taxi/` so booking CTAs continue passing the exact same `pickupDefault`/`dropDefault` parameters to `/fare`.
  4. Keep genuine informational/specialized pages (`pune-to-mumbai-taxi-guide`, `7-seater`/`9-seater`, `why-you-should-hire-aj-travels...`) focused on distinct informational or vehicle-capacity search intents, and add contextual internal links from them back to `/pune-to-mumbai-taxi/` and `/mumbai-to-pune-taxi/`.
- **Verification:** Only one commercial money page targets each direction in `sitemap.xml`, internal links, and search results, with zero competing title tags.

---

### Issue 3.2: 42 Near-Duplicate Locality Pages (Doorway Pattern)
- **Root Cause:** `livePagesContent.js` hosts 42 area-swapped pages (`14` Pune/PCMC localities × `car-on-rent-in-*`, `bus-on-rent-in-*`, `tempo-traveller-on-rent-in-*`) that are ~98% identical aside from the locality name.
- **How to Fix:**
  1. Retain **3 broad Pune & PCMC hub pages**:
     - Car on rent in Pune & PCMC (`/car-rental-in-pune-with-driver/` or `/car-on-rent-in-pune/`)
     - Tempo Traveller on rent in Pune & PCMC (`/tempo-traveller-on-rent-in-pune/`)
     - Bus / Coach on rent in Pune & PCMC (`/bus-on-rent-in-pune/`)
  2. Retain separate local pages **only** for priority service areas where genuinely unique local details can be provided:
     - **Kasarwadi / Pimpri-Chinchwad** (physical headquarters hub)
     - **Hinjawadi** (IT Park hub)
     - **Wakad**
     - **Pune Airport (PNQ)**
  3. Enrich each kept local page with unique local content: specific pickup landmarks, realistic fares from that zone to Mumbai / Airport / hill stations, one local customer review, and an area photo.
  4. `301`-redirect the remaining near-duplicate locality URLs (`aundh`, `baner`, `bavdhan`, `bhosari`, `kothrud`, `moshi`, `nigdi`, `pimple-saudagar`, `wagholi`, etc.) to their matching hub (`car`, `bus`, or `tempo-traveller`) in `vercel.json`.
  5. Remove the redirected locality URLs from `sitemap.xml`, `migratedPagesSeo.json`, `sitemapData.js`, and `CategoryTransportBlocks.jsx` / footer links (without breaking any calculator prefill URLs).
- **Verification:** Near-duplicate locality count drops below 10 genuinely distinct pages, all merged URLs return `301` to hubs, and the sitemap contains only active canonical pages.

---

### Issue 3.3: Title Length Overruns, Duplicate Meta Tags, Thin Pages & Overlapping Blogs
- **Root Cause:**
  - `110` of `147` titles (`93` of `126` in `livePagesContent.js`) exceed 60 characters; `11` titles and `13` description groups are duplicated.
  - Core commercial routes (`/vehicles/*`, `/fare`, `/booking`) have thin copy (~148–329 words).
  - ~8 of the 29 blog posts overlap on the same `"weekend getaways / picnic spots near Pune"` topic with uniform ~450–560 word templates attributed generically to `"AJ Travels Editorial Desk"`.
- **How to Fix (Without Altering Interactive Calculator or Card UI):**
  1. Rewrite every remaining canonical `metaTitle` to **48–58 characters** and craft unique, keyword-specific `metaDesc` tags (**135–155 characters**) across `livePagesContent.js`, `servicesData.js`, `vehiclesData.js`, `blogData.js`, and `SeoMeta`.
  2. Add structured, collapsible or below-the-fold informational sections (zero disruption to above-the-fold booking/calculator UX) on `/vehicles/*`, `/fare`, and `/booking`:
     - Transparent toll & state-tax rules, luggage capacity charts, chauffeur verification standards, cancellation terms, and route-specific FAQs.
  3. Consolidate overlapping `"weekend getaways / picnic spots near Pune"` blog posts into fewer, deeper, differentiated guides (adding route distances, best travel seasons, toll/ghat driving tips, and real stopovers), and `301`-redirect the redundant overlapping posts to the consolidated guide.
- **Verification:** Every active URL in the sitemap has a unique `<= 60`-char title, a unique meta description, and substantial unique topical content.

---

### Issue 3.4: No Customer Reviews Shown on the Website
- **Root Cause:** Despite having 130 Google reviews at a `4.9★` average, neither the homepage nor the Pune↔Mumbai landing pages display real customer testimonials with names and dates.
- **How to Fix:**
  1. Add a clean Customer Reviews section on the homepage (`MainWebsite` in `App.jsx`) and on `/pune-to-mumbai-taxi/` + `/mumbai-to-pune-taxi/` (`ServiceDetailPage.jsx`) matching existing card typography and spacing.
  2. Display **5–6 genuine, verifiable customer reviews** (reviewer name, route/service taken, star rating, review excerpt, and date) plus a direct link to your Google Business Profile reviews.
  3. Optionally embed a clean Kasarwadi hub location map preview on the Contact / About / Homepage section for local trust signals.
- **Verification:** Real customer reviews with names and dates are visible in the rendered DOM (and prerendered HTML) on the homepage and flagship route pages.

---

## 4. Google Business Profile (GBP), Off-Page Citations & Local Authority Fixes

### Issue 4.1: Google Business Profile Configuration & Review Velocity Gaps
- **Root Cause:**
  - Secondary categories are missing; `"Car rental agency"` as primary groups AJ Travels with self-drive agencies rather than chauffeur-driven taxi services.
  - Hindi profile name reads `"Aaj (Today) Travels"` instead of `"AJ Travels"`.
  - Only `10` photos vs. `50–200` on ranking competitors.
  - `130` reviews trails top local map competitors (`248`–`1,253`), and one recent review mentions `"MJ Tours and Travels"`, indicating customers are searching instead of using a direct link.
- **How to Fix (In GBP Dashboard & Operations):**
  1. Update the Hindi-script business name spelling so it transliterates strictly as **"AJ Travels"** (not *"Aaj"*).
  2. Add secondary GBP categories: `Taxi service`, `Airport shuttle service`, `Tour operator`, `Bus and coach service`. Test switching the **Primary Category** from `Car rental agency` to `Taxi service` and monitor local rankings/impressions.
  3. Upload **40+ authentic photos**: branded exterior/interior fleet shots (Dzire, Ertiga, Innova Crysta, Tempo Traveller), uniformed chauffeurs, Kasarwadi office signboard (`Sagar Corner, Laxman Krupa Housing Society`), and highway landmark pickups.
  4. Send a direct GBP review link via WhatsApp after every completed trip (and store the exact review link in `businessConfig.googleReviewUrl`).

---

### Issue 4.2: Missing Directory Citations, Social Profiles & Local Links
- **Root Cause:** No verified listings found on Bing Places (critical for ChatGPT / Copilot local answers), Apple Business Connect, Justdial, Sulekha, IndiaMART, or TripAdvisor; website footer links to no Facebook or Instagram profiles; minimal local authority backlinks.
- **How to Fix:**
  1. Check manually for any existing unverified profiles on **Bing Places**, **Apple Business Connect**, **Justdial**, **Sulekha**, **IndiaMART**, and **TripAdvisor** before creating or claiming them using the **exact standardized NAP** from Issue 2.1.
  2. Create/verify official **Facebook** and **Instagram** pages with matching NAP, website URL (`https://www.ajtravelspune.com/`), and CID/contact details; add clean social icon links to `Footer.jsx` and include those URLs in the `AutoRental` schema `sameAs` array.
  3. Build genuine Pune/PCMC local links via partner listings: MCCIA / PCMC business chamber directories, Pune/Lonavala/Mahabaleshwar hotel and banquet transport vendor pages, Hinjawadi IT-park corporate transport vendor lists, wedding planners, and seasonal local travel guides (e.g., Palkhi, monsoon getaways).
- **Verification:** Exact NAP appears consistently across Google, Bing Places, Apple Business Connect, Indian directories, social profiles, and the website footer/schema.
