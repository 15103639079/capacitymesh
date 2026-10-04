#!/usr/bin/env node
import http from 'node:http';
import net from 'node:net';
import path from 'node:path';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const host = process.env.PREVIEW_HOST || '127.0.0.1';
const port = Number(process.env.PREVIEW_PORT || 4173);
const api = { host: '127.0.0.1', port: Number(process.env.CAPACITYMESH_PORT || 8787) };
const game = { host: '127.0.0.1', port: Number(process.env.GAME_LOUNGE_PORT || 8790) };
const mime = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

function proxy(req, res, target) {
  const headers = { ...req.headers, host: `${target.host}:${target.port}`, 'x-forwarded-proto': 'http' };
  const upstream = http.request({ ...target, method: req.method, path: req.url, headers }, (response) => {
    res.writeHead(response.statusCode || 502, response.headers);
    response.pipe(res);
  });
  upstream.on('error', () => {
    if (!res.headersSent) res.writeHead(502, { 'content-type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ error: { code: 'UPSTREAM_UNAVAILABLE', message: '本地服务尚未启动' } }));
  });
  req.pipe(upstream);
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || '/', 'http://local');
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/v1/')) {
    proxy(req, res, api);
    return;
  }
  if (url.pathname === '/game' || url.pathname.startsWith('/game/')) {
    proxy(req, res, game);
    return;
  }
  if (url.pathname === '/healthz') {
    res.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
    res.end(JSON.stringify({ ok: true, service: 'capacitymesh-local-preview' }));
    return;
  }

  try {
    const requested = url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname.slice(1));
    const file = path.resolve(root, requested);
    const allowed = file.startsWith(`${root}${path.sep}`) && Object.hasOwn(mime, path.extname(file).toLowerCase());
    if (!allowed) throw new Error('not-found');
    const data = await readFile(file);
    res.writeHead(200, {
      'content-type': mime[path.extname(file).toLowerCase()],
      'cache-control': 'no-cache',
      'x-content-type-options': 'nosniff',
    });
    res.end(data);
  } catch {
    const data = await readFile(path.join(root, 'index.html'));
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-cache' });
    res.end(data);
  }
});

server.on('upgrade', (req, socket, head) => {
  if (new URL(req.url || '/', 'http://local').pathname !== '/ws') {
    socket.end('HTTP/1.1 404 Not Found\r\nConnection: close\r\n\r\n');
    return;
  }
  const upstream = net.connect(game.port, game.host, () => {
    upstream.write(`${req.method} ${req.url} HTTP/${req.httpVersion}\r\n`);
    for (let i = 0; i < req.rawHeaders.length; i += 2) upstream.write(`${req.rawHeaders[i]}: ${req.rawHeaders[i + 1]}\r\n`);
    upstream.write(`X-Forwarded-Proto: http\r\n\r\n`);
    if (head.length) upstream.write(head);
    socket.pipe(upstream).pipe(socket);
  });
  upstream.on('error', () => socket.destroy());
  socket.on('error', () => upstream.destroy());
});

server.listen(port, host, () => {
  console.log(`[preview] CapacityMesh http://${host}:${port} → API ${api.port}, game ${game.port}`);
});
