// 浏览器与本地服务共用的数据边界。这里只检查结构，叙事矛盾由 analyze 报告。
const statuses = new Set(['idea', 'plan', 'written', 'cut']);
const states = new Set(['knows', 'heard', 'suspects', 'misled', 'unaware', 'forgot']);
const isRecord = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const isId = value => typeof value === 'string' && /^[a-zA-Z0-9_-]+$/.test(value) && value !== 'reader';
const filled = value => typeof value === 'string' && value.trim().length > 0;

// 本地版本标记。忽略对象键顺序，保留数组顺序，避免把整部书复制到每个分支。
export function fingerprint(book) {
  const { branches, ...main } = book;
  const source = JSON.stringify(main, (key, value) => {
    // 客户端可能给省略的可选字段补默认值，这并不代表主线有变更。
    if (value === '' || (key === 'order' && value === 0) || (key === 'day' && value === null) ||
        (Array.isArray(value) && !value.length)) return undefined;
    if (!isRecord(value)) return value;
    return Object.fromEntries(Object.keys(value).sort().map(name => [name, value[name]]));
  });
  let a = 0x811c9dc5, b = 0x9e3779b9;
  for (let i = 0; i < source.length; i++) {
    const ch = source.charCodeAt(i);
    a = Math.imul(a ^ ch, 0x01000193);
    b = Math.imul(b ^ ch, 0x5bd1e995);
    b ^= b >>> 13;
  }
  const hex = value => (value >>> 0).toString(16).padStart(8, '0');
  return 'v1-' + hex(a) + hex(b) + '-' + source.length;
}

export function validate(workspace) {
  const errors = [];
  if (!isRecord(workspace)) return ['工作区必须是对象'];
  if (workspace.version !== 1) errors.push('工作区 version 必须为 1');
  if (!Number.isSafeInteger(workspace.rev) || workspace.rev < 0) {
    errors.push('工作区 rev 必须是非负安全整数');
  }

  function array(value, path, required = false) {
    if (Array.isArray(value)) return value;
    if (required || value !== undefined) errors.push(path + ' 必须是数组');
    return [];
  }
  function strings(item, path, fields, required = []) {
    for (const key of fields) {
      if (item[key] !== undefined && typeof item[key] !== 'string') {
        errors.push(path + '.' + key + ' 必须是字符串');
      }
    }
    for (const key of required) {
      if (!filled(item[key])) errors.push(path + '.' + key + ' 需要非空文本');
    }
  }
  function records(value, path, check, required = false) {
    const items = array(value, path, required);
    for (let i = 0; i < items.length; i++) {
      const location = path + '[' + i + ']';
      if (!isRecord(items[i])) errors.push(location + ' 必须是对象');
      else check(items[i], location);
    }
  }
  function index(value, path, required = false) {
    const ids = new Set();
    records(value, path, (item, location) => {
      if (!isId(item.id)) errors.push(location + '.id 无效，限英数、下划线和短横线，reader 为保留名称');
      else if (ids.has(item.id)) errors.push(location + '.id 重复（' + item.id + '）');
      else ids.add(item.id);
    }, required);
    return ids;
  }
  // 对已过期的分支仍核对 ID 语法，允许它指向此后从主线删除的记录。
  function ref(value, path, ids, optional = false, reader = false) {
    if (optional && (value === undefined || value === '')) return;
    if (reader && value === 'reader') return;
    if (!isId(value)) errors.push(path + ' 需要有效的引用 ID');
    else if (ids && !ids.has(value)) errors.push(path + ' 引用不存在（' + value + '）');
  }
  function refs(value, path, ids) {
    const seen = new Set();
    const values = array(value, path);
    for (let i = 0; i < values.length; i++) {
      const location = path + '[' + i + ']';
      ref(values[i], location, ids);
      if (seen.has(values[i])) errors.push(location + ' 引用重复');
      seen.add(values[i]);
    }
  }
  const books = index(workspace.books, 'books', true);
  if (workspace.activeId !== '' || books.size) ref(workspace.activeId, 'activeId', books);
  if (!Array.isArray(workspace.books)) return errors;

  for (const [number, book] of workspace.books.entries()) {
    if (!isRecord(book)) continue;
    const root = 'books[' + number + ']';
    strings(book, root, ['note', 'outline'], ['title']);
    const ids = {};
    const collections = ['chapters', 'lanes', 'characters', 'facts', 'events', 'threads', 'branches'];
    for (const key of collections) ids[key] = index(book[key], root + '.' + key);
    function each(key, check) {
      if (!Array.isArray(book[key])) return;
      for (const [i, item] of book[key].entries()) {
        if (isRecord(item)) check(item, root + '.' + key + '[' + i + ']');
      }
    }
    each('chapters', (chapter, path) => strings(chapter, path, ['period', 'summary'], ['title']));
    each('lanes', (lane, path) => {
      strings(lane, path, [], ['name']);
      if (typeof lane.color !== 'string' || !/^#[0-9a-f]{6}$/i.test(lane.color)) {
        errors.push(path + '.color 应为六位十六进制色值，如 #548274');
      }
    });
    each('characters', (person, path) => strings(person, path, ['goal', 'note'], ['name']));
    each('facts', (fact, path) => {
      strings(fact, path, ['note'], ['name']);
      refs(fact.forbid, path + '.forbid', ids.characters);
    });

    function event(item, path, eventIds, stale = false) {
      strings(item, path, ['place', 'note', 'why', 'effect', 'source'], ['title']);
      if (!statuses.has(item.status)) errors.push(path + '.status 只能是 idea、plan、written 或 cut');
      if (item.order !== undefined && !Number.isFinite(item.order)) errors.push(path + '.order 应为数字');
      if (item.day !== undefined && item.day !== null && !Number.isSafeInteger(item.day)) {
        errors.push(path + '.day 应为整数或 null');
      }
      if (item.at !== undefined && item.at !== '' &&
          (typeof item.at !== 'string' || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(item.at))) {
        errors.push(path + '.at 应为 HH:MM 或空字符串');
      }
      const people = stale ? null : ids.characters;
      ref(item.chapterId, path + '.chapterId', stale ? null : ids.chapters, true);
      refs(item.laneIds, path + '.laneIds', stale ? null : ids.lanes);
      refs(item.cast, path + '.cast', people);
      refs(item.needs, path + '.needs', stale ? null : eventIds);
      for (const key of ['uses', 'gives']) {
        records(item[key], path + '.' + key, (record, sub) => {
          ref(record.who, sub + '.who', people, false, true);
          ref(record.fact, sub + '.fact', stale ? null : ids.facts);
          if (key === 'gives') {
            strings(record, sub, ['via']);
            if (!states.has(record.state)) errors.push(sub + '.state 不是有效的认知状态');
          }
        });
      }
      records(item.relations, path + '.relations', (rel, sub) => {
        ref(rel.from, sub + '.from', people);
        ref(rel.to, sub + '.to', people);
        strings(rel, sub, [], ['axis', 'value']);
      });
    }
    const written = new Set();
    each('events', (item, path) => {
      event(item, path, ids.events);
      if (item.status === 'written') written.add(item.id);
    });
    each('threads', (item, path) => {
      strings(item, path, ['note'], ['title']);
      ref(item.plant, path + '.plant', ids.events, true);
      refs(item.steps, path + '.steps', ids.events);
      ref(item.payoff, path + '.payoff', ids.events, true);
      ref(item.due, path + '.due', ids.chapters, true);
    });
    let stamp;
    each('branches', (branch, path) => {
      strings(branch, path, ['note'], ['title', 'base']);
      const changed = index(branch.changes, path + '.changes');
      if (!Array.isArray(branch.changes)) return;
      if (!stamp) {
        try { stamp = fingerprint(book); }
        catch { errors.push(root + ' 无法序列化为 JSON'); return; }
      }
      const stale = branch.base !== stamp;
      const eventIds = stale ? null : new Set([...ids.events, ...changed]);
      for (const [i, change] of branch.changes.entries()) {
        if (!isRecord(change)) continue;
        const sub = path + '.changes[' + i + ']';
        event(change, sub, eventIds, stale);
        if (change.status === 'written') errors.push(sub + ' 不能在分支中写入已写事实');
        if (!stale && written.has(change.id)) errors.push(sub + ' 不能覆盖已写事实');
      }
    });
  }
  return errors;
}

