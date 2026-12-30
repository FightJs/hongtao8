// 每张实体牌有独立编号。两副牌使用相同点数、花色映射。
export const suits=['♠','♥','♣','♦']
export const suit=id=>suits[Math.floor(id%54/13)]||''
export const rank=id=>id%54>=52?id%54-36:id%54===18?18:(id%54)%13+3
export const face=r=>({11:'J',12:'Q',13:'K',14:'A',15:'2',16:'小王',17:'大王',18:'8'}[r]||String(r))
export const value=id=>rank(id)===5?5:[10,13].includes(rank(id))?10:0
export const points=cards=>cards.reduce((a,b)=>a+value(b),0)
export const sort=(a,b)=>rank(b)-rank(a)||a%54-b%54||a-b
export function beats(a,b){
 if(!b)return true
 if(b.t==='one'&&b.r===18)return false
 if(a.level!==b.level)return a.level>b.level
 return a.t===b.t && (a.n>b.n || a.n===b.n && a.r>b.r)
}
export function combos(cards,last=null){
 const n=cards.length,res=[]
 if(!n||n>10||new Set(cards).size!==n)return res
 const rs=cards.map(rank),reals=rs.filter(r=>r!==18),r=reals[0]||18
 function add(t,level,name,code=r){
  const c={t,level,n,r:code,name,cards}
  if(beats(c,last))res.push(c)
 }
 if(n===1){add('one',0,r===18?'红桃八':face(r));return res}
 if(n===2&&!reals.length){add('double',4,'双红八');return res}
 if(n===4&&reals.every(x=>x>=16))add('king',3,'四王炸',0)
 if(n===3&&new Set(reals).size===reals.length&&reals.every(x=>[5,10,13].includes(x)))add('fifty',1,'五十K',0)
 if(reals.every(x=>x===r)){
  if(n===2)add('pair',0,'一对'+face(r))
  if(n===3)add('triple',0,'三个'+face(r))
  if(n>=4&&r<=15)add('bomb',2,n+'张'+face(r)+'炸')
 }
 return res
}
export function moves(hand,last){
 const groups=new Map(),out=[],seen=new Set()
 for(const i of [...hand].sort(sort).reverse()){
  const r=rank(i);if(!groups.has(r))groups.set(r,[])
  groups.get(r).push(i)
 }
 const w=groups.get(18)||[]
 function tryCards(a){
  for(const c of combos(a,last)){
   const key=[c.t,c.n,c.r].join()
   if(!seen.has(key)){out.push(c);seen.add(key)}
  }
 }
 for(const [r,list] of groups){
  const all=r===18?list:list.concat(w)
  for(let i=1;i<=all.length;i++)tryCards(all.slice(0,i))
 }
 const ks=[...(groups.get(16)||[]),...(groups.get(17)||[]),...w]
 if(ks.length>=4)tryCards(ks.slice(0,4))
 const f=[5,10,13].map(r=>groups.get(r)?.[0]).filter(x=>x!==undefined)
 if(f.length+w.length>=3)tryCards([...f,...w].slice(0,3))
 return out.sort((a,b)=>a.level-b.level||a.n-b.n||a.r-b.r)
}
// 机器人只能收到自己的手牌和桌上公开的信息
export function choose(hand,board){
 const {last,actor,turn,counts,revealed,desk}=board
 const all=moves(hand,last)
 if(!all.length)return null
 const finish=all.find(m=>m.n===hand.length)
 if(finish)return finish
 const wild=hand.filter(i=>rank(i)===18).length
 const partner=wild+revealed[turn]===1 ? revealed.findIndex((x,i)=>x&&i!==turn):
  wild+revealed[turn]===0&&revealed.filter(Boolean).length===2?revealed.findIndex((x,i)=>!x&&i!==turn):-1
 const risk=counts.some((x,i)=>i!==turn&&i!==partner&&x>0&&x<=2)
 if(last&&actor===partner&&(!risk||last.r>=13||last.level))return null
 const count={}
 for(const id of hand)count[rank(id)]=(count[rank(id)]||0)+1
 const score=m=>m.level*13+m.r*0.8-m.n*3.7+m.cards.filter(i=>rank(i)===18).length*11+
  (count[m.r]>m.n?count[m.r]>=4?24:5:0)+(m.t==='fifty'?-4:0)
 const best=all.sort((a,b)=>score(a)-score(b))[0]
 if(last&&!risk&&desk<10&&hand.length>6&&(best.level||best.r===18))return null
 return best
}
