import { icon, id, labels, names } from './ui.mjs'

const symbols = {
  book: 'book', chapter: 'file', event: 'timeline', lane: 'layers',
  character: 'users', fact: 'eye', thread: 'flag', branch: 'branch'
}
const palette = [
  ['#126958', '松绿'], ['#b46631', '琥珀'], ['#506caa', '靛蓝'], ['#aa5276', '莓红'],
  ['#287c91', '湖蓝'], ['#845fa2', '藤紫'], ['#7c843b', '橄榄'], ['#626f7f', '岩灰']
]

function nextOrder(book, chapterId) {
  return (book?.events || []).reduce((max, e) =>
    (e.chapterId || '') === chapterId ? Math.max(max, e.order || 0) : max, 0) + 1
}

function draftOf(type, book, record, defaults) {
  const shapes = {
    book: { title: '', note: '', outline: '', chapters: [], lanes: [], characters: [], facts: [], events: [], threads: [], branches: [] },
    branch: { title: '', note: '', base: '', changes: [] },
    chapter: { title: '', period: '', summary: '' },
    lane: { name: '', color: palette[(book?.lanes?.length || 0) % palette.length][0] },
    character: { name: '', goal: '', note: '' },
    fact: { name: '', note: '', forbid: [] },
    thread: { title: '', plant: '', steps: [], payoff: '', due: '', note: '' },
    event: {
      title: '', chapterId: '', order: 0, day: null, at: '', place: '', status: 'idea',
      note: '', why: '', effect: '', source: '', laneIds: [], cast: [], needs: [],
      uses: [], gives: [], relations: []
    }
  }
  const data = { ...shapes[type], ...structuredClone(record ?? defaults) }
  for (const key of Object.keys(shapes[type])) data[key] ??= shapes[type][key]
  if (!record) {
    data.id = id()
    if (type === 'event' && defaults.order == null) data.order = nextOrder(book, data.chapterId)
  }
  return data
}

function el(tag, cls, ...content) {
  const node = document.createElement(tag)
  if (cls) node.className = cls
  node.append(...content)
  return node
}
function glyph(name, size = 17) {
  const wrap = el('span', 'xe-icon')
  wrap.innerHTML = icon(name, size)
  return wrap
}
function button(text, cls, click, symbol) {
  const node = el('button', 'xe-btn ' + cls, text)
  node.type = 'button'
  if (symbol) node.prepend(glyph(symbol))
  if (click) node.addEventListener('click', click)
  return node
}
function tool(symbol, label, click, cls = '') {
  const node = button('', 'xe-tool ' + cls, click, symbol)
  node.title = label
  node.setAttribute('aria-label', label)
  return node
}
const stack = (...nodes) => el('div', 'xe-stack', ...nodes)
const grid = (cls, ...nodes) => el('div', 'xe-grid ' + cls, ...nodes)
const hint = text => el('p', 'xe-hint', text)
const heading = text => el('h3', 'xe-sub', text)
const optionLabels = keys => keys.map(key => [key, labels[key]])

// 只改编辑副本。多条记录的控件直接绑定各自的对象，移除相邻行不会错位。
function field(obj, key, title, opts = {}) {
  const { choices, rows, empty, required, placeholder = '', type = 'text' } = opts
  const input = el(choices ? 'select' : rows ? 'textarea' : 'input', 'xe-control')
  input.name = key
  input.dataset.label = title
  input.required = !!required
  if (choices) {
    if (empty !== undefined) input.add(new Option(empty, ''))
    for (const [value, label] of choices) input.add(new Option(label, value))
    if (obj[key] && !choices.some(([value]) => value === obj[key])) {
      input.add(new Option('未找到 · ' + obj[key], obj[key]))
    }
  } else {
    if (rows) input.rows = rows
    else input.type = type
    if (type === 'number') input.step = key === 'day' ? '1' : 'any'
    input.placeholder = placeholder
  }
  input.value = obj[key] ?? ''
  function sync() {
    obj[key] = type === 'number' ? (input.value === '' ? null : input.valueAsNumber) : input.value
    input.removeAttribute('aria-invalid')
  }
  input.addEventListener('input', sync)
  input.addEventListener('change', sync)
  const label = el('span', 'xe-label', title)
  if (required) {
    const star = el('span', 'xe-star', ' *')
    star.setAttribute('aria-hidden', 'true')
    label.append(star)
  }
  return el('label', 'xe-field', label, input)
}

