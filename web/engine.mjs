export { fingerprint, materialize, adopt, validate } from './engine-schema.mjs';
export { brief } from './engine-brief.mjs';
import { timeline, replay, knowledgeKey, relationKey, stateText } from './engine-order.mjs';

// 双向遍历求强连通分量。显式栈可处理长篇中数千个互相衔接的事件。
function cyclicGroups(edges) {
  const reverse = new Map([...edges.keys()].map(id => [id, []]));
  for (const [id, needs] of edges) {
    for (const need of needs) reverse.get(need).push(id);
  }
  const visited = new Set(), finished = [];
  for (const root of edges.keys()) {
    if (visited.has(root)) continue;
    const stack = [{ id: root, i: 0 }];
    visited.add(root);
    while (stack.length) {
      const top = stack.at(-1);
      const links = edges.get(top.id);
      if (top.i === links.length) {
        finished.push(top.id);
        stack.pop();
        continue;
      }
      const id = links[top.i++];
      if (!visited.has(id)) {
        visited.add(id);
        stack.push({ id, i: 0 });
      }
    }
  }
  visited.clear();
  const groups = [];
  while (finished.length) {
    const root = finished.pop();
    if (visited.has(root)) continue;
    const stack = [root], group = [];
    visited.add(root);
    while (stack.length) {
      const id = stack.pop();
      group.push(id);
      for (const parent of reverse.get(id)) {
        if (visited.has(parent)) continue;
        visited.add(parent);
        stack.push(parent);
      }
    }
    if (group.length > 1 || edges.get(root).includes(root)) groups.push(group);
  }
  return groups;
}

function checkCauses(scope, report) {
  const { read, all, storyIndex } = scope;
  const edges = new Map(read.map(event =>
    [event.id, (event.needs ?? []).filter(id => storyIndex.has(id))]));
  const cycles = new Map();
  for (const group of cyclicGroups(edges)) {
    for (const id of group) cycles.set(id, group);
    const titles = group.slice(0, 4).map(id => '《' + all.get(id).title + '》').join('、');
    const label = group.length > 4 ? titles + ' 等 ' + group.length + ' 场' : titles;
    report('error', 'cause-cycle', label + '存在循环依赖，请检查前置事件。', group[0], group.slice(1));
  }
  for (const event of read) {
    for (const id of event.needs ?? []) {
      const cause = all.get(id);
      if (!storyIndex.has(id)) {
        const outside = cause?.chapterId && ['written', 'plan'].includes(cause.status);
        const reason = outside ? '尚未纳入当前范围' : '尚未排入有效情节';
        report(outside ? 'warn' : 'error', 'cause-missing',
          '《' + event.title + '》的前置事件' + reason + '。', event.id, cause ? [id] : []);
      } else if (cycles.has(id) && cycles.get(id) === cycles.get(event.id)) {
        continue; // 环内的倒置已由整组冲突说明。
      } else if (storyIndex.get(id) > storyIndex.get(event.id)) {
        const fallback = cause.day == null || event.day == null ? '（缺少故事日，按章序补位）' : '';
        report('error', 'cause-reversed', '《' + event.title + '》发生在前因《' + cause.title +
          '》之前' + fallback + '。', event.id, [id]);
      } else if (event.status === 'written' && cause.status === 'plan') {
        report('warn', 'cause-planned', '已写事件《' + event.title + '》的前因《' +
          cause.title + '》仍在计划中。', event.id, [id]);
      }
    }
  }
}

function checkStates(book, scope, report) {
  const forbidden = new Map((book.facts ?? []).map(fact => [fact.id, new Set(fact.forbid)]));
  const written = new Map();
  const subject = change => scope.people.get(change.who) + '对「' + scope.facts.get(change.fact) + '」';
  return replay(scope, ({ event, uses, gives, changes, knowledge }) => {
    const checked = new Set(), blocked = new Set(), updated = new Set();
    const confirmed = new Set(gives.filter(row => row.state === 'knows').map(knowledgeKey));
    const reject = change => {
      const key = knowledgeKey(change);
      if (!forbidden.get(change.fact)?.has(change.who) || blocked.has(key)) return;
      blocked.add(key);
      report('error', 'knowledge-forbidden', scope.people.get(change.who) + '不得获知「' +
        scope.facts.get(change.fact) + '」，请检查《' + event.title + '》的知情边界。', event.id);
    };
    for (const use of uses) {
      const key = knowledgeKey(use);
      if (checked.has(key)) continue;
      checked.add(key);
      reject(use);
      const before = knowledge.get(key);
      if (before?.state !== 'knows') {
        const detail = before ? '的认知为「' + stateText[before.state] + '」' : '尚无确知记录';
        report('error', 'knowledge-missing', '入场时，' + subject(use) + detail + '，不能当作已知信息使用。' +
          (confirmed.has(key) ? '本场新获知的信息只能从下一场起使用。' : ''),
          event.id, before ? [before.eventId] : []);
      } else if (event.status === 'written' && written.get(key) !== 'knows') {
        report('warn', 'knowledge-planned', subject(use) + '的确知依据仍在计划中。', event.id, [before.eventId]);
      }
    }
    for (const change of gives) {
      if (change.state === 'knows') reject(change);
      const key = knowledgeKey(change);
      if (event.status === 'written') written.set(key, change.state);
      if (change.state === 'heard' && forbidden.get(change.fact)?.has(change.who) &&
          !blocked.has(key) && !confirmed.has(key)) {
        blocked.add(key);
        report('warn', 'knowledge-exposure', scope.people.get(change.who) + '听闻了不得获知的「' +
          scope.facts.get(change.fact) + '」，请核对消息透露的程度。', event.id);
      }
      if (updated.has(key)) {
        report('warn', 'knowledge-multiple', subject(change) +
          '在同一场有多条变化，以最后一条为准。', event.id);
      }
      updated.add(key);
    }
    const axes = new Set();
    for (const change of changes) {
      const key = relationKey(change);
      if (axes.has(key)) {
        report('warn', 'relation-multiple', scope.people.get(change.from) + '对' +
          scope.people.get(change.to) + '的「' + change.axis + '」在同一场多次变化，以最后一条为准。', event.id);
      }
      axes.add(key);
    }
  });
}

