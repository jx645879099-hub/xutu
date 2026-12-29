import {h,icon,btn,ib,tag,select,section,empty,split,id,names,bucket,find,who,fact,ch,chText,time,cp,labels,status,dot,evLink,person,onoff,norm,byId,create,edit,heading} from './ui.mjs'
import {nav,go,del,manage,jump,caption} from './layout.mjs'
import {analyze,impact,materialize,adopt,brief,fingerprint} from './engine.mjs'
import {library,toolsView,shell} from './layout.mjs'
import {home,board,graph} from './planning.mjs'
import {know,relations,threads,check,briefView,branches,cellDetails} from './tracking.mjs'
import {makeDemo} from './demo.mjs'
import {editRecord} from './editor.mjs'
import {eventDetails,chapterDetails,results,guide,historyHtml,parseTitles} from './details.mjs'
import {initial,context,putRecord,removeRecord,validateCopy,moveTo,cloneImport} from './model.mjs'
import {outlineView} from './outline.mjs'
import {outline} from './export.mjs'
const $=q=>document.querySelector(q)
const app=$('#app'),popup=$('#popup')
const pages={library,home,outline:outlineView,board,graph,know,relations,threads,branches,check,brief:briefView,tools:toolsView}
let ws=null,trial=null,s=initial(),x,root='',saving=false,stopped=false,checking=false,drag=null,confirmFn=null,toastTimer,noticeText='',pendingFile=false
const current=()=>trial||ws
const active=w=>byId(w.books,w.activeId)
function toast(message,problem=false){
 const t=$('#toast')
 clearTimeout(toastTimer)
 t.textContent=message
 t.className='visible'+(problem?' problem':'')
 toastTimer=setTimeout(()=>{t.className=''},problem?5500:2200)
}
function live(txt=''){
 noticeText=txt
 const n=$('#live')
 if(n){n.textContent=txt;n.hidden=!txt}
}
function error(err){
 const msg=err?.message||String(err)
 if(popup.open){
  const n=$('#poperror')
  if(n){n.textContent=msg;n.hidden=false;n.scrollIntoView({block:'nearest'});return}
 }
 toast(msg,true)
}
async function api(route,body,method='POST'){
 let r
 try{r=await fetch('/api/'+route,body===undefined?{cache:'no-store'}:{method,headers:{'Content-Type':'application/json','X-Xutu':'1'},body:JSON.stringify(body)})}
 catch{throw Error('本机服务暂时不可用，请双击启动叙图后重试。')}
 const value=await r.json()
 if(!r.ok)throw Error(value.error||'操作没有完成。')
 return value
}
function paint(reset=false){
 const saved=reset?[]:Array.from(document.querySelectorAll('[data-scroll]'),node=>[node.dataset.scroll,node.scrollLeft,node.scrollTop])
 x=context(current(),s,!!trial)
 document.title=(x.b&&!['library','tools'].includes(s.page)?x.b.title+' · ':'')+nav.find(n=>n[0]===s.page)[1]+' · 叙图'
 app.innerHTML=shell(x,pages[s.page](x))
 live(noticeText)
 if(reset)window.scrollTo(0,0)
 for(const [k,l,t] of saved){const n=$(`[data-scroll="${k}"]`);if(n){n.scrollLeft=l;n.scrollTop=t}}
}
function close(){popup.close();confirmFn=null}
function show(title,html,wide=false){
 popup.className=wide?'big':''
 popup.innerHTML=`<div class="pophead"><h2>${h(title)}</h2>${ib('close','关闭','close','','quiet')}</div><div class="popbody">${html}<div id="poperror" role="alert" hidden></div></div>`
 popup.setAttribute('aria-label',title)
 if(!popup.open)popup.showModal()
 popup.scrollTop=0
}
function confirmBox(title,html,label,fn,danger=false){
 confirmFn=fn
 show(title,`<div>${html}</div><div class="popfoot"><div></div><div class="actions">${btn('close','取消')}${btn('confirm',label,'',danger?'destructive':'primary')}</div></div>`)
}
function goto(page){
 if(!Object.hasOwn(pages,page))return
 close()
 s.page=page
 paint(true)
}
function selectBranch(k){
 const br=k&&find(x.main,'branch',k)
 if(k&&(!br||br.base!==fingerprint(x.main))){
  s.branch='';s.compare=k;goto('branches')
  throw Error('主线已变化，需要核对方案。')
 }
 s.branch=k
 s.compare=k||s.compare
}
function checkBusy(){if(saving)throw Error('正在保存，请稍候。')}
async function save(next,msg,after,action){
 checkBusy()
 validateCopy(next,action)
 saving=true
 try{
  if(trial){next.rev++;trial=next}
  else{ws=await api('workspace',next,'PUT');live('')}
  if(after)after()
  close()
  paint()
  toast((trial?'示例 · ':'')+(msg||'已保存'))
 }finally{saving=false}
}
function change(mutator,msg,after,action){
 const w=structuredClone(current())
 mutator(w,active(w))
 return save(w,msg,after,action)
}
function editObject(type,k='',defaults={}){
 if(s.branch&&type!=='event'&&type!=='branch')throw Error('试排仅能改动事件，请先返回主线。')
 const record=k?(type==='book'?byId(current().books,k):find(x.b,type,k)):null
 if(k&&!record)throw Error('未找到这条记录。')
 if(s.branch&&record?.status==='written')throw Error('方案中不能修改已写事件。')
 const original=current()
 close()
 editRecord({type,book:x.b,record,defaults,branch:!!s.branch,onSave:async r=>{
  if(current()!==original)throw Error('版本已更新，请先保留输入，再重新打开编辑。')
  await change(w=>putRecord(w,s,type,r),'已保存'+names[type],()=>{
   if(type==='book'&&!k){s=initial('home');window.scrollTo(0,0)}
   if(type==='branch'&&!k){s.compare=r.id;s.branch=r.id;s.page='board';window.scrollTo(0,0)}
   if(type==='chapter'&&!k&&s.page==='outline')s.outStart=Math.floor(x.b.chapters.length/Number(s.outSize))*Number(s.outSize)
   if(type==='chapter'&&!k&&s.page==='board')s.start=Math.floor((x.b.chapters.length)/Number(s.size))*Number(s.size)
  })
 }})
}
function removeObject(type,k){
 const record=type==='book'?byId(current().books,k):find(x.main,type,k)
 if(!record)throw Error('未找到该记录。')
 if(s.branch&&type!=='branch')throw Error('试排时只能撤下方案内的事件。')
 const extra=type==='book'?'会同时移除其中的所有章节、人物和方案。':type==='branch'?'试排改动会一起移除，主线保持原样。':'有其他记录引用时会阻止删除。'
 confirmBox('删除'+names[type],`<p>确认删除「${h(record.name||record.title)}」？${extra}</p>`,'确认删除',()=>change(w=>removeRecord(w,type,k),'已删除'+names[type],()=>{
  if(type==='book')s=initial('library')
 },'delete'),true)
}
function moveEvent(k,to,lane,origin){
 const ev=find(x.b,'event',k),e=moveTo(x,ev,to,lane,origin)
 if(JSON.stringify(e)===JSON.stringify(ev)){close();return}
 const apply=()=>change(w=>putRecord(w,s,'event',e),'已调整事件位置')
 const text=`将「${h(ev.title)}」移到${h(chText(x.b,to,true))}。原有的故事日和时刻不变。`
 if(ev.status==='cut'){editObject('event',k);return}
 if(ev.status==='written'||!to){
  confirmBox('确认移动',`<p>${text}</p><p>${!to?'未排期的事件将退出分析和交接。':'这条事件已写，会影响主线和现有方案。'}</p>`,'确认移动',apply)
 }else return apply()
}
function download(filename,data,format='text/markdown'){
 const url=URL.createObjectURL(new Blob([data],{type:format+';charset=utf-8'}))
 const a=document.createElement('a')
 a.href=url;a.download=filename.replace(/[\\/:*?"<>|]/g,'_');a.click()
 setTimeout(()=>URL.revokeObjectURL(url),8000)
}
async function copy(text){
 try{await navigator.clipboard.writeText(text);toast('已复制到剪贴板')}
 catch{
  const t=document.createElement('textarea')
  ;(popup.open?popup:document.body).append(t);t.value=text;t.select()
  const ok=document.execCommand('copy');t.remove()
  if(!ok)throw Error('浏览器不允许访问剪贴板，请选中文字复制。')
  toast('已复制到剪贴板')
 }
}
function importFile(){
 if(trial)return
 const picker=document.createElement('input')
 picker.type='file';picker.accept='.json,application/json'
 picker.onchange=async()=>{
  if(!picker.files.length)return
  pendingFile=true
  try{
   const f=picker.files[0]
   if(f.size>64*1024*1024)throw Error('文件超过 64 MiB。')
   const input=JSON.parse((await f.text()).replace(/^\ufeff/,''))
   const next=cloneImport(ws,input)
   const titles=next.books.slice(ws.books.length).map(v=>h(v.title))
   confirmBox('导入作品',`<p>将新增 ${titles.length} 部作品。同编号的作品会另存为副本。</p><p>${titles.slice(0,15).join('、')}</p>`,'确认导入',()=>save(next,'已导入',()=>{s=initial('library')}))
  }catch(e){error(e)}finally{pendingFile=false}
 }
 picker.click()
}
function search(){
 show('搜索作品',`<input type="search" id="query" placeholder="搜索事件、章节、人物或功能" aria-label="关键词"><div id="matches">${results(x,'')}</div>`)
 const q=$('#query');q.focus()
 q.oninput=()=>{$('#matches').innerHTML=results(x,q.value)}
 q.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)$('#matches button')?.click()}
}
async function openBook(k){
 if(k===current().activeId){s=initial('home');goto('home');return}
 return change(w=>{w.activeId=k},'已切换作品',()=>{s=initial('home');window.scrollTo(0,0)})
}
async function restore(k){
 if(trial)return
 saving=true
 try{
  ws=await api('restore',{id:k,rev:ws.rev})
  s=initial('library');goto('library');toast('已恢复，恢复前的版本也已保留')
 }finally{saving=false}
}
async function stop(){
 if(trial)return
 await api('stop',{})
 stopped=true;close()
 app.innerHTML=`<div class="stopped">${empty('本机服务已停止',btn('reload','重新连接','refresh'),'power','可以关闭此标签页。下次双击「启动叙图.exe」即可继续使用。')}</div>`
}
async function act(t){
 const {act:a,id:k='',type,person:p,key,direction,branch:br}=t.dataset
 if(a==='reload'){location.reload();return}
 checkBusy()
 const b=x.b
 switch(a){
 case 'guide':show('与 Codex 协作',guide(root,x));break
 case 'copyPrompt':return copy($('#prompt').textContent)
 case 'close':close();break
 case 'confirm':if(confirmFn)await confirmFn();break
 case 'menu':$('.frame').classList.toggle('expanded');break
 case 'go':goto(k);break
 case 'trial':{
  const demo=makeDemo()
  trial=validateCopy({version:1,rev:0,activeId:demo.id,books:[demo]})
  s=initial(k||'home');live('');goto(s.page);break
 }
 case 'leave':{
  const leave=()=>{trial=null;s=initial();goto('library');poll()}
  if(trial?.rev)confirmBox('退出示例','本次试排的示例修改将清除。正式作品库不受影响。','退出示例',leave)
  else leave()
  break
 }
 case 'openBook':return openBook(k)
 case 'set':
  s[key]=k;paint()
  if(key==='focus')$('.causemap')?.scrollIntoView({behavior:'smooth',block:'center'})
  break
 case 'new':editObject(k);break
 case 'edit':editObject(type,k);break
 case 'delete':removeObject(type,k);break
 case 'event':{
  if(s.page==='branches'&&!popup.open){
   const compare=s.compare||s.branch||b.branches[0]?.id
   if(compare&&find(x.main,'branch',compare)?.base===fingerprint(x.main)){
    selectBranch(compare);paint()
   }
  }
  const ev=find(x.b,'event',k)
  if(!ev)throw Error('这个事件只存在于对应方案中。')
  show(ev.title,eventDetails(x,ev),true)
  break
 }
 case 'chapter':{
  const c=find(b,'chapter',k);show(chText(b,k,true),chapterDetails(x,c));break
 }
 case 'addCell':editObject('event','',{chapterId:k,laneIds:t.dataset.lane?[t.dataset.lane]:[],status:'plan'});break
 case 'move':return moveEvent(k,$('[data-field="moveTarget"]').value)
 case 'authorExport':download(b.title+'-全书规划.md',outline(b,x.branch));break
 case 'outStep':s.outStart=Math.max(0,s.outStart+Number(k)*Number(s.outSize));paint();$('.outtools')?.scrollIntoView({block:'start'});break
 case 'step':s.start=Math.max(0,s.start+Number(k)*Number(s.size));paint();break
 case 'shift':{
  const i=ch(b,k)-1,j=i+Number(direction)
  if(j<0||j>=b.chapters.length||s.branch)return
  const apply=()=>change((w,r)=>{r.chapters.splice(j,0,r.chapters.splice(i,1)[0])},'已调整章序',()=>{if(j<s.start||j>=s.start+Number(s.size))s.start=j})
  if(b.events.some(e=>e.status==='written'&&[k,b.chapters[j].id].includes(e.chapterId)))confirmBox('调整已写章节顺序','这两章中含已写事件。章节顺序会变动，事件仍归属原来的章节。','确认调整',apply)
  else return apply()
  break
 }
 case 'paste':{
  confirmBox('批量添加章节',`<p>每行一个标题，追加到作品末尾。会去掉标题前的章号或 Markdown 标记。</p><textarea id="titles" rows="9" aria-label="章节标题列表" placeholder="第一章 标题&#10;第二章 标题"></textarea>`,'添加章节',()=>{
   if(s.branch)throw Error('请返回主线后操作。')
   const rows=parseTitles($('#titles').value)
   return change((w,r)=>{(r.chapters??=[]).push(...rows)},`已添加 ${rows.length} 章`,()=>{if(s.page==='outline')s.outStart=b.chapters.length;else s.start=b.chapters.length})
  })
  $('#titles').focus();break
 }
 case 'locate':s.start=ch(b,k)-1;goto('board');break
 case 'forBrief':s.target=k;goto('brief');break
 case 'give':editObject('event','',{gives:[{who:p,fact:k,state:'knows',via:''}]});break
 case 'cell':show(who(b,p)+' · 消息记录',cellDetails(x,find(b,'fact',k),p));break
 case 'cast':s.actor=k;s.lane='';goto('graph');break
 case 'compare':s.compare=k;goto('branches');break
 case 'selectBranch':selectBranch(k);paint();break
 case 'try':{
  selectBranch(k)
  const target=find(x.main,'branch',k).changes.find(e=>e.chapterId)
  if(target)s.start=Math.max(0,ch(b,target.chapterId)-1)
  goto('board');break
 }
 case 'undoChange':
  confirmBox('移除这项改动','主线上原有的记录会重新出现。本方案新增的事件会从方案中移除。','移除改动',()=>change((w,r)=>{
   const plan=find(r,'branch',br)
   plan.changes=plan.changes.filter(v=>v.id!==k)
  },'已移除改动'));break
 case 'editChange':selectBranch(br);paint();editObject('event',k);break
 case 'adopt':{
  const a=find(x.main,'branch',k)
  confirmBox('采用「'+a.title+'」',`<p>把 ${a.changes.length} 项改动并入主线并移除这个方案。已写事件保持不变，其他方案可能需要复核。</p><p>采用后全书共 ${analyze(materialize(x.main,k)).issues.length} 条检查提醒。章纲文字仍需单独核对。</p>`,'采用到主线',()=>change((w,r)=>{w.books[w.books.indexOf(r)]=adopt(r,k)},'已并入主线',()=>{s.compare='';s.branch='';s.page='home'}))
  break
 }
 case 'rebase':
  confirmBox('重新确认分支基础','确认已核对差异？方案中每条事件的完整版本都会保留。若它也在主线被改动，采用时会覆盖这些字段。此处仅恢复试排，不采用。','确认已核对',()=>change((w,r)=>{
   materialize(r,k);find(r,'branch',k).base=fingerprint(r)
  },'可继续试排'));break
 case 'copyBrief':return copy($('#brieftext').textContent)
 case 'downloadBrief':download(`${b.title}-${chText(b,s.target)}-交接.md`,$('#brieftext').textContent);break
 case 'search':search();break
 case 'backup':if(!trial)download((k?b.title:'叙图作品库')+`-v${ws.rev}.json`,JSON.stringify(k?active(ws):ws,null,2),'application/json');break
 case 'import':importFile();break
 case 'history':if(!trial)show('版本记录',historyHtml(await api('history')));break
 case 'restore':confirmBox('恢复整个工作区','恢复这版中的所有作品。当前内容也会保留为一个历史版本。','确认恢复',()=>restore(k));break
 case 'stop':confirmBox('停止本机服务','其他打开的叙图页面也会暂时无法保存。已保存的数据会保留。','停止服务',stop,true);break
 }
}
async function field(t){
 const k=t.dataset.field,v=t.value
 if(!k||k==='moveTarget')return
 checkBusy()
 if(k==='book')return openBook(v)
 if(k==='branch')selectBranch(v)
 else if(['start','outStart'].includes(k))s[k]=Number(v)
 else s[k]=v
 paint()
}
function listen(){
 document.addEventListener('click',e=>{
  const t=e.target.closest('[data-act]')
  if(t&&!t.disabled)act(t).catch(error)
 })
 app.addEventListener('change',e=>field(e.target).catch(err=>{paint();error(err)}))
 popup.addEventListener('click',e=>{if(e.target===popup&&!saving&&e.clientX!==0){
  const r=popup.getBoundingClientRect()
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close()
 }})
 document.addEventListener('keydown',e=>{
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'&&!$('dialog[open]')&&x?.b&&!stopped){
   e.preventDefault();search()
  }
  if(e.key==='Escape')$('.frame')?.classList.remove('expanded')
 })
 app.addEventListener('dragstart',e=>{
  const node=e.target.closest('.eventcard[draggable="true"]')
  if(!node)return
  drag=node.dataset
  e.dataTransfer.setData('text/plain',drag.id)
  e.dataTransfer.effectAllowed='move'
 })
 app.addEventListener('dragover',e=>{
  const c=e.target.closest('[data-drop]')
  if(!drag||!c)return
  e.preventDefault()
  if(!c.classList.contains('over')){$('.over')?.classList.remove('over');c.classList.add('over')}
 })
 app.addEventListener('dragend',()=>{drag=null;$('.over')?.classList.remove('over')})
 app.addEventListener('drop',e=>{
  const c=e.target.closest('[data-drop]')
  if(!drag||!c)return
  e.preventDefault();c.classList.remove('over')
  const {id:k,origin}=drag;drag=null
  Promise.resolve().then(()=>moveEvent(k,c.dataset.drop,c.dataset.lane,origin)).catch(error)
 })
}
const unsafeRefresh=()=>saving||drag||trial||stopped||pendingFile||$('dialog[open]')||document.activeElement?.tagName==='SELECT'
async function poll(){
 if(!ws||trial||stopped||checking||saving||document.hidden)return
 checking=true
 const snapshot=ws
 try{
  const v=await api('version')
  if(snapshot!==ws||trial||stopped)return
  if(v.rev===ws.rev){if(noticeText)live('');return}
  if(unsafeRefresh()){live('本机版本已更新。关闭正在编辑的窗口后会载入最新内容。');return}
  const updated=await api('workspace')
  if(snapshot!==ws||unsafeRefresh())return
  if(ws.activeId!==updated.activeId)s=initial(updated.activeId?'home':'library')
  ws=updated
  const prior=s.branch
  live('');paint()
  if(prior&&!s.branch){s.compare=prior;goto('branches');toast('主线已更新，请复核原方案。',true)}
  else toast('已同步本机版本 '+ws.rev)
 }catch{if(!trial&&!stopped)live('连接暂时中断，已保留当前页面。请检查本机服务。')}
 finally{checking=false}
}
function arrive(){
 // 只读定位。链接不能主动切换正式作品、写入数据、恢复版本或采用方案。
 const fragment=location.hash.slice(1)
 if(!fragment||!ws||stopped)return
 if(saving||$('dialog[open]')){toast('请先完成正在进行的编辑。');return}
 const parts=fragment.split('/')
 if(!parts.every(v=>/^[A-Za-z0-9_-]{1,160}$/.test(v)))return
 const mode=parts.shift()
 if(!['demo','b'].includes(mode))return
 const demo=mode==='demo'
 if(!demo&&parts.shift()!==ws.activeId){
  toast('链接中的作品当前未打开，请先在作品库中选择它。',true);return
 }
 if(!demo&&trial?.rev){toast('退出示例后再打开正式作品链接。',true);return}
 const page=parts.shift()||'home',key=parts.shift()
 if(!Object.hasOwn(pages,page)&&page!=='event')return
 if(demo&&!trial){
  const book=makeDemo()
  trial={version:1,rev:0,activeId:book.id,books:[book]}
 }else if(!demo)trial=null
 const book=active(current())
 if(!book)return
 s=initial(page==='event'?'home':page)
 if(key){
  const i=book.chapters?.findIndex(c=>c.id===key)??-1
  if(page==='branches'&&book.branches?.some(r=>r.id===key))s.compare=key
  else if(page==='event'&&book.events?.some(r=>r.id===key)){}
  else if(i>=0){
   if(page==='board')s.start=i
   if(page==='outline')s.outStart=i
   if(page==='brief')s.target=key
   if(['graph','know','relations','threads','check'].includes(page))s.through=key
  }else toast('链接所指的记录已变更，请在当前页面重新选择。',true)
 }
 history.replaceState(null,'',location.pathname+location.search)
 paint(true)
 if(page==='event'&&find(x.b,'event',key)){
  const e=find(x.b,'event',key)
  show(e.title,eventDetails(x,e),true)
 }
}
async function start(){
 listen()
 try{
  const [info,workspace]=await Promise.all([api('ping'),api('workspace')])
  root=info.root;ws=validateCopy(workspace)
  s=initial(ws.activeId?'home':'library')
  paint();arrive();window.addEventListener('hashchange',arrive);setInterval(poll,3200)
  document.addEventListener('visibilitychange',poll)
  window.addEventListener('focus',poll)
 }catch(e){
  console.error(e)
  app.innerHTML=`<div class="stopped">${empty('未能打开作品库',btn('reload','重试','refresh'),'alert',e.message)}</div>`
 }
}
start()
