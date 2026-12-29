import { timeline, replay, knowledgeKey, stateText } from './engine-order.mjs';

// 用户原文当作纯文本嵌入 Markdown，避免备注变成标题、图片或 HTML。
const text = value => String(value ?? '').trim().replace(/\r\n?|\n/g, ' ')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/[\\\x60*_[\]|~]/g, '\\$&');
const status = event => event.status === 'written' ? '已写' : '计划';
const via = change => change.via ? '（' + text(change.via).replace(/。$/, '') + '）' : '';

function collectThreads(book, scope, scenes) {
  const due = [];
  for (const thread of book.threads ?? []) {
    const steps = [
      [thread.plant, '埋设'],
      ...(thread.steps ?? []).map(id => [id, '推进']),
      [thread.payoff, '回收']
    ];
    let previous;
    for (const [id, action] of steps) {
      if (!scope.readIndex.has(id)) continue;
      if (scenes.has(id)) {
        const prior = previous && scope.readIndex.get(previous) < scope.readIndex.get(id)
          ? previous : undefined;
        scenes.get(id).threads.push({ action, title: thread.title, prior });
      }
      previous = id;
    }
    if (scope.chapter.get(thread.due) === scope.end && previous && !scope.readIndex.has(thread.payoff)) {
      due.push('「' + text(thread.title) + '」');
    }
  }
  return due;
}

export function brief(book, chapterId, { planned = false, summary = false } = {}) {
  const chapter = book.chapters?.find(item => item.id === chapterId);
  if (!chapter) throw new Error('请选择有效的交接章节。');
  // 在排序和状态推演之前就移除不可交接的来源。后续查找只使用截取后的记录。
  const scope = timeline(book, { through: chapterId }, event =>
    event.chapterId === chapterId || event.status === 'written' || planned === true);
  const included = new Map(scope.read.map(event => [event.id, event]));
  const scenes = new Map();
  const forbidden = new Map((book.facts ?? []).map(fact => [fact.id, new Set(fact.forbid)]));
  const name = id => text(scope.people.get(id));
  const fact = id => '「' + text(scope.facts.get(id)) + '」';
  const relation = row => name(row.from) + ' → ' + name(row.to) + ' · ' + text(row.axis) + '　' + text(row.value);
  function source(id) {
    const event = included.get(id);
    return '〔' + status(event) + ' · 第 ' + scope.chapter.get(event.chapterId) + ' 章〕《' + text(event.title) + '》';
  }

  for (const event of scope.read) {
    if (event.chapterId !== chapterId) continue;
    const records = [...(event.uses ?? []), ...(event.gives ?? [])];
    const people = new Set([...(event.cast ?? []), ...records.map(item => item.who)]);
    people.delete('reader');
    scenes.set(event.id, {
      event, people, facts: new Set(records.map(item => item.fact)),
      explicit: new Set(records.map(knowledgeKey)),
      before: [], alerts: [], threads: []
    });
  }
  const due = collectThreads(book, scope, scenes);

  replay(scope, ({ event, reader, uses, changes, knowledge, relationsFor }) => {
    const scene = scenes.get(event.id);
    if (!scene) return;
    // 仅取本场触及的信息。未登记的人物不自动继承同场人的认知。
    for (const id of scene.facts) {
      for (const who of reader ? ['reader'] : scene.people) {
        const key = knowledgeKey({ who, fact: id });
        const previous = knowledge.get(key);
        const blocked = forbidden.get(id)?.has(who);
        if (!previous && !reader && !blocked && !scene.explicit.has(key)) continue;
        const actor = reader ? '读者' : '角色 · ' + name(who);
        const detail = previous
          ? stateText[previous.state] + via(previous) + '，见' + source(previous.eventId)
          : '无确知记录';
        scene.before.push(actor + '　' + fact(id) + ' ' + detail + (blocked ? '，此人不得获知' : ''));
      }
    }
    for (const use of uses) {
      if (knowledge.get(knowledgeKey(use))?.state !== 'knows') {
        scene.alerts.push(name(use.who) + '尚不能把' + fact(use.fact) + '当作已知信息。');
      }
    }
    if (!reader) {
      for (const previous of relationsFor(scene.people, changes)) {
        scene.before.push('关系　' + relation(previous) + '（见' + source(previous.eventId) + '）');
      }
    }
  });

  const lines = [
    '# 第 ' + scope.end + ' 章 · ' + text(chapter.title),
    '',
    '《' + text(book.title) + '》' + (chapter.period ? '　' + text(chapter.period) : ''),
    '',
    planned === true ? '前情包含此前计划，带「计划」标记的内容尚未写定。' : '前情仅取此前已写事件。',
    '角色按故事时间知情，读者按阅读顺序知情。'
  ];
  if (summary && chapter.summary?.trim()) {
    lines.push('', '## 本章章纲（作者备注，需与事件核对）', '',
      ...chapter.summary.split(/\r?\n/).map(part => '> ' + text(part)));
  }
  if (due.length) lines.push('', '**本章待回收**　' + due.join('、'));
  if (!scenes.size) lines.push('', '本章尚无已写或已定事件。');
  const item = (label, detail) => { if (detail) lines.push('- ' + label + '　' + detail); };
  let number = 0;
  for (const { event, before, alerts, threads } of scenes.values()) {
    lines.push('', '## ' + (++number) + ' · ' + text(event.title) + '〔' + status(event) + '〕', '');
    item('场景', [event.day == null ? '' : '故事日 ' + event.day, event.at, text(event.place)].filter(Boolean).join(' · '));
    item('出场', (event.cast ?? []).map(name).join('、'));
    item('剧情线', (event.laneIds ?? []).map(id => text(scope.lanes.get(id))).join('、'));
    for (const id of event.needs ?? []) {
      const prior = included.get(id);
      if (!prior) {
        alerts.push('有前置事件未纳入本次交接，需另行核对。');
      } else if (scope.storyIndex.get(id) >= scope.storyIndex.get(event.id)) {
        alerts.push('有前置事件在故事时间上未先于本场发生。');
      } else {
        const result = text(prior.effect || prior.note);
        item('前因', source(id) + (result ? '　' + result : ''));
      }
    }
    for (const thread of threads) {
      item('伏笔' + thread.action, '「' + text(thread.title) + '」' + (thread.prior ? '，承接' + source(thread.prior) : ''));
    }
    if (before.length || alerts.length) {
      lines.push('', '### 入场状态', '');
      for (const row of before) lines.push('- ' + row);
      for (const alert of new Set(alerts)) item('**待核**', alert);
    }
    const content = lines.length;
    lines.push('', event.status === 'written' ? '### 本场已写经过' : '### 本场计划', '');
    item('动机', text(event.why));
    item('经过', text(event.note));
    for (const use of event.uses ?? []) item('使用信息', name(use.who) + ' · ' + fact(use.fact));
    for (const change of event.gives ?? []) {
      const actor = change.who === 'reader' ? '读者变化' : '角色变化 · ' + name(change.who);
      item(actor, fact(change.fact) + ' ' + stateText[change.state] + via(change));
    }
    for (const row of event.relations ?? []) item('关系变化', relation(row));
    item('后果', text(event.effect));
    item('来源', text(event.source));
    if (lines.length === content + 3) lines.length = content;
  }
  return lines.join('\n').trimEnd() + '\n';
}
