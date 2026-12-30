import {weapons,getMode} from './arsenal.js'
import {levelFor,inside} from './levels.js'
import {advanceDevices,advanceIntel,dropIntel,extraction,pickup,reserveCount,resetIntel,throwDevice} from './equipment.js'
import {move,eye,dist,clamp,direction,wallDistance,intersectPlayer} from './physics.js'
import {think} from './bots.js'

export const STEP=1/30
export const MAX=12
export const pairs=[[[0,1],[2,3]],[[0,2],[3,1]],[[3,0],[1,2]]]
const callsigns=['铁杉','灰烬','北辰','夜隼','沙砾','薄雾','弧光','雪松','猎风','雷鸣','回声','渡鸦']
const round=n=>Math.round(n*1000)/1000
const numeric=(n,limit)=>Number.isFinite(n)?clamp(n,-limit,limit):0
export const neutral=()=>({dx:0,dz:0,yaw:0,pitch:0,jump:false,fire:false,ads:false,sprint:false,crouch:false,reload:false})

export function ranking(table) {
  return table.slice().sort((a,b)=>b.points-a.points || (b.for-b.against)-(a.for-a.against) || b.for-a.for || a.team-b.team)
}

export function recordRound(table,duels,scores) {
  for(const [a,b] of duels)for(const [ours,theirs] of [[a,b],[b,a]]){
    const row=table[ours],margin=scores[ours]-scores[theirs]
    row.for+=scores[ours]
    row.against+=scores[theirs]
    row.points+=margin>0?3:margin===0?1:0
    row[margin>0?'wins':margin<0?'losses':'draws']++
  }
}

export function playerName(name) {
  return String(name??'').replace(/[\u0000-\u001F\u007F<>\u202A-\u202E\u2066-\u2069]/g,'').trim().slice(0,14)||'访客'
}

