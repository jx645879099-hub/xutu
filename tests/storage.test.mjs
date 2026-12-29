import test from 'node:test';
import assert from 'node:assert/strict';
import { execFile, spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { request } from 'node:http';
import { dirname, join } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath, pathToFileURL } from 'node:url';

const tests = dirname(fileURLToPath(import.meta.url));
const project = dirname(tests);
const cli = join(project, 'cli.mjs');
const empty = { version: 1, rev: 0, activeId: '', books: [] };
const headers = { 'Content-Type': 'application/json; charset=UTF-8', 'X-Xutu': '1' };
const book = {
  id: 'isle', title: '岛上邮局',
  chapters: [{ id: 'a', title: '渡口' }, { id: 'b', title: '风信' }, { id: 'c', title: '潮汐' }],
  characters: [{ id: 'lu', name: '小芦' }, { id: 'xu', name: '徐师傅' }],
  facts: [{ id: 'f', name: '船长收到了信' }],
  events: [
    { id: 'arrival', title: '船靠岸', chapterId: 'a', status: 'written',
      gives: [{ who: 'lu', fact: 'f', state: 'knows', via: '看见回执' }] },
    { id: 'answer', title: '邮差答话', chapterId: 'b', status: 'plan', needs: ['arrival'],
      uses: [{ who: 'lu', fact: 'f' }], relations: [{ from: 'lu', to: 'xu', axis: '信任', value: '肯交付信件' }] },
    { id: 'future', title: '信里的星图', chapterId: 'c', status: 'plan' },
    { id: 'other', title: '另一座灯塔', status: 'idea' },
  ],
};

function sandbox(t) {
  const dir = mkdtempSync(join(tests, 'storage-test-'));
  const data = join(dir, '隔离数据');
  const options = {
    cwd: dir, env: { ...process.env, XUTU_DATA: data, XUTU_PORT: '0' },
    encoding: 'utf8', windowsHide: true, timeout: 15_000,
  };
  let server, closed, base;
  t.after(async () => {
    if (server && server.exitCode === null) {
      try { await http('/api/stop', 'POST'); } catch { server.kill(); }
      await closed;
    }
    assert.equal(dirname(dir), tests);
    assert.match(dir, /storage-test-[A-Za-z0-9]+$/);
    rmSync(dir, { recursive: true, force: true, maxRetries: 4 });
  });

  function run(args, payload, code = 0) {
    const input = payload === undefined ? '' : JSON.stringify(payload);
    const result = spawnSync(process.execPath, [cli, ...args], { ...options, input });
    assert.ifError(result.error);
    assert.equal(result.status, code, args.join(' ') + '\n' + (result.stderr || result.stdout));
    if (code) return JSON.parse(result.stderr);
    if (args.includes('--out') || !['brief', 'export'].includes(args[0])) return JSON.parse(result.stdout);
    return result.stdout;
  }
  function parallel(args) {
    return new Promise((resolve, reject) => {
      execFile(process.execPath, [cli, ...args], options, (err, out, errors) => {
        if (!err) resolve({ code: 0, ...JSON.parse(out) });
        else if (err.code === 2) resolve({ code: 2, ...JSON.parse(errors) });
        else reject(err);
      });
    });
  }
  function node(source, code = 0) {
    const result = spawnSync(process.execPath, ['--input-type=module', '-e', source], options);
    assert.ifError(result.error);
    assert.equal(result.status, code, result.stderr);
  }
  async function start() {
    server = spawn(process.execPath, [join(project, 'server.mjs')], { ...options, timeout: 0 });
    closed = once(server, 'close');
    let errors = '';
    server.stderr.on('data', bytes => { errors += bytes; });
    for await (const line of createInterface({ input: server.stdout })) {
      const match = line.match(/http:\/\/127\.0\.0\.1:\d+/);
      if (match) { base = match[0]; return; }
    }
    assert.fail('服务未启动 ' + errors);
  }
  function http(path, method = 'GET', body, custom = {}) {
    return new Promise((resolve, reject) => {
      const options = { path, method, headers: { ...headers, ...custom }, agent: false };
      const req = request(base, options, res => {
        let value = '';
        res.setEncoding('utf8').on('data', chunk => { value += chunk; });
        res.on('end', () => {
          try {
            const json = res.headers['content-type']?.startsWith('application/json');
            resolve({ status: res.statusCode, headers: res.headers, body: json ? JSON.parse(value) : value });
          } catch (err) { reject(err); }
        });
      });
      req.on('error', reject);
      req.end(typeof body === 'string' ? body : JSON.stringify(body));
    });
  }
  return { run, parallel, start, http, node, dir, data };
}

