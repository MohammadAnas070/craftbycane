# DesignCane SEO report

Site: https://designcane.com · Angular 17 · static site generation (prerender)
Nothing here promises rankings. It makes the site crawlable, renderable, indexable and clear about what it is.

## 1. Audit: what was wrong

| # | Finding | Impact |
|---|---|---|
| 1 | **Prerender was off** (`"prerender": false`). Pages were rendered per request by an Express/CommonEngine server, or client-side only on static hosting. | No real HTML files for crawlers. |
| 2 | **Server rendering silently broke.** `IconComponent` used `[innerHTML]` on `<svg>`; the server DOM does not implement that, so the first icon threw and aborted the render pass. Every H1, heading, paragraph and image `src` after it came out empty (`<h1></h1>`, `<img>` with no src). | Even with SSR on, Google would have received near-empty pages. Fixed. |
| 3 | Effects in `site-header` and `lightbox` touched `document` on the server (146 errors per build). | Noisy, fragile render. Fixed. |
| 4 | `scripts/generate_seo.mjs` crashed on Windows (path bug), so `npm run build` failed. | Sitemap/routes could not be regenerated. Fixed. |
| 5 | `/products` and category pages show 12 items then "Load more", so 10 products were not linked from any crawlable page. `/categories` was linked from nowhere. | Orphan product pages. Fixed (index section on `/products`). |
| 6 | `robots.txt` and `sitemap.xml` lived under `/assets/` and were served through special routes. | Fragile on static hosts. Now at the site root. |
| 7 | Hero image `<link rel="preload">` sat in the shared `index.html`, so every page preloaded the home hero. | Wasted bytes on all other pages. Removed (hero `<img>` is in the HTML with `fetchpriority="high"`). |
| 8 | Two overlapping entities (Organization + `HomeAndConstructionBusiness`) with the same name/address; a `SearchAction` pointing at a noindex page; product `sku` taken from codes that the page itself labels "(placeholder)". | Conflicting/misleading schema. Fixed. |
| 9 | Category pages declared `og:type=product`. | Wrong. Fixed. |
| 10 | Brand: titles said only "Crafted By Cane"; "DesignCane" appeared nowhere in titles, schema or copy. | Weak match for the query "DesignCane". Fixed in metadata and schema. |
| 11 | Unknown URLs: only the old Node server returned 404 (from `routes.txt`); there was no www/http/trailing-slash canonicalisation. | Duplicate URL variants. Fixed in `server.ts` (+ equivalent rules below). |

Already fine and kept: unique titles/descriptions in `SeoService`, per-route canonical, WebP images with width/height, lazy loading, small bundle (main 44 kB), `lang`, viewport, one H1 per page, BreadcrumbList.

## 2. What was implemented

**SSG** – `angular.json` now prerenders every route in `routes.txt` (`discoverRoutes: false`). `routes.txt` is generated from the data files by `scripts/generate_seo.mjs` (runs in `prebuild`): home, about, collections, 7 categories, 58 products, gallery, craftsmanship, custom orders, testimonials, contact, FAQ, journal + 7 articles, 4 policies, plus `/search`, `/wishlist`, `/not-found` (prerendered shells, `noindex`, not in the sitemap). 90 HTML files, output as `<route>/index.html`. Metadata is written by `SeoService` during prerender, so it is in the HTML source. Hydration is unchanged (`provideClientHydration`).
No private/admin pages exist in this project, so there is nothing to keep CSR-only.

**`server.ts`** is now a tiny static server (no per-request rendering): 301 for `www`→apex and `http`→`https`, 301 for `/about/`→`/about` and `/index.html`→`/`, correct 404 status with the prerendered not-found page. Any static host can replace it (section 5).

**Metadata** (`seo.service.ts`, `index.html`) – new titles/descriptions per page with keyword themes assigned by page, not stuffed into the home page:

