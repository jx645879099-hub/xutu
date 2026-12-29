import test from 'node:test';
import assert from 'node:assert/strict';
import { validate, fingerprint, materialize, adopt, analyze, impact, brief } from '../web/engine.mjs';

// 以下均为测试用的虚构片段。省略的可选字段也用于覆盖稀疏导入数据。
const workspace = book => ({ version: 1, rev: 0, activeId: book?.id ?? '', books: book ? [book] : [] });
const event = (id, chapterId = 'c1', extra = {}) => ({ id, title: id, chapterId, status: 'written', ...extra });
const use = (who = 'a', fact = 'f') => ({ who, fact });
const give = (who = 'a', state = 'knows', via = '', fact = 'f') => ({ who, fact, state, via });
const rel = (value, from = 'a', to = 'b', axis = '信任') => ({ from, to, axis, value });
const book = (events = [], extra = {}) => ({
  id: 'snow', title: '雪地上的种子',
  chapters: ['纸包', '旧温室', '铲雪', '春天'].map((title, i) => ({ id: 'c' + (i + 1), title })),
  characters: [{ id: 'a', name: '林砂' }, { id: 'b', name: '乔岚' }, { id: 'c', name: '苏蓝' }],
  facts: [{ id: 'f', name: '纸包是空的' }, { id: 'g', name: '未揭晓的箱号', forbid: ['b'] }],
  lanes: [{ id: 'garden', name: '温室', color: '#aAbB78' }],
  events, ...extra
});
const branch = (b, changes, id = 'try') => ({ id, title: '试排', base: fingerprint(b), changes });
const ids = result => result.events.map(row => row.id);
const issues = (result, code) => result.issues.filter(problem => problem.code === code);

test('新工作区、空书、可选字段和稀疏事件合法', () => {
  const empty = { id: 'empty', title: '空书' };
  assert.deepEqual(validate(workspace()), []);
  assert.deepEqual(validate(workspace(empty)), []);
  assert.deepEqual(analyze(empty), { events: [], knowledge: [], relations: [], issues: [], threads: [] });
  const b = book([event('x', '', { day: null }), event('p', 'c1', { gives: [give('reader')] })]);
  assert.deepEqual(validate(workspace(b)), []);
  assert.deepEqual(ids(analyze(b)), ['p']);
  assert.deepEqual(impact(b, 'unknown'), []);
  assert.throws(() => analyze(b, { mode: 'bad' }), /模式/);
  assert.throws(() => analyze(b, { order: 'bad' }), /顺序/);
  assert.throws(() => analyze(b, { through: 'missing' }), /章节/);
  assert.throws(() => brief(b, ''), /章节/);
});

test('工作区与记录的非法结构均报告路径，不因单个坏元素崩溃', () => {
  const w = workspace(book());
  for (const bad of [null, false, [], {}, { ...w, version: 2 }, { ...w, activeId: '' },
    { ...w, activeId: 'void' }, { ...w, books: [null] }, { ...w, rev: -1 },
    { ...w, books: [...w.books, ...w.books] }, { ...w, books: 'bad' }]) {
    assert.ok(validate(bad).length > 0);
  }
  const b = book([
    null, event('reader'), event('a/b'), event('dup'), event('dup'),
    event('bad', 'void', {
      status: 'published', order: '2', day: -0.5, at: '24:00', source: [], cast: ['a', 'a'],
      needs: ['missing'], laneIds: [null], gives: [null, { who: 'alien', fact: 'f', state: 'unknown' }],
      uses: [{ who: 'a', fact: 'void' }], relations: [rel('', 'reader', 'alien', '')]
    })
  ], {
    facts: [{ id: 'f', name: '消息', forbid: ['reader'] }], lanes: [{ id: 'p', color: '#bad', name: '' }],
    threads: [{ id: 't', title: true, steps: ['dup', 'dup'], due: 'bad', payoff: 'void' }],
    branches: [{ id: 't', title: '分支', base: 'old', changes: null }]
  });
  const errors = validate(workspace(b)).join('\n');
  for (const word of ['重复', 'reader', 'status', 'order', 'day', 'at', 'source', 'cast', 'needs',
    'laneIds', 'gives', 'uses', 'relations', 'forbid', 'color', 'name', 'steps', 'due', 'payoff', 'changes']) {
    assert.ok(errors.includes(word), word);
  }
  for (const key of ['chapters', 'lanes', 'characters', 'facts', 'events', 'threads', 'branches']) {
    assert.ok(validate(workspace(book([], { [key]: null }))).length);
  }
});

