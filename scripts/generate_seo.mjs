import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const productsSource = fs.readFileSync(path.join(root, 'src/app/core/data/products.ts'), 'utf8');
const categoriesSource = fs.readFileSync(path.join(root, 'src/app/core/data/categories.ts'), 'utf8');
const contentSource = fs.readFileSync(path.join(root, 'src/app/core/data/content.ts'), 'utf8');

const slugify = (value) => value
  .toLowerCase()
  .replace(/[^a-z0-9]+/g, '-')
  .replace(/^-+|-+$/g, '');

const rowsBlock = productsSource.match(/const ROWS:\s*Row\[]\s*=\s*\[([\s\S]*?)\n\];/)?.[1] ?? '';
const productSlugs = Array.from(rowsBlock.matchAll(/^\s*\['([^']+)'/gm), (match) => slugify(match[1]));
const categorySlugs = Array.from(categoriesSource.matchAll(/slug:\s*'([^']+)'/g), (match) => match[1]);
const articleSlugs = Array.from(contentSource.matchAll(/slug:\s*'([^']+)'/g), (match) => match[1])
  .filter((slug) => !['privacy-policy', 'terms', 'shipping-policy', 'returns-policy'].includes(slug));

const staticRoutes = [
  '/',
  '/products',
  '/categories',
  '/about',
  '/craftsmanship',
  '/custom-orders',
  '/gallery',
  '/testimonials',
  '/contact',
  '/faq',
  '/journal',
  '/privacy-policy',
  '/terms',
  '/shipping-policy',
  '/returns-policy',
];

// Pages that are crawlable and meant to appear in search results.
const indexableRoutes = [...new Set([
  ...staticRoutes,
  ...categorySlugs.map((slug) => `/categories/${slug}`),
  ...productSlugs.map((slug) => `/products/${slug}`),
  ...articleSlugs.map((slug) => `/journal/${slug}`),
])];

// Pages that are prerendered but kept out of the sitemap (they carry noindex, or are the 404 page).
const utilityRoutes = ['/search', '/wishlist', '/not-found'];

fs.writeFileSync(path.join(root, 'routes.txt'), `${[...indexableRoutes, ...utilityRoutes].join('\n')}\n`);

const baseUrl = 'https://designcane.com';
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${indexableRoutes.map((route) => `  <url>
    <loc>${baseUrl}${route}</loc>
  </url>`).join('\n')}
</urlset>
`;

// Served from the site root: /sitemap.xml and /robots.txt (see "assets" in angular.json).
fs.writeFileSync(path.join(root, 'src/sitemap.xml'), sitemap);
fs.writeFileSync(path.join(root, 'src/robots.txt'), `User-agent: *
Allow: /

Sitemap: ${baseUrl}/sitemap.xml
`);
