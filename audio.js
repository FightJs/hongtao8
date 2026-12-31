import voices from './voice.js?v=2.3'
// Short, dry mono cues. Synthesis is local and needs no network, files or worklets.
const RATE = 32000, TAU = Math.PI * 2
const duration = { shuffle: .88, deal: .128, play: .22, rustle: .19, click: .075,
  tick: .115, bomb: .73, double: 1.03, win: 1.12, lose: .96 }
const buffers = new Map(), last = new Map()
let ctx, output, fx = true, voice = true, utterance
const rand = (min, max) => min + Math.random() * (max - min)

function render(name,ctx) {
  const clip = ctx.createBuffer(1, Math.ceil(RATE * duration[name]), RATE)
  const dst = clip.getChannelData(0)
  // Resonant surface modes. The sweep is steepest at impact.
  function mode(start, len, level, freq, drop = 0, attack = .001) {
    const offset = Math.floor(RATE * start)
    const n = Math.min(dst.length - offset, Math.ceil(len * RATE))
    let phase = 0
    for (let i = 0; i < n; i++) {
      const x = i / n, t = i / RATE
      phase += TAU * (freq + drop * (1 - x) ** 6) / RATE
      dst[offset + i] += level * Math.sin(phase) * Math.min(1,t/attack) * (1-x) ** 3
    }
  }
  // Friction or impact. Filter white noise through a two-pole bandpass.
  function grain(start, len, level, freq, q, rise = .003) {
    const offset = Math.floor(RATE * start)
    const n = Math.min(dst.length - offset, Math.ceil(len * RATE))
    const w = TAU * freq / RATE, a = Math.sin(w) / (2*q)
    const b = a/(1+a), c = 2*Math.cos(w)/(1+a), d = (a-1)/(1+a)
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0
    for (let i = 0; i < n; i++) {
      const x = Math.random()*2 - 1
      const y = b*(x-x2) + c*y1 + d*y2
      x2 = x1; x1 = x; y2 = y1; y1 = y
      const amp = Math.min(1, i / (RATE * rise)) * (1-i/n) ** 2
      dst[offset+i] += y * level * amp
    }
  }
  function slap(t, volume) {
    // First edge, paper belly, then the second edge and the tabletop's decay.
    const p = rand(.92, 1.1)
    grain(t, .018, .54*volume, 5100*p, .65, .0004)
    grain(t+.003, .047, .64*volume, 1380*p, .95, .0012)
    mode(t+.003, .047, .18*volume, 451*p, 395)
    mode(t+.005, .102, .27*volume, 194*p, 46)
    mode(t+.005, .126, .132*volume, 266*p, 19)
    grain(t+.013, .039, .34*volume, 3400*p, .65)
  }
  function bell(t, hz, v, len) {
    mode(t, len, v, hz, 0, .004)
    mode(t, len*.58, v*.30, 2.01*hz)
    mode(t, len*.27, v*.14, 3.97*hz)
    grain(t, .037, .065, 2850, .81)
  }
  switch (name) {
    case 'shuffle':
      for (const t of [0, .35]) {
        grain(t, .33, .118, 1770, .84, .13)
        for (let i=0; i<16; i++) {
          const u = i/16, at = t + .30*(.65*u + .35*u*u) + rand(0,.004)
          const v = rand(.68,1.07)*(.23+.77*Math.sin(Math.PI*u))
          grain(at, .014, .38*v, rand(2700,4400), 1.3, .00075)
          grain(at, .024, .42*v, rand(740,1300), 1.3, .0007)
          mode(at, .031, .18*v, 310 + 118*u, 148)
        }
      }
      slap(.69, .77)
      break
    case 'deal':
      grain(0, .102, .29, rand(2860,3660), .7, .019)
      slap(.033, .43)
      break
    case 'play':
      grain(0, .111, .28, 2450, .8, .027)
      slap(.033, 1)
      grain(.064, .127, .114, 1940, .76, .025)
      break
    case 'rustle':
      grain(0, .18, .24, rand(1430,2010), .63, .037)
      for(let i=0; i<5; i++) grain(rand(0, .093), .071, .115, rand(2200,6500), 1, .015)
      break
    case 'tick':
    case 'click': {
      const f = name==='tick' ? 1135 : 660
      mode(0, .061, .153, f, 87)
      mode(0, .029, .083, f*1.41)
      grain(0, .023, .17, 3300, .8, .0007)
      if (name==='tick') mode(.003, .11, .074, f*2.02)
      break
    }
    case 'bomb':
    case 'double': {
      const top = name==='double'
      grain(0, .16, .37, 2130, .53, .002)
      grain(0, .34, .56, 490, .59)
      grain(.004, .67, .73, 144, .84)
      mode(0, .485, .28, 64, 115)
      mode(.01, .34, .16, 111, 216)
      for (let i=0;i<9;i++) grain(rand(.033,.225), .053, .136, rand(1200,4000), .7, .001)
      if(top) {
        mode(.145, .5, .32, 72, 164)
        grain(.148, .25, .60, 625, .85)
        ;[523,784,1047,1568].forEach((hz,i)=>bell(.19+i*.066, hz, .166, .63))
      }
      break
    }
    case 'win':
      ;[523,659,784,1047,1175,1568].forEach((hz,i)=>bell(.088*i,hz,.178,.59))
      bell(.44,784,.132,.67)
      break
    case 'lose':
      ;[523,440,330].forEach((hz,i)=>bell(.166*i,hz,.16,.60))
      break
  }
  // Soft saturation leaves headroom for adjacent cues and spoken calls.
  for (let i=0;i<dst.length;i++) dst[i] = .8*Math.tanh(dst[i]*1.5)
  return clip
}

