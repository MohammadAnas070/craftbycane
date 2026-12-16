// Post-build check of the prerendered site.  Usage: npm run build && npm run verify:seo [-- -v]
// Reads dist/web_cane/browser and fails (exit 1) on anything that would hurt crawling or indexing.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(root, 'dist/web_cane/browser');
const ORIGIN = 'https://designcane.com';
const NOINDEX = new Set(['/search', '/wishlist', '/not-found']);
const routes = fs.readFileSync(path.join(root, 'routes.txt'), 'utf8').split(/\r?\n/).filter(Boolean);
const verbose = process.argv.includes('-v');

let problems = 0;
let warnings = 0;
const bad = (r, m) => { problems++; console.log(`✗ ${r}: ${m}`); };
const warn = (r, m) => { warnings++; console.log(`! ${r}: ${m}`); };
const decode = (t) => t.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>');
const fileFor = (r) => path.join(out, r === '/' ? '' : r, 'index.html');

const titles = new Map();
const descs = new Map();
const linkedFrom = new Map();
const brokenLinks = new Map();

for (const r of routes) {
  const file = fileFor(r);
  if (!fs.existsSync(file)) { bad(r, 'no prerendered file'); continue; }
  const h = fs.readFileSync(file, 'utf8');
  const title = decode(h.match(/<title>([^<]*)<\/title>/)?.[1] ?? '');
  const desc = decode(h.match(/<meta name="description" content="([^"]*)"/)?.[1] ?? '');
  const canon = [...h.matchAll(/<link rel="canonical" href="([^"]*)"/g)].map((m) => m[1]);
  const robots = h.match(/<meta name="robots" content="([^"]*)"/)?.[1] ?? '';
  const h1s = [...h.matchAll(/<h1[^>]*>([\s\S]*?)<\/h1>/g)].map((m) => m[1].replace(/<[^>]*>/g, '').trim());
  const ld = [...h.matchAll(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/g)];
  const imgs = h.match(/<img[^>]*>/g) ?? [];
  const noAlt = imgs.filter((i) => !/\balt[\s=>]/.test(i) && !/\balt$/.test(i)).length;
  const noSrc = imgs.filter((i) => !/\bsrc=/.test(i)).length;
  const noDims = imgs.filter((i) => !/\bwidth=/.test(i) || !/\bheight=/.test(i)).length;
  const expected = ORIGIN + (r === '/' ? '/' : r);
  const body = h.slice(h.indexOf('<app-root'));
  const text = body.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<style[\s\S]*?<\/style>/g, '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ');

  if (!title) bad(r, 'no title');
  if (!desc) bad(r, 'no description');
  if (canon.length !== 1) bad(r, `canonical count ${canon.length}`);
  else if (canon[0] !== expected) bad(r, `canonical ${canon[0]} (expected ${expected})`);
  if (h1s.length !== 1) bad(r, `h1 count ${h1s.length}`);
  else if (!h1s[0]) bad(r, 'h1 is empty in prerendered HTML');
  if (NOINDEX.has(r) ? !/noindex/.test(robots) : /noindex/.test(robots)) bad(r, `robots meta is "${robots}"`);
  if (noAlt) bad(r, `${noAlt} <img> without alt`);
  if (noSrc) bad(r, `${noSrc} <img> without src (server render did not complete)`);
  if (noDims) warn(r, `${noDims} <img> without width/height`);
  if (text.length < 600) bad(r, `only ${text.length} characters of text in prerendered body`);
  if (title.length > 65) warn(r, `title is ${title.length} chars`);
  if (desc.length > 165 || desc.length < 50) warn(r, `description is ${desc.length} chars`);
  for (const m of ld) { try { JSON.parse(m[1]); } catch { bad(r, 'invalid JSON-LD'); } }
  if (!NOINDEX.has(r)) {
    if (titles.has(title)) bad(r, `duplicate title with ${titles.get(title)}`);
    if (descs.has(desc)) bad(r, `duplicate description with ${descs.get(desc)}`);
    titles.set(title, r);
    descs.set(desc, r);
  }
  for (const m of h.matchAll(/<a [^>]*href="([^"]*)"/g)) {
    const href = m[1];
    if (/^(https?:|mailto:|tel:|#)/.test(href) || href === '') continue;
    const target = '/' + href.replace(/^\/+/, '').split(/[?#]/)[0].replace(/\/+$/, '');
    const clean = target === '/' ? '/' : target;
    if (!linkedFrom.has(clean)) linkedFrom.set(clean, r);
    if (!fs.existsSync(fileFor(clean)) && !/\.\w+$/.test(clean)) brokenLinks.set(clean, r);
  }
  if (verbose) console.log(`${r} | ${title} (${title.length}) | h1: ${h1s[0]} | ${ld.length} ld+json | ${imgs.length} imgs`);
}

for (const [target, from] of brokenLinks) bad(from, `broken internal link ${target}`);

// sitemap and robots
const sitemapFile = path.join(out, 'sitemap.xml');
const robotsFile = path.join(out, 'robots.txt');
if (!fs.existsSync(sitemapFile)) bad('/sitemap.xml', 'missing from build output');
else {
  const urls = [...fs.readFileSync(sitemapFile, 'utf8').matchAll(/<loc>([^<]*)<\/loc>/g)].map((m) => m[1]);
  for (const u of urls) {
    const r = u.replace(ORIGIN, '') || '/';
    if (!u.startsWith('https://') || u.includes('?') || (r !== '/' && r.endsWith('/'))) bad('/sitemap.xml', `non-canonical URL ${u}`);
    if (NOINDEX.has(r)) bad('/sitemap.xml', `noindex URL listed: ${u}`);
    if (!routes.includes(r)) bad('/sitemap.xml', `URL is not a prerendered route: ${u}`);
    if (r !== '/' && !linkedFrom.has(r)) warn('/sitemap.xml', `${u} is not linked from any page`);
  }
  for (const r of routes.filter((x) => !NOINDEX.has(x))) if (!urls.includes(ORIGIN + r)) bad('/sitemap.xml', `missing ${r}`);
  console.log(`sitemap.xml: ${urls.length} URLs`);
}
if (!fs.existsSync(robotsFile)) bad('/robots.txt', 'missing from build output');
else {
  const robots = fs.readFileSync(robotsFile, 'utf8');
  if (!robots.includes(`Sitemap: ${ORIGIN}/sitemap.xml`)) bad('/robots.txt', 'no Sitemap line');
  if (/^Disallow:\s*\/\s*$/m.test(robots)) bad('/robots.txt', 'blocks the whole site');
}

console.log(`${routes.length} routes checked, ${problems} problems, ${warnings} warnings`);
process.exit(problems ? 1 : 0);