function colorPicker(data) {
  const native = el('input', 'xe-color')
  native.type = 'color'
  native.name = 'color'
  native.setAttribute('aria-label', '自定义颜色')
  const code = el('span', 'xe-code')
  const swatches = el('div', 'xe-swatches')
  function apply(color) {
    data.color = native.value = color
    code.textContent = color.toUpperCase()
    for (const swatch of swatches.children) {
      swatch.setAttribute('aria-pressed', String(swatch.value === color.toLowerCase()))
    }
  }
  for (const [value, name] of palette) {
    const swatch = tool('tick', name, () => apply(value), 'xe-swatch')
    swatch.value = value
    swatch.style.backgroundColor = value
    swatches.append(swatch)
  }
  native.addEventListener('input', () => apply(native.value))
  native.addEventListener('change', () => apply(native.value))
  apply(data.color)
  return stack(heading('标记颜色'), el('div', 'xe-colors', swatches,
    el('label', 'xe-custom', native, code)))
}

function filterBox(title, filter) {
  const box = el('input', 'xe-control xe-search')
  box.type = 'search'
  box.placeholder = title
  box.setAttribute('aria-label', title)
  box.addEventListener('input', () => filter(box.value.trim().toLowerCase()))
  box.addEventListener('keydown', e => {
    if (e.key === 'Enter' && !e.ctrlKey && !e.metaKey) e.preventDefault()
  })
  return box
}

// 少量项目可直接勾选。长名单就地筛选，已选顺序仍保留在原数组中。
function checks(title, key, selected, items, empty) {
  const count = el('span', 'xe-count')
  const group = el('section', 'xe-group', el('div', 'xe-line', heading(title), count))
  const choices = new Map(items.map(item => [item.id, item]))
  for (const ref of selected) {
    if (!choices.has(ref)) choices.set(ref, { id: ref, name: '未找到 · ' + ref })
  }
  if (!choices.size) {
    group.append(hint(empty))
    return group
  }
  const list = el('div', 'xe-chips')
  const none = hint('没有匹配项')
  none.hidden = true
  const tally = () => { count.textContent = selected.length ? '已选 ' + selected.length : '' }
  tally()
  for (const item of choices.values()) {
    const box = el('input', 'xe-check')
    box.type = 'checkbox'
    box.name = key
    box.value = item.id
    box.checked = selected.includes(item.id)
    box.addEventListener('change', () => {
      if (box.checked) selected.push(item.id)
      else selected.splice(selected.indexOf(item.id), 1)
      tally()
    })
    const chip = el('label', 'xe-chip', box)
    if (item.color) {
      const dot = el('span', 'xe-dot')
      dot.style.backgroundColor = item.color
      chip.append(dot)
    }
    chip.append(el('span', 'xe-chip-name', item.name), glyph('tick', 14))
    chip.title = item.name
    list.append(chip)
  }
  if (choices.size > 10) {
    group.append(filterBox('搜索' + (key === 'laneIds' ? '剧情线' : '人物'), term => {
      let matches = 0
      for (const chip of list.children) {
        chip.hidden = !chip.title.toLowerCase().includes(term)
        if (!chip.hidden) matches++
      }
      none.hidden = matches !== 0
    }))
  }
  group.append(list, none)
  return group
}

function eventOptions(book, omit) {
  const chap = new Map((book?.chapters || []).map((ch, i) => [ch.id, i + 1]))
  const index = e => chap.get(e.chapterId) ?? Infinity
  return (book?.events || []).filter(e => e.id !== omit)
    .sort((a, b) => index(a) - index(b) || (a.order || 0) - (b.order || 0))
    .map(e => [e.id, [
      chap.has(e.chapterId) ? '第 ' + index(e) + ' 章' : '未排期', e.title, labels[e.status]
    ].join(' · ')])
}

