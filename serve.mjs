import { createServer } from 'node:http';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { extname, relative, resolve } from 'node:path';
import { pipeline } from 'node:stream';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('./dist/', import.meta.url));
const port = Number(process.env.PORT || 4173);
const mime = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.jpg': 'image/jpeg', '.png': 'image/png',
  '.pdf': 'application/pdf', '.woff2': 'font/woff2',
};

const server = createServer(async (request, response) => {
  try {
    const pathname = new URL(request.url, 'http://localhost').pathname;
    const path = resolve(root, '.' + decodeURIComponent(pathname === '/' ? '/index.html' : pathname));
    const localPath = relative(root, path);
    if (localPath.startsWith('..') || resolve(root, localPath) !== path || !(await stat(path)).isFile()) {
      response.writeHead(404).end('Page unavailable');
      return;
    }
    response.setHeader('Content-Type', mime[extname(path)] ?? 'application/octet-stream');
    response.setHeader('X-Content-Type-Options', 'nosniff');
    if (request.method === 'HEAD') response.end();
    else pipeline(createReadStream(path), response, () => {});
  } catch {
    response.writeHead(404).end('Page unavailable');
  }
});

server.listen(port, '127.0.0.1', () => {
  console.log('Local URL: http://127.0.0.1:' + server.address().port);
});
