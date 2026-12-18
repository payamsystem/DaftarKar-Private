import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';

const root = resolve(process.cwd(), 'dist');
const port = Number(process.env.CSP_REPORT_ONLY_PORT ?? 4175);
const cspHeader = process.env.CSP_ENFORCE === '1' ? 'Content-Security-Policy' : 'Content-Security-Policy-Report-Only';
const policy = [
  "default-src 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  "frame-ancestors 'none'",
  "form-action 'self'",
  "script-src 'self'",
  // Sonner 2.0.8 injects its static toast stylesheet as a <style> element at runtime.
  // React also emits dynamic style attributes. Inline styles are allowed; inline scripts/eval are not.
  "style-src 'self' 'unsafe-inline'",
  "style-src-elem 'self' 'unsafe-inline'",
  "style-src-attr 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "connect-src 'self'",
  "worker-src 'self'",
  "manifest-src 'self'",
].join('; ');

const contentTypes = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.ico': 'image/x-icon',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.woff2': 'font/woff2',
};

const server = createServer(async (request, response) => {
  if (request.url === '/__health') {
    response.writeHead(204).end();
    return;
  }

  try {
    const pathname = decodeURIComponent(new URL(request.url ?? '/', 'http://localhost').pathname);
    const candidate = resolve(root, pathname.startsWith('/') ? pathname.slice(1) : pathname);
    if (candidate !== root && !candidate.startsWith(root + sep)) {
      response.writeHead(400).end('Bad path');
      return;
    }

    let file = candidate;
    try {
      const info = await stat(file);
      if (info.isDirectory()) file = resolve(file, 'index.html');
    } catch {
      // Client-side routes resolve to the SPA entry; missing assets remain 404.
      if ((request.headers.accept ?? '').includes('text/html')) file = resolve(root, 'index.html');
      else {
        response.writeHead(404).end('Not found');
        return;
      }
    }

    const body = await readFile(file);
    response.writeHead(200, {
      'Content-Type': contentTypes[extname(file)] ?? 'application/octet-stream',
      [cspHeader]: policy,
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    });
    response.end(body);
  } catch (error) {
    response.writeHead(500).end(error instanceof Error ? error.message : 'Internal server error');
  }
});

server.listen(port, '127.0.0.1', () => {
  process.stdout.write(`CSP Report-Only preview listening on http://127.0.0.1:${port}\n`);
});