// 前置和伏笔推进都是事件 ID 列表。只显示尚未选中的候选，避免重复引用。
function eventList(title, refs, choices, ordered, notify) {
  const namesById = new Map(choices)
  const list = el('div', 'xe-selected')
  const results = el('div', 'xe-results')
  const search = filterBox('按事件标题或章号搜索', refresh)
  const picker = el('div', 'xe-picker', search, results)
  picker.hidden = true
  const add = button('添加' + (ordered ? '推进' : '前置'), 'xe-add', () => {
    toggle(picker.hidden)
    if (!picker.hidden) search.focus()
  }, 'plus')
  add.setAttribute('aria-expanded', 'false')
  const group = el('section', 'xe-group', el('div', 'xe-line', heading(title), add), list, picker)
  const empty = hint(choices.length ? '尚未选择事件' : '还没有可选事件，可以稍后补充。')
  group.append(empty)
  function toggle(open) {
    picker.hidden = !open
    empty.hidden = open || !!refs.length
    add.setAttribute('aria-expanded', String(open))
    add.replaceChildren(glyph(open ? 'tick' : 'plus'), open ? '完成' : ordered ? '添加推进' : '添加前置')
    if (open) {
      search.value = ''
      refresh()
    }
  }
  function choose(ref) {
    refs.push(ref)
    search.value = ''
    render()
    if (picker.hidden) list.lastElementChild.querySelector('.xe-remove').focus()
    else search.focus()
  }
  function refresh() {
    const term = search.value.trim().toLowerCase()
    results.replaceChildren()
    for (const [ref, name] of choices) {
      if (!refs.includes(ref) && name.toLowerCase().includes(term)) {
        results.append(button(name, 'xe-result', () => choose(ref), 'plus'))
      }
    }
    if (!results.childElementCount) results.append(hint('没有匹配的事件'))
  }
  search.addEventListener('keydown', e => {
    if (e.isComposing || e.ctrlKey || e.metaKey) return
    if (e.key === 'Enter') results.querySelector('button')?.click()
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      results.querySelector('button')?.focus()
    }
  })
  function move(i, by) {
    refs.splice(i + by, 0, ...refs.splice(i, 1))
    render()
    list.children[i + by].querySelector('button:enabled').focus()
  }
  function render() {
    list.replaceChildren()
    refs.forEach((ref, i) => {
      const name = namesById.get(ref) || '未找到 · ' + ref
      const row = el('div', 'xe-picked', el('span', 'xe-ordinal', String(i + 1)), el('span', 'xe-picked-title', name))
      if (ordered && refs.length > 1) {
        const up = tool('down', '上移' + name, () => move(i, -1), 'xe-up')
        const down = tool('down', '下移' + name, () => move(i, 1))
        up.disabled = i === 0
        down.disabled = i === refs.length - 1
        row.append(up, down)
      }
      row.append(tool('close', '移除' + name, () => {
        refs.splice(i, 1)
        render()
        add.focus()
      }, 'xe-remove'))
      list.append(row)
    })
    add.disabled = !choices.some(([ref]) => !refs.includes(ref))
    if (add.disabled) toggle(false)
    if (!picker.hidden) refresh()
    empty.hidden = !picker.hidden || !!refs.length
    list.hidden = !refs.length
    notify()
  }
  render()
  return group
}

