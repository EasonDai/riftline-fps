import {weapons} from './arsenal.js'
import {dist,angleDiff} from './physics.js'

// Only recorded clips from the bundled sample library are played here.
export function audio(settings) {
  let ctx,master,wind,foot=0
  const clips=new Map()
  function play(key,gain=1,pan=0,rate=1,delay=0,loop=false,offset=0,duration) {
    if(!clips.has(key)||settings.volume===0)return
    const source=ctx.createBufferSource()
    const amp=ctx.createGain()
    const stereo=ctx.createStereoPanner()
    source.buffer=clips.get(key)
    source.loop=loop
    source.playbackRate.value=rate
    amp.gain.value=gain
    stereo.pan.value=pan
    source.connect(amp).connect(stereo).connect(master)
    source.start(ctx.currentTime+delay,offset,duration)
    return source
  }
  function volume() {
    if(master)master.gain.setTargetAtTime(settings.volume*.009,ctx.currentTime,.04)
  }
  async function unlock() {
    if(!globalThis.AudioContext)return
    if(ctx){await ctx.resume();return}
    ctx=new AudioContext()
    master=ctx.createGain()
    const compressor=ctx.createDynamicsCompressor()
    compressor.threshold.value=-12
    compressor.ratio.value=6
    master.connect(compressor).connect(ctx.destination)
    volume()
    await ctx.resume()
    await Promise.all(Object.entries(window.riftAssets).filter(([key])=>key.startsWith('sfx/')).map(async ([key,src])=>{
      const bytes=Uint8Array.from(atob(src.split(',')[1]),x=>x.charCodeAt(0))
      const sound=await ctx.decodeAudioData(bytes.buffer)
      clips.set(key.slice(4,-4),sound)
    }))
  }
  function spatial(source,me) {
    const distance=dist(me,source)
    const theta=Math.atan2(me.x-source.x,me.z-source.z)
    return {level:Math.min(.86,4/(4+distance)),pan:-Math.sin(angleDiff(theta,me.yaw))*.91}
  }
  return {
    unlock,volume,
    ambience(active) {
      if(active && !wind)wind=play('wind',.49,0,1,0,true)
      if(!active && wind){wind.stop();wind=null}
    },
    step(speed,p,me){
      const local=p.id===me.id
      const {level,pan}=local?{level:.89,pan:0}:spatial(p,me)
      play('step'+(1+foot++%4),level*(speed>5?1.42:.93),pan,.95+Math.random()*.11)
    },
    event(e,p,me) {
      const own=p.id===me.id
      const {level,pan}=own?{level:1,pan:0}:spatial(p,me)
      if(e.type==='shot') {
        const w=weapons[e.weapon]
        play(w.sound,level*[.55,.42,.83][e.weapon],pan,.97+Math.random()*.055)
        if(own && Math.random()<.44)play('shell',.26,.43,1,.19)
        if(own && e.target)play('hit',.26,0,1,.025)
        if(!e.target && e.y<15 && Math.random()<.35){
          const hit=spatial(e,me)
          play('impact',.58*hit.level,hit.pan,1,.04)
        }
      }
      if(e.type==='reload')play('reload',.52*level,pan,1.87/weapons[e.weapon].reload)
      if(e.type==='switch'&&own)play('reload',.37,0,1,0,false,.61,.29)
      if(e.target===me.id)play('hit',.27,pan,.87)
    }
  }
}
