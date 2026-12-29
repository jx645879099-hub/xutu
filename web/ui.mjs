// 叙图 · 共享的页面元素。文字与属性统一转义。
const paths={
 home:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
 board:'M3 4h18v16H3z M3 9h18 M9 4v16 M15 4v16 M3 14h18',
 timeline:'M5 3v3 M5 10v4 M5 18v3 M3 6h4v4H3z M3 14h4v4H3z M11 7h10 M11 10h6 M11 15h10 M11 18h6',
 map:'M9 3h6v5H9z M2 16h6v5H2z M16 16h6v5h-6z M12 8v4H5v4 M12 12h7v4',
 users:'M4 21v-1a6 6 0 0 1 12 0v1 M10 3a4 4 0 1 1 0 8 4 4 0 1 1 0-8 M17 4a4 4 0 0 1 0 7 M18 15q4 1 4 6',
 link:'M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-2 2 M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l2-2',
 flag:'M5 21V4c4-5 10 4 15 0v10c-5 4-11-5-15 0',
 branch:'M5 4a2.5 2.5 0 1 0 .01 0M5 16a2.5 2.5 0 1 0 .01 0M19 4a2.5 2.5 0 1 0 .01 0 M5 9v7M19 9c0 7-12 1-12 8',
 check:'M12 2l8 3v6q0 7-8 11-8-4-8-11V5z M8 11l3 3 5-5',
 file:'M5 2h9l5 5v15H5z M14 2v6h5 M9 12h6 M9 16h6',
 book:'M12 6q-6-4-10-2v15q4-2 10 2 6-4 10-2V4q-4-2-10 2v15',
 books:'M3 4h4v16H3z M10 4v16 M14 5l4-1 4 15-4 1z',
 db:'M4 6a8 3 0 1 0 16 0 8 3 0 1 0-16 0 M4 6v12a8 3 0 0 0 16 0V6 M4 12a8 3 0 0 0 16 0',
 history:'M4 5v5h5 M4 10a8.5 8.5 0 1 1 1 7 M12 7v5l3 2',
 search:'M10.5 3a7.5 7.5 0 1 0 0 15 7.5 7.5 0 1 0 0-15 M16 16l5 5',
 edit:'M4 16L16 4a2.8 2.8 0 1 1 4 4L8 20l-5 1z M14 6l4 4',
 plus:'M12 5v14 M5 12h14',close:'M6 6l12 12 M6 18L18 6',down:'M6 9l6 6 6-6',right:'M9 6l6 6-6 6',left:'M15 6l-6 6 6 6',
 arrows:'M4 7h16l-4-4 M20 17H4l4 4',next:'M3 12h18l-6-6 M21 12l-6 6',menu:'M3 6h18 M3 12h18 M3 18h18',
 tick:'M4 13l5 5 11-12',download:'M12 3v12m-5-5 5 5 5-5 M4 16v5h16v-5',upload:'M12 15V3m-5 5 5-5 5 5 M4 16v5h16v-5',
 remove:'M3 6h18 M6 6l1 15h10l1-15 M9 6V3h6v3 M10 10v7 M14 10v7',
 eye:'M2 12q10-16 20 0-10 16-20 0z M12 9a3 3 0 1 0 .01 0',
 alert:'M12 3L2 21h20z M12 10v4 M12 17h.01',
 copy:'M9 8h11v13H9z M15 5V3H4v12h2',
 layers:'M12 2L2 7l10 5 10-5z M2 12l10 5 10-5 M2 17l10 5 10-5',
 list:'M8 6h13 M8 12h13 M8 18h13 M3 6h.4M3 12h.4M3 18h.4',
 time:'M12 2a10 10 0 1 0 .01 0 M12 6v6l4 2',
 idea:'M8 17q0-2-2-5a7 7 0 1 1 12 0q-2 3-2 5z M10 21h4',
 spark:'M10 4q1 8 8 9-7 1-8 9-1-8-8-9 7-1 8-9z M19 2v6 M16 5h6',
 go:'M7 4l13 8-13 8z',filter:'M3 5h18l-7 8v6l-4 2v-8z',pin:'M19 10q0 5-7 12-7-7-7-12a7 7 0 1 1 14 0z M12 7a3 3 0 1 0 .01 0',
 dots:'M4 12h.1 M12 12h.1 M20 12h.1',power:'M12 2v10 M6 5a9 9 0 1 0 12 0',
 info:'M12 2a10 10 0 1 0 .01 0 M12 11v6 M12 7h.1',
 terminal:'M3 4h18v16H3z M7 9l3 3-3 3M13 15h4',
 align:'M4 5h12 M4 12h16 M4 19h9',refresh:'M4 9a8 8 0 0 1 14-3l2 3 M15 9h5V4 M20 15A8 8 0 0 1 6 18l-2-3 M9 15H4v5',
 lock:'M5 10h14v11H5z M8 10V7a4 4 0 0 1 8 0v3 M12 14v3',
 folder:'M2 5h8l3 3h9v12H2z',undo:'M10 5l-6 6 6 6 M4 11h10q6 0 6 7',
 note:'M4 3h16v12l-6 6H4z M14 21v-6h6 M8 8h8 M8 12h4'
}
const h=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const icon=(i,n=18)=>`<svg aria-hidden="true" class="ico" width="${n}" height="${n}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${i==='dots'?4:1.8}" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[i]||paths.info}"/></svg>`
const btn=(action,title,i='',c='',id='',more='')=>`<button type="button" class="btn ${c}" data-act="${action}" data-id="${h(id)}" ${more}>${i?icon(i):''}${h(title)}</button>`
const ib=(a,label,i,id='',c='',more='')=>btn(a,'',i,'square '+c,id,`title="${h(label)}" aria-label="${h(label)}" ${more}`)
const tag=(s,c='')=>`<span class="tag ${c}">${h(s)}</span>`
const select=(key,arr,val,title='',cls='')=>`<select class="${cls}" data-field="${key}" aria-label="${h(title||key)}">${arr.map(([id,name])=>`<option value="${h(id)}" ${String(id)===String(val)?'selected':''}>${h(name)}</option>`).join('')}</select>`
const section=(label,desc='',actions='',cls='')=>`<div class="section ${cls}"><div><h2>${h(label)}</h2>${desc?`<p>${h(desc)}</p>`:''}</div><div class="actions">${actions}</div></div>`
const empty=(message,action='',i='layers',hint='')=>`<div class="empty"><div class="em-icon">${icon(i,24)}</div><h3>${h(message)}</h3>${hint?`<p>${h(hint)}</p>`:''}${action}</div>`
const split=(field,items,value)=>`<div class="seg">${items.map(([id,n])=>btn('set',n,'',id===value?'on':'',id,`data-key="${field}" aria-pressed="${id===value}"`)).join('')}</div>`
const id=()=>crypto.randomUUID().replaceAll('-','').slice(0,15)
const names={chapter:'章节',character:'人物',fact:'信息',event:'事件',lane:'剧情线',thread:'伏笔',branch:'方案',book:'作品'}
const bucket=type=>type==='branch'?'branches':type+'s'
const find=(book,type,id)=>book?.[bucket(type)]?.find(r=>r.id===id)
const who=(book,id)=>id==='reader'?'读者':find(book,'character',id)?.name||'未登记'
const fact=(book,id)=>find(book,'fact',id)?.name||'未登记'
const ch=(book,id)=>book.chapters.findIndex(r=>r.id===id)+1
const chText=(book,id,full=false)=>ch(book,id)?`第 ${ch(book,id)} 章${full?' · '+find(book,'chapter',id).title:''}`:'未排期'
const time=e=>[e.day!=null?(e.day<=0?`故事日 ${e.day}`:`第 ${e.day} 天`):'',e.at].filter(Boolean).join(' ')
const cp=(book,blank='全部章节')=>[...(blank===null?[]:[['',blank]]),...book.chapters.map((c,i)=>[c.id,`第 ${i+1} 章 · ${c.title}`])]
const labels={written:'已写',plan:'已定',idea:'备选',cut:'撤下',waiting:'待埋设',paid:'已回收',late:'已逾期',open:'待回收',knows:'确知',heard:'听闻',suspects:'怀疑',misled:'误信',unaware:'未知',forgot:'遗忘',error:'冲突',warn:'待核',info:'提示'}
const status=state=>tag(labels[state]||state,state)
const dot=c=>`<i class="dot" style="--tone:${/^#[a-f0-9]{6}$/i.test(c)?c:'#899594'}"></i>`
const evLink=(b,id)=>{const e=find(b,'event',id);return e?btn('event',e.title,'','textlink',id):'<span class="dim">未指定</span>'}
const person=(n,j=0)=>`<span class="avatar av${j%5}">${h(Array.from(n)[0])}</span>`
const onoff=(v,y,n='')=>v?y:n
const norm=(book)=>{for(const t of ['chapter','lane','event','fact','character','thread','branch'])book[bucket(t)]??=[]
 for (let b of book.branches)b.changes??=[]
 for(const e of [...book.events,...book.branches.flatMap(b=>b.changes)]){for(const k of ['laneIds','cast','needs','uses','gives','relations']) e[k]??=[];e.chapterId??='';e.order??=0}
 for(const f of book.facts) f.forbid??=[]
 for(const t of book.threads)t.steps??=[]
 return book}
const byId=(items,id)=>items.find(x=>x.id===id)
const create=(t,txt='',c='')=>btn('new',txt||'添加'+names[t],'plus',c,t)
const edit=(type,id,label='',cls='')=>label?btn('edit',label,'edit',cls,id,`data-type="${type}"`):ib('edit','编辑'+names[type],'edit',id,cls,`data-type="${type}"`)
const heading=(title,actions='')=>`<div class="panelhead"><h3>${h(title)}</h3><div class="actions">${actions}</div></div>`
export {h,icon,btn,ib,tag,select,section,empty,split,id,names,bucket,find,who,fact,ch,chText,time,cp,labels,status,dot,evLink,person,onoff,norm,byId,create,edit,heading}