test('写作进度、章节范围与显示顺序独立，时间缺省时有稳定的排序', () => {
  const b = book([
    event('evening', 'c1', { day: 2, at: '20:30', order: 20 }),
    event('noTime', 'c1', { day: 2, order: 30 }),
    event('morning', 'c1', { day: 2, at: '06:00', order: 40 }),
    event('prefix', 'c1', { order: 10 }),
    event('unknownDay', 'c1', { day: null, order: 40 }),
    event('flashback', 'c2', { day: -17, status: 'plan' }),
    event('later', 'c3', { day: 0 }),
    event('maybe', 'c1', { status: 'idea', gives: [give('reader')] }),
    event('removed', 'c1', { status: 'cut', relations: [rel('无效')] }),
    event('unscheduled', '', { gives: [give()] })
  ]);
  const snapshot = structuredClone(b);
  const result = analyze(b, { through: 'c2' });
  assert.deepEqual(ids(result), ['prefix', 'evening', 'noTime', 'morning', 'unknownDay', 'flashback']);
  assert.deepEqual(ids(analyze(b, { through: 'c2', order: 'story' })),
    ['prefix', 'flashback', 'morning', 'unknownDay', 'evening', 'noTime']);
  assert.deepEqual(ids(analyze(b, { mode: 'written' })),
    ['prefix', 'evening', 'noTime', 'morning', 'unknownDay', 'later']);
  assert.deepEqual(result.relations, []);
  assert.deepEqual(result.knowledge, []);
  assert.deepEqual(b, snapshot);
});

test('回叙中角色按故事日、读者按章序知情，改显示顺序不改变结论', () => {
  const b = book([
    event('now', 'c1', { day: 7, uses: [use(), use('reader')], needs: ['before'],
      gives: [give('a', 'forgot'), give('reader', 'heard')], relations: [rel('已经疏远')] }),
    event('before', 'c2', { day: -1, gives: [give(), give('reader')], relations: [
      rel('愿意合作'), rel('交出钥匙', 'b', 'a'), rel('尚未结清', 'a', 'b', '债务')
    ] })
  ]);
  const read = analyze(b), story = analyze(b, { order: 'story' });
  assert.deepEqual(read.knowledge, story.knowledge);
  assert.deepEqual(read.relations, story.relations);
  assert.deepEqual(read.issues, story.issues);
  assert.equal(read.issues.length, 1);
  assert.match(read.issues[0].message, /读者/);
  assert.deepEqual(read.knowledge, [
    { ...give('a', 'forgot'), eventId: 'now' }, { ...give('reader'), eventId: 'before' }
  ]);
  assert.deepEqual(read.relations, [
    { ...rel('已经疏远'), eventId: 'now' }, { ...rel('交出钥匙', 'b', 'a'), eventId: 'before' },
    { ...rel('尚未结清', 'a', 'b', '债务'), eventId: 'before' }
  ]);
  const limited = analyze(b, { through: 'c1' });
  assert.equal(issues(limited, 'knowledge-missing').length, 2);
  assert.equal(issues(limited, 'cause-missing').length, 1);
});

