import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { exec } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const WORKSPACE_ROOT = path.dirname(fileURLToPath(import.meta.url));
const DIST_ROOT = path.join(WORKSPACE_ROOT, 'dist');
const USE_DIST = fs.existsSync(path.join(DIST_ROOT, 'index.html'));
const ROOT = USE_DIST ? DIST_ROOT : WORKSPACE_ROOT;
const BASE_PREFIX = '/ziwei';
const PORT = 8765;
const URL_BASE = `http://localhost:${PORT}`;

const MIME_MAP = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

const server = http.createServer((req, res) => {
  const reqUrl = new URL(req.url || '/', `http://127.0.0.1:${PORT}`);
  let relPath = decodeURIComponent(reqUrl.pathname);

  if (relPath === BASE_PREFIX || relPath === `${BASE_PREFIX}/`) {
    relPath = '/index.html';
  } else if (relPath.startsWith(`${BASE_PREFIX}/`)) {
    relPath = relPath.slice(BASE_PREFIX.length);
  }
  if (relPath === '/') relPath = '/index.html';

  const resolved = path.resolve(ROOT, `.${relPath}`);
  if (!resolved.startsWith(ROOT)) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Forbidden');
    return;
  }

  fs.stat(resolved, (err, stats) => {
    if (err || !stats.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not Found');
      return;
    }
    const ext = path.extname(resolved).toLowerCase();
    res.writeHead(200, {
      'Content-Type': MIME_MAP[ext] || 'application/octet-stream',
      'Cache-Control': 'no-cache',
    });
    fs.createReadStream(resolved).pipe(res);
  });
});

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`連接埠 ${PORT} 已被佔用，請關閉舊視窗或直接開啟 ${URL_BASE}`);
  } else {
    console.error('伺服器啟動失敗：', err.message);
  }
  process.exit(1);
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`星曜策伺服器已啟動（${USE_DIST ? 'dist 正式建置' : '開發原始碼'}）：${URL_BASE}`);
  console.log('關閉此視窗即可停止伺服器。');
  if (process.argv.includes('--open')) {
    exec(`start "" "${URL_BASE}"`);
  }
});
