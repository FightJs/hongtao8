import {warmSound} from './audio.js?v=2.5'
const urls=new Map(),images=[]
export const asset=name=>urls.get(name)||'./'+name
const progress=(n,t)=>{
 document.getElementById('progress').style.width=n+'%'
 document.getElementById('stage').textContent=t+' · '+Math.round(n)+'%'
}
async function picture(src){
 const img=new Image();img.src=src;images.push(img)
 await img.decode()
}
async function pack(){
 const r=await fetch(new URL('./resources.bin?v=2.5',import.meta.url))
 if(!r.ok)throw Error('资源加载失败')
 let data
 if(r.body){
  const reader=r.body.getReader(),chunks=[],n=Number(r.headers.get('content-length'))||1300000
  let len=0
  for(;;){
   const {done,value}=await reader.read()
   if(done)break
   chunks.push(value);len+=value.length
   progress(6+Math.min(48,48*len/n),'正在加载牌桌')
  }
  data=await new Blob(chunks).arrayBuffer()
 }else data=await r.arrayBuffer()
 const size=new DataView(data).getUint32(0,true)
 const entries=JSON.parse(new TextDecoder().decode(new Uint8Array(data,4,size)))
 let off=4+size,finished=0
 const audio=new Map(),pics=[]
 for(const [name,len] of entries){
  const buf=data.slice(off,off+len);off+=len
  if(name.endsWith('.mp3'))audio.set(name,buf)
  else{
   const src=URL.createObjectURL(new Blob([buf],{type:name.endsWith('.png')?'image/png':'image/svg+xml'}))
   urls.set(name,src);pics.push(src)
  }
 }
 const advance=()=>progress(55+39*(++finished/entries.length),'正在准备手牌与语音')
 const decode=async()=>{while(pics.length){await picture(pics.pop());advance()}}
 await Promise.all([decode(),decode(),decode(),warmSound(audio,advance)])
}
export async function loadAssets(){
 progress(5,'正在铺开牌桌')
 const bg=['home','wood','portrait'].map(s=>picture(new URL('./'+s+'.webp',import.meta.url).href))
 await Promise.all([...bg,import('./local.js?v=2.5'),pack(),document.fonts.load('32px "Ma Shan Zheng"','红桃八家常理牌时间正在发牌你赢了再接再厉')])
 await document.fonts.ready
 progress(96,'正在确认牌局')
}
export async function reveal(){
 progress(100,'牌桌已就绪')
 await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
 document.getElementById('root').inert=false
 document.getElementById('boot')?.remove()
}