test('仅场前确知可用于本场，听闻、怀疑、误信、遗忘、未知及同场揭晓均不能替代', () => {
  for (const state of ['heard', 'suspects', 'misled', 'forgot', 'unaware', 'knows']) {
    const result = analyze(book([
      event('start', 'c1', { gives: [give('a', state, '窗外')] }),
      event('use', 'c1', { uses: [use()], gives: [give()] }),
      event('after', 'c1', { uses: [use()] })
    ]));
    assert.equal(result.issues.length, state === 'knows' ? 0 : 1);
    if (state !== 'knows') {
      assert.equal(result.issues[0].eventId, 'use');
      assert.deepEqual(result.issues[0].related, ['start']);
      assert.match(result.issues[0].message, /本场/);
    }
  }
  const result = analyze(book([
    event('x', 'c1', { uses: [use('b', 'g')], gives: [give('b', 'knows', '', 'g'), give('reader')] }),
    event('y', 'c1', { uses: [use()] })
  ]));
  assert.equal(issues(result, 'knowledge-forbidden').length, 1);
  assert.equal(issues(result, 'knowledge-missing').length, 2);
});

test('场内多次变化保留最后一条并提示，计划支持已写内容时有标记', () => {
  const b = book([
    event('maybe', 'c1', { status: 'plan', gives: [give('a', 'suspects'), give()],
      relations: [rel('试探'), rel('认同')] }),
    event('result', 'c2', { needs: ['maybe'], uses: [use()] })
  ]);
  assert.deepEqual(validate(workspace(b)), []);
  const result = analyze(b);
  assert.equal(result.relations[0].value, '认同');
  assert.equal(result.knowledge[0].state, 'knows');
  assert.deepEqual(new Set(result.issues.map(row => row.code)),
    new Set(['cause-planned', 'knowledge-planned', 'knowledge-multiple', 'relation-multiple']));
  assert.deepEqual(analyze(b, { mode: 'written' }).knowledge, []);
});

test('已写依据不会被重复确认的计划抹去，涉及禁知内容时区分听闻与怀疑', () => {
  const b = book([
    event('origin', 'c1', { gives: [give(), give('b', 'suspects', '', 'g')] }),
    event('confirm', 'c2', { status: 'plan', gives: [give()] }),
    event('later', 'c3', { uses: [use()], gives: [give('b', 'heard', '', 'g')] })
  ]);
  const result = analyze(b);
  assert.equal(result.issues.length, 1);
  assert.equal(result.issues[0].level, 'warn');
  assert.equal(result.issues[0].code, 'knowledge-exposure');
});

test('前置关系按故事时间检查，报告自环、相连环、缺失及倒置，不把后继误计入环', () => {
  const b = book([
    event('x', 'c1', { day: 1, at: '10:00', needs: ['y', 'cut'] }),
    event('y', 'c1', { day: 1, at: '11:00' }),
    event('cut', 'c1', { status: 'cut' }),
    event('p', 'c2', { needs: ['q'] }), event('q', 'c2', { needs: ['p', 'r'] }),
    event('r', 'c2', { needs: ['q'] }), event('tail', 'c2', { needs: ['r'] }),
    event('self', 'c2', { needs: ['self'] })
  ]);
  assert.deepEqual(validate(workspace(b)), []);
  const result = analyze(b);
  assert.equal(issues(result, 'cause-reversed').length, 1);
  assert.equal(issues(result, 'cause-missing').length, 1);
  const cycles = issues(result, 'cause-cycle');
  assert.equal(cycles.length, 2);
  assert.deepEqual(new Set(cycles.flatMap(row => [row.eventId, ...row.related])), new Set(['p', 'q', 'r', 'self']));
});

test('伏笔按阅读顺序推进，截止章内提示，跨章后警告，过期回收仍记为已收', () => {
  const b = book([
    event('seed', 'c1', { day: 2 }), event('step', 'c2', { day: 1 }),
    event('later', 'c3', { day: 3, status: 'plan' }), event('pay', 'c4', { status: 'plan' })
  ], { threads: [
    { id: 'main', title: '纸包的来历', plant: 'seed', steps: ['step'], due: 'c2', payoff: 'pay' },
    { id: 'other', title: '来信', plant: 'later' }
  ] });
  const written = analyze(b, { mode: 'written' });
  assert.deepEqual(written.threads.map(row => row.state), ['open', 'waiting']);
  assert.equal(issues(written, 'thread-due').length, 1);
  assert.equal(issues(written, 'thread-late').length, 0);
  const third = analyze(b, { through: 'c3' });
  assert.deepEqual(third.threads.map(row => row.state), ['late', 'open']);
  const full = analyze(b, { order: 'story' });
  assert.equal(full.threads[0].state, 'paid');
  assert.equal(issues(full, 'thread-late').length, 1);
  assert.equal(issues(full, 'thread-order').length, 0);
  b.threads[0].steps = ['pay'];
  b.threads[0].payoff = 'step';
  assert.equal(issues(analyze(b), 'thread-order').length, 1);
  assert.equal(issues(analyze(b, { mode: 'written' }), 'thread-gap').length, 1);
});

