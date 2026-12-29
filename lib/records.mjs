import { randomUUID } from 'node:crypto';
import { adopt, fingerprint, materialize } from '../web/engine.mjs';
import { UserError } from './storage.mjs';

const defaults = {
  chapters: { title: '', period: '', summary: '' },
  lanes: { name: '', color: '#547c75' },
  characters: { name: '', goal: '', note: '' },
  facts: { name: '', note: '', forbid: [] },
  events: { title: '', chapterId: '', order: 0, day: null, at: '', place: '', status: 'idea',
    note: '', why: '', effect: '', source: '', laneIds: [], cast: [], needs: [], uses: [], gives: [], relations: [] },
  threads: { title: '', plant: '', steps: [], payoff: '', due: '', note: '' },
  branches: { title: '', note: '', base: '', changes: [] },
};
export const types = Object.keys(defaults);
const prefix = { books: 'book', chapters: 'ch', lanes: 'lane', characters: 'person',
  facts: 'fact', events: 'evt', threads: 'thread', branches: 'branch' };

function fields(value, keys, label) {
  if (!value || typeof value !== 'object' || Array.isArray(value))
    throw new UserError(label + ' 应为 JSON 对象。');
  const unknown = Object.keys(value).filter(key => !keys.includes(key));
  if (unknown.length) throw new UserError(label + ' 包含未知字段 ' + unknown.join('、') + '。');
}

function collection(book, type) {
  if (!types.includes(type)) throw new UserError('记录类别应为 ' + types.join('、') + ' 之一。');
  return book[type] ?? [];
}

function findIndex(items, id, type) {
  const index = items.findIndex(item => item.id === id);
  if (index < 0) throw new UserError('找不到 ' + type + ' 中的记录 ' + (id ?? '（缺少 ID）') + '。', 404);
  return index;
}

export function bookById(workspace, id) {
  const key = id === '@' ? workspace.activeId : id;
  if (!key) throw new UserError('请指定书的 ID，或先创建一本书。');
  return workspace.books[findIndex(workspace.books, key, 'books')];
}

export function record(book, type, id) {
  const items = collection(book, type);
  return id === undefined ? items : items[findIndex(items, id, type)];
}

export function listBook(book, type) {
  if (!type) {
    const counts = Object.fromEntries(types.map(key => [key, collection(book, key).length]));
    return { id: book.id, title: book.title, counts };
  }
  const stamp = type === 'branches' ? fingerprint(book) : null;
  return collection(book, type).map((item, index) => {
    const row = { id: item.id, ...(item.name ? { name: item.name } : { title: item.title }) };
    if (type === 'chapters') row.number = index + 1;
    if (type === 'events') Object.assign(row, { chapterId: item.chapterId ?? '', status: item.status, order: item.order ?? 0 });
    if (type === 'branches') Object.assign(row, { stale: stamp !== item.base, changes: item.changes?.length ?? 0 });
    return row;
  });
}

export function branchView(book, id) {
  if (!id) return book;
  try {
    return materialize(book, id);
  } catch (err) {
    throw new UserError(err.message, 422);
  }
}

function makeId(type) {
  return prefix[type] + '_' + randomUUID().slice(0, 12);
}

function makeRecord(type, data, book, previous, imported = false) {
  fields(data, ['id', ...Object.keys(defaults[type])], type);
  const row = { id: makeId(type), ...structuredClone(defaults[type]), ...previous, ...data };
  if (type !== 'branches') return row;

  const stamp = fingerprint(book);
  if (!imported && data.base !== undefined && data.base !== (previous?.base ?? stamp))
    throw new UserError('分支的 base 由程序维护，请核对主线后创建新分支。');
  row.base = previous?.base ?? data.base ?? stamp;
  if (data.changes === undefined) return row;
  if (!Array.isArray(data.changes)) throw new UserError('分支 changes 必须是数组。');
  if (!imported && row.base !== stamp)
    throw new UserError('分支已过期，请先核对当前主线，再创建新分支。');
  // 命令行允许只写分支与主线的差异，存储时展开为独立的完整事件。
  row.changes = data.changes.map(change => {
    const prior = previous?.changes?.find(e => e.id === change?.id) ??
      book.events?.find(e => e.id === change?.id);
    return makeRecord('events', change, book, imported && data.base ? undefined : prior);
  });
  return row;
}