function repeating(title, help, items, create, fields, notify, blocked) {
  const rows = el('div', 'xe-rows')
  const add = button('添加' + title, 'xe-add', () => {
    const obj = create()
    items.push(obj)
    const row = append(obj)
    notify()
    row.querySelector('select').focus()
  }, 'plus')
  add.disabled = !!blocked
  function append(obj) {
    const remove = tool('remove', '移除这条' + title, () => {
      items.splice(items.indexOf(obj), 1)
      const next = row.nextElementSibling || row.previousElementSibling
      row.remove()
      notify()
      const focus = next?.querySelector('select') || add
      focus.focus()
    }, 'xe-remove')
    const row = el('div', 'xe-row', fields(obj), remove)
    rows.append(row)
    return row
  }
  items.forEach(append)
  return el('section', 'xe-group xe-repeat', el('div', 'xe-line', heading(title), add), hint(blocked || help), rows)
}

function eventBasics(data, book, autoOrder, branch) {
  const statuses = ['idea', 'plan']
  if (!branch) statuses.push('written')
  if (data.status === 'cut') statuses.push('cut')
  const status = field(data, 'status', '状态', { choices: optionLabels(statuses) })
  const chapter = field(data, 'chapterId', '所属章节', { choices: chapterOptions(book), empty: '未排期' })
  const order = field(data, 'order', '章内顺序', { type: 'number', required: true })
  const day = field(data, 'day', '故事日', { type: 'number', placeholder: '可填负数' })
  const at = field(data, 'at', '时刻', { type: 'time' })
  const alert = el('p', 'xe-notice', '未排期事件不参与剧情检查与写作交接。')
  function updateNotice() {
    alert.hidden = !!data.chapterId || !['written', 'plan'].includes(data.status)
  }
  order.addEventListener('input', () => { autoOrder = false })
  chapter.addEventListener('change', () => {
    if (autoOrder) {
      data.order = nextOrder(book, data.chapterId)
      order.querySelector('input').value = data.order
    }
    updateNotice()
  })
  status.addEventListener('change', updateNotice)
  updateNotice()
  return stack(
    grid('xe-title-row', field(data, 'title', '事件标题', { required: true, placeholder: '用一句话概括事件' }), status),
    grid('xe-schedule', chapter, order, day, at),
    alert,
    field(data, 'place', '地点', { placeholder: '事件发生在哪里？' }),
    field(data, 'note', '事件经过', { rows: 3, placeholder: '谁做了什么，局面有了怎样的变化？' }),
    checks('剧情线', 'laneIds', data.laneIds, book?.lanes || [], '还没有剧情线，可稍后关联。'),
    checks('出场人物', 'cast', data.cast, book?.characters || [], '还没有人物，可稍后关联。')
  )
}

