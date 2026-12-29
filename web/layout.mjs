import {h,icon,btn,ib,tag,select,section,empty,split,id,names,bucket,find,who,fact,ch,chText,time,cp,labels,status,dot,evLink,person,onoff,norm,byId,create,edit,heading} from './ui.mjs'
const nav=[
 ['library','作品库','books'],['home','作品总览','home'],['outline','大纲与章纲','list'],['board','章线编排','board'],['graph','时序与因果','timeline'],
 ['know','人物与知情','users'],['relations','关系变化','link'],['threads','伏笔追踪','flag'],
 ['branches','分支推演','branch'],['check','一致性检查','check'],['brief','写作交接','file'],['tools','数据与版本','db']
]
const go=(where,label,c='textlink',i='')=>btn('go',label,i,c,where)
const del=(t,r)=>ib('delete','删除'+names[t],'remove',r.id,'quiet danger',`data-type="${t}"`)
const manage=(type,r,active=true)=>active?`<div class="actions tight">${edit(type,r.id,'','quiet')}${del(type,r)}</div>`:''
const jump=(b,k)=>btn('chapter',chText(b,k,true),'','textlink',k)
const caption=(text,i='info',cls='')=>`<div class="notice ${cls}">${icon(i)}<div>${text}</div></div>`
function shell(x,content){
 const {s,b,books,trial,rev,branch,analysis:a}=x
 const active=s.page, bookPage=!['library','tools'].includes(active)
 const scoping=['graph','know','relations','threads','check'].includes(active)
 const title=nav.find(n=>n[0]===active)[1]
 const switcher=b?`<div class="picker">${icon('book')}${trial?`<span>${h(b.title)}</span>`:select('book',books.map(r=>[r.id,r.title]),b.id,'切换作品')}${trial?'':icon('down',15)}</div>`:`<div class="no-book">${icon('folder')} 暂无作品</div>`
 let menu=nav.map(([code,label,i],j)=>{
  let ct=code==='check' && a?.issues.length || (code==='branches'&&b?.branches.length)
  return (['home','know','branches','tools'].includes(code)?`<div class="group">${({home:'编排',know:'追踪',branches:'推演',tools:'工作区'})[code]}</div>`:'')+
   `<button class="nav ${active===code?'current':''}" ${active===code?'aria-current="page"':''} data-act="${trial&&code==='library'?'leave':'go'}" data-id="${code}" ${!b&&j>0&&code!=='tools'?'disabled':''}>${icon(i)}${trial&&code==='library'?'退出示例':label}${ct?`<span class="badge ${code}">${ct}</span>`:''}</button>`
 }).join('')
 return `<div class="frame"><div class="shade" data-act="menu"></div>
 <aside id="rail"><div class="brand"><img src="/mark.svg" alt="" width="36" height="36"><strong>叙图</strong><small>剧情规划器</small></div>
 ${switcher}<nav aria-label="主导航">${menu}</nav>
 <div class="foot"><button data-act="guide">${icon('terminal',16)} 与 Codex 协作 ${icon('right',14)}</button><div class="conn"><i></i>${trial?'示例 · 临时保存':`本机 · 版本 ${rev}`}</div></div></aside>
 <main><header class="bar"><div class="crumb">${ib('menu','切换导航','menu','','quiet mob')}${bookPage?`<span>${h(b.title)}</span>${icon('right',14)}`:'<span>本地工作区</span>'+icon('right',14)}<strong>${title}</strong></div>
 <div class="actions">${b?`<button class="search-btn" data-act="search">${icon('search',16)}<span>搜索作品</span><kbd>Ctrl K</kbd></button>`:''}${ib('guide','协作说明','terminal','','quiet')}${!trial?ib('history','版本记录','history','','quiet'):''}
 ${b&&bookPage&&active!=='branches'?create('event','新事件','primary top-add'):''}</div></header>
 <div id="live" hidden></div>
 ${trial?`<div class="demo-bar">${icon('idea',17)}<b>示例模式</b><span>修改只在当前页面生效，刷新或退出会重置。</span>${btn('leave','退出示例','close','small')}</div>`:''}
 <div class="content">
 ${bookPage&&b.branches.length&&active!=='branches'?`<div class="branchead ${branch?'running':''}">${icon('branch',17)}${select('branch',[['','主线'],...b.branches.map(r=>[r.id,r.title])],branch?.id||'','方案预览')}${branch?`<span>试排中 · 只改本方案的事件</span>${go('branches','对比差异')}${btn('selectBranch','返回主线','','small')}`:go('branches',`比较 ${b.branches.length} 个方案`)} </div>`:''}
 ${scoping?`<div class="filters">${split('mode',[['plan','含已定计划'],['written','仅已写事实']],s.mode)}<label>截至 ${select('through',cp(b),s.through,'截至章节')}</label></div>`:''}
 ${content}</div></main></div>`
}
function artwork(){
 const lines=[['#087365','M14 172H97Q117 172 134 155L179 110Q191 98 217 98H302Q323 98 342 117L395 170Q407 182 427 182H579',[ [60,172],[152,137],[243,98],[324,103],[441,182],[532,182] ]],['#c88638','M30 232H134Q151 232 167 216L249 134Q270 113 289 134L372 217Q389 234 412 234H551',[[93,232],[185,198],[268,124],[362,207],[465,234]]],['#739990','M16 65H94Q113 65 128 80L204 156Q221 173 241 173H276Q295 173 311 157L404 64Q418 50 436 50H563',[[77,65],[152,104],[260,173],[352,116],[458,50],[518,50]]],['#6173a0','M72 271H212Q233 271 247 257L316 188Q333 171 350 171H364Q381 171 396 156L445 107Q463 89 482 89H582',[[154,271],[277,227],[352,171],[432,120],[504,89]]]]
 return `<svg class="art" aria-hidden="true" viewBox="0 0 590 310" fill="none"><defs><pattern id="gr" width="21" height="21" patternUnits="userSpaceOnUse"><circle cx="3" cy="3" r="1.1" fill="#91a999" opacity=".55"/></pattern><linearGradient id="fade"><stop stop-color="white" stop-opacity="0"/><stop offset=".19" stop-color="white"/><stop offset=".85" stop-color="white"/><stop offset="1" stop-color="white" stop-opacity="0"/></linearGradient><mask id="wash"><rect width="100%" height="100%" fill="url(#fade)"/></mask></defs>
 <g mask="url(#wash)"><rect width="100%" height="100%" fill="url(#gr)"/>
 ${[77,152,268,352,441,518].map(x=>`<path d="M${x} 32v244" stroke="#c5d8cc" stroke-dasharray="3 5"/>`).join('')}
 ${lines.map(([color,d,p])=>`<path d="${d}" stroke="#eaf2e8" stroke-width="10"/><path d="${d}" stroke="${color}" stroke-width="4" stroke-linecap="round"/>${p.map(([x,y])=>`<circle cx="${x}" cy="${y}" r="6" fill="#fcfcf5" stroke="${color}" stroke-width="3.5"/>`).join('')}`).join('')}</g>
 ${[[147,52,'起点','#136e60'],[311,74,'交汇','#32695d'],[423,263,'回收','#926027']].map(([x,y,t,col])=>`<g transform="translate(${x} ${y})"><rect x="-33" y="-15" rx="8" width="66" height="30" fill="#ffffff" stroke="#d5e4d9"/><text x="0" y="5" text-anchor="middle" fill="${col}" font-weight="600" font-size="14">${t}</text></g>`).join('')}
 <circle cx="352" cy="171" r="25" fill="#0d7964" opacity=".12"/><circle cx="352" cy="171" r="12" fill="#0c7561" stroke="#fff" stroke-width="4"/></svg>`
}
function library(x){
 const {books,activeId}=x
 const actions=`${create('book','新建作品','primary')}${btn('trial','体验示例','go')}${btn('import','导入 JSON','upload','quiet')}`
 return `<section class="hero ${books.length?'mini':''}"><div class="intro"><div class="kicker">${icon('books',17)} 本地作品库</div><h1>${books.length?'我的作品':'从一张空白章纲开始'}</h1><p>${books.length?`共 ${books.length} 部作品，选择一部继续编排。`:'把章节、人物和伏笔排在一起，改动前先试试另一种走法。'}</p><div class="actions">${actions}</div></div>${artwork()}</section>
 ${books.length?`${heading('全部作品',go('tools','数据与版本','quiet','db'))}<div class="bookgrid">${books.map((r,j)=>`<article class="panel bookcard"><div class="row"><div class="swatch av${j%5}">${icon('book',25)}</div>${r.id===activeId?tag('当前作品','written'):''}<div class="push">${ib('edit','修改作品','edit',r.id,'quiet','data-type="book"')}${del('book',r)}</div></div>
 <h3>${h(r.title)}</h3><p class="limit">${h(r.note||'暂无简介')}</p><div class="row border"><span>${r.chapters?.length||0} 章 · ${r.events?.length||0} 个事件</span>${btn('openBook','打开','next','soft push',r.id)}</div></article>`).join('')}</div>`:
 `<div class="section below"><h2>先看一遍怎么用</h2>${tag('示例不会写入作品库','gray')}</div>
 <div class="features">${[['board','board','按章节排剧情','横着看章节，竖着看剧情线。拖动事件卡，试试换个位置。'],['users','know','查清谁知道什么','把时间切到任意一章，分别查看每个人和读者掌握的消息。'],['branch','branches','比较两种走法','同一件事提前三章，哪些前提会落空？两个方案可以直接对照。']].map(([i,k,title,text],j)=>`<button class="panel feature" data-act="trial" data-id="${k}"><div class="row"><div class="swatch av${j}">${icon(i,23)}</div>${icon('right',16)}</div><h3>${title}</h3><p>${text}</p></button>`).join('')}</div>`}
 <div class="pair panel"><div class="swatch">${icon('terminal',23)}</div><div><h3>在 Codex 里讨论，在这里看结果</h3><p>讨论定下来的安排可以直接写回本机，网页会跟着更新。无需配置 API。</p></div>${btn('guide','查看协作方式','right','push')}</div>`
}
function toolsView(x){
 const {b,books,trial,rev}=x
 if(trial)return section('数据与版本')+empty('正在使用临时示例',btn('leave','退出示例','close'),'lock','正式作品库和历史版本均未变动。退出后可以管理正式数据。')
 return section('数据与版本',`本地工作区 · ${books.length} 部作品 · 当前版本 ${rev}`)+`<div class="toolgrid">${[
 ['download','导出备份','完整 JSON 包含所有作品、备选事件和分支，可在其他副本中导入。',btn('backup','导出全部 JSON','download','primary')+(b?btn('backup','仅导出当前作品','book','','one'):'')],
 ['upload','导入作品','读取叙图导出的 JSON。遇到同编号的作品会新增为副本，保留原有内容。',btn('import','选择 JSON 文件','upload')],
 ['history','版本记录','保存时保留上一版。恢复会一起还原所有作品，恢复前的内容也会备份。',btn('history','浏览历史版本','history')],
 ['terminal','与 Codex 协作','网页与命令行共用一份本地数据。让 Codex 读取进度、试排或更新章纲。',btn('guide','协作说明','terminal')],
 ['power','本机服务','关闭标签页后服务仍在本机运行。停止后可再次双击启动程序打开。',btn('stop','停止服务','power','danger')]
 ].map(([i,n,t,actions])=>`<div class="panel tool"><div class="swatch">${icon(i,22)}</div><h3>${n}</h3><p>${t}</p><div class="actions">${actions}</div></div>`).join('')}</div>`
}
export {nav,go,del,manage,jump,caption,shell,library,toolsView}