function makeBook(data, id) {
  fields(data, ['id', 'title', 'note', 'outline', ...types], '书');
  if (id && data.id !== undefined && data.id !== id) throw new UserError('不能更改书的 ID。');
  const book = {
    id: id ?? (data.id === undefined ? makeId('books') : data.id),
    title: data.title, note: data.note === undefined ? '' : data.note,
    ...(data.outline !== undefined ? { outline: data.outline } : {}),
  };
  // 分支在所有主线记录就绪后计算指纹。
  for (const type of types) {
    if (data[type] !== undefined && !Array.isArray(data[type])) throw new UserError(type + ' 应为数组。');
    book[type] = (data[type] ?? []).map(item => makeRecord(type, item, book, undefined, true));
  }
  return book;
}

export function editBook(ws, op, id, data) {
  if (op === 'create') {
    const book = makeBook(data);
    ws.books.push(book);
    ws.activeId = book.id;
    return { op, type: 'books', id: book.id };
  }
  const book = bookById(ws, id);
  const index = ws.books.indexOf(book);
  switch (op) {
    case 'activate':
      ws.activeId = book.id;
      break;
    case 'delete':
      ws.books.splice(index, 1);
      if (ws.activeId === book.id) ws.activeId = ws.books[0]?.id ?? '';
      break;
    case 'update':
      fields(data, ['id', 'title', 'note', 'outline'], '书目信息');
      if (data.id !== undefined && data.id !== book.id) throw new UserError('不能更改书的 ID。');
      Object.assign(book, data);
      break;
    case 'replace':
      ws.books[index] = makeBook(data, book.id);
      break;
    default:
      throw new UserError('不支持这项书目操作。');
  }
  return { op, type: 'books', id: book.id };
}

export function adoptBranch(ws, id, branchId) {
  const book = bookById(ws, id);
  try {
    ws.books[ws.books.indexOf(book)] = adopt(book, branchId);
  } catch (err) {
    throw new UserError(err.message, 422);
  }
  return { op: 'adopt', type: 'branches', id: branchId };
}

function insertAt(items, index, item) {
  if (!Number.isSafeInteger(index) || index < 0 || index > items.length)
    throw new UserError('index 应为 0 到 ' + items.length + ' 之间的整数。');
  items.splice(index, 0, item);
}

export function editRecord(book, operation) {
  fields(operation, ['op', 'type', 'id', 'data', 'index'], '批量操作');
  const { op, type, id, data, index } = operation;
  const items = collection(book, type);
  if (!['create', 'update', 'replace', 'delete', 'move'].includes(op))
    throw new UserError('op 应为 create、update、replace、delete 或 move。');
  if (index !== undefined && !['move', 'create'].includes(op))
    throw new UserError('仅创建或移动记录时可以指定 index。');
  if (['delete', 'move'].includes(op) && data !== undefined)
    throw new UserError('删除或移动记录时请移除 data 字段。');
  if (data?.id !== undefined && id !== undefined && data.id !== id) throw new UserError('不能更改记录的 ID。');
  let row;
  if (op === 'create') {
    row = makeRecord(type, data, book);
    if (id !== undefined) row.id = id;
    if (type === 'events' && data.order === undefined) {
      row.order = items.reduce((max, event) => (event.chapterId ?? '') === row.chapterId
        ? Math.max(max, event.order ?? 0) : max, 0) + 1;
    }
    insertAt(items, index ?? items.length, row);
    book[type] = items;
  } else {
    const pos = findIndex(items, id, type);
    row = items[pos];
    if (op === 'move' || op === 'delete') {
      items.splice(pos, 1);
      if (op === 'move') insertAt(items, index, row);
    } else {
      // 替换也保留原分支基线，不能用替换操作将过期分支变为可采用。
      const prior = op === 'update' ? row : type === 'branches' ? { id, base: row.base } : { id };
      items[pos] = makeRecord(type, data, book, prior);
    }
  }
  return { op, type, id: row.id };
}

export function batch(book, operations) {
  if (!Array.isArray(operations) || !operations.length) throw new UserError('批处理输入应为非空的 JSON 操作数组。');
  return operations.map((operation, index) => {
    try {
      return editRecord(book, operation);
    } catch (err) {
      if (err instanceof UserError) throw new UserError('第 ' + (index + 1) + ' 条操作失败。' + err.message, err.status);
      throw err;
    }
  });
}
