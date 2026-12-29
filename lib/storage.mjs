import { randomUUID } from 'node:crypto';
import { closeSync, fsyncSync, mkdirSync, openSync, readFileSync, readdirSync,
  renameSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { validate } from '../web/engine.mjs';

export const root = dirname(dirname(fileURLToPath(import.meta.url)));
export const dataDir = resolve(root, process.env.XUTU_DATA || 'data');
export const maxBytes = 64 * 1024 * 1024;
const file = join(dataDir, 'workspace.json');
const archives = join(dataDir, 'history');
const historyLimit = 100;
const historyPattern = /^r(\d+)-(\d{13})-[0-9a-f-]{36}$/;

export class UserError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

export function publicError(err) {
  if (err instanceof UserError) return err;
  if (err.code === 'ENOSPC') return new UserError('磁盘空间不足，请清理空间后重试。', 507);
  if (err.code === 'ERR_SQLITE_ERROR')
    return new UserError('无法锁定工作区，请检查数据目录的写入权限及 .xutu.lock.sqlite 文件。', 500);
  if (['EACCES', 'EPERM', 'EBUSY', 'EROFS'].includes(err.code))
    return new UserError('文件被占用或没有访问权限，请检查目录权限和文件占用情况。', 500);
  return new UserError('操作失败，请检查文件和目录是否可用。', 500);
}

export function parseJSON(bytes, source = '输入') {
  try {
    const raw = typeof bytes === 'string' ? bytes : new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    return JSON.parse(raw.replace(/^\uFEFF/, ''));
  } catch {
    throw new UserError(source + '需要有效的 UTF-8 JSON。请检查引号、逗号和括号。');
  }
}

function validated(value) {
  let errors;
  try {
    errors = validate(value);
  } catch {
    throw new UserError('工作区结构有误，请检查书目、各记录和引用的字段类型。', 422);
  }
  if (errors.length) {
    const rest = errors.length > 8 ? '（另有 ' + (errors.length - 8) + ' 处错误）' : '';
    throw new UserError(errors.slice(0, 8).join('\n') + rest, 422);
  }
  return value;
}

function readSnapshot(path, label) {
  const raw = readFileSync(path);
  try {
    return validated(parseJSON(raw, label));
  } catch (err) {
    throw new UserError(label + '无法读取，已保留原文件。' + err.message, 500);
  }
}

function encode(workspace) {
  const text = JSON.stringify(workspace, null, 2) + '\n';
  if (Buffer.byteLength(text) > maxBytes)
    throw new UserError('工作区超过 64 MiB，请精简内容或拆分工作区。', 413);
  return text;
}

// 先把数据落盘，再在同一目录内替换。发生错误时绝不先删除旧文件。
function atomicWrite(path, text) {
  const temp = path + '.' + randomUUID() + '.tmp';
  const descriptor = openSync(temp, 'wx', 0o600);
  try {
    try {
      writeFileSync(descriptor, text, 'utf8');
      fsyncSync(descriptor);
    } finally {
      closeSync(descriptor);
    }
    renameSync(temp, path);
  } catch (err) {
    try { unlinkSync(temp); } catch {}
    throw err;
  }
}

// 只借用 SQLite 的文件锁。锁随文件句柄自动释放，即使进程异常退出也无需清理锁文件。
// 这里的回调全程同步，不能跨 await，否则同一进程的后续写请求可能阻塞自身。
function locked(operation) {
  mkdirSync(dataDir, { recursive: true });
  const mutex = new DatabaseSync(join(dataDir, '.xutu.lock.sqlite'), { timeout: 5000 });
  try {
    try {
      mutex.exec('BEGIN IMMEDIATE');
    } catch (err) {
      if ([5, 6].includes(err.errcode))
        throw new UserError('其他进程正在保存，请稍后重试。', 503);
      throw err;
    }
    return operation();
  } finally {
    mutex.close();
  }
}

function currentOrNew() {
  try {
    return readSnapshot(file, '工作区');
  } catch (err) {
    if (err.code !== 'ENOENT') throw err;
  }
  const empty = { version: 1, rev: 0, activeId: '', books: [] };
  atomicWrite(file, encode(empty));
  return empty;
}

export function readWorkspace() {
  try {
    return readSnapshot(file, '工作区');
  } catch (err) {
    if (err.code !== 'ENOENT') throw err;
    return locked(currentOrNew);
  }
}

// 每次提交都会替换整个文件。轮询只比较文件身份、时间和长度，变更后才解析一次 JSON。
let versionCache;
export function readVersion() {
  const info = statSync(file, { bigint: true, throwIfNoEntry: false });
  if (!info) return readWorkspace().rev;
  const key = [info.ino, info.mtimeNs, info.ctimeNs, info.size].join('/');
  if (versionCache?.key !== key) versionCache = { key, rev: readWorkspace().rev };
  return versionCache.rev;
}

function historyFile(id) {
  if (typeof id !== 'string' || !historyPattern.test(id))
    throw new UserError('历史版本编号无效。');
  return join(archives, id + '.json');
}

export function history() {
  let names;
  try {
    names = readdirSync(archives);
  } catch (err) {
    if (err.code === 'ENOENT') return [];
    throw err;
  }
  const items = [];
  for (const name of names) {
    if (!name.endsWith('.json')) continue;
    const id = name.slice(0, -5);
    const match = historyPattern.exec(id);
    if (match) items.push({ id, rev: Number(match[1]), time: new Date(Number(match[2])).toISOString() });
  }
  return items.sort((a, b) => b.rev - a.rev || b.time.localeCompare(a.time));
}

export function readHistory(id) {
  try {
    return readSnapshot(historyFile(id), '历史快照');
  } catch (err) {
    if (err.code === 'ENOENT') throw new UserError('找不到这份快照，请刷新历史列表。', 404);
    throw err;
  }
}

export function requireRev(rev) {
  if (!Number.isSafeInteger(rev) || rev < 0) throw new UserError('请提供当前工作区的非负整数版本号 rev。');
  return rev;
}

// 读取、检查版本、整批变更、保存同处一个临界区。只有基于最新数据的局部 CLI 命令可省略 rev。
export function changeWorkspace(expectedRev, edit, { dryRun = false } = {}) {
  return locked(() => {
    const current = currentOrNew();
    const rev = current.rev;
    if (expectedRev !== undefined && requireRev(expectedRev) !== rev)
      throw new UserError('工作区已更新到版本 ' + rev + '。请保留本次修改，重新读取后再合并保存。', 409);
    const before = encode(current);
    const next = edit(current) ?? current;
    next.rev = dryRun ? rev : rev + 1;
    const after = encode(validated(next));
    if (dryRun) return next;
    mkdirSync(archives, { recursive: true });
    const backup = historyFile('r' + rev + '-' + Date.now() + '-' + randomUUID());
    atomicWrite(backup, before);
    try {
      atomicWrite(file, after);
    } catch (err) {
      try { unlinkSync(backup); } catch {}
      throw err;
    }
    // 主文件已经提交。清理旧快照失败也不能提示保存失败，避免客户端重复提交。
    try {
      for (const old of history().slice(historyLimit)) unlinkSync(historyFile(old.id));
    } catch (err) {
      console.warn('旧快照清理失败，当前版本已保存。', err.code);
    }
    return next;
  });
}

export function putWorkspace(workspace) {
  return changeWorkspace(requireRev(workspace?.rev), () => workspace);
}

export function restore(id, rev, options) {
  return changeWorkspace(requireRev(rev), () => readHistory(id), options);
}
