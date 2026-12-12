import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(new URL('.', import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1'), '..');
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

const routes = [
  ...staticRoutes,
  ...categorySlugs.map((slug) => `/categories/${slug}`),
  ...productSlugs.map((slug) => `/products/${slug}`),
  ...articleSlugs.map((slug) => `/journal/${slug}`),
];

fs.writeFileSync(path.join(root, 'routes.txt'), `${[...new Set(routes)].join('\n')}\n`);

const baseUrl = 'https://designcane.com';
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${[...new Set(routes)].map((route) => `  <url>
    <loc>${baseUrl}${route === '/' ? '/' : route}</loc>
    <changefreq>${route === '/' ? 'weekly' : 'monthly'}</changefreq>
    <priority>${route === '/' ? '1.0' : route.startsWith('/products/') ? '0.8' : '0.7'}</priority>
  </url>`).join('\n')}
</urlset>
`;

fs.mkdirSync(path.join(root, 'src/assets'), { recursive: true });
fs.writeFileSync(path.join(root, 'src/assets/sitemap.xml'), sitemap);
fs.writeFileSync(path.join(root, 'src/assets/robots.txt'), `User-agent: *
Allow: /

Disallow: /search
Disallow: /wishlist
Disallow: /not-found

Sitemap: ${baseUrl}/sitemap.xml
`);

