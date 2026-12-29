import {h,icon,btn,ib,tag,select,section,empty,split,id,names,bucket,find,who,fact,ch,chText,time,cp,labels,status,dot,evLink,person,onoff,norm,byId,create,edit,heading} from './ui.mjs'
import {nav,go,del,manage,jump,caption} from './layout.mjs'
import {analyze,impact,materialize,adopt,brief,fingerprint} from './engine.mjs'
import {issueList,lanesOf,chapterOrder} from './planning.mjs'
import {diffValue} from './tracking.mjs'
function line(key,html,cls=''){return html?`<div class="dl ${cls}"><div>${h(key)}</div><div>${html}</div></div>`:''}
function eventDetails({b,branch},e){
 const editable=!branch||e.status!=='written',affected=impact(b,e.id)
 const changes=e.gives.map(g=>`<div class="row wrap">${h(who(b,g.who))}${status(g.state)}${h(fact(b,g.fact))}${g.via?`<small>${h(g.via)}</small>`:''}</div>`).join('')
 const actions=`<div class="actions">${editable?edit('event',e.id,'编辑事件','primary'):tag('已写事实受保护','written')}${branch&&byId(branch.changes,e.id)?btn('undoChange','移除改动','undo','',e.id,`data-branch="${branch.id}"`):''}${!branch?del('event',e):''}</div>`
 return `<div class="row wrap">${status(e.status)}${lanesOf(b,e)}${branch?tag(branch.title,'suspects'):''}</div>
 ${line('所在章节',e.chapterId?jump(b,e.chapterId):'未排期')}${line('时间地点',h([time(e),e.place].filter(Boolean).join(' · ')))}
 ${line('在场人物',e.cast.length?h(diffValue(b,e,'cast')):'')}${line('动机',h(e.why),'pre')}${line('经过',h(e.note),'pre')}${line('结果',h(e.effect),'pre')}${line('出处',h(e.source),'pre')}
 ${line('前置事件',e.needs.map(k=>evLink(b,k)).join('　'))}${line('已知要求',e.uses.length?h(diffValue(b,e,'uses')):'')}
 ${line('知情变化',changes)}${line('关系变化',e.relations.length?h(diffValue(b,e,'relations')):'')}
 ${heading(`可能受影响的事件 · ${affected.length}`)}
 <div class="influences">${affected.map(({id,depth,reason})=>`<div class="row wrap">${tag(depth===1?'直接':`间接 · ${depth}`)}${evLink(b,id)}<small>${h(reason)}</small></div>`).join('')||'<p>暂无已登记的后续依赖。</p>'}</div>
 <div class="popfoot">${actions}${editable&&b.chapters.length&&e.status!=='cut'?`<div class="actions">${select('moveTarget',cp(b,'未排期'),e.chapterId,'调整所属章节')}${btn('move','移动','arrows','',e.id)}</div>`:''}</div>`
}
function chapterDetails({b,branch},c){
 const events=chapterOrder(b,b.events.filter(e=>e.chapterId===c.id))
 return `<div class="row">${h(c.period)}${manage('chapter',c,!branch)}</div><p class="pre">${h(c.summary||'暂无章纲')}</p>
 ${heading('章内事件',btn('addCell','添加事件','plus','soft',c.id))}
 <div class="stack">${events.map(e=>`<div class="row wrap">${status(e.status)}${evLink(b,e.id)}<small>${h(time(e))}</small>${lanesOf(b,e)}</div>`).join('')||'<p>这章还没有事件。</p>'}</div>
 <div class="popfoot">${btn('locate','在编排中查看','board','',c.id)}${btn('forBrief','生成交接','file','primary',c.id)}</div>`
}
function results(x,q){
 const {b,branch}=x,low=q.trim().toLowerCase(),found=[]
 const add=(i,title,desc,a,k,more='',text='')=>{
  if(found.length>=90||![title,desc,text].some(v=>v?.toLowerCase().includes(low)))return
  found.push(`<button class="match" data-act="${a}" data-id="${h(k)}" ${more}>${icon(i)}<span>${h(title)}</span><small>${h(desc)}</small>${icon('right',14)}</button>`)
 }
 for(const [k,title,i] of nav)if(k!=='library'||!x.trial)add(i,title,'页面','go',k)
 if(b){
  for(const e of b.events)add('timeline',e.title,chText(b,e.chapterId)+' · '+labels[e.status],'event',e.id,'',[e.note,e.place,e.why,e.effect,e.source,...e.cast.map(v=>who(b,v))].join(' '))
  b.chapters.forEach((c,i)=>add('file',c.title,`第 ${i+1} 章`,'chapter',c.id,'',c.summary))
  for(const t of ['character','fact','thread','lane'])for(const r of b[bucket(t)])add('note',r.name||r.title,names[t],branch?'go':'edit',branch?({character:'know',fact:'know',lane:'board',thread:'threads'})[t]:r.id,`data-type="${t}"`,[r.goal,r.note].join(' '))
  for(const r of b.branches)add('branch',r.title,'推演方案','compare',r.id,'',r.note)
 }
 return found.join('')||empty('没有找到匹配项','','search')
}
function guide(root,x){
 const ref=x.trial?'正式作品库':x.b?`作品「${x.b.title}」（编号 ${x.b.id}）`:'正式作品库'
 return `<p>你继续在 Codex 里说想法，由 Codex 操作叙图。网页会同步保存后的版本。下面这段话可以直接发给新对话。</p>
 <pre class="prompt pre" id="prompt">${h(`请使用本机「叙图」规划器，先读 ${root}\\AGENTS.md，使用该目录的 xutu.cmd 查看${ref}。先看最新版本和已写事实，把尚未定下来的想法放进备选或分支。写入前检查影响，写完告诉我在哪个页面查看。`)}</pre>
 ${btn('copyPrompt','复制给 Codex','copy','primary')}
 ${heading('可以直接这样说')}
 <ul><li>在现有计划上建两种方案，把各自会影响的事件标出来。</li><li>查到第十章，哪些人已经确知消息，谁还只是听说？</li><li>把刚才定下的五章写进规划器，给我一份下一章的交接稿。</li></ul>
 ${caption('本机程序负责存档、查找、计算和展示。需要剧情判断时，在 Codex 对话里提出。网页不会自行调用模型，也不会读取聊天记录。','terminal')}`
}
function historyHtml(list){
 return `<p>这里保留工作区最近的保存前快照。恢复会影响全部作品。</p>`+(list.map(v=>`<div class="historyrow"><b>版本 ${v.rev}</b><span>${h(new Date(v.time).toLocaleString('zh-CN',{hour12:false}))}</span>${btn('restore','恢复','undo','small push',v.id)}</div>`).join('')||empty('还没有历史版本','','history','第一次保存后会在这里出现。'))
}
function parseTitles(raw){
 const lines=raw.replace(/\r/g,'').split('\n').map(t=>t.trim()).filter(Boolean)
 if(!lines.length)throw Error('请先输入章节标题。')
 const parse=line=>line.replace(/^#{1,6}\s*/,'').replace(/^第\s*[〇零一二三四五六七八九十百千万两\d]+\s*[章节回卷]\s*[.:、：.．\-—]?\s*/,'').replace(/^\d+[.、．]\s+/,'').trim()||line
 return lines.map(line=>({id:id(),title:parse(line),summary:'',period:''}))
}
export {eventDetails,chapterDetails,results,guide,historyHtml,parseTitles}
