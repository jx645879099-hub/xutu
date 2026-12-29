import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';
import * as engine from './web/engine.mjs';
import { root, readWorkspace, history, readHistory, restore, changeWorkspace,
  requireRev, parseJSON, publicError, UserError } from './lib/storage.mjs';
import { bookById, record, listBook, branchView, editBook, editRecord, batch, adoptBranch } from './lib/records.mjs';
import { outline } from './lib/markdown.mjs';

const help = [
  '叙图 · 本地小说规划器',
  '用法  node cli.mjs <命令> [参数] [选项]',
  '',
  '  list [书ID [类别]]                 书目、版本号和记录索引',
  '  read [书ID [类别 [记录ID]]]        读取原始 JSON，无参数读取整个工作区',
  '  create books                       新建书并切换到新书',
  '  create 书ID 类别                   添加记录',
  '  update 书ID [类别 记录ID]          修改书名、备注或记录的指定字段',
  '  replace 书ID [类别 记录ID]         整体替换，替换整本书须带 --rev',
  '  delete 书ID [类别 记录ID]          删除书或记录',
  '  activate 书ID                      切换当前书',
  '  batch 书ID                         在同一次保存中执行一个 JSON 操作数组',
  '  branch list|create 书ID            列出或建立试排分支',
  '  branch preview|update|adopt|delete 书ID 分支ID',
  '  analyze 书ID                       事件、认知、关系、伏笔与问题',
  '  check [书ID]                       返回剧情问题，不指定书则检查全部',
  '  impact 书ID 事件ID                 查看受影响的后续事件',
  '  brief 书ID 章ID [--planned] [--summary]  导出单章交接 Markdown',
  '  export 书ID                        导出全书规划 Markdown，含未来剧情',
  '  history [快照ID]                   查看历史列表或快照内容',
  '  restore 快照ID --rev 当前版本号    恢复整个工作区并保留恢复前版本',
  '',
  '类别  chapters、lanes、characters、facts、events、threads、branches',
  '书ID 可用 @ 表示当前书。写入内容来自 --file 路径、--json 文本或 UTF-8 标准输入。',
  '写入可加 --rev 数字、--dry-run，读取可加 --out 路径。相对路径基于叙图目录。',
  '分析和检查可用 --mode plan|written、--through 章ID、--order read|story。',
  '选定书的读取、分析和导出可用 --branch 分支ID。更多示例见 docs/命令行.md。',
].join('\n');

function parse() {
  const string = { type: 'string' };
  const boolean = { type: 'boolean' };
  let parsed;
  try {
    parsed = parseArgs({
      allowPositionals: true,
      options: {
        file: string, json: string, out: string, rev: string, 'dry-run': boolean,
        mode: string, through: string, order: string, branch: string, planned: boolean, summary: boolean,
        help: { type: 'boolean', short: 'h' },
      },
    });
  } catch {
    throw new UserError('选项无法识别或缺少参数，请用 node cli.mjs --help 查看用法。');
  }
  let [cmd, ...args] = parsed.positionals;
  const flags = parsed.values;
  if (!cmd || flags.help || cmd === 'help') return { cmd: 'help' };
  if (args.some(arg => !arg.trim())) throw new UserError('命令参数不能为空，请检查书、类别和记录 ID。');
  if (cmd === 'branch') {
    const [action, bookId, id] = args;
    if (!['list', 'create', 'preview', 'adopt', 'update', 'delete'].includes(action))
      throw new UserError('分支命令应为 list、create、preview、adopt、update 或 delete。');
    if (!bookId || args.length !== (['list', 'create'].includes(action) ? 2 : 3))
      throw new UserError('请检查分支命令中的书 ID 和分支 ID。');
    if (flags.branch !== undefined) throw new UserError('分支命令直接使用分支 ID，请移除 --branch。');
    cmd = action;
    if (action === 'preview') {
      cmd = 'read';
      flags.branch = id;
      args = [bookId];
    } else if (action === 'adopt') {
      args = [bookId, id];
    } else {
      args = [bookId, 'branches'];
      if (id !== undefined) args.push(id);
    }
  }
  return { cmd, args, flags };
}

function allow(flags, keys) {
  for (const [key, value] of Object.entries(flags)) {
    if (!keys.includes(key)) throw new UserError('本命令不接受 --' + key + '，请检查命令和参数。');
    if (value === '') throw new UserError('--' + key + ' 需要非空参数。');
  }
}

function input(flags) {
  if (flags.json !== undefined && flags.file !== undefined)
    throw new UserError('--file 和 --json 只能选一项。');
  if (flags.json !== undefined) return parseJSON(flags.json);
  const stdin = !flags.file || flags.file === '-';
  if (stdin && process.stdin.isTTY) throw new UserError('请用 --file 或 --json 提供数据，或通过管道输入 JSON。');
  try {
    return parseJSON(readFileSync(stdin ? 0 : resolve(root, flags.file)), stdin ? '标准输入' : '输入文件');
  } catch (err) {
    if (err.code === 'ENOENT') throw new UserError('找不到输入文件 ' + resolve(root, flags.file) + '。');
    throw err;
  }
}