function eventPanels(data, book, autoOrder, branch, body, uid) {
  const people = (book?.characters || []).map(p => [p.id, p.name])
  const who = [['reader', '读者'], ...people]
  const facts = (book?.facts || []).map(f => [f.id, f.name])
  const states = optionLabels(['knows', 'heard', 'suspects', 'misled', 'unaware', 'forgot'])
  const person = (obj, key, title, reader = false) => field(obj, key, title, {
    choices: reader ? who : people, empty: reader ? '选择人物或读者' : '选择人物', required: true
  })
  const fact = obj => field(obj, 'fact', '信息', { choices: facts, empty: '选择信息', required: true })
  const tabs = el('div', 'xe-tabs')
  tabs.setAttribute('role', 'tablist')
  tabs.setAttribute('aria-label', '事件详情')
  const badges = Array.from({ length: 4 }, () => el('span', 'xe-badge'))
  function notify() {
    badges[1].textContent = data.needs.length || ''
    badges[2].textContent = data.gives.length + data.uses.length || ''
    badges[3].textContent = data.relations.length || ''
  }
  const pages = [
    ['基本信息', eventBasics(data, book, autoOrder, branch)],
    ['前置与因果', stack(
      eventList('前置事件', data.needs, eventOptions(book, data.id), false, notify),
      field(data, 'why', '动机与起因', { rows: 3, placeholder: '为什么会发生这件事？' }),
      field(data, 'effect', '后果', { rows: 3, placeholder: '它改变了什么，又会引发什么？' }),
      field(data, 'source', '来源', { rows: 2, placeholder: '可记录原文章节、段落或其他依据' })
    )],
    ['知情与使用', stack(
      repeating('信息使用', '人物或读者在本场用到的消息，必须在此前就已确知。', data.uses,
        () => ({ who: '', fact: '' }),
        obj => grid('xe-pair', person(obj, 'who', '使用者', true), fact(obj)), notify,
        !facts.length && '添加信息后，可以在这里标出谁用到了它。'),
      repeating('知情变化', '记录本场结束时的认知。人物和读者的知情状态分开计算。', data.gives,
        () => ({ who: '', fact: '', state: 'knows', via: '' }),
        obj => grid('xe-pair',
          person(obj, 'who', '知情者', true), fact(obj),
          field(obj, 'state', '知情状态', { choices: states }),
          field(obj, 'via', '消息来源或误解内容', { placeholder: '如何得知，或误以为什么？' })
        ), notify, !facts.length && '添加信息后，可以在这里记录人物和读者如何得知它。')
    )],
    ['人物关系', stack(
      repeating('关系变化', '每条记录只描述一方对另一方的态度。双方都有变化时，分两条记录。', data.relations,
        () => ({ from: '', to: '', axis: '', value: '' }),
        obj => grid('xe-pair',
          person(obj, 'from', '谁的态度'), person(obj, 'to', '对谁'),
          field(obj, 'axis', '关系维度', { required: true, placeholder: '如信任、利益、立场' }),
          field(obj, 'value', '变化后的状态', { required: true, rows: 2, placeholder: '愿意合作，但仍有所保留' })
        ), notify, !people.length && '添加人物后，可以在这里记录关系变化。')
    )]
  ]
  function show(index) {
    pages.forEach(([, panel], i) => {
      const tab = tabs.children[i]
      tab.setAttribute('aria-selected', String(i === index))
      tab.tabIndex = i === index ? 0 : -1
      panel.hidden = i !== index
    })
    body.scrollTop = 0
  }
  pages.forEach(([text, panel], i) => {
    const tab = button(text, 'xe-tab', () => show(i))
    tab.id = uid + '-tab-' + i
    panel.id = uid + '-panel-' + i
    tab.setAttribute('role', 'tab')
    tab.setAttribute('aria-label', text)
    tab.setAttribute('aria-controls', panel.id)
    panel.setAttribute('role', 'tabpanel')
    panel.setAttribute('aria-labelledby', tab.id)
    tab.addEventListener('keydown', e => {
      const index = { ArrowLeft: (i + pages.length - 1) % pages.length,
        ArrowRight: (i + 1) % pages.length, Home: 0, End: pages.length - 1 }[e.key]
      if (index === undefined) return
      e.preventDefault()
      show(index)
      tabs.children[index].focus()
    })
    tab.append(badges[i])
    tabs.append(tab)
    body.append(panel)
  })
  show(0)
  notify()
  return tabs
}

function chapterOptions(book) {
  return (book?.chapters || []).map((chapter, i) => [chapter.id, '第 ' + (i + 1) + ' 章 · ' + chapter.title])
}

