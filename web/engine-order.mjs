// 章节范围由阅读顺序确定。先截取范围，再排列故事时间，避免范围外事件影响推演。
export function timeline(book, { mode = 'plan', through = '', order = 'read' } = {}, include = () => true) {
  if (mode !== 'written' && mode !== 'plan') throw new Error('请选择已写或计划模式。');
  if (order !== 'read' && order !== 'story') throw new Error('请选择阅读顺序或故事时间。');
  const chapter = new Map((book.chapters ?? []).map((row, i) => [row.id, i + 1]));
  const end = through === '' ? chapter.size : chapter.get(through);
  if (end === undefined) throw new Error('找不到截止章节。');
  const all = new Map((book.events ?? []).map(row => [row.id, row]));
  const read = [...all.values()].filter(row =>
    (row.status === 'written' || (mode === 'plan' && row.status === 'plan')) &&
    chapter.get(row.chapterId) <= end && include(row)
  );
  read.sort((a, b) => chapter.get(a.chapterId) - chapter.get(b.chapterId) ||
    (a.order ?? 0) - (b.order ?? 0));

  // 缺日期时跟随前一场。某日缺时刻时，跟随该日已出现的时刻。
  // 先计算每一场的固定排序键，避免成对回退到章序导致比较不传递。
  let day = -Infinity, time = '';
  const lastTime = new Map();
  const keyed = read.map(row => {
    if (row.day != null) {
      day = row.day;
      time = row.at || lastTime.get(day) || '';
      if (row.at) lastTime.set(day, time);
    }
    return { row, day, time };
  });
  keyed.sort((a, b) => a.day - b.day || (a.time > b.time ? 1 : a.time < b.time ? -1 : 0));
  const story = keyed.map(entry => entry.row);
  const position = rows => new Map(rows.map((row, i) => [row.id, i]));
  const names = rows => new Map((rows ?? []).map(item => [item.id, item.name]));
  const people = names(book.characters);
  people.set('reader', '读者');
  return {
    read, story, all, chapter, end, people, facts: names(book.facts), lanes: names(book.lanes),
    readIndex: position(read), storyIndex: position(story)
  };
}

export const stateText = {
  knows: '确知', heard: '听闻', suspects: '怀疑',
  misled: '误信', unaware: '未知', forgot: '遗忘'
};
export const knowledgeKey = ({ who, fact }) => who + '/' + fact;
export const relationKey = ({ from, to, axis }) => from + '/' + to + '/' + axis;

// 每场先读取进入时的状态，再写入离场变化。读者与角色各有自己的时间轴。
export function replay(scope, before) {
  const knowledge = new Map(), relations = new Map();
  // 交接与影响分析使用同一组入场关系。按发起方索引，避免每一场都扫描全书的人际关系。
  const outgoing = new Map();
  function relationsFor(people, changes) {
    const rows = new Set();
    for (const person of people) {
      for (const key of outgoing.get(person) ?? []) {
        const row = relations.get(key);
        if (people.has(row.to)) rows.add(row);
      }
    }
    for (const change of changes) {
      const previous = relations.get(relationKey(change));
      if (previous) rows.add(previous);
    }
    return rows;
  }
  for (const reader of [false, true]) {
    const applies = change => (change.who === 'reader') === reader;
    for (const event of reader ? scope.read : scope.story) {
      const uses = (event.uses ?? []).filter(applies);
      const gives = (event.gives ?? []).filter(applies);
      const changes = reader ? [] : event.relations ?? [];
      before({ event, reader, uses, gives, changes, knowledge, relationsFor });
      for (const { who, fact, state, via = '' } of gives) {
        knowledge.set(knowledgeKey({ who, fact }), { who, fact, state, via, eventId: event.id });
      }
      for (const { from, to, axis, value } of changes) {
        const key = relationKey({ from, to, axis });
        if (!outgoing.has(from)) outgoing.set(from, new Set());
        outgoing.get(from).add(key);
        relations.set(key, { from, to, axis, value, eventId: event.id });
      }
    }
  }
  return { knowledge: [...knowledge.values()], relations: [...relations.values()] };
}
