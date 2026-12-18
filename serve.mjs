#!/usr/bin/env node
/**
 * Servidor local estático para Surco.
 * Uso: node serve.mjs [--open]
 * Variables opcionales: PORT (por defecto 4173) y HOST (por defecto 127.0.0.1).
 */
import { createServer } from 'node:http';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { dirname, extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(fileURLToPath(import.meta.url));
const HOST = process.env.HOST || '127.0.0.1';
const BASE_PORT = Number(process.env.PORT) || 4173;
const OPEN = process.argv.includes('--open');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.pdf': 'application/pdf',
  '.ico': 'image/x-icon',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
};

function resolveRequestPath(pathname) {
  let decoded;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    return { error: 400 };
  }
  const relative = decoded === '/' ? '/index.html' : decoded;
  const target = resolve(ROOT, `.${relative}`);
  if (target !== ROOT && !target.startsWith(`${ROOT}${sep}`)) {
    return { error: 403 };
  }
  return { path: target };
}

async function sendFile(res, filePath, method, status = 200) {
  const info = await stat(filePath);
  if (!info.isFile()) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('No encontrado');
    return;
  }
  res.writeHead(status, {
    'Content-Type': MIME[extname(filePath).toLowerCase()] || 'application/octet-stream',
    'Content-Length': info.size,
    'Cache-Control': 'no-cache',
    'X-Content-Type-Options': 'nosniff',
  });
  if (method === 'HEAD') {
    res.end();
    return;
  }
  createReadStream(filePath).pipe(res);
}

const server = createServer(async (req, res) => {
  try {
    const method = req.method || 'GET';
    if (method !== 'GET' && method !== 'HEAD') {
      res.writeHead(405, { Allow: 'GET, HEAD', 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Método no permitido');
      return;
    }
    const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    const resolved = resolveRequestPath(url.pathname);
    if (resolved.error) {
      res.writeHead(resolved.error, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end(resolved.error === 403 ? 'Prohibido' : 'Petición incorrecta');
      return;
    }
    let filePath = resolved.path;
    try {
      const info = await stat(filePath);
      if (info.isDirectory()) {
        filePath = resolve(filePath, 'index.html');
      }
      await sendFile(res, filePath, method);
    } catch (error) {
      if (error?.code === 'ENOENT') {
        const acceptsHtml = String(req.headers.accept || '').includes('text/html');
        if (acceptsHtml) {
          await sendFile(res, resolve(ROOT, 'index.html'), method);
          return;
        }
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('No encontrado');
        return;
      }
      throw error;
    }
  } catch (error) {
    console.error(error);
    if (!res.headersSent) {
      res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
    }
    res.end('Error interno del servidor');
  }
});

function openBrowser(url) {
  let command;
  let args;
  if (process.platform === 'win32') {
    command = 'cmd';
    args = ['/c', 'start', '', url];
  } else if (process.platform === 'darwin') {
    command = 'open';
    args = [url];
  } else {
    command = 'xdg-open';
    args = [url];
  }
  try {
    spawn(command, args, { stdio: 'ignore', detached: true }).unref();
  } catch {
    console.log(`Abre manualmente: ${url}`);
  }
}

let port = BASE_PORT;
const MAX_PORT = BASE_PORT + 20;

function handleListenError(error) {
  if (error?.code === 'EADDRINUSE' && port < MAX_PORT) {
    port += 1;
    server.listen(port, HOST);
    return;
  }
  console.error(`No se pudo iniciar el servidor: ${error.message}`);
  process.exit(1);
}

server.on('error', handleListenError);
server.on('listening', () => {
  const address = server.address();
  const actualPort = typeof address === 'object' && address ? address.port : port;
  const url = `http://${HOST}:${actualPort}/`;
  console.log('');
  console.log('  Surco está disponible en:');
  console.log(`  ${url}`);
  console.log('');
  console.log('  Deja esta ventana abierta mientras uses la aplicación.');
  console.log('  Pulsa Ctrl+C para detener el servidor.');
  console.log('');
  if (OPEN) openBrowser(url);
});

server.listen(BASE_PORT, HOST);