function simplePanel(type, data, book) {
  const name = (title, placeholder, key = 'name') => field(data, key, title, { required: true, placeholder })
  const note = (title, placeholder) => field(data, 'note', title, { rows: 4, placeholder })
  switch (type) {
    case 'book':
      return stack(name('作品名称', '输入书名或暂定名', 'title'), field(data, 'note', '作品说明', {rows: 2, placeholder: '用一两句概括作品，显示在总览里。'}),
        field(data, 'outline', '全书大纲', {rows: 7, placeholder: '记录总体走向、分卷安排、阶段目标或尚待讨论的问题。不会自动带入单章交接。'}))
    case 'branch':
      return stack(name('方案名称', '给这次试排起个名字', 'title'), note('方案说明', '这次想试试哪些变化？'))
    case 'lane':
      return stack(name('剧情线名称', '如主线、家族线、调查线'), colorPicker(data))
    case 'character':
      return stack(name('人物姓名', '姓名或称呼'),
        field(data, 'goal', '人物目标', { rows: 2, placeholder: '想得到什么，或想守住什么？' }),
        note('人物备注', '身份、经历或行事习惯'))
    case 'fact':
      return stack(name('信息名称', '给这条信息一个简短的标识'), note('信息内容', '写明这条消息的实际内容'),
        checks('不得知情的人物', 'forbid', data.forbid, book?.characters || [], '还没有人物，可稍后设置知情限制。'))
    case 'chapter':
      return stack(name('章节标题', '章号按排列顺序自动生成', 'title'),
        field(data, 'period', '故事时间', { placeholder: '如仲夏、启程后的第三天' }),
        field(data, 'summary', '章纲', { rows: 7, placeholder: '记录本章安排。章纲不会自动成为已写事实。' }))
    case 'thread': {
      const events = eventOptions(book)
      const event = (key, text) => field(data, key, text, { choices: events, empty: '暂未指定' })
      return stack(
        name('伏笔名称', '什么细节会在以后得到回应？', 'title'),
        event('plant', '埋设事件'),
        eventList('推进事件', data.steps, events, true, () => {}),
        grid('xe-two', event('payoff', '回收事件'),
          field(data, 'due', '最迟回收章', { choices: chapterOptions(book), empty: '暂不设限' })),
        note('备注', '记录回收方式、呼应细节或未解之处'))
    }
    default: throw new Error('不支持的记录类型')
  }
}

function confirmDiscard(done) {
  const modal = el('dialog', 'xe-dialog xe-confirm')
  const label = 'xe-confirm-' + id()
  const title = el('h2', 'xe-title', '放弃未保存的修改？')
  title.id = label
  modal.setAttribute('aria-labelledby', label)
  const back = button('继续编辑', 'xe-secondary', () => modal.close())
  back.autofocus = true
  const discard = button('放弃修改', 'xe-danger', () => modal.close('discard'))
  modal.append(title, hint('关闭后，本次修改将丢失。'), el('div', 'xe-actions', back, discard))
  modal.addEventListener('close', () => {
    modal.remove()
    if (modal.returnValue === 'discard') done()
  }, { once: true })
  document.body.append(modal)
  modal.showModal()
}

function problem(input) {
  const label = input.dataset.label
  if (input.name === 'day' && (input.validity.badInput || (input.value && !Number.isSafeInteger(input.valueAsNumber)))) {
    return '故事日请填写整数，也可以留空。'
  }
  if (input.name === 'order' && !input.validity.valid) return '章内顺序请填写数字。'
  if (input.name === 'at' && !input.validity.valid) return '请填写完整时刻，或清空时间。'
  if (input.required && !input.value.trim()) {
    return (input.tagName === 'SELECT' ? '请选择' : '请填写') + label + '。'
  }
  if (!input.validity.valid) return '请检查' + label + '。'
}

