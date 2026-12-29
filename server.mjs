import { createServer } from 'node:http';
import { readFile, realpath, stat } from 'node:fs/promises';
import { extname, join, sep } from 'node:path';
import { root, maxBytes, readWorkspace, readVersion, putWorkspace, history, restore,
  parseJSON, publicError, UserError } from './lib/storage.mjs';

const host = '127.0.0.1';
const web = join(root, 'web');
const types = new Map(Object.entries({
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
}));
const headers = {
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
  'Cross-Origin-Resource-Policy': 'same-origin',
  'Referrer-Policy': 'no-referrer',
  'X-Frame-Options': 'DENY',
  'Content-Security-Policy': "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
};

function sendJSON(res, value, status = 200) {
  res.writeHead(status, { ...headers, 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(value));
}

function localPath(req, port) {
  const { host: target, origin, 'sec-fetch-site': site } = req.headers;
  const origins = [host, 'localhost'].map(name => name + (port === 80 ? '' : ':' + port));
  const authority = port === 80 ? target?.replace(/:80$/, '') : target;
  // 允许从聊天中的链接进入首页。跨来源访问工作区和写数据仍受限制。
  const homeNavigation = req.method === 'GET' && req.url === '/' &&
    req.headers['sec-fetch-mode'] === 'navigate' && req.headers['sec-fetch-dest'] === 'document';
  if (!origins.includes(authority) ||
      (origin !== undefined && origin !== 'http://' + authority) ||
      (site !== undefined && !['same-origin', 'none'].includes(site) && !homeNavigation))
    throw new UserError('仅允许从当前本机页面访问。', 403);
  if (!req.url.startsWith('/') || req.url.startsWith('//')) throw new UserError('请求路径无效。');
  try {
    return decodeURIComponent(req.url.split('?')[0]);
  } catch {
    throw new UserError('请求路径编码无效。');
  }
}

async function serveAsset(path, req, res) {
  const parts = path === '/' ? ['index.html'] : path.slice(1).split('/');
  const type = types.get(extname(parts.at(-1)));
  const missing = new UserError('找不到这个文件。', 404);
  if (!type || parts.some(part => !part || part.startsWith('.') || /[:\\\x00-\x1f]/.test(part))) throw missing;
  let bytes;
  try {
    const base = await realpath(web);
    const target = await realpath(join(web, ...parts));
    if (!target.startsWith(base + sep) || !(await stat(target)).isFile()) throw missing;
    bytes = await readFile(target);
  } catch (err) {
    if (['ENOENT', 'ENOTDIR', 'EINVAL'].includes(err.code)) throw missing;
    throw err;
  }
  res.writeHead(200, { ...headers, 'Content-Type': type, 'Content-Length': bytes.length });
  res.end(req.method === 'HEAD' ? undefined : bytes);
}

async function readBody(req, optional = false) {
  if (req.headers['x-xutu'] !== '1') throw new UserError('缺少 X-Xutu 请求标记。', 403);
  if (req.headers['content-type']?.split(';')[0].trim().toLowerCase() !== 'application/json')
    throw new UserError('请使用 application/json 发送数据。', 415);
  const tooLarge = new UserError('请求超过 64 MiB。', 413);
  if (Number(req.headers['content-length']) > maxBytes) throw tooLarge;
  let size = 0;
  const chunks = [];
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    size += chunk.length;
    if (size > maxBytes) throw tooLarge;
    chunks.push(chunk);
  }
  return optional && !size ? {} : parseJSON(Buffer.concat(chunks), '请求正文');
}

async function handle(req, res, server) {
  const port = req.socket.localPort;
  const path = localPath(req, port);
  const method = req.method;
  if (method === 'GET') {
    if (path === '/api/ping') return sendJSON(res, { app: 'xutu', version: 1, root, pid: process.pid, port });
    if (path === '/api/version') return sendJSON(res, { rev: readVersion() });
    if (path === '/api/workspace') return sendJSON(res, readWorkspace());
    if (path === '/api/history') return sendJSON(res, history());
  }
  if (path === '/api/workspace' && method === 'PUT')
    return sendJSON(res, putWorkspace(await readBody(req)));
  if (path === '/api/restore' && method === 'POST') {
    const body = await readBody(req);
    return sendJSON(res, restore(body?.id, body?.rev));
  }
  if (path === '/api/stop' && method === 'POST') {
    await readBody(req, true);
    res.setHeader('Connection', 'close');
    sendJSON(res, { ok: true });
    server.close();
    return;
  }
  if (path.startsWith('/api/') && !['ping', 'version', 'workspace', 'history', 'restore', 'stop'].includes(path.slice(5)))
    throw new UserError('找不到这个接口。', 404);
  if (path.startsWith('/api/') || !['GET', 'HEAD'].includes(method))
    throw new UserError('此地址不支持该请求方式。', 405);
  return serveAsset(path, req, res);
}

export function createXutuServer() {
  const server = createServer({ requestTimeout: 30_000, headersTimeout: 10_000 }, (req, res) => {
    handle(req, res, server).catch(err => {
      req.resume();
      const error = publicError(err);
      if (error !== err) console.error(err);
      if (!res.headersSent) sendJSON(res, { error: error.message }, error.status);
    });
  });
  return server;
}

if (import.meta.main) {
  const value = process.env.XUTU_PORT || '18643';
  try {
    if (!/^\d+$/.test(value) || Number(value) > 65535)
      throw new UserError('XUTU_PORT 应为 1 到 65535 的端口号，或填 0 自动分配。');
    readWorkspace();
    const server = createXutuServer();
    server.on('error', err => {
      console.error(err.code === 'EADDRINUSE'
        ? '本机端口 ' + value + ' 已被占用，请检查是否已启动叙图，或设置 XUTU_PORT。'
        : '无法启动本机服务。' + publicError(err).message);
      process.exitCode = 1;
    });
    server.listen(Number(value), host, () => {
      console.log('叙图已启动 http://' + host + ':' + server.address().port + '/');
    });
  } catch (err) {
    console.error('启动失败。' + publicError(err).message);
    process.exitCode = 1;
  }
}