export function unlock() {
  if (typeof window === 'undefined') return
  try {
    if (!ctx || ctx.state === 'closed') {
      const Audio = window.AudioContext || window.webkitAudioContext
      if (!Audio) return
      ctx = new Audio()
      output = ctx.createGain()
      output.gain.value = fx ? .74 : 0
      output.connect(ctx.destination)
    }
    if (ctx.state !== 'running') ctx.resume().catch(()=>{})
  } catch { /* Audio is optional on restricted devices. */ }
}

export function configure(fxEnabled, voiceEnabled) {
  fx = Boolean(fxEnabled)
  voice = Boolean(voiceEnabled)
  if (output) output.gain.setTargetAtTime(fx ? .74 : 0, ctx.currentTime, .006)
  if (!voice && utterance) {utterance.stop();utterance=undefined}
  if (!voice && talk) {talk.stop();talk=undefined}
}

export function sound(name) {
  if (!fx || !ctx || ctx.state !== 'running' || !Object.hasOwn(duration,name)) return
  const now = ctx.currentTime
  const spacing = { rustle:.096, deal:.046, click:.035, tick:.39 }[name] ?? .062
  if (now - (last.get(name) ?? -1) < spacing) return
  last.set(name, now)
  const key = name + (['deal','play','rustle'].includes(name) ? Math.floor(rand(0,4)) : 0)
  if (!buffers.has(key)) buffers.set(key,render(name,ctx))
  const source = ctx.createBufferSource()
  source.buffer = buffers.get(key)
  if (['shuffle','deal','play','rustle'].includes(name)) source.playbackRate.value = rand(.95,1.05)
  source.connect(output)
  source.start()
}

const cached=new Map()
let pass=0, count=0, talk
export async function warmSound(files,advance){
 const Offline=window.OfflineAudioContext||window.webkitOfflineAudioContext
 const Real=window.AudioContext||window.webkitAudioContext
 if(!Offline&&!Real)return
 const temp=Offline?new Offline(1,1,32000):new Real()
 const list=Object.values(voices)
 while(list.length){
  await Promise.all(list.splice(0,4).map(async f=>{
   const buf=await new Promise((ok,fail)=>temp.decodeAudioData(files.get(f),ok,fail))
   cached.set(f,buf);advance()
  }))
 }
 for(const name of Object.keys(duration)){
  const n=['deal','play','rustle'].includes(name)?4:1
  for(let i=0;i<n;i++)buffers.set(name+i,render(name,temp))
  await new Promise(r=>setTimeout(r,0))
 }
 if(!Offline)await temp.close()
}
export function speak(text){
 if(!ctx||!voice)return
 const chat=text.startsWith('chat')
 const key=text==='不要'?['pass3','no1','no2','pass4','no5','no3'][pass++%6]:text.replace(/^(\d+)张.*炸$/,'$1炸')
 const buf=cached.get(voices[key])
 if(!buf)return
 const old=chat?talk:utterance
 if(old){try{old.stop()}catch{}}
 const src=ctx.createBufferSource(),vol=ctx.createGain()
 src.buffer=buf
 const rate=chat?1:[.96,1.09,.91,1.03,1.12,.98][count++%6]
 const t=ctx.currentTime
 src.playbackRate.setValueAtTime(rate,t)
 src.playbackRate.linearRampToValueAtTime(rate*(chat?1:count%2?1.065:.945),t+buf.duration*.8)
 vol.gain.value=chat?.66:.86;src.connect(vol).connect(ctx.destination)
 src.onended=()=>{if(utterance===src)utterance=undefined;if(talk===src)talk=undefined}
 src.start();if(chat)talk=src;else utterance=src
}
