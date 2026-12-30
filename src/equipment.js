import {weapons} from './arsenal.js'
import {overlaps} from './levels.js'
import {eye,direction,dist,wallDistance,support,closeBlocks,clamp} from './physics.js'

export const equipment={
  med:{label:'医疗包',color:'#65ffc1'},
  ammo:{label:'弹药箱',color:'#ffbd4f'},
  armor:{label:'护甲板',color:'#58bfff'}
}
export const reserveCount=w=>w.capacity*(w.capacity>=60?2:3)
export const extraction=team=>({x:0,y:0,z:team===0?26:-26})

const caches=new WeakMap()
export function supplyPoints(level) {
  if(caches.has(level))return caches.get(level)
  const items=level.supplies.map(([x,z,y=0])=>({x,y,z,kind:'med'}))
  for(const s of [-1,1]){
    const [armor,ammo]={
      yard:[[14,16,0],[-13,4,0]],
      sky:[[7,10,0],[-10,13,9.6]],
      dock:[[-17,16,3.2],[11,4,0]],
      sand:[[-12,16,3.2],[12,11,0]]
    }[level.id]
    for(const [kind,[x,z,y]] of [['ammo',ammo],['armor',armor]])items.push({kind,x:x*s,z:z*s,y})
  }
  caches.set(level,items)
  return items
}

export function pickup(game,p) {
  const timers=game.cooldowns[game.duel(p)]??=[]
  supplyPoints(game.level).forEach((item,k)=>{
    if(timers[k]>game.elapsed || dist(p,item)>1.24 || Math.abs(item.y-p.y)>1.1)return
    if(item.kind==='med'){
      if(p.hp>=95)return
      p.hp=Math.min(100,p.hp+50)
    }else if(item.kind==='armor'){
      if(p.armor>=50)return
      p.armor=50
    }else{
      if(p.frag&&p.smoke&&p.reserve.every((v,i)=>v===reserveCount(weapons[i])))return
      p.reserve=weapons.map(reserveCount)
      p.frag=p.smoke=1
    }
    timers[k]=game.elapsed+20
    game.event(p,item.kind,{})
  })
}

export function resetIntel(game) {
  if(game.mode!=='intel'){game.intel=null;return}
  const [x,z,y=0]=game.level.zones[0]
  game.intel={x,y,z,carrier:0,returnAt:0}
}
export function dropIntel(game,p) {
  if(game.intel?.carrier!==p.id)return
  game.intel={x:p.x,z:p.z,y:support(game.level,p.x,p.z,p.y),carrier:0,returnAt:game.elapsed+15}
  game.event(p,'dropped',{})
}
export function advanceIntel(game) {
  const item=game.intel
  if(!item)return
  if(item.returnAt && game.elapsed>=item.returnAt){resetIntel(game);return}
  if(!item.carrier) {
    const p=game.players.find(p=>p.hp&&dist(p,item)<1.32&&Math.abs(p.y-item.y)<1.52)
    if(!p)return
    item.carrier=p.id;item.returnAt=0;p.shield=0
    game.event(p,'acquired',{})
  }
  const p=game.players.find(p=>p.id===item.carrier)
  if(!p){resetIntel(game);return}
  item.x=p.x;item.y=p.y;item.z=p.z
  if(dist(p,extraction(p.team))<2.7 && p.y<1.6){
    game.scores[p.team]++
    p.deliveries++
    game.event(p,'delivered',{})
    resetIntel(game)
  }
}

export function throwDevice(game,p,kind) {
  if(!(kind==='frag'||kind==='smoke')||!p[kind]||p.throwLock>0||p.reload>0)return
  p[kind]--
  p.throwLock=.76
  p.cool=Math.max(p.cool,.46)
  p.shield=0
  const d=direction(p.yaw,clamp(p.pitch+.19,-1.34,1.48))
  game.event(p,'throw',{kind})
  game.devices.push({id:game.serial,kind,owner:p.id,duel:game.duel(p),x:p.x,y:eye(p)-.08,z:p.z,
    vx:d.x*17,vy:d.y*17+2.35,vz:d.z*17,ttl:kind==='frag'?2.08:1.55})
}

function bounced(g,level,axis,velocity,dt) {
  const prev=g[axis]
  g[axis]+=g[velocity]*dt
  const impact=g.y<.103||Math.abs(g.x)>23.9||Math.abs(g.z)>29.9||closeBlocks(level,g.x,g.z).some(
    b=>g.y+.1>b.y&&g.y-.1<b.top&&overlaps(b,g.x,g.z,.1))
  if(impact){
    g[axis]=prev
    g[velocity]*=-.44
    if(axis==='y'){g.vx*=.8;g.vz*=.8}
  }
}

function blast(game,g,p) {
  game.event(p,g.kind,{x:g.x,y:g.y,z:g.z})
  if(g.kind==='smoke'){
    game.clouds.push({id:g.id,duel:g.duel,x:g.x,y:g.y,z:g.z,radius:.4,ttl:10})
    return
  }
  for(const q of game.players) {
    if(!q.hp || q.shield>0 || q!==p&&!game.enemy(p,q))continue
    const dx=q.x-g.x,dy=eye(q)-.62-g.y,dz=q.z-g.z
    const length=Math.hypot(dx,dy,dz)
    if(length>=7)continue
    const d={x:dx/length,y:dy/length,z:dz/length}
    if(wallDistance(g,d,length,0,game.level)<length-.04)continue
    const data={x:g.x,y:g.y,z:g.z}
    game.hurt(p,q,Math.ceil(146*(1-length/7)),Math.atan2(-dx,-dz),data)
    game.event(p,'blast',data)
  }
}

export function advanceDevices(game,dt) {
  for(let i=game.devices.length-1;i>=0;i--){
    const g=game.devices[i]
    // Short substeps keep fast throws from passing through thin floor slabs.
    const steps=Math.ceil(dt/.009)
    for(let n=0;n<steps;n++){
      const delta=dt/steps
      g.vy-=16.4*delta
      bounced(g,game.level,'x','vx',delta)
      bounced(g,game.level,'y','vy',delta)
      bounced(g,game.level,'z','vz',delta)
    }
    g.ttl-=dt
    if(g.ttl<=0){
      const owner=game.players.find(p=>p.id===g.owner)
      if(owner)blast(game,g,owner)
      game.devices.splice(i,1)
    }
  }
  for(let i=game.clouds.length-1;i>=0;i--){
    const cloud=game.clouds[i]
    cloud.ttl-=dt
    cloud.radius=Math.max(0,Math.min(3.55,(10-cloud.ttl)*3.75,cloud.ttl*2.7))
    if(cloud.ttl<=0)game.clouds.splice(i,1)
  }
}
