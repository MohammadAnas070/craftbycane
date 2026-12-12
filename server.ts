import { APP_BASE_HREF } from '@angular/common';
import { CommonEngine } from '@angular/ssr';
import express from 'express';
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve } from 'node:path';
import { readFileSync } from 'node:fs';
import bootstrap from './src/main.server';

// The Express app is exported so that it can be used by serverless Functions.
export function app(): express.Express {
  const server = express();
  const serverDistFolder = dirname(fileURLToPath(import.meta.url));
  const browserDistFolder = resolve(serverDistFolder, '../browser');
  const indexHtml = join(serverDistFolder, 'index.server.html');

  const commonEngine = new CommonEngine();
  let knownRoutes = new Set<string>();
  try {
    knownRoutes = new Set(readFileSync(resolve(process.cwd(), 'routes.txt'), 'utf8').split(/\r?\n/).filter(Boolean));
  } catch {
    knownRoutes = new Set(['/']);
  }

  server.set('view engine', 'html');
  server.set('views', browserDistFolder);

  server.get('/robots.txt', (_req, res) => res.sendFile(join(browserDistFolder, 'assets/robots.txt')));
  server.get('/sitemap.xml', (_req, res) => res.sendFile(join(browserDistFolder, 'assets/sitemap.xml')));

  // Example Express Rest API endpoints
  // server.get('/api/**', (req, res) => { });
  // Serve static files from /browser
  server.get('*.*', express.static(browserDistFolder, {
    maxAge: '1y'
  }));

  // All regular routes use the Angular engine
  server.get('*', (req, res, next) => {
    const { protocol, originalUrl, baseUrl, headers } = req;
    const unknownRoute = req.path !== '/not-found' && !knownRoutes.has(req.path);

    commonEngine
      .render({
        bootstrap,
        documentFilePath: indexHtml,
        url: `${protocol}://${headers.host}${originalUrl}`,
        publicPath: browserDistFolder,
        providers: [{ provide: APP_BASE_HREF, useValue: baseUrl }],
      })
      .then((html) => {
        if (unknownRoute || req.path === '/not-found') res.status(404);
        res.send(html);
      })
      .catch((err) => next(err));
  });

  return server;
}

function run(): void {
  const port = process.env['PORT'] || 4000;

  // Start up the Node server
  const server = app();
  server.listen(port, () => {
    console.log(`Node Express server listening on http://localhost:${port}`);
  });
}

run();