const milestones = thread => [thread.plant, ...(thread.steps ?? []), thread.payoff].filter(Boolean);

function checkThread(thread, scope, report) {
  const { read, readIndex, all, chapter } = scope;
  const path = milestones(thread);
  const active = path.filter(id => readIndex.has(id));
  if (!active.length) return { id: thread.id, state: 'waiting' };
  const title = '伏笔「' + thread.title + '」';
  for (let i = 1; i < path.length; i++) {
    const prior = path[i - 1], current = path[i];
    if (!readIndex.has(current)) continue;
    if (!readIndex.has(prior)) {
      report('warn', 'thread-gap', title + '在《' + all.get(current).title +
        '》之前缺少已登记的上一环。', current, all.has(prior) ? [prior] : []);
    } else if (readIndex.get(prior) >= readIndex.get(current)) {
      report('error', 'thread-order', title + '的埋设、推进、回收顺序与阅读顺序不符。', current, [prior]);
    }
  }
  const paid = readIndex.has(thread.payoff);
  const due = chapter.get(thread.due);
  const last = paid ? all.get(thread.payoff) : read.at(-1);
  const progress = chapter.get(last.chapterId);
  let state = paid ? 'paid' : 'open';
  // 未排事件和空白章节不推进进度。截止章仍可补写，只作提示。
  if (progress > due) {
    if (!paid) state = 'late';
    const detail = paid ? '在第 ' + progress + ' 章才回收' : '尚未回收';
    report('warn', 'thread-late', title + detail + '，已过第 ' + due + ' 章的期限。',
      active.at(-1), active.slice(0, -1));
  } else if (progress === due && !paid) {
    report('info', 'thread-due', title + '计划在第 ' + due + ' 章内回收。', active.at(-1), active.slice(0, -1));
  }
  return { id: thread.id, state };
}

export function analyze(book, options = {}) {
  const scope = timeline(book, options);
  const issues = [];
  function report(level, code, message, eventId, related = []) {
    issues.push({ level, code, message, eventId, related: [...new Set(related)].filter(id => id !== eventId) });
  }
  checkCauses(scope, report);
  const states = checkStates(book, scope, report);
  const threads = (book.threads ?? []).map(thread => checkThread(thread, scope, report));
  const events = options.order === 'story' ? scope.story : scope.read;
  const rank = { error: 0, warn: 1, info: 2 };
  const index = options.order === 'story' ? scope.storyIndex : scope.readIndex;
  issues.sort((a, b) => rank[a.level] - rank[b.level] || index.get(a.eventId) - index.get(b.eventId));
  return { events, ...states, issues, threads };
}

export function impact(book, eventId) {
  const scope = timeline(book);
  if (!scope.all.has(eventId)) return [];
  const links = new Map();
  function link(from, to, reason) {
    if (!from || from === to || !scope.all.has(to)) return;
    if (!links.has(from)) links.set(from, new Map());
    const targets = links.get(from);
    if (!targets.has(to)) targets.set(to, new Set());
    targets.get(to).add(reason);
  }
  // 明确的引用即使在未排期时也能追踪，自动推断的状态只沿有效时间轴传播。
  for (const event of scope.all.values()) {
    for (const id of event.needs ?? []) link(id, event.id, '前置依赖');
  }
  for (const thread of book.threads ?? []) {
    const path = milestones(thread);
    for (let i = 1; i < path.length; i++) link(path[i - 1], path[i], '伏笔「' + thread.title + '」');
  }
  replay(scope, ({ event, reader, uses, gives, changes, knowledge, relationsFor }) => {
    const connect = (change, reason) => {
      const prev = knowledge.get(knowledgeKey(change));
      if (prev) link(prev.eventId, event.id, scope.people.get(change.who) + reason +
        '「' + scope.facts.get(change.fact) + '」');
    };
    for (const use of uses) connect(use, '使用');
    for (const change of gives) connect(change, '更新认知');
    if (reader) return;
    const people = new Set(event.cast);
    for (const row of [...uses, ...gives]) people.add(row.who);
    const axes = new Set(changes.map(relationKey));
    for (const previous of relationsFor(people, changes)) {
      const action = axes.has(relationKey(previous)) ? '关系变化' : '同场关系';
      link(previous.eventId, event.id, action + '「' + previous.axis + '」' +
        scope.people.get(previous.from) + ' → ' + scope.people.get(previous.to));
    }
  });

  // 广度优先保留最短影响距离，环路不重复计入起点。
  const queue = [{ id: eventId, depth: 0 }];
  const seen = new Set([eventId]);
  for (let i = 0; i < queue.length; i++) {
    const current = queue[i];
    for (const [id, reasons] of links.get(current.id) ?? []) {
      if (seen.has(id)) continue;
      seen.add(id);
      const via = current.depth ? '经《' + scope.all.get(current.id).title + '》的' : '';
      queue.push({ id, depth: current.depth + 1, reason: via + [...reasons].join('、') });
    }
  }
  return queue.slice(1);
}