export class Match {
  constructor({mode,map,fill=true}={}) {
    this.level=levelFor(map)
    this.devices=[]
    this.clouds=[]
    this.mode=getMode(mode).id
    this.fill=!!fill
    this.players=[]
    this.owner=null
    this.next=1
    this.phase='lobby'
    this.time=0
    this.elapsed=0
    this.round=0
    this.scores=[0,0,0,0]
    this.table=[]
    this.duels=[]
    this.history=[]
    this.results=[]
    this.events=[]
    this.serial=0
    this.tickId=0
    this.cooldowns={}
    this.zoneOwner=-1
  }
  get humans(){return this.players.filter(p=>!p.bot)}
  get teamCount(){return this.mode==='cup'?4:2}
  balance() {
    const counts=Array(this.teamCount).fill(0)
    for(const p of this.humans)counts[p.team]++
    return counts.indexOf(Math.min(...counts))
  }
  add(name,bot=false,team=this.balance()) {
    if(this.humans.length>=MAX || this.players.length>=MAX && bot)throw Error('房间已满')
    let replaced
    if(!bot && this.phase!=='lobby' && this.phase!=='result') {
      const bots=this.players.filter(p=>p.bot)
      replaced=bots.find(p=>p.team===team)??bots[0]
      if(!replaced && this.mode==='cup')throw Error('循环赛进行中，请等待下一届')
      if(replaced){
        dropIntel(this,replaced)
        team=replaced.team
        this.players.splice(this.players.indexOf(replaced),1)
      }
    }
    if(this.players.length>=MAX)throw Error('房间已满')
    const id=this.next++
    const slot=this.players.filter(q=>q.team===team).length
    const loadouts=this.level.id==='sky'?[0,5,6,2,1,0]:[0,1,3,5,6,0]
    const p={id,name:playerName(name),bot,team,weapon:bot?loadouts[slot%loadouts.length]:0,deliveries:0,kills:0,deaths:0,streak:0,life:0,
      input:neutral(),x:0,y:0,z:0,yaw:0,pitch:0,hp:100,vy:0,shield:0,reload:0,cool:0,
      mags:weapons.map(w=>w.capacity),sprint:false,crouch:false,dead:0,ack:0}
    this.players.push(p)
    if(!bot&&!this.owner)this.owner=id
    if(this.phase!=='lobby')this.spawn(p)
    return id
  }
  remove(id) {
    const p=this.players.find(q=>q.id===id)
    if(!p)return
    dropIntel(this,p)
    if(this.phase!=='lobby'&&this.phase!=='result' && (this.fill||this.mode==='cup')) {
      p.bot=true
      p.name=callsigns[(id-1)%callsigns.length]
      p.input=neutral()
      p.brain={timer:0,path:[]}
    } else this.players.splice(this.players.indexOf(p),1)
    if(this.owner===id)this.owner=this.humans[0]?.id??null
    if(!this.fill && this.mode!=='cup' && this.phase!=='lobby' && this.phase!=='result') {
      if(this.humans.length<2 || (this.mode!=='free' && new Set(this.humans.map(q=>q.team)).size<2))this.lobby()
    }
  }
  lobby(){
    this.devices=[];this.clouds=[];this.intel=null
    this.players=this.humans
    this.phase='lobby'
    this.round=0
    this.history=[]
    this.events=[]
    this.results=[]
    this.table=[]
    this.scores=[0,0,0,0]
    this.duels=[]
    for(const p of this.players){p.deliveries=p.kills=p.deaths=p.streak=0;p.input=neutral()}
  }
  command(id,msg) {
    const p=this.players.find(q=>q.id===id && !q.bot)
    if(!p || !msg || typeof msg!=='object')return
    if(msg.t==='input') {
      if(this.phase!=='live' && this.phase!=='count')return
      const i=p.input
      i.dx=numeric(msg.dx,1)
      i.dz=numeric(msg.dz,1)
      i.yaw=numeric(msg.yaw,1e6)
      i.pitch=numeric(msg.pitch,1.46)
      for(const key of ['sprint','ads','crouch','fire'])i[key]=!!msg[key]
      for(const key of ['reload','jump','tap'])i[key] ||= !!msg[key]
      if(Number.isInteger(msg.weapon)&&weapons[msg.weapon])i.weapon=msg.weapon
      if(msg.device==='frag'||msg.device==='smoke')i.device=msg.device
      p.ack=numeric(msg.seq,1e9)
      p.updated=this.tickId
      return
    }
    if(msg.t==='side' && this.phase==='lobby' && this.mode!=='free') {
      if(!Number.isInteger(msg.team)||msg.team<0||msg.team>=this.teamCount)return
      if(this.players.filter(q=>q.team===msg.team).length>=MAX/this.teamCount)return '该队已满'
      p.team=msg.team
    }
    if(this.owner!==id)return
    if(msg.t==='lobby' && this.phase==='result')this.lobby()
    if(msg.t==='setup' && this.phase==='lobby') {
      if(msg.map)this.level=levelFor(msg.map)
      if(msg.mode && msg.mode!==this.mode) {
        this.mode=getMode(msg.mode).id
        this.players.forEach((q,i)=>q.team=i%this.teamCount)
      }
      if(typeof msg.fill==='boolean')this.fill=msg.fill
    }
    if(msg.t==='start'&&(this.phase==='lobby'||this.phase==='result'))return this.start()
  }
  start() {
    this.lobby()
    const n=this.teamCount
    const sizes=Array(n).fill(0)
    for(const p of this.players)sizes[p.team]++
    if(!this.fill && (this.mode==='free' ? this.players.length<2 : sizes.includes(0)))
      return this.mode==='cup'?'四队各需至少 1 人，或打开 AI 补位':'需要对手，请邀请好友或打开 AI 补位'
    if(this.fill) {
      const perSide=Math.max(n===4?2:3,...sizes)
      let botIndex=0
      if(this.mode==='free') {
        while(this.players.length<6)this.add(callsigns[botIndex++],true,botIndex%2)
      } else for(let t=0;t<n;t++)for(let i=sizes[t];i<perSide;i++)
        this.add(callsigns[botIndex++],true,t)
    }
    this.table=Array.from({length:4},(_,team)=>({team,points:0,wins:0,losses:0,draws:0,for:0,against:0}))
    this.beginRound()
  }
  beginRound() {
    this.duels=this.mode==='cup'?pairs[this.round]:[[0,1]]
    if(this.mode==='cup' && this.round===3){
      const order=ranking(this.table).map(row=>row.team)
      this.duels=[order.slice(0,2),order.slice(2)]
    }
    this.scores=[0,0,0,0]
    this.phase='count'
    this.time=3
    this.elapsed=0
    this.zoneOwner=-1
    this.devices=[];this.clouds=[]
    resetIntel(this)
    this.zoneClock=0
    this.cooldowns={}
    this.events=[]
    for(const p of this.players)p.hp=0
    for(const p of this.players)this.spawn(p)
  }
  duel(p){return this.duels.findIndex(pair=>pair.includes(p.team))}
  sees(a,b){return this.mode!=='cup'||this.duel(a)===this.duel(b)}
  enemy(a,b){return a!==b && (this.mode==='free'||a.team!==b.team && this.sees(a,b))}
  spawn(p) {
    const side=this.duels[this.duel(p)]?.indexOf(p.team)??p.team%2
    const {spawns}=this.level
    const candidates=this.mode==='free'?spawns.flat():spawns[side]
    let highest=-Infinity,where=candidates[0]
    const others=this.players.filter(q=>q!==p && this.sees(p,q) && q.hp>0)
    for(const [x,z] of candidates) {
      let value=Math.random()*7
      for(const q of others){
        const range=Math.hypot(x-q.x,z-q.z)
        if(range<2)value-=100
        if(this.enemy(p,q))value-=Math.max(0,15-range)*2
      }
      if(value>highest){highest=value;where=[x,z]}
    }
    const [x,z]=where
    Object.assign(p,{armor:0,frag:1,smoke:1,reserve:weapons.map(reserveCount),lastShot:-10,burst:0,throwLock:0,fallYaw:0,x,z,y:0,vy:0,yaw:Math.atan2(x,z),pitch:0,life:p.life+1,hp:100,streak:0,
      crouch:false,sprint:false,reload:0,cool:0,shield:1.65,dead:0,regen:0,
      input:{...neutral(),yaw:Math.atan2(x,z)},mags:weapons.map(w=>w.capacity),brain:{timer:0,path:[]}})
  }
  event(p,type,values) {
    this.events.push({id:++this.serial,duel:this.duel(p),type,from:p.id,...values})
    if(this.events.length>90)this.events.shift()
  }
  hurt(attacker,target,amount,yaw,data) {
    const absorbed=Math.min(target.armor,Math.floor(amount*.54))
    target.armor-=absorbed
    const damage=amount-absorbed
    Object.assign(data,{target:target.id,damage:Math.ceil(Math.min(target.hp,damage)),absorbed})
    target.hp=Math.max(0,target.hp-damage)
    target.regen=5
    if(target.hp>0)return
    dropIntel(this,target)
    target.fallYaw=yaw
    target.deaths++
    target.dead=3
    target.reload=0
    target.streak=0
    if(attacker!==target) {
      attacker.kills++
      attacker.streak++
      if(this.mode==='team'||this.mode==='cup')this.scores[attacker.team]++
    }
    data.kill=true
  }
  shoot(p) {
    const w=weapons[p.weapon],i=p.input
    p.mags[p.weapon]--
    p.shield=0
    p.cool=Math.max(0,p.cool+w.cooldown)
    p.burst=this.elapsed-p.lastShot<.31?Math.min(p.burst+1,14):0
    p.lastShot=this.elapsed
    const moving=Math.min(1,Math.hypot(i.dx,i.dz))
    const stance=(p.crouch?.65:1)*(p.vy?3.5:1)*(1+moving*.65)
    const accuracy=i.ads?(w.pellets?.048:.00062):w.spread
    const bloom=w.pellets?0:.00054*p.burst
    const scatter=p.bot?.033+Math.random()*.05:(accuracy+bloom)*stance
    const start={x:p.x,y:eye(p),z:p.z}
    const data={weapon:p.weapon,burst:p.burst,ads:i.ads}
    const hits=new Map()
    const pellets=w.pellets??1
    for(let n=0;n<pellets;n++) {
      const angle=Math.random()*Math.PI*2
      const spread=n===0&&pellets>1?0:Math.sqrt(Math.random())*scatter
      const d=direction(p.yaw+Math.cos(angle)*spread,p.pitch+Math.sin(angle)*spread)
      let length=wallDistance(start,d,110,0,this.level),hit=null,region
      for(const q of this.players) {
        if(!q.hp||!this.enemy(p,q)||q.shield>0)continue
        const contact=intersectPlayer(start,d,q)
        if(contact && contact.distance<length){length=contact.distance;hit=q;region=contact.region}
      }
      const end={x:round(p.x+d.x*length),y:round(start.y+d.y*length),z:round(p.z+d.z*length)}
      if(!n)Object.assign(data,end)
      else (data.pellets??=[]).push([end.x,end.y,end.z,!!hit])
      if(!hit)continue
      const falloff=clamp(1-(length-w.range)*(w.pellets?.063:.018),w.pellets?.19:.61,1)
      const multiplier=region==='head'?w.head:region==='legs'?.76:1
      const record=hits.get(hit)??{damage:0,head:false}
      record.damage+=Math.round(w.damage*falloff*multiplier*(p.bot?.73:1))
      record.head ||= region==='head'
      hits.set(hit,record)
    }
    let first=true
    for(const [target,record] of hits) {
      const result=first?data:{weapon:p.weapon}
      result.head=record.head
      this.hurt(p,target,record.damage,p.yaw,result)
      if(!first)this.event(p,'pellet',result)
      first=false
    }
    this.event(p,'shot',data)
  }
  updatePlayer(p,dt) {
    if(!p.hp) {
      p.dead-=dt
      p.vy=Math.min(p.vy,0)
      move(p,{...neutral(),crouch:p.crouch},dt,this.level)
      if(p.dead<=0)this.spawn(p)
      return
    }
    p.shield=Math.max(0,p.shield-dt)
    p.regen-=dt
    p.throwLock=Math.max(0,p.throwLock-dt)
    if(p.regen<=0 && p.hp<100)p.hp=Math.min(100,p.hp+dt*9)
    if(p.bot) {
      const goal=this.intel?.carrier===p.id?extraction(p.team):this.intel??this.zone()
      think(p,this.players.filter(q=>this.enemy(p,q)),goal,dt,this.level,this.clouds.filter(s=>s.duel===this.duel(p)))
    }else if(this.tickId-(p.updated??0)>15)p.input={...neutral(),yaw:p.yaw,pitch:p.pitch}
    const i=p.input
    p.yaw=i.yaw
    p.pitch=i.pitch
    move(p,i,dt,this.level)
    if(p.landed>12.5&&p.shield<=0) {
      const data={}
      this.hurt(p,p,Math.round((p.landed-11)*6),p.yaw,data)
      this.event(p,'fall',data)
      if(!p.hp)return
    }
    i.jump=false
    p.cool=Math.max(-dt,p.cool-dt)
    if(i.weapon!==undefined && i.weapon!==p.weapon) {
      p.weapon=i.weapon
      p.cool=p.weapon===4?.15:.27
      p.burst=0
      p.reload=0
      this.event(p,'switch',{})
    }
    if(i.device){throwDevice(this,p,i.device);i.device=null}
    const w=weapons[p.weapon]
    if(p.reload>0) {
      p.reload=Math.max(0,p.reload-dt)
      if(!p.reload){
        const rounds=Math.min(w.capacity-p.mags[p.weapon],p.reserve[p.weapon])
        p.mags[p.weapon]+=rounds
        p.reserve[p.weapon]-=rounds
      }
    } else if((i.reload||!p.mags[p.weapon]) && p.mags[p.weapon]<w.capacity && p.reserve[p.weapon] && p.throwLock<=0) {
      p.reload=w.reload
      this.event(p,'reload',{weapon:p.weapon})
    } else if((i.tap||i.fire&&(!w.semi||p.bot)) && p.cool<=0 && p.mags[p.weapon]>0 && !p.sprint) {
      this.shoot(p)
      i.tap=false
    }
    i.reload=false
    if(p.reload>0 || !i.fire&&p.cool>.24)i.tap=false
    pickup(this,p)
  }
  zone(){
    if(this.mode!=='zone')return null
    const zones=this.level.zones
    const [x,z,y]=zones[Math.floor(this.elapsed/35)%zones.length]
    return y?{x,y,z}:{x,z}
  }