function writeCommand(cmd, args, flags) {
  const [bookId, type, id] = args;
  const withData = ['create', 'update', 'replace', 'batch'].includes(cmd);
  allow(flags, ['rev', 'dry-run', ...(withData ? ['json', 'file'] : [])]);
  if (flags.rev !== undefined && !/^\d+$/.test(flags.rev)) throw new UserError('--rev 应为非负整数。');
  const rev = flags.rev === undefined ? undefined : requireRev(Number(flags.rev));
  const dryRun = flags['dry-run'] ?? false;
  const isBook = args.length === 1 && ['create', 'update', 'replace', 'delete', 'activate'].includes(cmd);
  const isRecord = cmd === 'create' ? args.length === 2 :
    ['update', 'replace', 'delete'].includes(cmd) && args.length === 3;
  if (isBook && cmd === 'create' && bookId !== 'books') throw new UserError('新建书请用 create books，添加记录请指定书 ID 和类别。');
  if (cmd === 'restore' && args.length === 1) {
    const ws = restore(bookId, rev, { dryRun });
    return { rev: ws.rev, activeId: ws.activeId, dryRun, restored: bookId };
  }
  if (!isBook && !isRecord && !(cmd === 'batch' && args.length === 1) && !(cmd === 'adopt' && args.length === 2))
    throw new UserError('写入参数不完整或多余，请用 node cli.mjs --help 查看用法。');
  if (isBook && cmd === 'replace') requireRev(rev);
  const data = withData ? input(flags) : undefined;
  let results;
  const ws = changeWorkspace(rev, current => {
    if (isBook) results = [editBook(current, cmd, bookId, data)];
    else if (cmd === 'adopt') results = [adoptBranch(current, bookId, type)];
    else {
      const book = bookById(current, bookId);
      results = cmd === 'batch' ? batch(book, data) : [editRecord(book, { op: cmd, type, id, data })];
    }
  }, { dryRun });
  return { rev: ws.rev, activeId: ws.activeId, dryRun, results };
}

function analysisOptions(flags) {
  const mode = flags.mode ?? 'plan';
  const order = flags.order ?? 'read';
  if (!['written', 'plan'].includes(mode)) throw new UserError('--mode 应为 written 或 plan。');
  if (!['story', 'read'].includes(order)) throw new UserError('--order 应为 story 或 read。');
  return { mode, order, through: flags.through ?? '' };
}

function readCommand(cmd, args, flags) {
  const bounds = { list: [0, 2], read: [0, 3], history: [0, 1], analyze: [1, 1],
    check: [0, 1], impact: [2, 2], brief: [2, 2], export: [1, 1] };
  if (!Object.hasOwn(bounds, cmd)) throw new UserError('未知命令 ' + cmd + '。请用 node cli.mjs --help 查看用法。');
  const [min, max] = bounds[cmd];
  if (args.length < min || args.length > max) throw new UserError('请检查 ' + cmd + ' 命令的参数个数。');
  const [id, key, recordId] = args;
  const keys = ['out'];
  if (id && cmd !== 'history') keys.push('branch');
  if (cmd === 'brief') keys.push('planned', 'summary');
  if (cmd === 'check' || cmd === 'analyze') keys.push('mode', 'order', ...(id ? ['through'] : []));
  allow(flags, keys);
  if (cmd === 'history') return id ? readHistory(id) : history();
  const ws = readWorkspace();
  const { rev, activeId } = ws;
  const main = id ? bookById(ws, id) : null;
  const book = branchView(main, flags.branch);
  if (cmd === 'list') {
    if (!book) return { rev, activeId, books: ws.books.map(b => listBook(b)) };
    if (!key) return { rev, activeId, ...listBook(book) };
    return { rev, bookId: book.id, type: key, records: listBook(book, key) };
  }
  if (cmd === 'read') return !book ? ws : !key ? book : record(book, key, recordId);
  if (cmd === 'analyze' || cmd === 'check') {
    const options = analysisOptions(flags);
    if (options.through) record(book, 'chapters', options.through);
    if (cmd === 'analyze') return engine.analyze(book, options);
    const books = (book ? [book] : ws.books).map(b => ({
      id: b.id, title: b.title, issues: engine.analyze(b, options).issues,
    }));
    return { rev, books };
  }
  if (cmd === 'impact') {
    record(book, 'events', key);
    return engine.impact(book, key);
  }
  const branch = flags.branch ? record(main, 'branches', flags.branch) : null;
  const stale = branch && branch.base !== engine.fingerprint(main);
  if (cmd === 'brief') {
    record(book, 'chapters', key);
    const content = engine.brief(book, key, { planned: flags.planned ?? false, summary: flags.summary ?? false });
    if (!branch) return content;
    return '> 试排分支 ' + branch.id + ' 尚未采用' + (stale ? '，主线已有更新' : '') + '。\n\n' + content;
  }
  return outline(book, branch && { ...branch, stale });
}

function output(value, path) {
  const content = (typeof value === 'string' ? value.trimEnd() : JSON.stringify(value, null, 2)) + '\n';
  if (!path) return process.stdout.write(content);
  const target = resolve(root, path);
  try {
    writeFileSync(target, content, { flag: 'wx', encoding: 'utf8' });
  } catch (err) {
    if (err.code === 'EEXIST') throw new UserError('输出文件已存在，请改用新文件名。');
    if (err.code === 'ENOENT') throw new UserError('找不到输出目录，请检查路径 ' + target + '。');
    throw err;
  }
  process.stdout.write(JSON.stringify({ out: target, bytes: Buffer.byteLength(content) }) + '\n');
}

try {
  const { cmd, args, flags } = parse();
  if (cmd === 'help') output(help);
  else if (['create', 'update', 'replace', 'delete', 'activate', 'adopt', 'batch', 'restore'].includes(cmd))
    output(writeCommand(cmd, args, flags));
  else output(readCommand(cmd, args, flags), flags.out);
} catch (err) {
  const error = publicError(err);
  process.stderr.write(JSON.stringify({ error: error.message, status: error.status }) + '\n');
  process.exitCode = error.status === 409 ? 2 : 1;
}
