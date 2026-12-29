import test from 'node:test'
import assert from 'node:assert/strict'
import { makeDemo } from '../web/demo.mjs'
import { analyze, brief, validate, fingerprint, adopt } from '../web/engine.mjs'
import { initial, context, moveTo, putRecord, cloneImport, removeRecord, validateCopy } from '../web/model.mjs'
import { library, shell, toolsView } from '../web/layout.mjs'
import { home, board, graph } from '../web/planning.mjs'
import { outlineView } from '../web/outline.mjs'
import { outline } from '../web/export.mjs'
import { know, relations, threads, branches, check, briefView } from '../web/tracking.mjs'
import { eventDetails, chapterDetails, parseTitles, results } from '../web/details.mjs'
import { editBook } from '../lib/records.mjs'
 const fresh=()=>({version:1,rev:0,activeId:'',books:[]})
 const workspace=(b=makeDemo())=>({...fresh(),activeId:b.id,books:[b]})
 const views={library,home,board,outline:outlineView,graph,know,relations,threads,branches,check,brief:briefView,tools:toolsView}
 test('无作品也有独立的入口。浏览和修改示例都不触及正式工作区',()=>{
  const w=fresh()
  const x=context(w,initial(),false)
  const landing=shell(x,library(x))
  assert.match(landing,/新建作品/);assert.match(landing,/体验示例/)
  assert.doesNotMatch(landing,/雾港的第七声/)
  const t=workspace(),s=initial('board')
  putRecord(t,s,'event',{id:'new',title:'修改临时数据',status:'idea'})
  assert.deepEqual(w,fresh())
  assert.doesNotMatch(JSON.stringify(makeDemo()),/修改临时数据/)
 })
 test('所有视图均支持简略作品、完整示例和分支，不改原始书目',()=>{
  for(const raw of [{id:'small',title:'只填标题'},makeDemo(),{id:'short',title:'简略',chapters:[{id:'c',title:'章'}],events:[{id:'e',status:'plan',title:'无可选字段',chapterId:'c'}]}]){
   const w=workspace(raw),stamp=JSON.stringify(w)
   assert.deepEqual(validate(w),[])
   for(const branch of ['',...raw.branches?.map(v=>v.id)||[]]){
    for(const [page,fn] of Object.entries(views)){
     const s={...initial(page),branch,compare:branch}
     const x=context(w,s,true)
     const html=shell(x,fn(x))
     assert.doesNotMatch(html,/undefined|NaN|object Object/,page)
     assert.match(html,/叙图/)
     assert.equal(stamp,JSON.stringify(w))
    }
   }
  }
 })
 test('批量标题、事件移动、章节删除与方案保护',()=>{
  assert.deepEqual(parseTitles('## 第一章 甲\n第二章 乙\n3. 丙\n\n丁').map(v=>v.title),['甲','乙','丙','丁'])
  const w=workspace(),s={...initial('board'),branch:'safe'}
  const x=context(w,s,true),e=x.b.events.find(v=>v.id==='map')
  const r=moveTo(x,e,'ch8','window','team')
  assert.deepEqual(r.laneIds,['ferry','window'])
  assert.equal(r.chapterId,'ch8')
  putRecord(w,s,'event',r);validateCopy(w)
  assert.equal(w.books[0].events.find(v=>v.id==='map').chapterId,'ch9')
  assert.equal(context(w,s,true).b.events.find(v=>v.id==='map').chapterId,'ch8')
  assert.throws(()=>moveTo(x,x.b.events[0],'ch8'),/已写/)
  assert.throws(()=>putRecord(w,s,'event',{...r,status:'written'}),/已写/)
  removeRecord(w,'chapter','ch9')
  assert.throws(()=>validateCopy(w,'delete'),/引用/)
 })
 test('同编号备份导入为副本，保留两本的分支可用状态及各自信息',()=>{
  const original=workspace(),b=original.books[0]
  const next=cloneImport(original,b),copy=next.books[1]
  assert.equal(original.books.length,1)
  assert.notEqual(copy.id,b.id)
  assert.equal(copy.branches[0].base,fingerprint(copy))
  assert.equal(adopt(copy,'early').events.find(e=>e.id==='test').chapterId,'ch7')
  assert.equal(b.events.find(e=>e.id==='test').chapterId,'ch10')
  const stale=structuredClone(b);stale.note='修改'
  const staleCopy=cloneImport(original,workspace(stale)).books[1]
  assert.throws(()=>adopt(staleCopy,'early'),/过期/)
  assert.throws(()=>cloneImport(original,{version:1,rev:0,books:[],activeId:''}),/为空/)
 })
 test('导入的标题、正文、作品备注等只渲染为普通文字',()=>{
  const b=makeDemo(),bad='<img src=x onerror="fail()">'
  b.title=b.note=b.outline=b.events[0].title=b.events[0].effect=b.chapters[0].summary=b.facts[0].name=b.branches[0].title=bad
  const w=workspace(b)
  for(const [page,fn] of Object.entries(views)){
   const x=context(w,initial(page),false)
   for(const out of [shell(x,fn(x)),chapterDetails(x,b.chapters[0]),eventDetails(x,b.events[0]),results(x,'img')]){
    assert.doesNotMatch(out,/<img src=x/)
   }
  }
 })
 test('全书大纲只在作者视图导出。交接可明确附上目标章章纲',()=>{
  const w=fresh()
  editBook(w,'create',null,{id:'new',title:'码头',outline:'跨卷备注',chapters:[{title:'蝉',id:'one',summary:'当章章纲'},{id:'two',title:'钟',summary:'未来章纲'}]})
  editBook(w,'update','new',{outline:'全卷安排'})
  const b=validateCopy(w).books[0]
  assert.match(outline(b),/全卷安排/)
  assert.doesNotMatch(brief(b,'one'),/全卷安排|当章章纲|未来章纲/)
  assert.match(brief(b,'one',{summary:true}),/当章章纲/)
  assert.doesNotMatch(brief(b,'one',{summary:true}),/全卷安排|未来章纲/)
 })
 test('实际示例在不同截止章节产生预期认知变化和两个独立备选',()=>{
  const w=workspace(),b=w.books[0]
  const current=chapter=>analyze(b,{through:chapter}).knowledge.find(r=>r.who==='yu'&&r.fact==='whistle')?.state
  assert.equal(current('ch7'),'heard')
  assert.equal(current('ch9'),'knows')
  assert.equal(analyze(b).issues.length,1)
  assert.equal(analyze(adopt(b,'early')).issues.length,3)
  assert.equal(analyze(adopt(b,'safe')).issues.length,1)
  assert.doesNotMatch(brief(b,'ch7'),/报馆的第二张底片|旧线打捞|渡船重新开航/)
  const x=context(w,{...initial('branches'),compare:'early'},true)
  assert.match(branches(x),/发生在前因/)
  assert.match(branches(x),/不能当作已知信息/)
 })
