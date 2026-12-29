import {h,icon,btn,ib,tag,select,section,empty,split,id,names,bucket,find,who,fact,ch,chText,time,cp,labels,status,dot,evLink,person,onoff,norm,byId,create,edit,heading} from './ui.mjs'
import {nav,go,del,manage,jump,caption} from './layout.mjs'
import {analyze,impact,materialize,adopt,brief,fingerprint} from './engine.mjs'
import {validate} from './engine.mjs'
function initial(page='library'){
 return {page,mode:'plan',through:'',branch:'',order:'read',actor:'',lane:'',focus:'',start:0,size:'4',outStart:0,outSize:'10',outStyle:'short',summary:'no',target:'',severity:'',pair:'',compare:'',planned:'no'}
}
function context(ws,s,trial){
 const main=norm(structuredClone(byId(ws.books,ws.activeId)||{}))
 if(!ws.books.length&&!['library','tools'].includes(s.page))s.page='library'
 if(!ws.books.length)return {s,books:[],b:null,trial,rev:ws.rev,activeId:''}
 const existing=find(main,'branch',s.branch)
 if(!existing||existing.base!==fingerprint(main)||['library','tools'].includes(s.page))s.branch=''
 const branch=s.branch?existing:null
 const b=branch?norm(materialize(main,branch.id)):main
 for(const [key,type] of Object.entries({through:'chapter',target:'chapter',lane:'lane',actor:'character',pair:'character',focus:'event',compare:'branch'}))if(s[key]&&!find(b,type,s[key]))s[key]=''
 s.start=Math.max(0,Math.min(s.start,b.chapters.length-1))
 s.outStart=Math.max(0,Math.min(s.outStart,b.chapters.length-1))
 const full=analyze(b)
 if(!s.target)s.target=full.events.find(e=>e.status==='plan')?.chapterId||b.chapters.at(-1)?.id||''
 const analysis=['graph','know','relations','threads','check'].includes(s.page)&&(s.through||s.mode==='written')?analyze(b,{mode:s.mode,through:s.through}):full
 return {books:ws.books,b,main,s,branch,trial,rev:ws.rev,activeId:ws.activeId,analysis,full}
}
function putRecord(w,s,type,r){
 const b=byId(w.books,w.activeId)
 let arr
 if(type==='book'){
  arr=w.books
  if(!byId(arr,r.id))w.activeId=r.id
 }else{
  if(!b)throw Error('需要先选择作品。')
  if(s.branch&&type!=='branch'){
   const br=find(b,'branch',s.branch)
   if(type!=='event'||!br||br.base!==fingerprint(b))throw Error('试排只能修改当前方案中的事件。')
   if(find(b,'event',r.id)?.status==='written'||r.status==='written')throw Error('方案不能改写已写事件。')
   arr=br.changes??=[]
  }else{
   arr=b[bucket(type)]??=[]
   if(type==='branch'&&!byId(arr,r.id))r.base=fingerprint(b)
  }
 }
 const i=arr.findIndex(v=>v.id===r.id)
 if(i<0)arr.push(r)
 else arr[i]=r
}
function removeRecord(w,type,k){
 const b=byId(w.books,w.activeId),arr=type==='book'?w.books:b[bucket(type)]
 const i=arr?.findIndex(r=>r.id===k)
 if(!(i>=0))throw Error('记录不存在。')
 arr.splice(i,1)
 if(type==='book'&&w.activeId===k)w.activeId=w.books[0]?.id||''
}
function validateCopy(next,action=''){
 const errors=validate(next)
 if(errors.length){
  const basic=errors.slice(0,3).join('、')
  throw Error((action==='delete'?'还有其他记录引用它，请先移除关联。':'数据未通过检查。')+basic)
 }
 return next
}
function moveTo(x,ev,chapterId,lane,origin){
 if(x.branch&&ev.status==='written')throw Error('已写事件在方案中受保护。')
 const e=structuredClone(ev)
 if(e.chapterId!==chapterId){
  e.chapterId=chapterId
  e.order=x.b.events.reduce((m,r)=>r.chapterId===chapterId?Math.max(m,r.order):m,0)+1
 }
 if(lane!==undefined){
  if(!lane)e.laneIds=[]
  else if(origin!==lane){
   e.laneIds=e.laneIds.filter(k=>k!==origin)
   if(!e.laneIds.includes(lane))e.laneIds.push(lane)
  }
 }
 return e
}
function cloneImport(w,data){
 const pack=Array.isArray(data?.books)?data:{version:1,rev:0,activeId:data?.id,books:[data]}
 validateCopy(pack)
 if(!pack.books.length)throw Error('这个文件的作品库为空。')
 const next=structuredClone(w)
 for(const raw of pack.books){
  const r=structuredClone(raw)
  if(byId(next.books,r.id)){
   const before=fingerprint(r)
   r.id=id();r.title+='（副本）'
   const now=fingerprint(r)
   for(const br of r.branches||[])if(br.base===before)br.base=now
  }
  next.books.push(r)
  if(raw.id===pack.activeId)next.activeId=r.id
 }
 return validateCopy(next)
}
export {initial,context,putRecord,removeRecord,validateCopy,moveTo,cloneImport}