test('改动影响沿前因、认知使用与替换、伏笔、同向同维关系传播，保留最短距离', () => {
  const b = book([
    event('start', 'c1', { needs: ['end'], gives: [give()], relations: [rel('信任')] }),
    event('use', 'c1', { uses: [use()], needs: ['start'] }),
    event('change', 'c2', { gives: [give('a', 'forgot')] }),
    event('after', 'c2', { uses: [use()] }),
    event('other', 'c2', { uses: [use('reader')], relations: [rel('拒绝', 'b', 'a')] }),
    event('rel', 'c2', { relations: [rel('动摇')] }),
    event('second', 'c3'), event('end', 'c4', { needs: ['second', 'rel'] })
  ], { threads: [{ id: 't', title: '纸包', plant: 'start', steps: ['second'], payoff: 'end' }] });
  const snapshot = structuredClone(b);
  const affected = impact(b, 'start');
  assert.equal(affected.length, 6);
  assert.deepEqual(Object.fromEntries(affected.map(item => [item.id, item.depth])),
    { use: 1, change: 1, after: 2, rel: 1, second: 1, end: 2 });
  assert.match(affected.find(row => row.id === 'use').reason, /前置.*使用/);
  assert.match(affected.find(row => row.id === 'second').reason, /伏笔/);
  assert.match(affected.find(row => row.id === 'rel').reason, /信任/);
  assert.deepEqual(b, snapshot);
});

test('回叙中的关系影响故事时间后续同场，知情变动仅沿对应主体的时间轴传播', () => {
  const b = book([
    event('first', 'c1', { day: 3, cast: ['a', 'b'] }),
    event('flashback', 'c2', { day: 1, relations: [rel('第一次合作')], gives: [give(), give('reader')] }),
    event('before', 'c3', { day: -2, uses: [use('reader')] }),
    event('offstage', 'c4', { day: 4, cast: ['a', 'c'], uses: [use()] })
  ]);
  const affected = impact(b, 'flashback');
  assert.match(affected.find(row => row.id === 'first').reason, /同场关系/);
  assert.match(affected.find(row => row.id === 'before').reason, /读者/);
  assert.doesNotMatch(affected.find(row => row.id === 'offstage').reason, /同场关系/);
  assert.equal(affected.length, 3);
});

test('长篇前置链和环可迭代检查', () => {
  const n = 12000;
  const b = book(Array.from({ length: n }, (_, i) =>
    event(String(i), 'c1', { needs: [String((i + 1) % n)] })));
  const result = analyze(b);
  assert.equal(result.issues.length, 1);
  assert.equal(result.issues[0].related.length, n - 1);
});

test('分支版本忽略方案、属性顺序和空默认值，保留章节与主线内容差异', () => {
  const b = book([event('x')]);
  const original = fingerprint(b);
  const copy = Object.fromEntries(Object.entries(b).reverse());
  assert.equal(fingerprint(copy), original);
  b.branches = [branch(b, [])];
  b.threads = [];
  Object.assign(b.events[0], { order: 0, day: null, at: '', uses: [], gives: [] });
  assert.equal(fingerprint(b), original);
  b.events[0].day = 0;
  assert.notEqual(fingerprint(b), original);
  delete b.events[0].day;
  b.chapters.reverse();
  assert.notEqual(fingerprint(b), original);
});

