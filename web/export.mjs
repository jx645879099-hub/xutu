import { fingerprint } from './engine.mjs';

const statuses = { idea: '备选', plan: '计划', written: '已写', cut: '撤下' };
const knowledge = { knows: '确知', heard: '听闻', suspects: '怀疑', misled: '误信', unaware: '未知', forgot: '遗忘' };

function text(value) {
  return String(value ?? '').trim().replace(/\s*[\r\n]+\s*/g, '  /  ')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/([\\*_\[\]~|])/g, '\\$1').replace(/\x60/g, '&#96;');
}

function labels(items = []) {
  const map = new Map(items.map(item => [item.id, item.name || item.title]));
  return id => text(map.get(id) ?? id);
}

// 作者用的全书资料。给写作助手的单章交接一律走引擎 brief，不能从本导出裁剪。
export function outline(book, branch) {
  const lines = ['# ' + text(book.title), ''];
  if (branch) {
    lines.push('> 试排分支「' + text(branch.title) + '」' + (branch.stale ? '（主线已有更新）' : ''), '');
  }
  lines.push('> 作者用全书规划，包含未来剧情和未采用的构想。', '');
  if (book.note) lines.push(text(book.note), '');
  if (book.outline) lines.push('## 全书大纲', '', ...book.outline.split(/\r?\n/).map(row => '> ' + text(row)), '');
  const people = labels(book.characters);
  const person = id => id === 'reader' ? '读者' : people(id);
  const fact = labels(book.facts);
  const event = labels(book.events);
  const chapter = labels(book.chapters);
  const lane = labels(book.lanes);
  const many = (ids, name) => (ids ?? []).map(name).join('、');
  const bullet = (label, value) => { if (value) lines.push('- **' + label + '**　' + value); };
  const section = title => lines.push('## ' + title, '');
  const heading = title => lines.push('### ' + title, '');

  if (book.lanes?.length) {
    section('剧情线');
    for (const l of book.lanes) lines.push('- ' + text(l.name));
    lines.push('');
  }
  if (book.characters?.length) {
    section('人物');
    for (const c of book.characters) {
      heading(text(c.name));
      bullet('目标', text(c.goal));
      bullet('备注', text(c.note));
      lines.push('');
    }
  }
  if (book.facts?.length) {
    section('信息与保密范围');
    for (const f of book.facts) {
      heading(text(f.name));
      bullet('内容', text(f.note));
      bullet('不得获知', many(f.forbid, person));
      lines.push('');
    }
  }

  function renderEvent(e) {
    lines.push('#### 【' + statuses[e.status] + '】' + text(e.title), '');
    const when = [e.day == null ? '' : '故事日 ' + e.day, e.at, text(e.place)].filter(Boolean).join(' · ');
    bullet('时间与地点', when);
    bullet('剧情线', many(e.laneIds, lane));
    bullet('出场', many(e.cast, person));
    bullet('前置', many(e.needs, event));
    bullet('动机', text(e.why));
    bullet('经过', text(e.note));
    bullet('后果', text(e.effect));
    for (const k of e.uses ?? []) bullet('用到的信息', person(k.who) + ' · ' + fact(k.fact));
    for (const k of e.gives ?? []) {
      const via = k.via ? '（' + text(k.via) + '）' : '';
      bullet('认知变化', person(k.who) + ' · ' + knowledge[k.state] + '「' + fact(k.fact) + '」' + via);
    }
    for (const r of e.relations ?? [])
      bullet('关系变化', person(r.from) + ' → ' + person(r.to) + ' · ' + text(r.axis) + ' · ' + text(r.value));
    bullet('来源', text(e.source));
    lines.push('');
  }

  section('章纲与事件');
  const groups = new Map();
  for (const e of book.events ?? []) {
    const id = e.chapterId || '';
    if (!groups.has(id)) groups.set(id, []);
    groups.get(id).push(e);
  }
  for (const events of groups.values()) events.sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  for (const [i, c] of (book.chapters ?? []).entries()) {
    heading('第 ' + (i + 1) + ' 章　' + text(c.title));
    bullet('故事时间', text(c.period));
    bullet('章纲', text(c.summary));
    lines.push('');
    for (const e of groups.get(c.id) ?? []) renderEvent(e);
  }
  if (groups.has('')) {
    heading('未排期');
    for (const e of groups.get('')) renderEvent(e);
  }
  if (book.threads?.length) {
    section('伏笔与回收');
    for (const t of book.threads) {
      heading(text(t.title));
      bullet('埋设', event(t.plant));
      bullet('推进', many(t.steps, event));
      bullet('回收', event(t.payoff));
      bullet('最迟回收章', chapter(t.due));
      bullet('备注', text(t.note));
      lines.push('');
    }
  }
  if (!branch && book.branches?.length) {
    const stamp = fingerprint(book);
    section('试排分支');
    for (const b of book.branches) {
      heading(text(b.title) + (b.base === stamp ? '' : '（主线已有更新）'));
      bullet('备注', text(b.note));
      for (const e of b.changes ?? []) lines.push('- 【' + statuses[e.status] + '】' + text(e.title));
      lines.push('');
    }
  }
  return lines.join('\n').replace(/\n{3,}/g, '\n\n').trimEnd() + '\n';
}