test('本机服务只开放静态资源和约定接口，拒绝跨站、错误标记及越界路径', async t => {
  const { start, http } = sandbox(t);
  await start();
  const ping = await http('/api/ping');
  assert.equal(ping.body.app, 'xutu');
  assert.equal(ping.body.root, project);
  assert.ok(ping.body.pid > 0 && ping.body.port > 0);
  const home = await http('/?page=1');
  assert.equal(home.status, 200);
  assert.match(home.body, /叙图/);
  assert.match(home.headers['content-security-policy'], /style-src 'self' 'unsafe-inline'/);
  assert.match((await http('/mark.svg')).headers['content-type'], /svg/);
  assert.match((await http('/engine.mjs')).headers['content-type'], /javascript/);
  assert.equal((await http('/engine.mjs', 'HEAD')).body, '');
  for (const path of ['/../server.mjs', '/%2e%2e%5cserver.mjs', '/data/workspace.json', '/api/nope'])
    assert.equal((await http(path)).status, 404, path);
  assert.equal((await http('/api/ping', 'GET', undefined, { Host: 'example.invalid' })).status, 403);
  assert.equal((await http('/api/workspace', 'GET', undefined, { Origin: 'https://example.invalid' })).status, 403);
  assert.equal((await http('/api/workspace', 'GET', undefined, { 'Sec-Fetch-Site': 'cross-site' })).status, 403);
  const externalLink = { 'Sec-Fetch-Site': 'cross-site', 'Sec-Fetch-Mode': 'navigate', 'Sec-Fetch-Dest': 'document' };
  assert.equal((await http('/', 'GET', undefined, externalLink)).status, 200);
  assert.equal((await http('/api/workspace', 'GET', undefined, externalLink)).status, 403);
  assert.equal((await http('/api/stop')).status, 405);
  assert.equal((await http('/api/stop', 'POST', {}, { 'X-Xutu': '0' })).status, 403);
  assert.equal((await http('/api/workspace', 'PUT', empty, { 'Content-Type': 'text/plain' })).status, 415);
  assert.equal((await http('/api/workspace', 'PUT', '{')).status, 400);
  assert.equal((await http('/api/workspace', 'PUT', { ...empty, books: null })).status, 422);
  assert.equal((await http('/api/restore', 'POST', { id: '../bad', rev: 0 })).status, 400);
  assert.deepEqual((await http('/api/workspace')).body, empty);
});

test('HTTP 和 CLI 共享同一套版本、历史与恢复流程，旧客户端无法覆盖新内容', async t => {
  const { start, http, run } = sandbox(t);
  await start();
  assert.deepEqual((await http('/api/version')).body, { rev: 0 });
  const saved = await http('/api/workspace', 'PUT', { ...empty, activeId: book.id, books: [book] });
  assert.equal(saved.body.rev, 1);
  assert.deepEqual((await http('/api/version')).body, { rev: 1 });
  assert.deepEqual((await http('/api/version')).body, { rev: 1 });
  assert.equal(run(['list']).books[0].title, book.title);
  assert.equal(run(['update', '@', '--rev', '1'], { title: '雾岛邮局' }).rev, 2);
  assert.equal((await http('/api/version')).body.rev, 2);
  assert.equal((await http('/api/workspace', 'PUT', saved.body)).status, 409);
  const versions = (await http('/api/history')).body;
  assert.deepEqual(versions.map(h => h.rev), [1, 0]);
  assert.ok(Date.parse(versions[0].time));
  assert.deepEqual(run(['history', versions[0].id]), saved.body);
  assert.equal((await http('/api/restore', 'POST', { id: versions[0].id, rev: 1 })).status, 409);
  const restored = (await http('/api/restore', 'POST', { id: versions[0].id, rev: 2 })).body;
  assert.deepEqual(restored, { ...saved.body, rev: 3 });
  const previous = run(['history'])[0];
  assert.equal(run(['restore', previous.id, '--rev', '3']).rev, 4);
  assert.equal((await http('/api/workspace')).body.books[0].title, '雾岛邮局');
  assert.equal(run(['delete', '@', '--rev', '1'], undefined, 2).status, 409);
});

