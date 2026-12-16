import express from 'express';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve } from 'node:path';

/**
 * Tiny static server for the prerendered site (Angular SSG output in dist/web_cane/browser).
 * Nothing is rendered per request: every public page already exists as <route>/index.html.
 * What it adds on top of plain file serving is what search engines care about:
 *   - one canonical host and protocol (301 from www and from http)
 *   - one canonical path shape (301 from /about/ and /index.html to /about and /)
 *   - a real 404 status for unknown URLs, with the prerendered "not found" page as the body
 *
 * Any static host (Netlify, Cloudflare Pages, nginx, ...) can serve the same folder instead;
 * see SEO-REPORT.md for the equivalent rules.
 */
const CANONICAL_HOST = process.env['CANONICAL_HOST'] ?? 'designcane.com';

export function app(): express.Express {
  const server = express();
  const serverDistFolder = dirname(fileURLToPath(import.meta.url));
  const browserDistFolder = resolve(serverDistFolder, '../browser');

  server.disable('x-powered-by');
  server.set('trust proxy', true);

  // Host / protocol canonicalisation (production host only; localhost is left alone).
  server.use((req, res, next) => {
    const host = (req.headers.host ?? '').toLowerCase().split(':')[0];
    const isLocal = host === 'localhost' || host === '127.0.0.1';
    const wrongHost = host === `www.${CANONICAL_HOST}`;
    const insecure = !isLocal && req.protocol === 'http';
    if (wrongHost || insecure) {
      res.redirect(301, `https://${wrongHost ? CANONICAL_HOST : host}${req.originalUrl}`);
      return;
    }
    next();
  });

  // Path canonicalisation: no trailing slash, no /index.html.
  server.use((req, res, next) => {
    const query = req.originalUrl.slice(req.path.length);
    if (req.path.endsWith('/index.html')) {
      res.redirect(301, (req.path.slice(0, -'index.html'.length).replace(/\/+$/, '') || '/') + query);
      return;
    }
    if (req.path.length > 1 && req.path.endsWith('/')) {
      res.redirect(301, req.path.replace(/\/+$/, '') + query);
      return;
    }
    next();
  });

  // Files: hashed bundles are immutable; images and other assets get a shorter cache.
  server.use(
    express.static(browserDistFolder, {
      index: false,
      redirect: false,
      setHeaders: (res, filePath) => {
        if (/[\\/]assets[\\/]/.test(filePath) || /[\\/]favicon\./.test(filePath)) {
          res.setHeader('Cache-Control', 'public, max-age=2592000');
        } else if (/\.(js|css|woff2?)$/.test(filePath)) {
          res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        } else if (/(robots\.txt|sitemap\.xml)$/.test(filePath)) {
          res.setHeader('Cache-Control', 'public, max-age=3600');
        }
      },
    }),
  );

  // Pages: /about -> about/index.html. Unknown paths get the prerendered 404 page.
  server.get('*', (req, res) => {
    const file = join(browserDistFolder, req.path === '/' ? '' : req.path, 'index.html');
    const safe = resolve(file).startsWith(browserDistFolder) && !req.path.includes('..');
    res.setHeader('Cache-Control', 'no-cache');
    if (safe && req.path !== '/not-found' && existsSync(file)) {
      res.sendFile(file);
      return;
    }
    res.status(404).sendFile(join(browserDistFolder, 'not-found', 'index.html'));
  });

  return server;
}

function run(): void {
  const port = process.env['PORT'] || 4000;
  app().listen(port, () => {
    console.log(`Static server for the prerendered site listening on http://localhost:${port}`);
  });
}

run();
