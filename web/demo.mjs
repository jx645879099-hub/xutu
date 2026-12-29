import {fingerprint} from './engine.mjs'
// 试用时按需生成，永不自动写进正式作品库。
function makeDemo(){
 const names=['停航通知','第七次钟响','修表铺','潮线下的锁','临时搭档','旧报纸上的窗','值夜簿','最后一盏灯','两条航路','借来的汽笛','打捞','再开渡口']
 const chapters=names.map((title,i)=>({id:`ch${i+1}`,title,period:['首日清晨','首日傍晚','第二天上午','第二天退潮','第三天','七年前','第四天','第四天夜里','第五天清晨','第五天午后','第六天','第七天'][i],summary:''}))
 const lanes=[['ferry','末班渡船','#277a6a'],['bell','多出的一声钟','#c38638'],['team','临时搭档','#7366ae'],['window','旧气象站','#477eb0']].map(([id,name,color])=>({id,name,color}))
 const characters=[['an','安禾','把父亲留下的渡船修好，赶在封港前复航。','修船师。遇事先看物证。'],['yu','江屿','确认旧航道还可不可以用。','见习引航员，手里有一份旧潮汐表。'],['he','何叔','保住旧站的夜班记录。','前值守员，知道当年关站的原因。'],['tao','陶梨','找出报馆底片中多出的一扇窗。','报社摄影师。']].map(([id,name,goal,note])=>({id,name,goal,note}))
 const facts=[['lock','钟塔钥匙藏在浮标下','只有退潮时才拿得到。',[]],['late','钟声比报时多一次','第七响并非报时。',[]],['whistle','第七响提示暗礁','旧站的备用警报。',[]],['route','北航道已经封闭','封的是北侧临时航道。',[]],['film','底片的保管地点','当事人只同意让摄影师保管。',['he']]].map(([id,name,note,forbid])=>({id,name,note,forbid}))
 const events=[]
 const give=(who,fact,state='knows',via='亲历')=>({who,fact,state,via}), uses=(who,fact)=>({who,fact})
 const rel=(from,to,axis,value)=>({from,to,axis,value})
 function put(id,k,day,at,title,place,laneIds,cast,note,needs=[],extra={}){
   events.push({id,chapterId:k?'ch'+k:'',title,order:events.filter(e=>e.chapterId==='ch'+k).length*10+10,day,at,place,status:k===0?'idea':k<=5?'written':'plan',note,why:'',effect:'',source:'',laneIds,cast,needs,uses:[],gives:[],relations:[],...extra})
 }
 put('stop',1,1,'06:10','渡口贴出停航单','旧码头',['ferry'],['an','yu'],'复航测试在即，北边临时航道却被封了。',[],{gives:[give('an','route'),give('yu','route'),give('reader','route')],why:'安禾想保住试航名额。',effect:'两人必须找到能通过检查的替代航路。'})
 put('sound',2,1,'18:00','六点钟敲了七下','钟塔下',['bell','window'],['an'],'安禾把手里刚上过油的表又对了一遍。',['stop'],{gives:[give('an','late'),give('reader','late'),give('an','whistle','suspects','第七声响起时，来船转了向。')]})
 put('hint',3,2,'09:00','修表铺交出旧纸条','修表铺',['bell','team'],['an','he'],'纸条只画了一只挂着钥匙的浮标。',['sound'],{gives:[give('he','lock','knows','他当年亲手藏好。'),give('an','lock','heard','何叔提供的纸条。'),give('reader','lock','suspects','图上的记号还未验证。')]})
 put('agree',3,2,'10:30','只借一个下午','桥边',['team'],['an','yu'],'江屿愿意借小艇，条件是自己掌舵。',['stop'],{relations:[rel('yu','an','合作','肯借艇，仍不让她掌舵。'),rel('an','yu','信任','接受条件，暂不交出旧纸条。')]})
 put('key',4,2,'16:20','退潮后取到铜钥匙','防波堤',['bell','team'],['an','yu'],'浮标下有一只密封铁盒。江屿把小艇靠稳，让安禾自己去拿。',['agree','hint'],{gives:['an','yu','reader'].map(x=>give(x,'lock')),effect:'拿到能打开钟塔的钥匙。',relations:[rel('an','yu','信任','当面拆盒，并把原纸条交给他。')]})
 put('chart',5,3,'11:00','交换纸条与潮汐表','船坞',['team','ferry'],['an','yu'],'两人约好轮流记录当日潮位，先不试船。',['key'],{gives:[give('yu','late','heard','安禾复述首日多出的一响。')],relations:[rel('yu','an','合作','交出原件，一起拟定试航方案。')],uses:[uses('an','route')]})
 put('photo',5,3,'15:00','旧照片上有两扇窗','报馆',['window'],['tao','an'],'现实中的气象站只有一扇窗。陶梨独自收起底片。',['chart'],{gives:[give('tao','film','knows','亲手归档。')]})
 put('past',6,-2555,'17:00','封窗前的最后一班','旧气象站',['window','bell'],['he'],'七年前，何叔把钟绳接入暗礁警报。',[],{why:'补上旧站停用前的一段往事。',gives:[give('he','whistle'),give('reader','whistle','knows','回叙中直接看见。')]})
 put('log',7,4,'12:00','读到值夜簿的夹页','钟塔',['bell','window'],['an','yu'],'夹页上画着钟绳的走向。',['key','photo','past'],{uses:[uses('an','lock')],gives:[give('an','whistle','knows','夹页和当日转向的来船相互印证。'),give('yu','whistle','heard','安禾念给他听。')],effect:'安禾能解释那天的第七响。'})
 put('lamp',8,4,'21:00','找回背面的灯窗','旧气象站',['window','ferry'],['an','tao'],'两人从岸边对准底片的拍照角度，看清封板后面的旧灯。',['photo','log'],{uses:[uses('tao','film')],effect:'得到旧航道入港时的方位标志。'})
 put('map',9,5,'08:30','在海图上标出旧线','船坞',['ferry','team'],['yu','an'],'两人把潮位、旧灯和暗礁报警的位置画到同一张海图上。',['chart','lamp','log'],{uses:[uses('an','whistle')],gives:[give('yu','whistle','knows','用潮位与夹页交叉核对。')],relations:[rel('yu','an','合作','愿意让她掌舵，自己守在船首。')]})
 put('test',10,5,'14:15','借汽笛完成校验','旧码头',['bell','ferry'],['yu','he'],'汽笛应声后，旧钟果然多敲了一下。',['map'],{uses:[uses('yu','whistle')],effect:'复原试航要用的旧警报。'})
 put('haul',11,6,'06:00','沿旧线打捞浮标','外湾',['ferry','team'],['an','yu'],'换上反光标志，留下可供复核的潮位记录。',['test','map'])
 put('sail',12,7,'09:00','渡船重新开航','旧码头',['ferry','team'],['an','yu'],'两人交出测试记录，获准先试行一个月。',['haul'])
 put('post',0,null,'','报馆的第二张底片','报馆',['window'],['tao'],'另一张照片能否解释旧灯是谁拆的？先不指定章节。')
 const threads=[
 {id:'t1',title:'第七声钟响',plant:'sound',steps:['hint','log'],payoff:'test',due:'ch10',note:'从报时异常到实地校验。'},
 {id:'t2',title:'浮标下的铜钥匙',plant:'hint',steps:[],payoff:'key',due:'ch4',note:'只在退潮时出现。'},
 {id:'t3',title:'底片里多出的窗',plant:'photo',steps:['past'],payoff:'lamp',due:'ch8',note:'从岸边找到旧灯的方位。'},
 {id:'t4',title:'旧表背面的签字',plant:'chart',steps:[],payoff:'',due:'ch11',note:'暂未安排回收，用来演示逾期提醒。'}]
 const b={id:'demo',title:'雾港的第七声',note:'独立虚构示例。一次试航、两份旧记录和一声多出来的钟响。',chapters,lanes,characters,facts,events,threads,branches:[]}
 b.outline='第一段 · 第 1 至 5 章\n渡船停航，安禾和江屿为找出复航办法开始合作。先取到一把钥匙，留下钟声和底片两处疑问。\n\n第二段 · 第 6 至 9 章\n倒叙揭示警报的来历。两人的证据并不同步，江屿在海图上独立核实后才放手让安禾掌舵。\n\n第三段 · 第 10 至 12 章\n校验警钟，打捞浮标，申请试航。旧表上的签字仍待安排。'
 chapters[0].summary='北边临时航道被封。两人当天要找出能通过检查的替代航路。'
 chapters[5].summary='转到七年前。读者先看见警钟的用途，回到当下时，船上的两个人还没有拿到证据。'
 chapters[6].summary='安禾用夹页上的图解核对钟声，向江屿说明自己的判断。江屿还需要能够复核的记录。'
 const base=fingerprint(b),over=(id,patch)=>({...structuredClone(events.find(e=>e.id===id)),...patch})
 b.branches=[{id:'early',base,title:'先试汽笛',note:'把校验提前，看看谁会过早用上尚未掌握的消息。此方案故意保留两处问题。',changes:[over('test',{chapterId:'ch7',day:4,at:'13:10',order:20,why:'抢在天黑前完成校验。',effect:'尚未标出航线，江屿也只有听闻。'})]},
 {id:'safe',base,title:'岸上复核',note:'保持钟响出现的时机，改让何叔在岸上独立校验，减少试航压力。',changes:[over('test',{title:'岸上复核警钟',cast:['he'],needs:['lamp','past'],uses:[uses('he','whistle')],place:'旧气象站',note:'何叔按照当年接线的顺序，逐条复核旧灯与警钟。',why:'让熟悉线路的人先排除故障。',effect:'校验不再需要江屿先确认警报的用途。'})]}]
 return b
}
export {makeDemo}
