/**
 * ClauseGuard — Zero-Dependency Local Dev Server
 */

import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import auditHandler from '../api/audit.js';
import evalResultsHandler from '../api/eval-results.js';
import fetchTermsHandler from '../api/fetch-terms.js';
import negotiateHandler from '../api/negotiate.js';
import speakHandler from '../api/speak.js';
import geoHandler from '../api/geo.js';
import t3CheckHandler from '../api/t3-check.js';

const ROOT = process.cwd();
const PORT = Number(process.env.PORT || 3020);

const envPath = path.join(ROOT, '.env.local');
if (fs.existsSync(envPath)) {
  for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    const val = trimmed.slice(eq + 1).trim().replace(/^["']|["']$/g, '');
    if (!(key in process.env)) process.env[key] = val;
  }
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav'
};

const server = http.createServer(async (req, res) => {
  const urlObj = new URL(req.url, `http://127.0.0.1:${PORT}`);
  const pathname = urlObj.pathname;

  if (pathname === '/api/audit') {
    await auditHandler(req, res);
    return;
  }
  if (pathname === '/api/eval-results') {
    evalResultsHandler(req, res);
    return;
  }
  if (pathname === '/api/fetch-terms') {
    await fetchTermsHandler(req, res);
    return;
  }
  if (pathname === '/api/negotiate') {
    await negotiateHandler(req, res);
    return;
  }
  if (pathname === '/api/geo') {
    geoHandler(req, res);
    return;
  }
  if (pathname === '/api/speak') {
    await speakHandler(req, res);
    return;
  }
  if (pathname === '/api/t3-check') {
    await t3CheckHandler(req, res);
    return;
  }

  let relPath = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
  relPath = path.normalize(relPath).replace(/^(\.\.(\/|\\|$))+/, '');
  const filePath = path.join(ROOT, relPath);

  if (!filePath.startsWith(ROOT) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    res.statusCode = 404;
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.end('Not Found');
    return;
  }

  const ext = path.extname(filePath).toLowerCase();
  res.statusCode = 200;
  res.setHeader('Content-Type', MIME[ext] || 'application/octet-stream');
  fs.createReadStream(filePath).pipe(res);
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`ClauseGuard dev server listening on http://127.0.0.1:${PORT}`);
});
