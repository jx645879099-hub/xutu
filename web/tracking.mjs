import {h,icon,btn,ib,tag,select,section,empty,split,id,names,bucket,find,who,fact,ch,chText,time,cp,labels,status,dot,evLink,person,onoff,norm,byId,create,edit,heading} from './ui.mjs'
import {nav,go,del,manage,jump,caption} from './layout.mjs'
import {analyze,impact,materialize,adopt,brief,fingerprint} from './engine.mjs'
import {issueList,lanesOf,chapterOrder} from './planning.mjs'
function know(x){
 const {b,s,analysis:a,branch}=x
 const people=[{id:'reader',name:'读者'},...b.characters]
 const matrix=new Map(a.knowledge.map(v=>[v.who+'/'+v.fact,v]))
 const cell=(f,p)=>{
  const v=matrix.get(p.id+'/'+f.id),locked=f.forbid.includes(p.id)
  return `<td><button class="kcell" data-act="cell" data-id="${f.id}" data-person="${p.id}" aria-label="${h(p.name+' · '+f.name+' · '+(labels[v?.state]||'未记录'))}">${locked?icon('lock',13):''}${v?status(v.state):'<span>—</span>'}${v?`<small>${chText(b,find(b,'event',v.eventId)?.chapterId)}</small>`:''}</button></td>`
 }
 return section('人物与知情','角色按故事时间，读者按阅读顺序。点击表格追溯每条消息的来源。',branch?'':create('character')+create('fact','添加信息','primary'))+
 `<div class="panel matrix">${heading('知情表',`<small>${icon('lock',14)} 不应知情　 — 未记录</small>`)}
 ${b.facts.length?`<div class="scroll-x" data-scroll="knowledge"><table class="knowledge"><thead><tr><th>信息</th>${people.map((p,i)=>`<th><div class="row">${person(p.name,i)}${h(p.name)}</div></th>`).join('')}</tr></thead><tbody>${b.facts.map(f=>`<tr><th><div class="row"><span>${h(f.name)}</span>${manage('fact',f,!branch)}</div>${f.note?`<small>${h(f.note)}</small>`:''}</th>${people.map(p=>cell(f,p)).join('')}</tr>`).join('')}</tbody></table></div>`:empty('还没有跟踪的信息',branch?'':create('fact','添加信息','soft'),'eye','先登记一条消息，再在事件里指定谁听说、怀疑或证实了它。')}</div>
 <div class="section below"><h2>人物档案 · ${b.characters.length}</h2></div>
 <div class="bookgrid">${b.characters.map((r,i)=>`<div class="panel profile"><div class="row">${person(r.name,i+1)}<h3>${h(r.name)}</h3>${manage('character',r,!branch)}</div><div class="meta">当前目标</div><div class="pre">${h(r.goal||'尚未登记')}</div><p class="pre">${h(r.note)}</p>${btn('cast','查看出场','timeline','textlink',r.id)}</div>`).join('')||empty('还没有人物',branch?'':create('character','添加人物','soft'),'users')}</div>`
}
function cellDetails({b,s,analysis:a},f,p){
 const evt=p==='reader'?a.events:analyze(b,{...s,order:'story'}).events
 const changes=evt.flatMap(e=>e.gives.filter(g=>g.who===p&&g.fact===f.id).map(g=>({e,g})))
 return heading(f.name)+`<p>${h(f.note)}</p>`+onoff(f.forbid.includes(p),caption('这个人被标为不应知情。','lock','warn'))+
 (changes.length?changes.map(({e,g})=>`<div class="change"><div class="row wrap">${status(g.state)}${evLink(b,e.id)}<small>${chText(b,e.chapterId)} · ${labels[e.status]}</small></div><p>${h(g.via||'未注明来源')}</p></div>`).join(''):empty('所选范围内没有记录','','eye'))+
 `<div class="actions">${btn('give','登记知情变化','plus','soft',f.id,`data-person="${p}"`)}</div>`
}
function relations({b,s,analysis:a}){
 const events=analyze(b,{...s,order:'story'}).events
 const tracks=new Map(),key=r=>JSON.stringify([r.from,r.to,r.axis])
 for(const e of events) for(const r of e.relations){
  if(!tracks.has(key(r))) tracks.set(key(r),[])
  tracks.get(key(r)).push({e,r})
 }
 const current=a.relations.filter(r=>!s.pair||r.from===s.pair||r.to===s.pair)
 return section('关系变化','同一对人物可以有不同的态度。每一条变化都能追溯到具体事件。',select('pair',[['','全部人物'],...b.characters.map(c=>[c.id,c.name])],s.pair,'人物关系筛选'))+
 (current.length?`<div class="relgrid">${current.map((r,i)=>`<article class="panel relation"><div class="row wrap">${person(who(b,r.from),i)}<b>${h(who(b,r.from))}</b>${icon('next')}${person(who(b,r.to),i+1)}<b>${h(who(b,r.to))}</b>${tag(r.axis,'written')}</div><div class="currentrel">${h(r.value)}</div>
 <div class="changes">${tracks.get(key(r)).map(({e,r})=>`<div class="change"><div class="row wrap"><small>${chText(b,e.chapterId)}</small>${status(e.status)}${evLink(b,e.id)}</div><p>${h(r.value)}</p></div>`).join('')}</div></article>`).join('')}</div>`:empty('当前没有关系变化',b.characters.length<2?go('know','添加人物','soft'):create('event','在事件里记录','soft'),'link','在事件的关系变化中填写双方、变化维度和具体态度。'))
}
function threads({b,analysis:a,branch}){
 const states=new Map(a.threads.map(t=>[t.id,t.state]))
 const idx=new Set(a.events.map(e=>e.id))
 const milestone=(k,label)=>{
  const e=find(b,'event',k)
  return `<div class="mile ${idx.has(k)?'hit':''}"><small>${label} · ${e?chText(b,e.chapterId):'待安排'}</small>${evLink(b,k)}${e&&!idx.has(k)?`<small>${labels[e.status]} · 范围外</small>`:''}</div>`
 }
 return section('伏笔追踪','按章节顺序显示埋设、推进和回收。浅色节点尚未进入当前范围。',branch?'':create('thread','添加伏笔','primary'))+
 (b.threads.length?`<div class="stats compact">${['waiting','open','paid','late'].map(k=>`<div class="panel row">${status(k)}<b>${a.threads.filter(t=>t.state===k).length}</b></div>`).join('')}</div>`+
 b.threads.map(t=>`<div class="panel wide thread"><div class="panelhead"><div class="row wrap">${status(states.get(t.id))}<h3>${h(t.title)}</h3>${t.due?`<small>最迟 ${chText(b,t.due)}</small>`:''}</div>${manage('thread',t,!branch)}</div>
 <div class="scroll-x"><div class="milestones">${milestone(t.plant,'埋设')}${t.steps.map(k=>milestone(k,'推进')).join('')}${milestone(t.payoff,'回收')}</div></div>${t.note?`<p>${h(t.note)}</p>`:''}</div>`).join(''):empty('还没有伏笔',branch?'':create('thread','添加伏笔','soft'),'flag','关联埋设的事件和预期回收章节，就可以跟踪是否超期。'))
}
function check({b,analysis:a,s}){
 const arr=a.issues.filter(i=>!s.severity||i.level===s.severity)
 return section('一致性检查','按已登记的前置、知情变化、信息限制和伏笔检查。点击事件可定位原因。',select('severity',[['','全部提醒'],['error','冲突'],['warn','待核'],['info','提示']],s.severity,'筛选严重性'))+
 `<div class="panel">${heading(`检查了 ${a.events.length} 个事件`,['error','warn','info'].map(k=>tag(labels[k]+' '+a.issues.filter(i=>i.level===k).length,k)).join(''))}${arr.length?issueList(b,arr):empty(!a.events.length?'当前范围没有已排事件':'当前筛选下没有提醒',go('board','返回编排','soft'),'check','程序只校验已登记的结构，人物动机和节奏仍需一起判断。')}</div>`
}
function briefView({b,s,branch}){
 const target=s.target
 const actions=btn('copyBrief','复制','copy')+btn('downloadBrief','导出 Markdown','download','primary')
 return section('写作交接','按指定章节整理前情、知情范围、人物关系和本章安排。',target?actions:'')+
 (target?`<div class="row wrap">${select('target',cp(b,null),target,'交接章节')}${split('planned',[['no','前情仅已写'],['yes','前情含已定计划']],s.planned)}${find(b,'chapter',target)?.summary?split('summary',[['no','仅事件'],['yes','附本章章纲']],s.summary):''}</div>
 ${branch?caption('正在生成「'+h(branch.title)+'」的试排稿，尚未采用。','branch','warn'):''}
 <pre id="brieftext" class="panel wide pre">${h((branch?'# 试排方案 · '+branch.title+'（尚未采用）\n\n':'')+brief(b,target,{planned:s.planned==='yes',summary:s.summary==='yes'}))}</pre>`:empty('需要先添加章节',go('board','前往编排','soft'),'file'))
}
const fields={title:'标题',chapterId:'章节',order:'章内顺序',status:'状态',day:'故事日',at:'时刻',place:'地点',note:'经过',why:'动机',effect:'结果',source:'出处',laneIds:'剧情线',cast:'人物',needs:'前置',uses:'使用消息',gives:'知情变化',relations:'关系变化'}
function diffValue(b,e,k){
 if(!e)return '—'
 let v=e[k]
 if(k==='chapterId')return chText(b,v,true)
 if(k==='status')return labels[v]||v
 if(Array.isArray(v))return v.map(t=>{
  if(k==='laneIds')return find(b,'lane',t)?.name||t
  if(k==='cast')return who(b,t)
  if(k==='needs')return find(b,'event',t)?.title||t
  if(k==='relations')return `${who(b,t.from)} → ${who(b,t.to)} · ${t.axis} · ${t.value}`
  return [who(b,t.who),fact(b,t.fact),labels[t.state],t.via].filter(Boolean).join(' · ')
 }).join('，')||'—'
 return String(v??'')||'—'
}
function changeView(b,r,base){
 const ref=find(base,'event',r.id)
 const keys=Object.keys(fields).filter(k=>JSON.stringify(ref?.[k])!==JSON.stringify(r[k])&&!!(ref||diffValue(b,r,k)!=='—'))
 return `<div class="changebox">${heading(r.title,`${ref?tag('修改','heard'):tag('新增','written')}`)}
 <table class="diff"><thead><tr><th>变动</th><th>当前主线</th><th>这个方案</th></tr></thead><tbody>${keys.map(k=>`<tr><th>${fields[k]}</th><td>${h(diffValue(base,ref,k))}</td><td>${h(diffValue(b,r,k))}</td></tr>`).join('')}</tbody></table></div>`
}
const issueKey=i=>[i.code,i.eventId,i.message].join('\u001f')
function branches(x){
 const {main:b,s,branch}=x
 const active=find(b,'branch',s.compare)||branch||b.branches[0],base=analyze(b),stamp=fingerprint(b)
 let top=section('分支推演','只在方案中改动未写事件。采用前先核对变化、冲突和可能受影响的后续。',create('branch','新建方案','primary'))
 if(!active)return top+empty('为下一种走法留个副本',create('branch','建立第一个方案','soft'),'branch','创建后进入试排，主线和已写事实保持原样。')
 const k=active.id,current=branch?.id===k,stale=active.base!==stamp
 let view,err=''
 try{view=norm(materialize(b,k))}catch(e){err=e.message}
 const result=view?analyze(view):null
 const before=new Set(base.issues.map(issueKey)),after=new Set(result?.issues.map(issueKey))
 const plus=result?.issues.filter(i=>!before.has(issueKey(i)))||[],minus=result?base.issues.filter(i=>!after.has(issueKey(i))):[]
 const others=new Set()
 if(view)for(const r of active.changes)for(const i of [...impact(b,r.id),...impact(view,r.id)])if(!byId(active.changes,i.id))others.add(i.id)
 const mainButton=branch?btn('selectBranch','返回主线','undo'):''
 const options=b.branches.map(r=>`<button class="scheme ${k===r.id?'on':''}" data-act="compare" data-id="${r.id}"><div class="row">${icon('branch',16)}<strong>${h(r.title)}</strong></div><small>${r.changes.length} 项改动 · ${r.base!==stamp?'需复核':branch?.id===r.id?'试排中':'尚未采用'}</small></button>`).join('')
 return top+`<div class="schemes">${options}</div><div class="panel wide">
 <div class="panelhead"><div class="row wrap"><h3>${h(active.title)}</h3>${current?tag('正在试排','written'):''}${manage('branch',active)}</div><div class="actions">${mainButton}
 ${stale?btn('rebase','重新以当前主线为准','refresh','',k,err?'disabled':''):btn('try','进入试排','board','soft',k)+btn('adopt','采用方案','tick','primary',k,!active.changes.length?'disabled':'')}</div></div>
 <p>${h(active.note)}</p>
 ${stale?caption('主线有过修改，本方案已过期。请逐项核对下方对比。重新确认会保留方案中每条完整的事件记录。'+h(err),'alert','warn'):''}
 ${view?`<div class="summaryline">${[['改动事件',active.changes.length],['可能受影响',others.size],['新增提醒',plus.length],['消除提醒',minus.length]].map(([t,n])=>`<div><small>${t}</small><b>${n}</b></div>`).join('')}</div>
 ${plus.length?heading('新增提醒')+issueList(view,plus):''}${minus.length?heading('消除提醒')+issueList(b,minus):''}
 ${others.size?`<div class="refs">关注后续 ${Array.from(others).map(id=>evLink(view,id)).join('')}</div>`:''}`:''}
 ${active.changes.map(r=>`<div class="changegroup">${changeView(view||b,r,b)}<div class="actions">${btn('undoChange','移除这项改动','undo','quiet small',r.id,'data-branch="'+k+'"')}${stale?'':btn('editChange','编辑这项改动','edit','soft small',r.id,'data-branch="'+k+'"')}</div></div>`).join('')||empty('还没有改动',stale?'':btn('try','去章线编排','board','soft',k),'branch','进入试排后可移动、新增、修改或撤下事件。')}</div>`
}
export {know,cellDetails,relations,threads,check,briefView,branches,diffValue}