function selectBranch(book, branchId) {
  const branch = book.branches?.find(item => item.id === branchId);
  if (!branch) throw new Error('找不到所选分支。');
  return branch;
}

function merge(book, branch) {
  if (branch.changes !== undefined && !Array.isArray(branch.changes)) {
    throw new Error('分支 changes 必须是数组。');
  }
  const events = new Map((book.events ?? []).map(event => [event.id, event]));
  const seen = new Set();
  for (const item of branch.changes ?? []) {
    if (!item || !isId(item.id) || seen.has(item.id)) throw new Error('分支事件 ID 无效或重复。');
    if (item.status === 'written' || events.get(item.id)?.status === 'written') {
      throw new Error('分支不能创建、修改或撤下已写事实。');
    }
    seen.add(item.id);
    // Map 替换已存在的键时保留原有顺序。新增事件按分支内顺序附加。
    events.set(item.id, item);
  }
  const view = { ...book, events: [...events.values()] };
  const problems = validate({ version: 1, rev: 0, activeId: book.id, books: [{ ...view, branches: [] }] });
  if (problems.length) throw new Error('分支与主线不兼容。' + problems[0]);
  return structuredClone(view);
}

export function materialize(book, branchId = '') {
  return branchId === '' ? structuredClone(book) : merge(book, selectBranch(book, branchId));
}

export function adopt(book, branchId) {
  const branch = selectBranch(book, branchId);
  if (branch.base !== fingerprint(book)) throw new Error('分支已过期，主线已发生变化。请核对差异后重新试排。');
  const result = merge(book, branch);
  result.branches = result.branches.filter(item => item.id !== branchId);
  return result;
}
