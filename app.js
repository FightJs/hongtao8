import {asset,loadAssets,reveal} from './preload.js?v=2.5'
import {suit,face,rank,sort,combos,moves,points,value} from './rules.js?v=2.5'
import icons from './icons.js?v=2.5'
import {configure,unlock,sound,speak} from './audio.js?v=2.5'
import qr from './qr.js?v=2.5'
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
const av=p=>`<img class="avatar" alt="" src="${asset('a'+p.ava+'.png')}">`
const btn=(action,label,cls='',sym='',attrs='')=>`<button class="${cls}" data-do="${action}" ${attrs}>${icon(sym)}${label}</button>`
const ib=(action,label,sym)=>btn(action,'','round',sym,`aria-label="${label}" title="${label}"`)
const image=id=>rank(id)===17?'j1':rank(id)===16?'j2':'shcd'[Math.floor(id%54/13)]+face(rank(id)).toLowerCase()
const cn=id=>(['黑桃','红桃','梅花','方块'][Math.floor(id%54/13)]||'')+face(rank(id))
const reactions=['👏','😂','👍','😮','😅','🤝','🌹','🍵','好牌啊！','打得漂亮！','让我想一想','快点儿吧！','合作愉快！','再来一局！','这牌有点难打','🤣','😎','🥳','🤔','😭','😜','🙈','❤️']
const isVoice=msg=>msg>=8&&msg<15
const chatIcon='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M5 19 3 22v-7a9 9 0 1 1 4 4Z"/><path d="M8 13q4 5 8 0M9 9v1m6-1v1"/></svg>'
let arranging=false,multi=false,picked=null,manualTurn=false,rotated=false
const smallPhone=()=>matchMedia('(max-width:600px) and (orientation:portrait)').matches
function orient(){
 rotated=!!(smallPhone()&&((state&&prefs.wide!==false)||(!state&&manualTurn)))
 document.body.classList.toggle('turn',rotated)
 document.body.classList.toggle('tight',(rotated?innerHeight:innerWidth)<735&&(rotated||innerHeight<560))
 document.body.classList.toggle('wide',rotated||matchMedia('(orientation:landscape) and (max-height:560px)').matches)
 document.documentElement.style.setProperty('--sw',(rotated?innerHeight:innerWidth)+'px')
 document.documentElement.style.setProperty('--sh',(rotated?innerWidth:innerHeight)+'px')
}
addEventListener('resize',()=>{orient();if(!drag&&state?.g)paintPile()})
function toggleWide(){
 if(!state){manualTurn=!manualTurn;prefs.wide=manualTurn;config()}
 else {prefs.wide=!rotated;config()}
 orient()
 if(state)state.g?render():root.innerHTML=lobby()
 else home()
}
function rotateBtn(){
 return btn('wide',rotated?'竖屏':'横屏','navbtn orientation','rotate-clockwise')
}
function talkPanel(){
 const choices=voice=>reactions.map((text,i)=>isVoice(i)===voice?btn('say-'+i,text,'',voice?'volume':''):'').join('')
 popup('talk','表情与快捷语',`<div class="faces">${choices(false)}</div><div class="phrases">${choices(true)}</div>`)
}
const heard=new Map()
function showMessage(el,i,chat){
 if(!chat||now()-chat.at>=3400||!reactions[chat.msg]){
  el.querySelector('.bubble')?.remove()
  return
 }
 if(el.querySelector('.bubble')?.dataset.at!==String(chat.at)){
  el.querySelector('.bubble')?.remove()
  el.insertAdjacentHTML('beforeend',`<div class="bubble ${isVoice(chat.msg)?'':'emoji'}" role="status" data-at="${chat.at}">${reactions[chat.msg]}</div>`)
 }
 const key=state.seats[i].ava
 if(heard.get(key)!==chat.at){
  heard.set(key,chat.at)
  if(isVoice(chat.msg))speak('chat'+(chat.msg-8))
 }
}
function badges(){
 const g=state?.g
 if(state?.phase==='room'){
  document.querySelectorAll('.chair').forEach((el,i)=>showMessage(el,i,state.seats[i]?.chat))
  return
 }
 if(!g||!g.lastScore&&!g.chat)return
 document.querySelectorAll('.person').forEach(el=>{
  const i=+el.dataset.seat,sc=g.lastScore
  showMessage(el,i,g.chat?.[i])
  if(sc?.by===i&&now()-sc.at<2650){
   if(el.querySelector('.gain')?.dataset.at!==String(sc.at)){
    el.querySelector('.gain')?.remove()
    el.insertAdjacentHTML('beforeend',`<div class="gain" role="status" data-at="${sc.at}">收分 +${sc.points}</div>`)
   }
  }else el.querySelector('.gain')?.remove()
 })
}
function reorder(from,to,group=[from]){
 if(!group.includes(to)&&order.includes(from)&&order.includes(to)){
  const block=order.filter(id=>group.includes(id))
  const after=order.indexOf(from)<order.indexOf(to)
  order=order.filter(id=>!group.includes(id))
  order.splice(order.indexOf(to)+Number(after),0,...block)
  save('order',{id:orderId,cards:order})
  if(arranging)selected=[]
 }
 picked=null;render()
}
function handTools(){
 const auto=state.phase==='play'?ib('auto',state.seats[state.me].auto?'取消托管':'电脑托管','robot'):''
 if(!order.length)return ''
 return btn('arrange',arranging?'完成':'理牌',arranging?'arrange done':'arrange',arranging?'check':'cards')+(arranging?btn('sort','按大小','arrange sortNow'):'')+ib('rows',prefs.rows===1?'切换双排':'切换单排','layout-rows')+(arranging?'':auto)
}
function card(id,cls='',extra=''){
 const r=rank(id),joker=r===16||r===17
 const score=value(id)
 const badge=score?`<span class="cardPoints" aria-hidden="true">${score}</span>`:''
 const index=`<b class="index ${joker?'joker':''} ${r===10?'ten':''}">${joker?face(r):face(r)+'<small>'+suit(id)+'︎</small>'}</b>`
 return `<div class="card ${cls} ${r===18?'wild':''} ${r===17||['♥','♦'].includes(suit(id))?'red':''}" data-id="${id}" aria-label="${cn(id)}${score?'，'+score+'分':''}" ${extra}><img src="${asset('face-'+image(id)+'.svg')}" draggable="false" alt="">${index}${badge}${index}</div>`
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
 orient()
 root.innerHTML=`<section class="home">
 <header class="bar"><button data-do="stats" class="player">${av(who)}<span>${who.nick}<small>我的战绩 ${icon('chevron-right')}</small></span></button>
 <nav>${rotateBtn()}${btn('rules','玩法','navbtn','book-2')}${ib('audio','音效设置',prefs.fx||prefs.voice?'volume':'volume-off')}</nav></header>
 <div class="center">
 <div class="logo"><h1>红桃八</h1><b>家常</b></div>
 <div class="sub"><i></i>四人 · 两副牌<i></i></div>
 <div class="fan" aria-hidden="true">${['sa','dk','c10','h8','h8'].map((name,i)=>`<img draggable="false" style="--i:${i-2};--r:${[ -32,-16,0,16,32][i]}deg" src="${asset(name+'.svg')}" alt="">`).join('')}</div>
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
 <h3>谁来收分</h3>金色圆标表示这张牌的分值。5 值 5 分，10 和 K 各值 10 分。最后无人压牌者收桌分并领出，若已走完，由顺时针下一家领出。出完即定名次。<p>同队包揽前两名直接胜。否则打完第三名的最后一轮，末游已得分和手中余分都归头游。全副 200 分，分多者胜，平分时头游方胜。</p>
 <h3>牌桌操作</h3>点按或横滑选牌。点「理牌」后单张拖动，或先点一张再点目标位置。点「多选」后点选或横滑，再拖动任一已选牌，整组保持原顺序移动。也可以先选好牌再点「理牌」。点「完成」退出。每家打出的牌放在自己面前，金边标出当前要压的牌。选牌有多种组合时，点击牌型切换。直接划过弃牌堆可推开一片。轻点一张弃牌，再点桌面放下，或按住它单独拖走。再点原牌可取消。位置全桌同步。进房后点右上角「聊天」，点表情或语音快捷语即可发送。手机默认横屏，竖着拿时可切换。每手限时 60 秒，超时自动过牌，领出时自动出最小单张。</article>`)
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
 return `<header class="bar gamebar"><nav>${ib('exit','离开牌桌','logout')}${state.solo?'<b>单人练习</b>':btn('share',state.code,'code','qrcode')}<small>第 ${state.phase==='room'?state.round+1:state.round} 局</small></nav><nav>${rotateBtn()}${state.phase!=='end'?btn('talk',chatIcon+'聊天','talk','','aria-haspopup="dialog" title="发表情和语音快捷语"'):''}${ib('rules','玩法','book-2')}${ib('audio','声音设置',prefs.fx||prefs.voice?'volume':'volume-off')}</nav></header>`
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
 if(a.solo||a.code==='solo')return (await import('./local.js?v=2.5')).practice({...who,...a})
 const res=await fetch('https://hongtao8-table-6238.dearzxc17879708798.chatgpt.site/api/table',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...who,...a}),signal:AbortSignal.timeout(9000)})
 if(!res.ok)throw Error('网络连接异常')
 return res.json()
}
let timer,epoch=0
function schedule(){clearTimeout(timer);if(state)timer=setTimeout(sync,state.phase==='play'?(state.solo?250:440):state.phase==='sort'?420:1250)}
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
function reset(){state=null;clearPile();manualTurn=false;orient();epoch++;close();clearTimeout(timer);local.removeItem('h8.active');lastSignature='';queued=null;drag=null;home()}
function accept(r){
 if(state?.g&&r.g?.id===state.g.id&&(r.g.step<state.g.step||r.g.step===state.g.step&&r.now<state.now))return
 if(network){network=false;toast('已重新连接')}
 offset=r.now-Date.now()
 if(drag){if(!queued||queued.now<=r.now)queued=r;return}
 const sig=JSON.stringify({...r,now:0})
 if(lastSignature===sig)return
 const old=state;state=r;lastSignature=sig
 if(!old||old.phase!==state.phase)orient()
 if(r.phase==='queue'){
  root.innerHTML=`<div class="center"><h2>已排队 · ${r.code}</h2><p>本局结束后入座，不会接管正在打牌的电脑。</p>${btn('leave','退出排队','gold')}</div>`;return
 }
 if(r.phase==='room'){
  if(dialogName==='end')close()
  root.innerHTML=lobby();badges();return
 }
 const g=r.g
 if(orderId!==g.id){
  if(dialogName==='end')close()
  arranging=false;multi=false;picked=null;clearPile();heard.clear()
  orderId=g.id;const prev=read('order',{})
  order=prev.id===g.id&&g.hand.every(id=>prev.cards.includes(id))?prev.cards.slice():[...g.hand];selected=[];hint=-1;what=''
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
 if(picked!==null&&!order.includes(picked))picked=null
 if(!order.length||r.phase==='end'){arranging=false;multi=false;picked=null;selected=[]}
 if(r.phase==='end')clearPile()
 if(r.phase==='end'){
  if(old?.phase!=='end'||old?.g?.id!==g.id){updateStats();render();results()}
 }else if(old?.g?.step===g.step&&old.g.id===g.id&&old.phase===r.phase&&r.phase==='play'&&JSON.stringify(old.seats)===JSON.stringify(r.seats)){
  paintPile();badges()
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
 const finish=[...g.order,...seats.map((_,i)=>i).filter(i=>!g.order.includes(i))]
 const sides=[true,false].map(team=>g.scores.reduce((s,x,i)=>s+(!!e.team[i]===team?x:0),0))
 popup('end','第 '+state.round+' 局 · 结算',`<div class="result"><div class="outcome">${e.win[me]?'你赢了':'再接再厉'}</div><p>${e.reason} · ${e.solo>=0?seats[e.solo].nick+' 独打':g.order.length===4?'红八方 '+sides[0]+' 分 · 另一方 '+sides[1]+' 分':'同队包揽前两名'}</p>
 <table><thead><tr><th>玩家</th><th>名次</th><th>抓分</th><th>转分</th><th>最终</th></tr></thead><tbody>${finish.map(i=>`<tr class="${e.win[i]?'winner':''}"><td>${av(seats[i])}${e.team[i]?'♥':''}${i===me?'我':seats[i].nick} ${e.win[i]?'胜':''}</td><td>${ranks[g.order.indexOf(i)]||'未定'}</td><td>${e.raw[i]}</td><td>${g.scores[i]-e.raw[i]>0?'+':''}${g.scores[i]-e.raw[i]}</td><td>${g.scores[i]}</td></tr>`).join('')}</tbody></table>
 <small>♥ 代表红八方。${g.order.length===4&&g.taken?.points?seats[g.taken.by].nick+' 末轮收 '+g.taken.points+' 分。':''}${g.order.length===4?(e.remain[g.order[3]]?'末游余牌 '+e.remain[g.order[3]]+' 分已转给头游。':'末游手中没有分牌。'):'提前结束，只列出已收取的分数。'}</small>
 <details><summary>查看剩余手牌</summary>${finish.map(i=>`<p>${seats[i].nick}　${e.hands[i].map(cn).join('　')||'已出完'}</p>`).join('')}</details>
 <div class="choices">${btn('leave','离开牌桌','light')}${btn('again',solo?'再来一局':'准备下一局','primary')}</div></div>`)
}
const now=()=>Date.now()+offset
function person(i,position){
 const {g,seats,phase}=state,p=seats[i],n=g.order.indexOf(i),active=phase==='play'&&g.turn===i
 return `<div data-seat="${i}" class="person ${position} ${n>=0?'finished':''} ${g.top[i]?'leader':''} ${active?'active':''}">
 ${position!=='self'&&g.counts[i]&&phase!=='end'?`<div class="backs">${Array.from({length:Math.min(g.counts[i],7)},(_,x)=>`<img alt="" draggable="false" style="--tilt:${(x-(Math.min(g.counts[i],7)-1)/2)*7}deg" src="${asset('b2.svg')}">`).join('')}</div>`:''}<div class="portrait">${av(p)}${g.top[i]?'<i>'+icon('crown')+'最高分</i>':''}${active?position==='self'?'':'<b class="seconds"></b>':''}</div><div class="meta"><b>${p.nick}</b><span>${n>=0?'':p.bot?'AI ':p.auto?'托管 ':''}${g.reveal[i]?'<em>♥8</em>':''}${phase==='sort'?g.ready[i]?'已就绪':'理牌中':n>=0?'<mark>'+ranks[n]+' · 已出完</mark>':g.counts[i]+' 张'}${g.scores[i]!=null?'<span class="scoreText">'+g.scores[i]+' 分</span>':''}</span></div>${n<0&&g.pass.includes(i)?'<strong>不要</strong>':''}</div>`
}
const currentChoices=()=>selected.length?combos(selected,state.g.last):[]
function actions(){
 const {phase,g,me,seats}=state
 if(phase==='end')return btn('results','查看结算','gold')
 if(arranging){
  const guide=multi?(selected.length?'拖动已选 '+selected.length+' 张':'点选或横滑选牌'):(picked===null?'拖动或点两张牌':'再点目标位置')
  return (phase==='play'&&g.turn===me?'<b class="seconds mytimer"></b>':'')+btn('multi',multi?'单张':'多选','arrange groupMode')+'<strong class="guide">'+guide+'</strong>'
 }
 if(phase==='sort')return g.ready[me]?'<strong>等待其他玩家理牌</strong>':btn('sorted','准备完成','primary','check',now()-g.start<2950?'disabled':'')
 if(seats[me].auto)return btn('auto','取消托管','gold','robot')
 if(!order.length)return '<strong>'+ranks[g.order.indexOf(me)]+' · 等待结算</strong>'
 if(g.turn!==me)return `<strong>等待 ${seats[g.turn].nick} 出牌</strong>`
 const choices=currentChoices(),c=choices.find(x=>x.t===what)||choices[0]
 return `<b class="seconds mytimer"></b>${btn('pass','不要','light','',g.last?'':'disabled')}${btn('hint','提示','gold','bulb')}${btn('play','出牌','primary','',c?'':'disabled')}`
}
function label(){
 if(arranging)return ''
 if(!selected.length)return ''
 const list=combos(selected,state.g.last),c=list.find(x=>x.t===what)||list[0]
 if(!c)return '<span>这手牌不能出</span>'
 const total=points(selected),name=c.name+(total?' · '+total+'分':'')
 return list.length>1?btn('kind',name+' · 切换','choice','switch-horizontal'):'<span>'+name+'</span>'
}
function hand(){
 const n=prefs.rows===1?order.length:Math.ceil(order.length/2)
 const row=arr=>`<div class="row" style="--n:${Math.max(1,arr.length)}">${arr.map(id=>card(id,'handcard'+(picked===id?' picked':'')+(selected.includes(id)?' selected':''),'tabindex="0" role="button" aria-pressed="'+selected.includes(id)+'"')).join('')}</div>`
 return `<div class="hand rows${prefs.rows}">${row(order.slice(0,n))}${prefs.rows===2?row(order.slice(n)):''}</div>`
}
// Positions are shared as percentages. Fit each view around its own control row.
function pileBounds(pile,b=box(pile)){
 const radius=(pile.querySelector('.discard:not([hidden])')?.offsetWidth||35)*.85
 const controls=[...document.querySelectorAll('.controls>*')].map(el=>{
  const r=box(el)
  return {left:r.left-b.left-radius,right:r.left-b.left+r.width+radius,top:r.top-b.top-radius-3}
 })
 return (x,y)=>{
  for(const c of controls)if(x>c.left&&x<c.right)y=Math.min(y,c.top)
  return Math.max(0,y)
 }
}
function paintPile(){
 const pile=$('#pile');if(!pile)return
 const g=state.g
 const instant=$('.instant')?.dataset.play.split(',')
 const rev=g.pile.map(c=>c.id).join(',')
 if(pile.dataset.rev!==rev){
  // Lifting a card changes stacking order. Reuse the other cards and their images.
  const existing=new Map([...pile.children].map(el=>[+el.dataset.id,el]))
  let next=null
  for(let i=g.pile.length-1;i>=0;i--){
   const c=g.pile[i],el=existing.get(c.id)
   if(el){
    if(el.nextElementSibling!==next)pile.insertBefore(el,next)
    existing.delete(c.id)
    next=el
   }else{
    const html=card(c.id,'discard',`style="--a:${c.a}deg"`)
    if(next)next.insertAdjacentHTML('beforebegin',html)
    else pile.insertAdjacentHTML('beforeend',html)
    next=next?next.previousElementSibling:pile.lastElementChild
   }
  }
  for(const el of existing.values())el.remove()
  pile.dataset.rev=rev
 }
 if(!g.pile.length)return
 const b=box(pile),limit=pileBounds(pile,b)
 if(b.height<=0||b.width<=0)return
 for(let i=0;i<g.pile.length;i++){
  const c=g.pile[i],el=pile.children[i],row=pendingMoves.get(c.id)||inFlight.get(c.id)
  // Keep newly won tricks near the middle until someone moves the cards.
  const fresh=c.holder==null
  const px=row?.[1]??(fresh?50+(c.x-50)*.76:c.x),x=px+'%'
  const py=row?.[2]??(fresh?51+(c.y-50)*.67:c.y)
  const y=(100*limit(px*b.width/100,py*b.height/100)/b.height)+'%'
  el.classList.toggle('raised',lifted===c.id)
  el.hidden=!!instant?.includes(String(c.id))
  if(el.style.left!==x)el.style.left=x
  if(el.style.top!==y)el.style.top=y
 }
}
// Relative seats keep the same play next to its owner on all four screens.
function tablePlays(g,me,seats){
 const event=g.events.at(-1)
 const instant=!g.last&&event?.cards.length&&event.step===g.taken?.step&&now()-g.taken.at<1000
 const latest=g.last||(instant?event:null)
 if(!latest)return ''
 const groups=new Map([[g.actor,{cards:latest.cards}]])
 const older=[]
 for(const c of g.trick.slice(0,-latest.cards.length).reverse()){
  if(c.by==null||c.by===g.actor){older.push(c);continue}
  if(!groups.has(c.by))groups.set(c.by,{step:c.step,cards:[]})
  const group=groups.get(c.by)
  if(group.step!==c.step){older.push(c);continue}
  group.cards.unshift(c.id)
 }
 const prior=older.length?'<div class="pilearea">'+older.reverse().map(c=>card(c.id,'spent',`style="left:${c.x}%;top:${c.y}%;--a:${c.a}deg"`)).join('')+'</div>':''
 return prior+[...groups].reverse().map(([i,{cards}])=>{
  const side=['near','west','north','east'][(i-me+4)%4],current=i===g.actor
  const title=(i===me?'我':seats[i].nick)+' · '+latest.name
  return `<div class="seatPlay ${side} ${current?'latest':'previousPlay'} ${instant?'instant':''}" data-play="${cards.join(',')}" data-by="${i}" style="--len:${cards.length}">${cards.map(id=>card(id,'played')).join('')}${current?`<span>${title}</span>`:''}</div>`
 }).join('')
}
function render(){
 if(!state?.g)return
 const {g,me,seats,phase}=state
 const scroll=$('.hand')?.scrollLeft||0;const dealing=phase==='sort'&&now()-g.start<3000
 const plays=tablePlays(g,me,seats)
 const handKey=[prefs.rows,order.join(','),selected.join(','),picked].join('|')
 const held=$('.hand'),reuse=held&&held.dataset.key===handKey&&!held.querySelector('.lifting,.target')&&!held.classList.contains('movingGroup')
 const previous=$('#pile'),shown=$('.latest')
 const layout=document.createElement('template')
 layout.innerHTML=`<section class="board ${dealing?'dealing':''} ${arranging?'arranging':''}">${topbar()}
 <div class="felt">
 ${person((me+1)%4,'left')}${person((me+2)%4,'top')}${person((me+3)%4,'right')}
 <div id="pile"></div>${plays}
 <div class="desk"><i>♦</i> 桌面分 <b>${g.desk}</b><i>♦</i></div>
 ${phase==='sort'?`<div class="message">${dealing?'正在发牌…':'理牌时间'}<small>${dealing?'每人 27 张':'点「理牌」后可单张拖动或多选'}</small></div>`:!plays?`<div class="message concise ${g.taken?'nextlead':''}">${g.taken?'':seats[g.turn].nick+' 先出'}<small>${g.turn===me?'轮到你领出':seats[g.turn].nick+' 领出'}</small></div>`:''}
 ${dealing?'<div class="flight">'+Array.from({length:25},(_,i)=>`<img alt="" src="${asset('b2.svg')}" style="--j:${i};--angle:${i*90}deg">`).join('')+'</div>':''}
 </div>
 <div class="controls">${person(me,'self')}<div class="actions">${actions()}</div><nav>${handTools()}</nav></div>
 <div class="type">${label()}</div>${reuse?'<div class="hand"></div>':hand()}</section>`
 const fragment=layout.content
 if(previous&&previous.dataset.game===g.id)fragment.querySelector('#pile').replaceWith(previous)
 const latest=fragment.querySelector('.latest')
 if(latest&&shown&&shown.dataset.play===latest.dataset.play&&shown.dataset.by===latest.dataset.by)latest.replaceWith(shown)
 if(reuse)fragment.querySelector('.hand').replaceWith(held)
 root.replaceChildren(fragment)
 $('#pile').dataset.game=g.id
 $('.hand').dataset.key=handKey
 $('.hand').scrollLeft=scroll;paintPile();badges();tick()
}
function refreshSelection(){
 $('.hand').dataset.key=''
 document.querySelectorAll('.handcard').forEach(e=>{const yes=selected.includes(+e.dataset.id);e.classList.toggle('selected',yes);e.setAttribute('aria-pressed',yes)})
 $('.type').innerHTML=label();$('.actions').innerHTML=actions();tick()
}
function tick(){
 if(state?.phase==='room')return badges()
 if(!state?.g)return
 badges()
 const {phase,g,me}=state
 if(!drag&&phase==='sort'&&now()-g.start>=3000&&$('.dealing')){render();return}
 if(phase!=='play')return
 if(!drag&&g.taken&&now()-g.taken.at>=1000&&$('.instant')){render();return}
 const sec=Math.max(0,Math.ceil((g.deadline-now())/1000))
 if(clock!==sec&&sec>0&&sec<=10&&me===g.turn)sound('tick')
 clock=sec
 const el=$('.seconds')
 if(el&&el.textContent!==String(sec)){el.textContent=sec;el.classList.toggle('urgent',sec<=10)}
}
setInterval(tick,200)
function action(key){
 unlock();sound('click')
 const {g,me}=state||{}
 if(key.startsWith('say-')){close();return send('chat',{msg:+key.slice(4)})}
 if(key.startsWith('near-'))return send('join',{code:key.slice(5)})
 if(/^(swap|bot)-/.test(key))return send(key.split('-')[0],{to:+key.split('-')[1]})
 switch(key){
 case 'arrange':
  arranging=!arranging;multi=arranging&&selected.length>0
  if(!arranging)selected=[]
  hint=-1;picked=null;what='';render();return
 case 'multi':
  if(!arranging)return
  multi=!multi;selected=multi&&picked!==null?[picked]:[];picked=null;render();return
 case 'wide':return toggleWide()
 case 'talk':return talkPanel()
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
 case 'listen':if(!prefs.voice){prefs.voice=true;config();settings()}speak(pick(['红桃八','双红八','五十K','一对3','一对A','三个9','不要','chat1']));return
 case 'fx':case 'voice':prefs[key]=!prefs[key];config();settings();if(!state)home();else if(state.g)render();else root.innerHTML=lobby();return
 case 'close':return close()
 case 'exit':return popup('exit','离开牌桌',`<p>${state.solo?'退出本次练习？':g&&state.phase!=='end'?'本局剩余手牌将由电脑接手。':'不会影响其他玩家。'}</p><div class="choices">${btn('close','留下','light')}${btn('leave','离开','primary')}</div>`)
 case 'leave':return send('leave')
 case 'results':return results()
 case 'yes':case 'no':return send('answer',{yes:key==='yes'})
 case 'ready':case 'sorted':case 'auto':case 'fill':case 'again':if(key==='again'){close();if(state.phase==='room')return send('ready')}return send(key)
 case 'sort':picked=null;order.sort(sort);save('order',{id:orderId,cards:order});selected=[];hint=-1;render();return
 case 'rows':prefs.rows=3-prefs.rows;config();render();if(prefs.rows===1&&$('.hand').scrollWidth>$('.hand').clientWidth+1)toast('滑动牌面下半部可左右查看');return
 case 'kind':{const a=currentChoices();what=a[(a.findIndex(c=>c.t===what)+1||1)%a.length].t;refreshSelection();return}
 case 'hint':{
 const a=moves(g.hand,g.last)
 if(!a.length){toast('没有能压住的牌');return}
 hint=(hint+1)%a.length;selected=[...a[hint].cards];what=a[hint].t;refreshSelection();return
 }
 case 'pass':return send('play',{cards:[]})
 case 'play':{if(arranging)return;const cs=currentChoices(),c=cs.find(m=>m.t===what)||cs[0];if(c)return send('play',{cards:selected,kind:c.t})}
 }
}
document.addEventListener('pointerdown',unlock,{once:true,passive:true})
document.addEventListener('click',e=>{const b=e.target.closest('[data-do]');if(b&&!b.disabled)action(b.dataset.do)})
function toggle(id){selected=selected.includes(id)?selected.filter(x=>x!==id):[...selected,id];hint=-1;what='';refreshSelection()}
document.addEventListener('keydown',e=>{if(e.target.matches('.handcard')&&[' ','Enter'].includes(e.key)){e.preventDefault();toggle(+e.target.dataset.id)}})
const pendingMoves=new Map(),inFlight=new Map()
let flushing=false,flushTimer=0,lifted=null
function raiseDiscard(id){
 lifted=id
 for(const c of document.querySelectorAll('#pile .discard'))c.classList.toggle('raised',+c.dataset.id===id)
 if(id!==null)sound('rustle')
}
function clearPile(){
 clearTimeout(flushTimer);flushTimer=0
 pendingMoves.clear();inFlight.clear();lifted=null
}
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!drag)raiseDiscard(null)})
function flushPush(){
 clearTimeout(flushTimer);flushTimer=0
 if(state?.phase!=='play'||!pendingMoves.size||flushing)return
 const id=state.g.id
 // A single lift uses the server's move action to bring it to the top.
 const rows=[...pendingMoves.values()],one=rows.find(row=>row[3])
 const batch=one?[one]:rows
 const action=one?{op:'move',card:one[0],x:one[1],y:one[2]}:{op:'push',batch}
 flushing=true
 for(const row of batch){inFlight.set(row[0],row);pendingMoves.delete(row[0])}
 request({...action,code:state.code,id}).then(r=>{
  inFlight.clear()
  if(state?.g?.id!==id||!r.g)return
  if(r.g.step>=state.g.step&&r.now>=state.now&&!lock){
   if(drag){if(!queued||queued.now<=r.now)queued=r}
   else accept(r)
  }
 }).catch(()=>{}).finally(()=>{
  inFlight.clear();flushing=false
  if(state?.g?.id===id&&!drag)paintPile()
  if(pendingMoves.size)flushPush()
 })
}
function point(e){
 return rotated?[e.clientY,innerWidth-e.clientX]:[e.clientX,e.clientY]
}
function box(el){
 const r=el.getBoundingClientRect()
 return rotated?{left:r.top,top:innerWidth-r.right,width:r.height,height:r.width}:r
}
function scheduleMove(){
 sound('rustle')
 if(!state.solo&&!flushTimer)flushTimer=setTimeout(flushPush,120)
}
function placeOne(d,x,y){
 const c=d.single,b=d.rect
 const px=Math.min(99,Math.max(1,100*x/b.width)),py=Math.min(95,Math.max(5,100*d.limit(px*b.width/100,y)/b.height))
 c.el.style.left=px+'%';c.el.style.top=py+'%'
 pendingMoves.set(c.id,[c.id,px,py,true])
 scheduleMove()
}
function sweep(d,x,y){
 const dx=x-d.px,dy=y-d.py,len=Math.hypot(dx,dy)
 if(len<1)return
 const b=d.rect,ux=dx/len,uy=dy/len
 let moved=false
 for(const c of d.cards){
  const relX=c.x-d.px,relY=c.y-d.py
  const along=Math.min(len,Math.max(0,ux*relX+uy*relY))
  const cross=relY*ux-relX*uy
  const gap=Math.hypot(relX-along*ux,relY-along*uy)
  if(gap>d.radius)continue
  const force=.45+.55*(1-gap/d.radius)
  const push=Math.min(len,Math.max(1,len-along+d.radius*.25))*force
  const side=(cross||c.id%2-.5)>0?1:-1
  const spread=side*push*(.32+(c.id%7)*.045)
  c.x=Math.max(.01*b.width,Math.min(.99*b.width,c.x+ux*push-uy*spread))
  c.y=Math.max(.04*b.height,Math.min(.96*b.height,d.limit(c.x,c.y+uy*push+ux*spread)))
  const px=100*c.x/b.width,py=100*c.y/b.height
  c.el.style.left=px+'%';c.el.style.top=py+'%'
  c.el.classList.add('pushed')
  pendingMoves.set(c.id,[c.id,Math.round(px),Math.round(py)])
  moved=true
 }
 d.px=x;d.py=y
 if(moved)scheduleMove()
}
root.oncontextmenu=e=>{if(e.target.closest('#pile'))e.preventDefault()}
root.onpointerdown=e=>{
 if(drag||e.button!==0||!state?.g)return
 const pile=e.target.closest('.felt')?.querySelector('#pile:not(:empty)')
 if(!pile&&lifted!==null)raiseDiscard(null)
 const el=e.target.closest('.handcard')||pile
 if(!el||state.phase==='end'||$('.dealing'))return
 unlock()
 const [x,y]=point(e),id=+el.dataset.id
 const d=drag={el,id,pile,x,y,changed:false,origin:[...selected],to:id,pointer:e.pointerId}
 root.setPointerCapture(e.pointerId)
 if(pile){
  const b=d.rect=box(pile)
  d.limit=pileBounds(pile,b)
  d.px=x-b.left;d.py=y-b.top
  d.cards=[...pile.children].filter(el=>!el.hidden).map(c=>({id:+c.dataset.id,el:c,x:parseFloat(c.style.left)*b.width/100,y:parseFloat(c.style.top)*b.height/100}))
  d.radius=(pile.firstChild?.offsetWidth||35)*.63+13
  const hit=e.target.closest('.discard')
  d.hit=d.cards.find(c=>c.el===hit)
  d.single=d.cards.find(c=>c.id===lifted)
  d.wasRaised=!!d.single
  if(!d.single&&d.hit)d.timer=setTimeout(()=>{
   if(drag!==d||d.changed)return
   d.single=d.hit;raiseDiscard(d.hit.id)
  },240)
  return
 }
 if(prefs.rows===1&&$('.hand').scrollWidth>$('.hand').clientWidth+1){
  d.scroll=$('.hand').scrollLeft;d.rail=(!arranging||multi&&!selected.includes(id))&&y>box(el).top+el.offsetHeight*.57
 }
 function lift(){
  d.arrange=true;el.classList.add('lifting');sound('rustle')
 }
 if(arranging)d.arrange=!multi||selected.includes(id)
 else d.timer=setTimeout(()=>{if(d===drag)lift()},310)
}
root.onpointermove=e=>{
 const d=drag;if(!d||e.pointerId!==d.pointer)return
 const [x,y]=point(e),dx=x-d.x,dy=y-d.y
 if(!d.changed&&Math.hypot(dx,dy)<5)return
 d.changed=true;clearTimeout(d.timer)
 if(d.pile){
  d.pile.classList.add('sweeping')
  if(d.single){
   if(d.hit===d.single)placeOne(d,d.single.x+dx,d.single.y+dy)
   else placeOne(d,x-d.rect.left,y-d.rect.top)
  }else sweep(d,x-d.rect.left,y-d.rect.top)
  return
 }
 if(d.rail&&!d.arrange){$('.hand').scrollLeft=d.scroll-dx;return}
 if(d.arrange&&!d.group){
  d.group=d.origin.includes(d.id)?order.filter(id=>d.origin.includes(id)):[d.id]
  d.el.classList.add('lifting')
  if(d.group.length>1){
   const pack=document.createElement('div')
   pack.className='movingPack'
   pack.innerHTML=d.group.slice(0,5).map(id=>card(id,'mini')).join('')+'<b>'+d.group.length+' 张</b>'
   $('.board').append(pack);d.pack=pack
   $('.hand').classList.add('movingGroup')
   sound('rustle')
  }
 }
 const target=document.elementFromPoint(e.clientX,e.clientY)?.closest('.handcard')
 if(d.arrange){
  if(d.pack){d.pack.style.left=x+'px';d.pack.style.top=y+'px'}
  else d.el.style.translate=dx+'px '+dy+'px'
  if(target&&d.to!==+target.dataset.id){d.to=+target.dataset.id;document.querySelector('.target')?.classList.remove('target');target.classList.add('target')}
 }else{
  if(!target||d.to===+target.dataset.id&&d.sliding)return
  d.sliding=true;d.to=+target.dataset.id
  let [a,b]=[order.indexOf(d.id),order.indexOf(d.to)].sort((x,y)=>x-y)
  let range=order.slice(a,b+1)
  selected=d.origin.includes(d.id)?d.origin.filter(x=>!range.includes(x)):[...new Set([...d.origin,...range])]
  what='';hint=-1;refreshSelection()
 }
}
function release(e){
 if(!drag||drag.pointer!==e.pointerId)return
 const d=drag;drag=null;clearTimeout(d.timer)
 const cancelled=e.type==='pointercancel'||e.type==='lostpointercapture'
 if(d.pile){
  d.el.classList.remove('sweeping')
  for(const c of d.cards)c.el.classList.remove('pushed')
  if(cancelled)raiseDiscard(null)
  else if(d.single&&(d.changed||d.wasRaised)){
   if(!d.changed&&d.hit!==d.single)placeOne(d,d.px,d.py)
   raiseDiscard(null)
  }else if(!d.changed&&d.hit&&!d.single)raiseDiscard(d.hit.id)
  flushPush()
 }else if(cancelled){selected=d.origin;render()}
 else if(d.arrange){
  if(!d.changed&&arranging&&multi)toggle(d.id)
  else if(!d.changed&&arranging){
   if(picked!==null)reorder(picked,d.id)
   else{picked=d.id;render()}
  }else reorder(d.id,d.to,d.group)
 }else if(!d.changed)toggle(d.id)
 if(queued){const r=queued;queued=null;accept(r)}
}
root.onpointerup=root.onpointercancel=root.onlostpointercapture=release
export async function start(){
 await loadAssets()
 orient()
 const invite=new URLSearchParams(location.search).get('room')
 const current=read('active',null)
 if(new URLSearchParams(location.search).get('create')==='1')await send('create')
 else if(/^\d{6}$/.test(invite)&&invite!==current){home();await reveal();joinDialog(invite);return}
 else if(current)await send('join',{code:current})
 if(!state)home()
 await reveal()
}

