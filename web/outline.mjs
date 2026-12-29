import {h,icon,btn,ib,tag,select,section,empty,split,id,names,bucket,find,who,fact,ch,chText,time,cp,labels,status,dot,evLink,person,onoff,norm,byId,create,edit,heading} from './ui.mjs'
import {nav,go,del,manage,jump,caption} from './layout.mjs'
import {analyze,impact,materialize,adopt,brief,fingerprint} from './engine.mjs'
import {issueList,lanesOf,chapterOrder} from './planning.mjs'
function outlineView({b,s,branch}){
 const start=s.outStart,size=Number(s.outSize),cs=b.chapters.slice(start,start+size)
 const eventGroups=new Map(cs.map(c=>[c.id,[]]))
 for (const e of b.events)if(eventGroups.has(e.chapterId)&&e.status!=='cut')eventGroups.get(e.chapterId).push(e)
 const browse=cs.length?`<div class="row wrap pager">${ib('outStep','上一段','left','-1','',start?'':'disabled')}${select('outStart',b.chapters.map((c,i)=>[i,`从第 ${i+1} 章开始`]),start,'章纲起始章节')}${ib('outStep','下一段','right','1','',start+size<b.chapters.length?'':'disabled')}${select('outSize',[[5,'每段 5 章'],[10,'每段 10 章'],[20,'每段 20 章'],[50,'每段 50 章']],size,'每段章节数')}<span>共 ${b.chapters.length} 章</span></div>`:''
 const actions=btn('authorExport','全书 Markdown','download')+(branch?'':btn('paste','批量添加章节','list')+create('chapter','添加章节','primary'))
 const renderChapter=(c,i)=>{
  const es=eventGroups.get(c.id).sort((e,f)=>e.order-f.order)
  return `<article class="panel chaprow"><div class="panelhead"><div class="row wrap"><b class="number">第 ${start+i+1} 章</b><h3>${btn('chapter',c.title,'','bare',c.id)}</h3><small>${h(c.period)}</small></div><div class="actions">${branch?'':edit('chapter',c.id,'编辑章纲','quiet small')}${btn('forBrief','交接','file','soft small',c.id)}</div></div>
  <div class="pre summary">${h(c.summary||(!es.length?'本章还没有安排。':''))}</div>
  ${s.outStyle==='full'||!c.summary?`<div class="beatlist">${es.map(e=>`<div class="beat"><div class="row wrap">${status(e.status)}${evLink(b,e.id)}${lanesOf(b,e)}</div>${s.outStyle==='full'?`<p class="pre">${h([e.note,e.effect].filter(Boolean).join('\n'))}</p>`:''}</div>`).join('')}</div>`:''}
  <div class="row wrap">${btn('addCell','添加事件','plus','quiet small',c.id)}${btn('locate','查看编排','board','quiet small',c.id)}</div></article>`
 }
 return section('大纲与章纲','按一组章节连续阅读。全书导出含作者备注、未来安排和备选，单章交接单独生成。',actions)+
 `<div class="panel summarypanel">${heading('全书大纲',branch?'':edit('book',b.id,'编辑大纲','quiet small'))}${b.outline?`<div class="pre outline">${h(b.outline)}</div>`:'<p>还没有全书大纲。可以先排章节，也可以让 Codex 把讨论结果整理到这里。</p>'}</div>`+
 (branch?caption('试排仅替换事件。全书大纲与章纲仍显示主线记录，采用后需核对文字。','branch','warn'):'')+
 (cs.length?`<div class="outtools panelhead">${browse}${split('outStyle',[['short','简要'],['full','含事件详情']],s.outStyle)}</div><div class="chapterlist">${cs.map(renderChapter).join('')}</div>`+
 (b.chapters.length>size?`<div class="outbottom">${btn('outStep','上一段','left','','-1',start?'':'disabled')}${btn('outStep','下一段','right','soft','1',start+size<b.chapters.length?'':'disabled')}</div>`:''):empty('从第一章开始',branch?'':create('chapter','添加章节','soft'),'file'))
}
export {outlineView}