| Page | Theme |
|---|---|
| `/` | DesignCane / Crafted By Cane brand + handmade cane furniture |
| `/products` | cane furniture online, handmade collection |
| `/categories/cane-handmade` | handmade cane chairs & benches |
| `/categories/cane-wicker` | cane wicker furniture, tables & benches |
| `/categories/lamp` | cane lamps, rattan pendant lights |
| `/categories/zula-furniture` | cane swings & jhula |
| `/categories/rope-work`, `cane-stepler`, `cane-stick` | rope woven seating, cane panel furniture, cane webbing |
| `/gallery`, `/craftsmanship`, `/custom-orders`, `/faq`, `/journal`, `/about`, `/contact` | one distinct intent each |
| products | `<name> | <category theme> | DesignCane` (falls back to `<name> | DesignCane` if over 62 chars) |

Visible category names/H1s were not changed (design), only titles/descriptions.

**Structured data** – one `@graph` site-wide: a single `Organization`+`FurnitureStore` entity (name "Crafted By Cane", alternateName "DesignCane", "Design Cane", address, hours, phone, geo – all already on the site) and `WebSite` (publisher → the organization). Route level: `Product` (name, description, up to 4 images, brand, category, URL; `offers` only for `priceType: fixed` with a real price, otherwise none; no SKU, rating, review or availability), `CollectionPage`, `BlogPosting`, `FAQPage`, `BreadcrumbList`. `sameAs` is emitted only for real social URLs (currently all `#`, so omitted).

**Sitemap/robots** – `src/sitemap.xml` (87 canonical URLs, no params) and `src/robots.txt` (`Allow: /`, sitemap line), generated at build and copied to the site root. `/search`, `/wishlist`, `/not-found` are allowed but carry `noindex` (a robots `Disallow` would stop Google seeing the noindex).

**Images** – already WebP, with width/height, lazy loading, and `eager` + `fetchpriority=high` on the hero/main product image; none over 300 kB. Alt text is present on all content images (decorative ones use `alt=""`).

## 3. Verification (run on the production build)

`npm run build && npm run verify:seo` → **90 routes, 0 problems**. The script checks, per prerendered HTML file: title, description, exactly one canonical equal to the expected `https://designcane.com/<route>`, exactly one non-empty H1, robots meta, no `<img>` without alt/src, valid JSON-LD, ≥600 chars of body text, duplicate titles/descriptions, broken internal links; and for the sitemap/robots: canonical URLs only, no noindex URLs, every indexable route listed, every URL linked from some page.

Also confirmed against the static server: `/about/`→301 `/about`, `/index.html`→301 `/`, `www`→301 apex, `http`→301 https, unknown product/path → 404, `/robots.txt` and `/sitemap.xml` → 200, path traversal → 404. Headless Chrome loads `/`, `/products`, a product page: loader dismissed (JS ran), H1 present, no hydration errors logged.

**Not verified (be aware):** Google's Rich Results Test and URL Inspection need the live site; Lighthouse/Core Web Vitals were not run (tool blocked here). Static signals are good (44 kB main bundle, small WebP images, no render-blocking third-party), but measure LCP/INP/CLS with PageSpeed Insights after deploy. No page is claimed to be indexed.

## 4. Things only you can fix (content, not code)

