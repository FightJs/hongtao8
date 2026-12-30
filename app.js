import {suit,face,rank,sort,combos,moves,points} from './rules.js'
import icons from './icons.js'
import {configure,unlock,sound,speak} from './audio.js'
import qr from './qr.js'
const $=s=>document.querySelector(s),root=$('#root')
const rand=n=>Math.floor(Math.random()*n),pick=list=>list[rand(list.length)]
const local=localStorage
const read=(key,d)=>{try{return JSON.parse(local.getItem('h8.'+key))??d}catch{return d}}
const save=(key,v)=>local.setItem('h8.'+key,JSON.stringify(v))
const uuid=()=>Array.from(crypto.getRandomValues(new Uint8Array(18)),v=>v.toString(16).padStart(2,'0')).join('')
const who=read('who',{key:uuid(),ava:rand(12),nick:pick(['南山','清风','竹林','小院','橘子','江边','秋日','月下','桃花','桂花'])+pick(['阿福','小满','老周','闲人','阿七','小鱼','小鹿','茶客','山雀','小熊'])})
save('who',who)
let prefs=read('prefs',{fx:true,voice:true,rows:2})
const stats=read('stats',{played:0,wins:0,first:0,solo:0,total:0,bombs:0})
const config=()=>{save('prefs',prefs);configure(prefs.fx,prefs.voice)}
config()
const icon=n=>icons[n]||''
const av=p=>`<img class="avatar" alt="" src="./a${p.ava}.png">`
const btn=(action,label,cls='',sym='',attrs='')=>`<button class="${cls}" data-do="${action}" ${attrs}>${icon(sym)}${label}</button>`
const ib=(action,label,sym)=>btn(action,'','round',sym,`aria-label="${label}" title="${label}"`)
const image=id=>rank(id)===17?'j1':rank(id)===16?'j2':'shcd'[Math.floor(id%54/13)]+face(rank(id)).toLowerCase()
const cn=id=>(['黑桃','红桃','梅花','方块'][Math.floor(id%54/13)]||'')+face(rank(id))
function card(id,cls='',extra=''){
 const r=rank(id),joker=r===16||r===17
 return `<div class="card ${cls} ${r===18?'wild':''} ${r===17||['♥','♦'].includes(suit(id))?'red':''}" data-id="${id}" aria-label="${cn(id)}" ${extra}><img src="./${['handcard','played'].includes(cls.split(' ')[0])?'face-':''}${image(id)}.svg" draggable="false" alt=""><b class="index ${joker?'joker':''}">${joker?face(r):face(r)+'<small>'+suit(id)+'︎</small>'}</b></div>`
}
const ranks=['头游','二游','三游','末游']
document.body.insertAdjacentHTML('beforeend','<dialog id="modal"></dialog><aside id="toast" role="status"></aside>')
const modal=$('#modal')
let toastTimer,dialogName='',state=null,offset=0,selected=[],order=[],orderId='',hint=-1,what='',lastSignature='',drag=null,queued=null,network=false,lock=false,clock=-1
function toast(text){(modal.open?modal:document.body).append($('#toast'));$('#toast').textContent=text;$('#toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').classList.remove('show'),2500)}
function close(){if(modal.contains($('#toast')))document.body.append($('#toast'));modal.close();dialogName=''}
function popup(name,title,html){
 dialogName=name
 if(modal.contains($('#toast')))document.body.append($('#toast'))
 modal.innerHTML=`<header><h2>${title}</h2>${ib('close','关闭','x')}</header>${html}`
 if(!modal.open)modal.showModal()
}
modal.oncancel=()=>{dialogName=''}
modal.onclick=e=>{if(e.target===modal){const b=modal.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)close()}}
function home(){
 root.innerHTML=`<section class="home">
 <header class="bar"><button data-do="stats" class="player">${av(who)}<span>${who.nick}<small>我的战绩 ${icon('chevron-right')}</small></span></button>
 <nav>${btn('rules','玩法','navbtn','book-2')}${ib('audio','音效设置',prefs.fx||prefs.voice?'volume':'volume-off')}</nav></header>
 <div class="center">
 <div class="logo"><h1>红桃八</h1><b>家常</b></div>
 <div class="sub"><i></i>四人 · 两副牌<i></i></div>
 <div class="fan" aria-hidden="true">${['sa','dk','c10','h8','h8'].map((name,i)=>`<img draggable="false" style="--i:${i-2};--r:${[ -32,-16,0,16,32][i]}deg" src="./${name}.svg" alt="">`).join('')}</div>
 <div class="choices">${btn('join','加入房间','primary hero','door-enter')}${btn('create','创建房间','gold hero','plus')}</div>
 ${btn('solo','单人练习','solo','device-gamepad')}
 </div></section>`
}
function joinDialog(num=''){
 popup('join','加入房间',`<form id="join"><label for="code">输入六位房间号</label><input autofocus id="code" type="text" inputmode="numeric" autocomplete="off" maxlength="6" pattern="[0-9]{6}" required value="${num}" placeholder="000000"><button class="primary full">进入房间</button></form><div id="nearby"></div>`)
 const inp=$('#code');inp.focus();inp.oninput=()=>inp.value=inp.value.replace(/\D/g,'').slice(0,6)
 $('#join').onsubmit=e=>{e.preventDefault();send('join',{code:inp.value})}
 if(['localhost','127.0.0.1'].includes(location.hostname)||/^(192\.168\.|10\.|172\.)/.test(location.hostname))request({op:'list'}).then(x=>{
  if($('#nearby')&&x.list?.length)$('#nearby').innerHTML='<p>局域网可用牌桌</p>'+x.list.map(t=>btn('near-'+t.code,'房间 '+t.code+' · '+t.count+' 人','light','wifi')).join('')
 }).catch(()=>{})
}
function settings(){
 popup('audio','声音设置',`<p class="setting">洗牌、落牌与倒计时 ${btn('fx',prefs.fx?'开启':'关闭',prefs.fx?'primary':'light')}</p><p class="setting">普通话报牌 ${btn('voice',prefs.voice?'开启':'关闭',prefs.voice?'primary':'light')}</p><div class="listen">${btn('listen','试听报牌','light','volume')}</div><small>报牌采用 MeloTTS 普通话语音包。</small>`)
}
function rules(){
 popup('rules','红桃八玩法',`<article><h3>谁是搭档</h3>四人两副牌，每人 27 张。各持一张 <em>♥8</em> 的两人是一队，打出时才亮明身份。一人拿到两张就一打三，必须第一个走完才能赢。
 <h3>怎么出牌</h3>顺时针出牌，单张、对子、三张只能用更大的同类型牌或炸弹压。可以过牌，再轮到自己还能压。没有顺子、连对和三带牌。<p>♥8 ＞ 大王 ＞ 小王 ＞ 2 ＞ A ＞ K … ＞ 3</p>
 <h3>红桃八与炸弹</h3>♥8 单出只能压单张，任何牌都压不住它。配牌时能代替其他牌，包括王。可拆炸弹，大小王不能混成对子。<p>双红八 ＞ 四王 ＞ 10 炸 … 4 炸 ＞ 五十 K</p>普通炸弹先比张数再比点数。五十 K 不分花色。万能牌只按实际牌面计分。
 <h3>谁来收分</h3>5、10、K 分别值 5、10、10 分。最后无人压牌者收桌分并领出，若已走完，由顺时针下一家领出。出完即定名次。<p>同队包揽前两名直接胜。否则打完第三名的最后一轮，末游已得分和手中余分都归头游。全副 200 分，分多者胜，平分时头游方胜。</p>
 <h3>牌桌操作</h3>点按或横滑选牌，长按拖动手牌调整顺序。选牌有多种组合时，点击牌型切换。可拖开桌面旧牌查看，所有人同步看到。每手限时 60 秒，超时自动过牌，领出时自动出最小单张。</article>`)
}
function records(){
 popup('stats','我的战绩',`<div class="profile">${av(who)}<b>${who.nick}</b></div><div class="metrics">${[['对局',stats.played],['胜局',stats.wins],['胜率',stats.played?Math.round(stats.wins*100/stats.played)+'%':'—'],['头游',stats.first],['一打三胜',stats.solo],['累计抓分',stats.total],['出炸次数',stats.bombs],['负局',stats.played-stats.wins]].map(([n,x])=>`<div>${n}<strong>${x}</strong></div>`).join('')}</div><small>战绩保存在当前浏览器，含单人练习。</small>`)
}
const shareUrl=()=>new URL('./?room='+state.code,location.href).href
function share(){
 const q=qr(0,'M');q.addData(shareUrl());q.make()
 popup('share','邀请牌友',`<div class="invite"><div>房间号</div><strong>${state.code}</strong>${q.createSvgTag({scalable:true,cellSize:4,margin:10})}<p>${state.lan?'连接同一 Wi-Fi 后扫码加入':'扫码或输入房间号加入'}</p>${btn('copy','复制邀请链接','primary full','copy')}</div>`)
}
function topbar(){
 return `<header class="bar gamebar"><nav>${ib('exit','离开牌桌','logout')}${state.solo?'<b>单人练习</b>':btn('share',state.code,'code','qrcode')}<small>第 ${state.phase==='room'?state.round+1:state.round} 局</small></nav><nav>${ib('rules','玩法','book-2')}${ib('audio','声音设置',prefs.fx||prefs.voice?'volume':'volume-off')}</nav></header>`
}
function lobby(){
 let s=state
 return `<section class="lobby">${topbar()}<div class="waiting"><span>房间号</span><button class="num" data-do="share">${s.code}${icon('qrcode')}</button>
 <div class="seats">${s.seats.map((p,i)=>`<div class="chair ${s.me===i?'mychair':''}">${p?`${av(p)}<b>${p.nick}${i===s.me?'（我）':p.bot?' · AI':''}</b><small>${p.ready?'已准备':p.auto?'暂时离线':'未准备'}</small>${s.me===i?'<span>我的位置</span>':btn('swap-'+i,'换座','link','switch-horizontal')}${p.bot?btn('bot-'+i,'','remove','x','aria-label="移除电脑"'):''}`:`${btn('bot-'+i,'','empty','plus','aria-label="添加电脑"')}<b>空座</b>${btn('bot-'+i,'添加电脑','link','robot')}${btn('swap-'+i,'换座','link','switch-horizontal')}`}</div>`).join('')}</div>
 <div class="choices">${s.seats.some(p=>!p)?btn('fill','电脑补齐','gold','robot'):btn('share','邀请牌友','gold','users')}${btn('ready',s.seats[s.me].ready?'取消准备':'准备开局','primary','check')}</div>
 <p>${s.seats.some(p=>!p)?'邀请朋友入座，或添加电脑补足四人':'四人都准备好后自动发牌'}</p></div>
 ${s.swap?.to===s.me?`<div class="request">${s.seats[s.swap.from].nick} 请求换座 ${btn('no','拒绝','light')}${btn('yes','同意','primary')}</div>`:''}</section>`
}
const request=async a=>{
 if(a.solo||a.code==='solo')return (await import('./local.js')).practice({...who,...a})
 const res=await fetch('https://hongtao8-table-6238.dearzxc17879708798.chatgpt.site/api/table',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...who,...a}),signal:AbortSignal.timeout(9000)})
 if(!res.ok)throw Error('网络连接异常')
 return res.json()
}
let timer,epoch=0
function schedule(){clearTimeout(timer);if(state)timer=setTimeout(sync,state.phase==='play'?525:state.phase==='sort'?420:1250)}
async function sync(){
 if(!state||lock)return
 const n=epoch
 try{
  const r=await request({op:'sync',code:state.code})
  if(n!==epoch)return
  if(r.error){if(/离开|过期/.test(r.error)){reset();toast(r.error)}else toast(r.error);return}
  accept(r)
 }catch{if(n===epoch){network=true;toast('正在重新连接牌桌…')}}
 finally{if(n===epoch)schedule()}
}
async function send(op,data={}){
 if(lock)return
 lock=true;clearTimeout(timer);const n=++epoch
 const body={op,code:state?.code,id:state?.g?.id,step:state?.g?.step,...data}
 try{
  const r=await request(body);if(n!==epoch)return
  if(r.error){if(/离开|过期/.test(r.error))reset();toast(r.error);return}
  if(op==='leave'){reset();return}
  if(op==='create'||op==='join'){close();history.replaceState(null,'',location.pathname);save('active',r.code)}
  if(op==='play'){selected=[];hint=-1;what=''}
  accept(r)
 }catch{toast('连接失败，请检查网络后重试')}
 finally{lock=false;schedule()}
}
function reset(){state=null;epoch++;close();clearTimeout(timer);local.removeItem('h8.active');lastSignature='';queued=null;drag=null;home()}
function accept(r){
 if(network){network=false;toast('已重新连接')}
 offset=r.now-Date.now()
 if(drag){queued=r;return}
 const sig=JSON.stringify({...r,now:0})
 if(lastSignature===sig)return
 const old=state;state=r;lastSignature=sig
 if(r.phase==='queue'){
  root.innerHTML=`<div class="center"><h2>已排队 · ${r.code}</h2><p>本局结束后入座，不会接管正在打牌的电脑。</p>${btn('leave','退出排队','gold')}</div>`;return
 }
 if(r.phase==='room'){
  root.innerHTML=lobby();return
 }
 const g=r.g
 if(orderId!==g.id){
  if(dialogName==='end')close()
  orderId=g.id;order=[...g.hand];selected=[];hint=-1;what=''
  if(r.phase==='sort'&&r.now-g.start<2200){
   sound('shuffle')
   for(let i=1;i<25;i++)setTimeout(()=>sound('deal'),i*110)
  }
 }
 order=order.filter(id=>g.hand.includes(id));selected=selected.filter(id=>order.includes(id))
 if(old?.g?.step!==g.step&&g.step&&g.events.length){
  const e=g.events.at(-1)
  sound(e.level===4?'double':e.level?'bomb':'play');speak(e.name)
  hint=-1;what=''
 }
 if(r.phase==='end'){
  if(old?.phase!=='end'||old?.g?.id!==g.id){updateStats();render();results()}
 }else if(old?.g?.step===g.step&&old.g.id===g.id&&old.phase===r.phase&&r.phase==='play'&&JSON.stringify(old.seats)===JSON.stringify(r.seats)){
  paintPile()
 }else render()
}