  updateZone(dt){
    const zone=this.zone()
    const teams=new Set(this.players.filter(p=>p.hp>0 && inside(p,zone)).map(p=>p.team))
    const owner=teams.size===1?[...teams][0]:teams.size===0?-1:-2
    if(this.zoneOwner!==owner)this.zoneClock=0
    this.zoneOwner=owner
    if(owner>=0) {
      this.zoneClock+=dt
      if(this.zoneClock>=1-1e-6){this.scores[owner]++;this.zoneClock-=1}
    }
  }
  finishRound() {
    if(this.mode==='cup') {
      this.history.push({duels:this.duels,scores:this.scores.slice()})
      if(this.round<3) {
        recordRound(this.table,this.duels,this.scores)
        this.phase='break'
        this.time=9
        return
      }
      this.results=this.duels.flatMap(([a,b])=>this.scores[a]>=this.scores[b]?[a,b]:[b,a])
    }
    this.phase='result'
    this.time=0
  }
  tick(dt=STEP) {
    this.tickId++
    if(this.phase==='lobby'||this.phase==='result')return
    this.time-=dt
    if(this.phase==='count') {
      if(this.time<=1e-6) {
        this.phase='live'
        this.time=getMode(this.mode).duration
      }
      return
    }
    if(this.phase==='break') {
      if(this.time<=1e-6){this.round++;this.beginRound()}
      return
    }
    this.elapsed+=dt
    for(const p of this.players)this.updatePlayer(p,dt)
    advanceDevices(this,dt)
    advanceIntel(this)
    if(this.mode==='zone')this.updateZone(dt)
    const goal=getMode(this.mode).goal
    const top=this.mode==='free'?Math.max(...this.players.map(p=>p.kills)):Math.max(...this.scores)
    if(this.time<=1e-6 || goal>0 && top>=goal)this.finishRound()
  }
  snapshot(id,after=0) {
    const self=this.players.find(p=>p.id===id)
    if(!self)return null
    const duel=this.duel(self)
    const snapshot={
      map:this.level.id,intel:this.intel,
      clouds:this.clouds.filter(s=>s.duel===duel),
      devices:this.devices.filter(g=>g.duel===duel).map(g=>({id:g.id,x:round(g.x),y:round(g.y),z:round(g.z),kind:g.kind,ttl:round(g.ttl)})),
      phase:this.phase,mode:this.mode,owner:this.owner,fill:this.fill,round:this.round,duels:this.duels,
      time:round(Math.max(0,this.time)),elapsed:round(this.elapsed),scores:this.scores,seq:this.tickId,
      table:this.mode==='cup'?this.table:[],history:this.history,results:this.results,
      zone:this.zone(),zoneOwner:this.zoneOwner,med:(this.cooldowns[duel]??[]).map(t=>round(Math.max(0,t-this.elapsed))),
      players:this.players.map(p=>{
        const basic={id:p.id,name:p.name,team:p.team,bot:p.bot,kills:p.kills,deaths:p.deaths,deliveries:p.deliveries}
        if(!this.sees(self,p))return basic
        return {...basic,x:round(p.x),y:round(p.y),z:round(p.z),yaw:round(p.yaw),pitch:round(p.pitch),
          ...(!p.hp?{fallYaw:p.fallYaw}:null),hp:Math.ceil(p.hp),weapon:p.weapon,crouch:p.crouch,sprint:p.sprint,shield:round(p.shield),
          reload:round(p.reload),life:p.life,...(p===self?{mags:p.mags,reserve:p.reserve,frag:p.frag,smoke:p.smoke,armor:p.armor,throwLock:round(p.throwLock),ack:p.ack,vy:round(p.vy),dead:round(p.dead),streak:p.streak}:null)}
      }),
      events:this.events.filter(e=>e.id>after&&e.duel===duel),serial:this.serial
    }
    return snapshot
  }
}