test('并行进程只有一次同版本写入能成功，局部更新串行合并，崩溃自动释放文件锁', async t => {
  const { run, parallel, data, node } = sandbox(t);
  const jobs = Array.from({ length: 8 }, (_, i) => i);
  const writers = await Promise.all(jobs.map(i =>
    parallel(['create', 'books', '--rev', '0', '--json', JSON.stringify({ id: 'b' + i, title: '本地暂存' + i })])));
  assert.equal(writers.filter(w => w.code === 0).length, 1);
  assert.equal(writers.filter(w => w.status === 409).length, jobs.length - 1);
  const lock = JSON.stringify(join(data, '.xutu.lock.sqlite'));
  node("import { DatabaseSync } from 'node:sqlite'; const db = new DatabaseSync(" + lock +
    "); db.exec('BEGIN IMMEDIATE'); process.exit(7);", 7);
  const merged = await Promise.all(jobs.map(i =>
    parallel(['create', '@', 'chapters', '--json', JSON.stringify({ id: 'c' + i, title: '虚构章' + i })])));
  assert.equal(new Set(merged.map(w => w.rev)).size, jobs.length);
  assert.equal(run(['list']).rev, 1 + jobs.length);
  assert.equal(run(['read', '@', 'chapters']).length, jobs.length);
  assert.equal(run(['history']).length, 1 + jobs.length);
  assert.ok(!readdirSync(data).some(f => f.endsWith('.tmp')));
});

test('批量操作可跨记录引用，预检和失败均不提交，支持移动、替换、删除及多书切换', t => {
  const { run } = sandbox(t);
  const shell = { id: 'demo', title: '空白书' };
  run(['create', 'books'], shell);
  const ops = [
    { op: 'create', type: 'events', id: 'e', data: { title: '归港', chapterId: 'ch2', status: 'plan' } },
    { op: 'create', type: 'chapters', data: { id: 'ch1', title: '准备' } },
    { op: 'create', type: 'chapters', id: 'ch2', data: { title: '上岸' } },
    { op: 'move', type: 'chapters', id: 'ch2', index: 0 },
  ];
  assert.equal(run(['batch', 'demo', '--dry-run'], ops).rev, 1);
  assert.equal(run(['read', 'demo', 'events']).length, 0);
  assert.equal(run(['batch', 'demo', '--rev', '1'], ops).rev, 2);
  assert.equal(run(['list', 'demo', 'chapters']).records[0].id, 'ch2');
  const before = run(['read']);
  const bad = [
    { op: 'update', type: 'events', id: 'e', data: { title: '半途失败' } },
    { op: 'delete', type: 'chapters', id: 'ch2' },
  ];
  assert.equal(run(['batch', 'demo'], bad, 1).status, 422);
  assert.deepEqual(run(['read']), before);
  assert.equal(run(['history']).length, 2);
  assert.equal(run(['replace', 'demo'], shell, 1).status, 400);
  run(['replace', 'demo', 'events', 'e'], { title: '待安排' });
  assert.equal(run(['read', 'demo', 'events', 'e']).status, 'idea');
  run(['delete', 'demo', 'chapters', 'ch2']);
  run(['create', 'books'], book);
  assert.equal(run(['activate', 'demo']).activeId, 'demo');
  assert.equal(run(['delete', '@']).activeId, 'isle');
  assert.equal(run(['delete', '@']).activeId, '');
});