function updateStats(){
 const {me,g}=state,e=g.ended
 if(read('stats',{}).last===g.id)return
 stats.played++;stats.wins+=+e.win[me];stats.first+=+(g.order[0]===me)
 stats.solo+=+(e.solo===me&&e.win[me]);stats.bombs+=g.bombs[me];stats.total+=e.raw[me];stats.last=g.id
 save('stats',stats);sound(e.win[me]?'win':'lose')
}
function results(){
 const {seats,me,g,solo}=state,e=g.ended
 const sides=[true,false].map(team=>g.scores.reduce((s,x,i)=>s+(!!e.team[i]===team?x:0),0))
 popup('end','第 '+state.round+' 局 · 结算',`<div class="result"><div class="outcome">${e.win[me]?'你赢了':'再接再厉'}</div><p>${e.reason} · ${e.solo>=0?seats[e.solo].nick+' 独打':g.order.length===4?'红八方 '+sides[0]+' 分 · 另一方 '+sides[1]+' 分':'同队包揽前两名'}</p>
 <table><thead><tr><th>玩家</th><th>名次</th><th>抓分</th><th>转分</th><th>最终</th></tr></thead><tbody>${seats.map((p,i)=>`<tr class="${e.win[i]?'winner':''}"><td>${av(p)}${e.team[i]?'♥':''}${i===me?'我':p.nick} ${e.win[i]?'胜':''}</td><td>${ranks[g.order.indexOf(i)]||'—'}</td><td>${e.raw[i]}</td><td>${g.scores[i]-e.raw[i]>0?'+':''}${g.scores[i]-e.raw[i]}</td><td>${g.scores[i]}</td></tr>`).join('')}</tbody></table>
 <small>♥ 代表红八方。${g.order.length===4?(e.remain[g.order[3]]?'末游余牌 '+e.remain[g.order[3]]+' 分已转给头游。':'末游手中没有分牌。'):'提前结束，只列出已收取的分数。'}</small>
 <details><summary>查看剩余手牌</summary>${seats.map((p,i)=>`<p>${p.nick}　${e.hands[i].map(cn).join('　')||'已出完'}</p>`).join('')}</details>
 <div class="choices">${btn('leave','离开牌桌','light')}${btn('again',solo?'再来一局':'准备下一局','primary')}</div></div>`)
}
const now=()=>Date.now()+offset
function person(i,position){
 const {g,seats,phase}=state,p=seats[i],n=g.order.indexOf(i),active=phase==='play'&&g.turn===i
 return `<div class="person ${position} ${active?'active':''}">
 ${position!=='self'&&g.counts[i]&&phase!=='end'?`<div class="backs">${Array.from({length:Math.min(g.counts[i],7)},(_,x)=>`<img alt="" draggable="false" style="--tilt:${(x-(Math.min(g.counts[i],7)-1)/2)*7}deg" src="./b2.svg">`).join('')}</div>`:''}<div class="portrait">${av(p)}${g.top[i]?'<i>'+icon('crown')+'</i>':''}${active?position==='self'?'':'<b class="seconds"></b>':''}</div><div class="meta"><b>${p.nick}</b><span>${p.bot?'AI ':p.auto?'托管 ':''}${g.reveal[i]?'<em>♥8</em>':''}${phase==='sort'?g.ready[i]?'已就绪':'理牌中':n>=0?ranks[n]:g.counts[i]+' 张'}${g.scores[i]!=null?' · '+g.scores[i]+'分':''}</span></div>${g.pass.includes(i)?'<strong>不要</strong>':''}</div>`
}
const currentChoices=()=>selected.length?combos(selected,state.g.last):[]
function actions(){
 const {phase,g,me,seats}=state
 if(phase==='end')return btn('results','查看结算','gold')
 if(phase==='sort')return g.ready[me]?'<strong>等待其他玩家理牌</strong>':btn('sorted','准备完成','primary','check',now()-g.start<2950?'disabled':'')
 if(seats[me].auto)return btn('auto','取消托管','gold','robot')
 if(!order.length)return '<strong>'+ranks[g.order.indexOf(me)]+' · 等待结算</strong>'
 if(g.turn!==me)return `<strong>等待 ${seats[g.turn].nick} 出牌</strong>`
 const choices=currentChoices(),c=choices.find(x=>x.t===what)||choices[0]
 return `<b class="seconds mytimer"></b>${btn('pass','不要','light','',g.last?'':'disabled')}${btn('hint','提示','gold','bulb')}${btn('play','出牌','primary','',c?'':'disabled')}`
}
function label(){
 if(!selected.length)return ''
 const list=combos(selected,state.g.last),c=list.find(x=>x.t===what)||list[0]
 if(!c)return '<span>这手牌不能出</span>'
 return list.length>1?btn('kind',c.name+' · 切换','choice','switch-horizontal'):'<span>'+c.name+'</span>'
}
function hand(){
 const n=prefs.rows===1?order.length:Math.ceil(order.length/2)
 const row=arr=>`<div class="row" style="--n:${Math.max(1,arr.length)}">${arr.map(id=>card(id,'handcard'+(selected.includes(id)?' selected':''),'tabindex="0" role="button" aria-pressed="'+selected.includes(id)+'"')).join('')}</div>`
 return `<div class="hand rows${prefs.rows}">${row(order.slice(0,n))}${prefs.rows===2?row(order.slice(n)):''}</div>`
}
function paintPile(){
 const pile=$('#pile');if(!pile)return
 const g=state.g
 const content=g.pile.map(c=>card(c.id,'discard',`style="left:${c.x}%;top:${c.y}%;--a:${c.a}deg"`)).join('')
 if(pile.dataset.rev!==JSON.stringify(g.pile)){pile.innerHTML=content;pile.dataset.rev=JSON.stringify(g.pile)}
}
function render(){
 if(!state?.g)return
 const {g,me,seats,phase}=state
 const scroll=$('.hand')?.scrollLeft||0;const dealing=phase==='sort'&&now()-g.start<3000
 const last=g.last,earlier=g.trick.slice(0,g.trick.length-(last?.n||0))
 const ev=g.events.at(-1)
 root.innerHTML=`<section class="board ${dealing?'dealing':''}">${topbar()}
 <div class="felt">
 ${person((me+1)%4,'left')}${person((me+2)%4,'top')}${person((me+3)%4,'right')}
 <div class="pilearea"><div id="pile"></div>${earlier.map(c=>card(c.id,'spent',`style="left:${c.x}%;top:${c.y}%;--a:${c.a}deg"`)).join('')}
 ${last?`<div class="latest ${last.n>5?'many':''}" style="--len:${last.n}">${last.cards.map(id=>card(id,'played')).join('')}<span>${seats[g.actor].nick}　${last.name}</span></div>`:''}
 </div>
 <div class="desk"><i>♦</i> 桌面分 <b>${g.desk}</b><i>♦</i></div>
 ${phase==='sort'?`<div class="message">${dealing?'正在发牌…':'理牌时间'}<small>${dealing?'每人 27 张':'长按拖动手牌调整顺序'}</small></div>`:!last?`<div class="message concise">${g.taken?seats[g.taken.by].nick+' 收 '+g.taken.points+' 分':seats[g.turn].nick+' 先出'}<small>${g.turn===me?'轮到你领出':seats[g.turn].nick+' 领出'}</small></div>`:''}
 ${dealing?'<div class="flight">'+Array.from({length:25},(_,i)=>`<img alt="" src="./b2.svg" style="--j:${i};--angle:${i*90}deg">`).join('')+'</div>':''}
 </div>
 <div class="controls">${person(me,'self')}<div class="actions">${actions()}</div><nav>${ib('sort','按点数理牌','refresh')}${ib('rows',prefs.rows===1?'切换双排':'切换单排','layout-rows')}${phase==='play'?ib('auto',seats[me].auto?'取消托管':'电脑托管','robot'):''}</nav></div>
 <div class="type">${label()}</div>${hand()}</section>`
 $('.hand').scrollLeft=scroll;paintPile();tick()
}
function refreshSelection(){
 document.querySelectorAll('.handcard').forEach(e=>{const yes=selected.includes(+e.dataset.id);e.classList.toggle('selected',yes);e.setAttribute('aria-pressed',yes)})
 $('.type').innerHTML=label();$('.actions').innerHTML=actions();tick()
}
function tick(){
 if(!state?.g||drag)return
 const {phase,g,me}=state
 if(phase==='sort'&&now()-g.start>=3000&&$('.dealing')){render();return}
 if(phase!=='play')return
 const sec=Math.max(0,Math.ceil((g.deadline-now())/1000))
 if(clock!==sec&&sec>0&&sec<=10&&me===g.turn)sound('tick')
 clock=sec
 const el=$('.seconds')
 if(el){el.textContent=sec;el.classList.toggle('urgent',sec<=10)}
}
setInterval(tick,200)
function action(key){
 unlock();sound('click')
 const {g,me}=state||{}
 if(key.startsWith('near-'))return send('join',{code:key.slice(5)})
 if(/^(swap|bot)-/.test(key))return send(key.split('-')[0],{to:+key.split('-')[1]})
 switch(key){
 case 'join':return joinDialog()
 case 'create':case 'solo':return send('create',{solo:key==='solo'})
 case 'rules':return rules()
 case 'stats':return records()
 case 'share':return share()
 case 'copy':{
 const link=shareUrl()
 const fallback=()=>{const inp=document.createElement('input');inp.readOnly=true;inp.value=link;$('.invite').append(inp);inp.select();try{if(document.execCommand('copy'))toast('邀请链接已复制')}catch{}}
 if(!navigator.clipboard)return fallback()
 return navigator.clipboard.writeText(link).then(()=>toast('邀请链接已复制'),fallback)
 }
 case 'audio':return settings()
 case 'listen':if(!prefs.voice){prefs.voice=true;config();settings()}speak(pick(['红桃八','双红八','五十K','一对3','一对A','三个9']));return
 case 'fx':case 'voice':prefs[key]=!prefs[key];config();settings();if(!state)home();else if(state.g)render();else root.innerHTML=lobby();return
 case 'close':return close()
 case 'exit':return popup('exit','离开牌桌',`<p>${state.solo?'退出本次练习？':g&&state.phase!=='end'?'本局剩余手牌将由电脑接手。':'不会影响其他玩家。'}</p><div class="choices">${btn('close','留下','light')}${btn('leave','离开','primary')}</div>`)
 case 'leave':return send('leave')
 case 'results':return results()
 case 'yes':case 'no':return send('answer',{yes:key==='yes'})
 case 'ready':case 'sorted':case 'auto':case 'fill':case 'again':if(key==='again'){close();if(state.phase==='room')return send('ready')}return send(key)
 case 'sort':order.sort(sort);selected=[];hint=-1;render();return
 case 'rows':prefs.rows=3-prefs.rows;config();render();if(prefs.rows===1&&$('.hand').scrollWidth>$('.hand').clientWidth+1)toast('滑动牌面下半部可左右查看');return
 case 'kind':{const a=currentChoices();what=a[(a.findIndex(c=>c.t===what)+1||1)%a.length].t;refreshSelection();return}
 case 'hint':{
 const a=moves(g.hand,g.last)
 if(!a.length){toast('没有能压住的牌');return}
 hint=(hint+1)%a.length;selected=[...a[hint].cards];what=a[hint].t;refreshSelection();return
 }
 case 'pass':return send('play',{cards:[]})
 case 'play':{const cs=currentChoices(),c=cs.find(m=>m.t===what)||cs[0];if(c)return send('play',{cards:selected,kind:c.t})}
 }
}
document.addEventListener('click',e=>{const b=e.target.closest('[data-do]');if(b&&!b.disabled)action(b.dataset.do)})
function toggle(id){selected=selected.includes(id)?selected.filter(x=>x!==id):[...selected,id];hint=-1;what='';refreshSelection()}
document.addEventListener('keydown',e=>{if(e.target.matches('.handcard')&&[' ','Enter'].includes(e.key)){e.preventDefault();toggle(+e.target.dataset.id)}})
let sentMove=0
root.onpointerdown=e=>{
 if(drag||e.button!==0)return
 const el=e.target.closest('.handcard,.discard');if(!el)return
 unlock();const id=+el.dataset.id
 const pile=el.matches('.discard')
 drag={el,id,pile,x:e.clientX,y:e.clientY,changed:false,origin:[...selected],to:id,pointer:e.pointerId}
 root.setPointerCapture(e.pointerId)
 if(!pile&&prefs.rows===1&&$('.hand').scrollWidth>$('.hand').clientWidth+1){
  drag.scroll=$('.hand').scrollLeft;drag.rail=e.clientY>el.getBoundingClientRect().top+el.offsetHeight*.54
 }
 if(pile){sound('rustle');el.parentNode.append(el)}
 else drag.timer=setTimeout(()=>{
  if(!drag)return
  drag.arrange=true;el.classList.add('lifting');sound('rustle')
 },330)
}
function movePayload(d){return {card:d.id,x:d.mx,y:d.my}}
root.onpointermove=e=>{
 const d=drag;if(!d||e.pointerId!==d.pointer)return
 const dx=e.clientX-d.x,dy=e.clientY-d.y
 if(!d.changed&&Math.hypot(dx,dy)<6)return
 d.changed=true;clearTimeout(d.timer)
 if(d.rail&&!d.arrange){$('.hand').scrollLeft=d.scroll-dx;return}
 if(d.pile){
  const b=$('#pile').getBoundingClientRect()
  d.mx=(e.clientX-b.left)/b.width*100;d.my=(e.clientY-b.top)/b.height*100
  d.el.style.left=d.mx+'%';d.el.style.top=d.my+'%';sound('rustle')
  if(Date.now()-sentMove>110){sentMove=Date.now();request({op:'move',code:state.code,id:state.g.id,...movePayload(d)}).catch(()=>{})}
  return
 }
 const target=document.elementFromPoint(e.clientX,e.clientY)?.closest('.handcard')
 if(d.arrange){
  d.el.style.translate=dx+'px '+dy+'px'
  if(target&&d.to!==+target.dataset.id){d.to=+target.dataset.id;document.querySelector('.target')?.classList.remove('target');target.classList.add('target')}
 }else{
  if(target)d.to=+target.dataset.id
  let [a,b]=[order.indexOf(d.id),order.indexOf(d.to)].sort((x,y)=>x-y)
  let range=order.slice(a,b+1)
  selected=d.origin.includes(d.id)?d.origin.filter(x=>!range.includes(x)):[...new Set([...d.origin,...range])]
  what='';hint=-1;refreshSelection()
 }
}
function release(e){
 if(!drag||drag.pointer!==e.pointerId)return
 const d=drag;drag=null;clearTimeout(d.timer)
 if(d.pile){if(d.changed)send('move',movePayload(d))}
 else if(d.arrange){
  const to=order.indexOf(d.to);order.splice(order.indexOf(d.id),1);order.splice(to,0,d.id);render()
 }else if(!d.changed)toggle(d.id)
 if(queued){const r=queued;queued=null;accept(r)}
}
root.onpointerup=root.onpointercancel=release
home()
const invite=new URLSearchParams(location.search).get('room')
const current=read('active',null)
if(new URLSearchParams(location.search).get('create')==='1')send('create')
else if(/^\d{6}$/.test(invite)&&invite!==current)joinDialog(invite)
else if(current)send('join',{code:current})

