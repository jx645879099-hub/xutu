import {h,icon,btn,ib,tag,select,section,empty,split,id,names,bucket,find,who,fact,ch,chText,time,cp,labels,status,dot,evLink,person,onoff,norm,byId,create,edit,heading} from './ui.mjs'
import {nav,go,del,manage,jump,caption} from './layout.mjs'
import {analyze,impact,materialize,adopt,brief,fingerprint} from './engine.mjs'
const colorOf=(b,e)=>find(b,'lane',e.laneIds[0])?.color||'#799190'
const lanesOf=(b,e)=>e.laneIds.map(k=>find(b,'lane',k)).filter(Boolean).map(l=>`<span class="lane">${dot(l.color)}${h(l.name)}</span>`).join('')
const chapterOrder=(b,es)=>{const idx=new Map(b.chapters.map((c,i)=>[c.id,i]));return es.slice().sort((a,z)=>(idx.get(a.chapterId)??Infinity)-(idx.get(z.chapterId)??Infinity)||a.order-z.order)}
const laneRows=(b,events)=>[...b.lanes,...(!b.lanes.length||events.some(e=>!e.laneIds.length)?[{id:'',color:'#809594',name:'未分线'}]:[])]
function miniMap(b,events){
 if(!events.length)return empty('添加排期事件后，这里会显示各条剧情线',go('board','前往编排','soft','board'))
 const cols=b.chapters.length,rows=laneRows(b,events)
 const width=Math.min(40000,Math.max(cols*47,620))
 const index=new Map(b.chapters.map((c,i)=>[c.id,i]))
 const x=i=>((i+.5)/cols*100).toFixed(4)+'%'
 return `<div class="timeline-chart"><div class="axis"><div>章节</div>${rows.map(l=>`<div title="${h(l.name)}">${dot(l.color)}<span>${h(l.name)}</span></div>`).join('')}</div>
 <div class="scroll-x" data-scroll="mini"><div style="min-width:${width}px">
 <div class="ruler">${b.chapters.map((c,i)=>`<button title="${h(c.title)}" data-act="chapter" data-id="${h(c.id)}" style="left:${x(i)}">${i+1}</button>`).join('')}</div>
 ${rows.map(l=>{
  const clusters=new Map()
  for(const e of events) if(l.id?e.laneIds.includes(l.id):!e.laneIds.length){
   const i=index.get(e.chapterId)
   if(!clusters.has(i))clusters.set(i,[])
   clusters.get(i).push(e)
  }
  const pts=Array.from(clusters.keys()).sort((i,j)=>i-j)
  return `<div class="maprow" style="--tone:${l.color};--span:${100/cols}%">${pts.length>1?`<div class="route" style="left:${x(pts[0])};right:${x(cols-1-pts.at(-1))}"></div>`:''}${pts.map(i=>{
   const es=clusters.get(i),more=es.length>1,txt=`第 ${i+1} 章 · ${es.map(e=>e.title).join(' / ')}`
   return `<button class="node ${es.every(e=>e.status==='written')?'solid':''}" data-act="${more?'chapter':'event'}" data-id="${more?es[0].chapterId:es[0].id}" style="left:${x(i)}" aria-label="${h(txt)}" title="${h(txt)}">${more?es.length:''}</button>`
  }).join('')}</div>`
 }).join('')}</div></div></div>`
}
function issueList(b,arr){
 return arr.map(i=>`<div class="issue"><div>${status(i.level)}</div><div><div>${h(i.message)}</div><div class="refs">${[i.eventId,...i.related].filter(Boolean).map(k=>evLink(b,k)).join('')}</div></div></div>`).join('')
}
function home(x){
 const {b,branch,full:a}=x
 const n=a.events.filter(e=>e.status==='written').length,first=a.events.find(e=>e.status==='plan'),waiting=b.events.filter(e=>e.status==='idea'||(!e.chapterId&&e.status!=='cut'))
 const stats=[['board','章节',b.chapters.length,`${b.lanes.length} 条剧情线`,'board'],['graph','已排事件',a.events.length,`${n} 已写 · ${a.events.length-n} 已定`,'timeline'],['know','人物',b.characters.length,`${b.facts.length} 条信息`,'users'],['threads','待回收',a.threads.filter(t=>['open','late'].includes(t.state)).length,`${a.threads.filter(t=>t.state==='late').length} 项逾期`,'flag']]
 return section(b.title,b.note||'作品总览',branch?go('branches','查看差异','soft','branch'):edit('book',b.id,'编辑作品')+create('chapter','添加章节','primary'))+
 `<div class="stats">${stats.map(([k,title,num,desc,i],j)=>`<button data-act="go" data-id="${k}" class="panel stat"><div class="row"><div class="swatch av${j}">${icon(i,20)}</div>${title}</div><div class="row"><b>${num}</b><small>${desc}</small></div></button>`).join('')}</div>
 <div class="panel wide">${heading('剧情线分布',go('board','进入编排','soft','board'))}${miniMap(b,a.events)}${a.events.length?`<div class="legend"><span><i></i>已写</span><span><i></i>已定计划</span>点击节点查看事件</div>`:''}</div>
 <div class="two"><div class="panel">${heading('接下来',go('brief','写作交接','textlink','file'))}
 ${first?`<div class="nextbox">${jump(b,first.chapterId)}<h3>${evLink(b,first.id)}</h3><p class="limit">${h(first.note||first.effect||'暂无摘要')}</p></div>`:empty('还没有待写的安排',go('board','编排章节','soft'))}
 ${heading(`备选及未排期 · ${waiting.length}`,create('event','记一条','quiet small'))}
 <div class="stack">${waiting.slice(0,4).map(e=>`<div class="row">${status(e.status)}${evLink(b,e.id)}</div>`).join('')||'<p>暂时没有搁置的想法。</p>'}</div></div>
 <div class="panel">${heading('一致性检查',go('check',`查看全部 ${a.issues.length} 项`))}
 ${a.issues.length?issueList(b,a.issues.slice(0,3)):empty('当前没有触发提醒','','check','只检查已登记的事件和依赖。')}
 ${heading(`推演方案 · ${b.branches.length}`,go('branches','进入推演','textlink','branch'))}
 <div class="stack">${b.branches.slice(0,3).map(r=>btn('compare',r.title,'branch','soft',r.id)).join('')||'<p>先建一个方案，再对未写事件做试排。</p>'}</div></div></div>`
}
function card(x,e,lane=''){
 const fixed=x.branch&&e.status==='written'
 return `<button class="eventcard ${e.status} ${x.branch?.changes.some(o=>o.id===e.id)?'changed':''}" data-act="event" draggable="${!fixed}" data-id="${e.id}" data-origin="${lane}" style="--tone:${colorOf(x.b,e)}"><div class="row">${status(e.status)}<small>${h(time(e))}</small>${onoff(fixed,icon('lock',12))}${onoff(x.branch?.changes.some(o=>o.id===e.id),icon('branch',14))}</div><strong>${h(e.title)}</strong>${e.cast.length?`<span>${e.cast.map(k=>h(who(x.b,k))).join('、')}</span>`:''}</button>`
}
function board(x){
 const {b,s,branch}=x, free=!branch, count=Number(s.size),start=s.start
 const cols=b.chapters.slice(start,start+count)
 const rows=laneRows(b,b.events), pool=chapterOrder(b,b.events.filter(e=>!e.chapterId||e.status==='cut'))
 const actions=(free?create('lane')+create('chapter','添加章节','primary'):'')+go('branches','分支推演','quiet','branch')
 const pager=cols.length?`<div class="row pager">
 ${ib('step','上一组','left','-1','',start?'':'disabled')}${select('start',b.chapters.map((c,i)=>[i,`从第 ${i+1} 章开始`]),start,'起始章节')}${ib('step','下一组','right','1','',b.chapters.length>start+count?'':'disabled')}
 ${select('size',[['4','每组 4 章'],['6','每组 6 章'],['10','每组 10 章'],['20','每组 20 章']],s.size,'每组章节数')}<span>共 ${b.chapters.length} 章</span></div>`:''
 const cell=(c,l)=>{
  const evs=b.events.filter(e=>e.status!=='cut'&&e.chapterId===c.id&&(l.id?e.laneIds.includes(l.id):!e.laneIds.length)).sort((a,z)=>a.order-z.order)
  return `<td data-drop="${c.id}" data-lane="${l.id}">${evs.map(e=>card(x,e,l.id)).join('')}${ib('addCell',`添加到${c.title} · ${l.name}`,'plus',c.id,'addcell quiet','data-lane="'+l.id+'"')}</td>`
 }
 return section('章线编排','拖动卡片调整章节和所在剧情线。跨线事件会在多行显示，共用同一条记录。',actions)+
 `<div class="panel boardbox"><div class="panelhead">${pager}${free?btn('paste','批量添加章节','list','small'):''}</div>
 ${cols.length?`<div class="scroll-x" data-scroll="board"><table class="board"><thead><tr><th>剧情线 / 章节</th>${cols.map((c,j)=>`<th><div class="row">第 ${start+j+1} 章${free?`<div class="tight push">${ib('shift','前移本章','left',c.id,'quiet','data-direction="-1" '+(start+j?'':'disabled'))}${ib('shift','后移本章','right',c.id,'quiet','data-direction="1" '+(start+j+1<b.chapters.length?'':'disabled'))}</div>`:''}</div>${btn('chapter',c.title,'','bare',c.id)}<small>${h(c.period)}</small></th>`).join('')}</tr></thead>
 <tbody>${rows.map(l=>`<tr><th>${dot(l.color)}${h(l.name)}${l.id?manage('lane',l,free):free?create('lane','新建','quiet small'):''}</th>${cols.map(c=>cell(c,l)).join('')}</tr>`).join('')}</tbody></table></div>`:empty('先添加章节',free?create('chapter','添加第一章','primary'):btn('selectBranch','返回主线'),'board','只填标题也可以，章纲可以随时补上。')}</div>
 <div class="panel wide">${heading(`未排期与撤下 · ${pool.length}`,create('event','添加备选','soft'))}<div class="pool">${pool.map(e=>card(x,e)).join('')||'<p>还没有未排期事件。</p>'}</div><p class="hint">拖入章节只调整位置，备选仍需在编辑里改为已定。已撤下的事件可在编辑里恢复。</p></div>`
}
function causal(b,events,focus){
 if(!events.length)return ''
 const center=events.find(e=>e.id===focus)||events.reduce((a,v)=>v.needs.length>a.needs.length?v:a)
 const incoming=center.needs.map(k=>find(b,'event',k)).filter(Boolean),outgoing=events.filter(e=>e.needs.includes(center.id))
 const node=(e,mode='')=>`<button class="cause ${mode}" data-act="event" data-id="${e.id}"><small>${chText(b,e.chapterId)} · ${labels[e.status]}</small><strong>${h(e.title)}</strong></button>`
 const col=(arr,label)=>`<div class="causecol">${arr.map(e=>node(e)).join('')||`<span>${label}</span>`}</div>`
 return `<div class="panel wide">${heading('因果链',select('focus',events.map(e=>[e.id,`${chText(b,e.chapterId)} · ${e.title}`]),center.id,'中心事件'))}
 <div class="scroll-x"><div class="causemap">${col(incoming,'未指定前置')}${icon('next',26)}${node(center,'core')}${icon('next',26)}${col(outgoing,'范围内无后续依赖')}</div></div><p class="hint">左侧是指定的前置，右侧是范围内直接依赖它的事件。点击卡片还可查看间接影响。</p></div>`
}
function graph(x){
 const {b,analysis:a,s}=x
 const ordered=s.order==='story'?analyze(b,{mode:s.mode,through:s.through,order:'story'}).events:a.events
 const events=ordered.filter(e=>(!s.actor||e.cast.includes(s.actor))&&(!s.lane||e.laneIds.includes(s.lane)))
 return section('时序与因果','阅读顺序按章排列。故事顺序按故事日和时刻排列，可对照倒叙和插叙。',split('order',[['read','阅读顺序'],['story','故事顺序']],s.order))+
 `<div class="row wrap">${select('actor',[['','全部人物'],...b.characters.map(c=>[c.id,c.name])],s.actor,'筛选人物')}${select('lane',[['','全部剧情线'],...b.lanes.map(c=>[c.id,c.name])],s.lane,'筛选剧情线')}<span>共 ${events.length} 个事件</span></div>`+
 (events.length?causal(b,events,s.focus)+`<div class="storylog">${events.map(e=>`<div class="moment" style="--tone:${colorOf(b,e)}"><div class="when"><strong>${h(s.order==='read'?chText(b,e.chapterId):time(e)||'未定时间')}</strong><small>${h(s.order==='read'?time(e):chText(b,e.chapterId))}</small></div>
 <div class="panel"><div class="panelhead"><h3>${evLink(b,e.id)}</h3>${btn('set','查看因果','map','small quiet',e.id,'data-key="focus"')}</div><div class="row wrap">${status(e.status)}${lanesOf(b,e)}<small>${h([e.place,e.cast.map(k=>who(b,k)).join('、')].filter(Boolean).join(' · '))}</small></div>${e.note?`<p>${h(e.note)}</p>`:''}</div></div>`).join('')}</div>`:empty('当前范围没有已排事件',go('board','前往编排','soft'),'timeline','可以调整筛选，或将排好章节的事件标为已定。'))
}
export {home,board,graph,issueList,lanesOf,chapterOrder}