test('分支补全事件、隔离试排与采纳，拒绝覆盖已写、伪造基线或采纳过期分支', t => {
  const { run } = sandbox(t);
  run(['create', 'books'], book);
  const idea = { id: 'alt', title: '提早发船', changes: [{ id: 'answer', title: '邮差摇头' }] };
  run(['branch', 'create', '@'], idea);
  const preview = run(['branch', 'preview', '@', 'alt']);
  assert.equal(preview.events[1].title, '邮差摇头');
  assert.deepEqual(preview.events[1].needs, ['arrival']);
  assert.equal(run(['read', '@', 'events', 'answer']).title, '邮差答话');
  assert.equal(run(['analyze', '@', '--branch', 'alt']).events[1].title, '邮差摇头');
  assert.match(run(['brief', '@', 'b', '--branch', 'alt']), /试排分支 alt 尚未采用/);
  assert.equal(run(['branch', 'update', '@', 'alt'], { base: 'forged' }, 1).status, 400);
  assert.equal(run(['branch', 'update', '@', 'alt'], { changes: [{ id: 'arrival', status: 'cut' }] }, 1).status, 422);
  assert.equal(run(['branch', 'update', '@', 'alt'], { changes: [{ id: 'answer', status: 'written' }] }, 1).status, 422);
  run(['branch', 'adopt', '@', 'alt', '--rev', '2']);
  assert.equal(run(['read', '@', 'events', 'answer']).title, '邮差摇头');
  run(['branch', 'create', '@'], idea);
  run(['update', '@', 'events', 'answer'], { place: '渡口' });
  assert.equal(run(['branch', 'list', '@']).records[0].stale, true);
  assert.match(run(['branch', 'adopt', '@', 'alt'], undefined, 1).error, /过期/);
});

test('文件导入、分析、影响检查和两种 Markdown 导出，单章交接排除未来与备选', t => {
  const { dir, run } = sandbox(t);
  const file = join(dir, '导入.json');
  writeFileSync(file, '\uFEFF' + JSON.stringify(book));
  run(['create', 'books', '--file', file]);
  assert.deepEqual(run(['analyze', '@', '--mode', 'written', '--order', 'story']).events.map(e => e.id), ['arrival']);
  assert.equal(run(['analyze', '@', '--through', 'b']).events.length, 2);
  assert.equal(run(['impact', '@', 'arrival'])[0].id, 'answer');
  assert.ok(Array.isArray(run(['check']).books[0].issues));
  const handoff = run(['brief', '@', 'b']);
  assert.match(handoff, /邮差答话/);
  assert.doesNotMatch(handoff, /信里的星图|另一座灯塔/);
  const out = join(dir, '作者资料.md');
  assert.equal(run(['export', '@', '--out', out]).out, out);
  assert.match(readFileSync(out, 'utf8'), /信里的星图/);
  assert.match(readFileSync(out, 'utf8'), /另一座灯塔/);
  assert.match(run(['export', '@', '--out', out], undefined, 1).error, /已存在/);
  assert.equal(run(['update', '@', '--branch', 'other'], { title: '错误目标' }, 1).status, 400);
  assert.equal(run(['update', '@', 'events', 'answer'], { castt: [] }, 1).status, 400);
  assert.equal(run(['replace', '@', '--rev', '1'], { ...book, title: '新书名' }).rev, 2);
  assert.equal(run(['read', '@']).title, '新书名');
});

test('保留最近 100 份快照，坏文件不会被自动重置或覆盖', t => {
  const { node, run, data } = sandbox(t);
  const module = JSON.stringify(pathToFileURL(join(project, 'lib', 'storage.mjs')).href);
  node('import {changeWorkspace} from ' + module + ';for(let i=0;i<102;i++)changeWorkspace(i,() => {});');
  const snapshots = run(['history']);
  assert.equal(snapshots.length, 100);
  assert.equal(snapshots.at(-1).rev, 2);
  const path = join(data, 'workspace.json');
  writeFileSync(path, '{bad');
  assert.match(run(['create', 'books'], book, 1).error, /保留原文件/);
  assert.equal(readFileSync(path, 'utf8'), '{bad');
  assert.equal(run(['history', snapshots[0].id]).rev, 101);
});