1. **Placeholder copy is public.** `/about` ("Tell the real story here…", "Year to be supplied", "Pull-quote… (placeholder)"), `/shipping-policy` etc. ("Draft: Replace with text approved…"), FAQ "Add general guidance once supplied", product pages "Product code … (placeholder)". Google will index this thin text. Replace it before pushing for indexing.
2. **Testimonials look unverified**: customer names are literally "Customer name", cities are placeholders. Publish only real reviews; I deliberately added no Review/AggregateRating markup. Consider removing `/testimonials` from the sitemap until real.
3. **Home H1 is the tagline** "Crafted by Nature. Shaped by Tradition." Adding "handmade cane furniture" to visible hero copy would help; I did not change visible design.
4. **Brand naming**: the logo says "Crafted By Cane"; the domain is designcane.com. Show "DesignCane" somewhere visible (footer line, About) so the name Google sees in titles/schema matches what users see.
5. **Social links are `#`** (footer). Add real URLs in `site.ts` (they flow into schema `sameAs`) or hide the icons.
6. **Image filenames are numeric** (`products/cane-handmade/1.webp`). Descriptive names require changing the Python asset pipeline in `scripts/` and all references; not done here (Python isn't installed on this machine). Alt text covers the gap for now.
7. **Loader overlay**: `#screen-loader` is held for at least 1.2 s on every load. With prerendered HTML this only delays visual completeness (and likely LCP). Consider shortening it.
8. Prices: only a couple of products have a fixed price, so most product snippets will show Search Console "missing offers" *warnings* (not errors). Add real `price`s only when true.
9. Business email is a personal-looking Gmail address; a domain email is better for trust and consistent business details.

## 5. Deployment

Build: `npm ci && npm run build` → upload **`dist/web_cane/browser/`** (that folder is the complete static site; `dist/web_cane/server/` is only the optional Node server).

*Option A – Node (already how the project ran):* `npm run build`, then `PORT=4000 npm run serve:static` behind your proxy. Set `CANONICAL_HOST` if the apex is not `designcane.com`. Make sure the proxy sends `X-Forwarded-Proto`.

*Option B – any static host.* Required behaviours:
- serve `/<route>` from `<route>/index.html` (no redirect to a trailing slash);
- 301 `www` → apex, `http` → `https`, `/x/` → `/x`;
- unknown paths → status **404** with `/not-found/index.html`;
- long cache for hashed `*.js`/`*.css`, short for HTML.

nginx sketch:
```
server { listen 443 ssl; server_name designcane.com; root /var/www/designcane;
  location / { try_files $uri $uri/index.html =404; }
  rewrite ^/(.+)/$ /$1 permanent;
  error_page 404 /not-found/index.html; }
server { listen 80; server_name designcane.com www.designcane.com; return 301 https://designcane.com$request_uri; }
server { listen 443 ssl; server_name www.designcane.com; return 301 https://designcane.com$request_uri; }
```
(`try_files $uri/index.html` with the `rewrite` above avoids nginx's own trailing-slash redirect.)

When products, categories or articles are added, `prebuild` regenerates `routes.txt` and the sitemap automatically (it reads `products.ts`, `categories.ts`, `content.ts`).

## 6. Google Search Console – manual steps

1. Add a **Domain property** `designcane.com` and verify via the DNS TXT record at your registrar (covers http/https/www).
2. Sitemaps → submit `https://designcane.com/sitemap.xml`.
3. URL Inspection → inspect `https://designcane.com/` → *Test live URL* → check the screenshot and HTML show the content, "Page is indexable", and *User-declared canonical = Google-selected canonical*. Then *Request indexing* for the home page and a few key category pages (request indexing is rate-limited; the sitemap handles the rest).
4. Repeat inspection on one product, one category and one article.
5. Run https://search.google.com/test/rich-results on the home page and one product page; expect Organization/Breadcrumb/Product detected; Product "missing offers" warning is expected without prices.
6. Pages → watch "Why pages aren't indexed" over the next weeks (new sites commonly show "Discovered/Crawled – currently not indexed" at first; that is normal and is resolved by content quality and links, not by resubmitting).
7. Settings → Crawl stats: confirm no robots.txt fetch errors. Check Core Web Vitals report after ~28 days of field data.
8. Create/verify a Google Business Profile for the Ahmedabad workshop using the *same* name, address and phone as the site; this is the strongest lever for the brand search. Earn real mentions (directories, press, social profiles) – no paid/spam backlinks.

## 7. Files changed

Modified: `angular.json`, `package.json`, `routes.txt` (generated), `scripts/generate_seo.mjs`, `server.ts`, `src/index.html`, `src/app/core/services/seo.service.ts`, `src/app/shared/components/icon.component.ts`, `src/app/shared/components/site-header.component.ts`, `src/app/shared/components/lightbox.component.ts`, `src/app/pages/products/products.component.{ts,html,scss}`.
Added: `scripts/verify_seo.mjs`, `src/robots.txt`, `src/sitemap.xml` (generated), `SEO-REPORT.md`.
Removed: `src/assets/robots.txt`, `src/assets/sitemap.xml` (moved to site root).