test('分支试排隔离，替换完整事件，支持跨新增引用，采用保留其他方案和章纲', () => {
  const b = book([event('w'), event('p', 'c1', { status: 'plan', note: '旧安排' })]);
  b.chapters[0].summary = '原章纲';
  b.branches = [branch(b, [
    event('p', 'c3', { status: 'plan', needs: ['n'], gives: [give()] }),
    event('n', 'c2', { status: 'plan' }), event('i', '', { status: 'idea' }),
    event('d', '', { status: 'cut' })
  ]), branch(b, [], 'spare')];
  assert.deepEqual(validate(workspace(b)), []);
  const snapshot = structuredClone(b);
  const view = materialize(b, 'try');
  assert.equal(view.events[1].note, undefined);
  assert.deepEqual(ids(analyze(view)), ['w', 'n', 'p']);
  view.events[1].gives[0].state = 'forgot';
  materialize(b).events[0].title = '拷贝';
  const result = adopt(b, 'try');
  assert.deepEqual(result.events.map(item => item.status), ['written', 'plan', 'plan', 'idea', 'cut']);
  assert.deepEqual(result.branches, [b.branches[1]]);
  assert.deepEqual(result.chapters, b.chapters);
  assert.deepEqual(analyze(result, { mode: 'written' }).events, [b.events[0]]);
  assert.deepEqual(validate(workspace(result)), []);
  assert.throws(() => adopt(result, 'spare'), /过期/);
  assert.deepEqual(b, snapshot);
});

test('过期分支可留档，仍兼容时可预览，禁止悄悄覆盖已写或重新引入失效引用', () => {
  const b = book([event('p', 'c2', { status: 'plan' })]);
  b.branches = [branch(b, [event('p', 'c1', { status: 'plan', cast: ['b'] })])];
  b.note = '主线变更';
  assert.deepEqual(validate(workspace(b)), []);
  assert.equal(materialize(b, 'try').events[0].chapterId, 'c1');
  assert.throws(() => adopt(b, 'try'), /过期/);
  b.characters = b.characters.filter(row => row.id !== 'b');
  b.facts[1].forbid = [];
  assert.deepEqual(validate(workspace(b)), []);
  assert.throws(() => materialize(b, 'try'), /不兼容/);
  b.events[0].status = 'written';
  assert.deepEqual(validate(workspace(b)), []);
  assert.throws(() => materialize(b, 'try'), /已写/);
  b.branches[0].base = fingerprint(b);
  assert.match(validate(workspace(b)).join(' '), /已写/);
  assert.throws(() => adopt(b, 'try'), /已写/);
  assert.throws(() => adopt(b, 'unknown'), /分支/);
});

test('直接调用采用接口仍拦截伪造事实、撤下已写、非法引用、重复和无效状态', () => {
  for (const changes of [
    [event('new')], [event('written', 'c1', { status: 'cut' })],
    [event('p', 'c1', { status: 'plan', needs: ['missing'] })],
    [event('p', '', { status: 'idea' }), event('p', '', { status: 'plan' })],
    [event('x', 'c1', { status: 'finished' })]
  ]) {
    const b = book([event('written')]);
    b.branches = [branch(b, changes)];
    assert.ok(validate(workspace(b)).length);
    assert.throws(() => adopt(b, 'try'));
    assert.throws(() => materialize(b, 'try'));
    assert.equal(b.events.length, 1);
    assert.equal(b.events[0].status, 'written');
  }
});