/** 自行挂载与清理。回调成功才关闭，失败时保留输入供用户继续修改。 */
export function editRecord({ type, book, record, onSave, branch = false, defaults = {} }) {
  const data = draftOf(type, book, record, defaults)
  const isEvent = type === 'event'
  const inBranch = isEvent && branch
  const locked = inBranch && record?.status === 'written'
  if (inBranch && !record && data.status === 'written') data.status = 'idea'
  const uid = 'xe-' + id()
  const dialog = el('dialog', 'xe-dialog xe-' + type)
  const title = el('h2', 'xe-title', (record ? '编辑' : '新建') + names[type])
  title.id = uid
  dialog.setAttribute('aria-labelledby', uid)
  const close = tool('close', '关闭', requestClose)
  const header = el('div', 'xe-head', el('span', 'xe-mark', glyph(symbols[type], 20)), title)
  if (inBranch) header.append(el('span', 'xe-branch-tag', '方案试排'))
  header.append(close)
  const form = el('form', 'xe-form', header)
  form.noValidate = true
  form.autocomplete = 'off'
  const body = el('div', 'xe-body')
  if (locked) {
    body.append(el('p', 'xe-notice', '已写事实不能在方案中修改。'))
  } else if (isEvent) {
    const auto = !record && defaults.order == null
    form.append(eventPanels(data, book, auto, inBranch, body, uid))
  } else {
    body.append(simplePanel(type, data, book))
  }
  const error = el('div', 'xe-error')
  error.setAttribute('role', 'alert')
  error.hidden = true
  const cancel = button(locked ? '关闭' : '取消', 'xe-secondary', requestClose)
  const submit = button('保存', 'xe-primary', null, 'tick')
  submit.type = 'submit'
  const footer = el('div', 'xe-actions', cancel)
  if (!locked) {
    const key = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘' : 'Ctrl'
    footer.prepend(el('span', 'xe-shortcut', el('kbd', '', key), ' + ', el('kbd', '', 'Enter'), ' 保存'))
    footer.append(submit)
    body.querySelector('input').autofocus = true
  }
  form.append(body, error, footer)
  dialog.append(form)

  const initial = JSON.stringify(data)
  let saving = false
  function dirty() {
    return JSON.stringify(data) !== initial || !!body.querySelector('input[type="number"]:invalid, input[type="time"]:invalid')
  }
  function requestClose() {
    if (saving) return
    if (dirty()) confirmDiscard(() => dialog.close())
    else dialog.close()
  }
  function beforeUnload(e) {
    if (dialog.open && (saving || dirty())) {
      e.preventDefault()
      e.returnValue = true
    }
  }
  function showError(message) {
    error.replaceChildren(glyph('alert'), el('span', '', message))
    error.hidden = false
  }
  function pending(value) {
    saving = value
    form.setAttribute('aria-busy', String(value))
    body.inert = value
    const tabs = form.querySelector('.xe-tabs')
    if (tabs) tabs.inert = value
    submit.disabled = cancel.disabled = close.disabled = value
    if (value) submit.replaceChildren('保存中…')
    else submit.replaceChildren(glyph('tick'), '保存')
  }
  form.addEventListener('input', () => { error.hidden = true })
  form.addEventListener('click', e => {
    if (e.target.closest('.xe-remove') && !form.querySelector('[aria-invalid="true"]')) error.hidden = true
  })
  form.addEventListener('submit', async e => {
    e.preventDefault()
    if (saving || locked) return
    error.hidden = true
    for (const input of form.querySelectorAll('[data-label]')) {
      const message = problem(input)
      if (message) {
        const page = input.closest('[role="tabpanel"]')
        if (page?.hidden) document.getElementById(page.getAttribute('aria-labelledby')).click()
        showError(message)
        input.setAttribute('aria-invalid', 'true')
        input.focus()
        input.scrollIntoView({ block: 'nearest' })
        return
      }
    }
    if (inBranch && data.status === 'written') return showError('方案中不能标记已写事实。')
    const result = structuredClone(data)
    const name = ['lane', 'character', 'fact'].includes(type) ? 'name' : 'title'
    result[name] = result[name].trim()
    pending(true)
    try {
      await onSave(result)
      dialog.close('saved')
    } catch (err) {
      pending(false)
      showError(err?.message || (typeof err === 'string' && err) || '保存失败，请重试。')
      submit.focus()
    }
  })
  dialog.addEventListener('keydown', e => {
    if (!e.isComposing && (e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault()
      if (!saving && !locked) form.requestSubmit(submit)
    }
  })
  dialog.addEventListener('cancel', e => {
    e.preventDefault()
    requestClose()
  })
  let startedOutside = false
  dialog.addEventListener('pointerdown', e => { startedOutside = e.target === dialog })
  dialog.addEventListener('click', e => {
    if (startedOutside && e.target === dialog) requestClose()
    startedOutside = false
  })
  dialog.addEventListener('close', () => {
    window.removeEventListener('beforeunload', beforeUnload)
    dialog.remove()
  }, { once: true })
  document.body.append(dialog)
  dialog.showModal()
  window.addEventListener('beforeunload', beforeUnload)
  return dialog
}