test('交接稿仅含本章实际需要的前情，计划需显式开启，屏蔽未排、备选、撤下及后续信息', () => {
  const b = book([
    event('open', 'c1', {
      title: '纸包开封', effect: '空袋留下折痕', gives: [give('a', 'heard', '隔窗听见'), give('reader', 'suspects')],
      relations: [rel('愿意核对'), rel('无关关系', 'c', 'a')]
    }),
    event('previous', 'c1', { title: '先前计划', status: 'plan', gives: [give('a', 'knows', '尚未发生的目击')] }),
    event('other', 'c1', { title: '无关旧事', gives: [give('a', 'knows', '无关信息', 'g')] }),
    event('check', 'c2', { title: '对照纸包', status: 'plan', cast: ['a', 'b'], uses: [use()],
      needs: ['open', 'previous', 'future', 'candidate', 'dropped', 'unplaced'],
      note: '找出第二道折痕', why: '核对旧证言', source: '第二幕', laneIds: ['garden'] }),
    event('candidate', 'c2', { title: '待选事件', status: 'idea' }),
    event('dropped', 'c2', { title: '撤回事件', status: 'cut' }),
    event('unplaced', '', { title: '未排事件' }),
    event('future', 'c3', { title: '未来事件', day: -1, gives: [give('reader', 'knows', '未来回叙')] })
  ], {
    note: '全书秘密',
    threads: [
      { id: 't', title: '袋口折痕', plant: 'open', steps: ['check'], payoff: 'future', note: '谜底' },
      { id: 'x', title: '无关伏笔', plant: 'other' }
    ]
  });
  b.chapters[1].summary = '章纲秘密';
  b.characters[0].goal = '将来打算';
  b.facts[0].note = '真相备注';
  assert.deepEqual(validate(workspace(b)), []);
  const final = brief(b, 'c2'), withPlan = brief(b, 'c2', { planned: true });
  for (const draft of [final, withPlan]) {
    assert.doesNotMatch(draft, /无关|未来|待选事件|撤回事件|未排事件|未揭晓的箱号|秘密|谜底|将来打算|真相备注/);
    for (const expected of ['空袋留下折痕', '对照纸包', '找出第二道折痕', '核对旧证言',
      '第二幕', '温室', '愿意核对', '袋口折痕', '伏笔推进']) assert.ok(draft.includes(expected), expected);
    assert.match(draft, /读者　「纸包是空的」 怀疑/);
  }
  assert.match(final, /角色 · 林砂　「纸包是空的」 听闻（隔窗听见）/);
  assert.match(final, /尚不能把/);
  assert.doesNotMatch(final, /先前计划|尚未发生的目击/);
  assert.match(withPlan, /确知（尚未发生的目击），见〔计划 · 第 1 章〕《先前计划》/);
  assert.doesNotMatch(withPlan, /尚不能把/);
});

test('逐场交接区分入场和离场，同场新知不会提早授权给角色或读者', () => {
  const b = book([
    event('reveal', 'c2', { title: '查看纸包', order: 10, gives: [give('a', 'knows', '亲手拆开')],
      uses: [use()], relations: [rel('开始相信')] }),
    event('later', 'c2', { title: '说明经过', status: 'plan', order: 20,
      uses: [use(), use('reader')], gives: [give('reader')], cast: ['a', 'b'] })
  ]);
  const draft = brief(b, 'c2');
  const [first, later] = draft.split('## 2 ·');
  const entry = first.split('### 本场已写经过')[0];
  assert.match(entry, /角色 · 林砂　「纸包是空的」 无确知记录/);
  assert.doesNotMatch(entry, /亲手拆开|开始相信/);
  assert.match(first, /角色变化 · 林砂　「纸包是空的」 确知/);
  assert.match(later, /林砂　「纸包是空的」 确知（亲手拆开）/);
  assert.match(later, /读者　「纸包是空的」 无确知记录/);
  assert.match(later, /读者尚不能把/);
  assert.doesNotMatch(later, /林砂尚不能把/);
  assert.match(later, /关系　林砂 → 乔岚 · 信任　开始相信/);
});

test('交接稿回叙中读者保留先前阅读所得，人物不提前获知，正文只按文本嵌入', () => {
  const b = book([
    event('frame', 'c1', { day: 10, gives: [give(), give('reader')], relations: [rel('未来关系')] }),
    event('before', 'c2', { day: -8, uses: [use(), use('reader')], cast: ['a', 'b'],
      note: '![外链](file:///not-a-file)\n# 另一标题 <img src=x>' })
  ]);
  const draft = brief(b, 'c2');
  assert.match(draft, /读者　「纸包是空的」 确知/);
  assert.match(draft, /林砂尚不能把/);
  assert.doesNotMatch(draft, /未来关系|读者尚不能把|!\[外链\]|\n# 另一标题|<img/);
  assert.match(brief(b, 'c3'), /尚无/);
});
