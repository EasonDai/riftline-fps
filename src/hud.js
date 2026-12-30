import * as T from 'three'
import {levelFor} from './levels.js'
import {equipment,extraction,supplyPoints} from './equipment.js'
import {getMode,teamColors,teamNames,weapons} from './arsenal.js'
import {eye,dist,visible,angleDiff,clamp} from './physics.js'

const white='#f6f9fc',orange='#ff803e',shade='rgba(5,12,17,.72)'
const timeText=seconds=>Math.floor(seconds/60)+':'+String(Math.floor(seconds%60)).padStart(2,'0')

export function hud(canvas){
  const c=canvas.getContext('2d')
  let scale=1,W,H,mid,horizon,hit=0,kill=0,damage=0,lastHit,lastKill,from,med=0
  const feed=[]
  let killer='',itemLabel='',level
  function resize(ratio) {
    scale=Math.max(.64,Math.min(1.28,innerWidth/1320,innerHeight/755))
    canvas.width=Math.round(innerWidth*ratio);canvas.height=Math.round(innerHeight*ratio)
    c.setTransform(scale*ratio,0,0,scale*ratio,0,0)
    W=innerWidth/scale;H=innerHeight/scale
    mid=W/2;horizon=H/2
  }
  function txt(text,x,y,size=16,color=white,align='center',weight=650){
    c.textAlign=align
    c.textBaseline='middle'
    c.fillStyle=color
    c.font=weight+' '+size+'px Inter,"PingFang SC",system-ui,sans-serif'
    c.fillText(text,x,y)
  }
  function rect(x,y,w,h,color=shade) {c.fillStyle=color;c.fillRect(x,y,w,h)}
  function dot(x,y,r,color){c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill()}
  function project(point,camera) {
    const v=new T.Vector3(point.x,point.y,point.z).project(camera)
    if(v.z>=1||v.z<=-1)return null
    return [mid*(1+v.x),horizon*(1-v.y)]
  }
  function markerPosition(projected) {
    const x=clamp(projected?.[0]??mid,90,W-90)
    let y=clamp(projected?.[1]??151,151,H-105)
    if(Math.abs(x-mid)<98&&Math.abs(y-horizon)<67)y=horizon-68
    return [x,y]
  }
  function radar(s,me) {
    const r=77,x=31+r,y=29+r
    c.save()
    c.translate(x,y)
    c.beginPath();c.arc(0,0,r,0,Math.PI*2)
    c.fillStyle=shade;c.fill()
    c.strokeStyle='#eee6';c.lineWidth=1.2;c.stroke()
    c.clip()
    c.rotate(me.yaw)
    c.scale(3.16,3.16)
    c.translate(-me.x,-me.z)
    for(const b of level.solids)if(b.y<me.y+2 && b.top>me.y+.1)rect(b.x0,b.z0,b.w,b.d,b.h<1.5?'#88919575':'#a4b2bb9e')
    if(s.zone)dot(s.zone.x,s.zone.z,3.65,'#ffa030b3')
    supplyPoints(level).forEach(({x,y,z,kind},i)=>{if(!s.med[i]&&Math.abs(me.y-y)<2)dot(x,z,.83,equipment[kind].color)})
    if(s.intel){
      const base=extraction(me.team)
      dot(s.intel.x,s.intel.z,1.52,'#ffc460')
      dot(base.x,base.z,1.78,teamColors[me.team])
    }
    for(const p of s.players) {
      if(p.id===me.id||!p.hp)continue
      const ally=s.mode!=='free'&&p.team===me.team
      if(ally||dist(p,me)<17&&visible(me,p,level,s.clouds))dot(p.x,p.z,1.16,ally?'#64e5ff':'#ff6743')
    }
    c.restore()
    c.fillStyle=white;c.beginPath();c.moveTo(x,y-8);c.lineTo(x+6,y+7);c.lineTo(x,y+4);c.lineTo(x-6,y+7);c.fill()
  }
  function score(s,me) {
    const free=s.mode==='free'
    const [a,b]=s.duels.find(pair=>pair.includes(me.team))??[0,1]
    const left=free?'#70e3ff':teamColors[a],right=free?'#ff7559':teamColors[b]
    rect(mid-122,24,244,50)
    rect(mid-122,24,67,3,left);rect(mid+55,24,67,3,right)
    const rival=Math.max(0,...s.players.filter(p=>p.id!==me.id).map(p=>p.kills))
    txt(free?me.kills:s.scores[a],mid-89,50,28,left)
    txt(free?rival:s.scores[b],mid+89,50,28,right)
    txt(timeText(Math.ceil(s.time)),mid,49,24)
    const mode=getMode(s.mode)
    const subtitle=free?'我  /  混战  /  对手最高':s.mode==='cup'?(s.round<3?'循环赛 '+(s.round+1)+' / 3':a===s.duels[0][0]?'冠军赛':'季军赛'):mode.label+' · '+mode.goal
    rect(mid-90,74,180,26,'#060d13a0')
    txt(subtitle,mid,87,13)
    if(s.zone){
      const text=s.zoneOwner===-2?'争夺中':s.zoneOwner===-1?'等待占领':teamNames[s.zoneOwner]+'控制中'
      rect(mid-94,106,188,25,shade)
      txt(text+' · '+Math.ceil(35-s.elapsed%35)+' 秒转移',mid,119,14,teamColors[s.zoneOwner]??'#ffd78b')
    }
  }
  function scoreboard(s,me){
    const list=s.players.slice().sort((a,b)=>a.team-b.team||b.kills-a.kills)
    const width=Math.min(560,W-34)
    const x=mid-width/2,y=horizon-23-list.length*15
    rect(x,y,width,54+list.length*30,'#081017ec')
    txt('玩家',x+18,y+25,15,white,'left')
    txt('队伍',x+width*.62,y+25,15)
    txt('击杀',x+width*.78,y+25,15);txt('阵亡',x+width*.91,y+25,15)
    list.forEach((p,i)=>{
      const h=y+55+30*i
      if(p.id===me.id)rect(x+8,h-14,width-16,28,'#ffffff1c')
      txt(p.name+(p.bot?' · AI':''),x+18,h,15,white,'left')
      txt(s.mode==='free'?'—':teamNames[p.team],x+width*.62,h,14,teamColors[p.team])
      txt(p.kills,x+width*.78,h);txt(p.deaths,x+width*.91,h)
    })
  }
  function event(e,src,target,me) {
    if(equipment[e.type]&&e.from===me.id){med=1.44;itemLabel=equipment[e.type].label+' · 已补给'}
    if(['acquired','delivered','dropped'].includes(e.type)){
      itemLabel=src.name+' '+({acquired:'取得情报箱',delivered:'成功交付',dropped:'掉落了情报箱'})[e.type]
      med=2.4
    }
    if(!target)return
    if(e.kill){
      feed.unshift({a:src.name,b:target.name,head:e.head,you:src.id===me.id,time:4})
      if(feed.length>4)feed.pop()
    }
    if(e.from===me.id&&e.target!==me.id) {
      hit=.22
      lastHit={...e,name:target.name}
      if(e.kill){kill=1.42;lastKill=lastHit}
    }
    if(e.target===me.id){
      damage=.56
      from=Math.atan2(me.x-src.x,me.z-src.z)
      if(e.kill)killer=e.type==='fall'?'坠落':e.target===me.id&&e.from===me.id?'自己的手雷':src.name
    }
  }
  function draw(s,me,camera,{dt,ads,spread,board,fps,ping,touch}) {
    level=levelFor(s.map)
    c.clearRect(0,0,W,H)
    for(const cloud of s.clouds){
      const depth=Math.hypot(me.x-cloud.x,eye(me)-cloud.y-1.5,me.z-cloud.z)
      const opacity=clamp((cloud.radius-depth)*.76,0,.98)
      if(opacity>0)rect(0,0,W,H,'rgba(133,143,148,'+opacity+')')
    }
    const sniper=(me.weapon===2||me.weapon===5)&&ads&&me.hp>0
    if(sniper) {
      c.fillStyle='#030609'
      c.beginPath();c.rect(0,0,W,H);c.arc(mid,horizon,Math.min(W,H)*.464,0,Math.PI*2,true);c.fill('evenodd')
      rect(mid-1,0,2,H,'#0b0c0d');rect(0,horizon-1,W,2,'#0b0c0d')
      for(let i=-7;i<=7;i++) {
        rect(mid+i*27-1,horizon-5,2,10,'#151617')
        rect(mid-5,horizon+i*27-1,10,2,'#151617')
      }
    }
    if(damage>0){
      const gradient=c.createRadialGradient(mid,horizon,H*.15,mid,horizon,Math.max(mid,horizon))
      gradient.addColorStop(0,'#dc2f1200');gradient.addColorStop(1,'rgba(205,39,12,'+damage+')')
      rect(0,0,W,H,gradient)
      c.save();c.translate(mid,horizon);c.rotate(angleDiff(me.yaw,from))
      c.beginPath();c.arc(0,0,96,-1.89,-1.25)
      c.lineWidth=6;c.strokeStyle='#ff4e31';c.stroke();c.restore()
    }
    damage=Math.max(0,damage-dt)
    c.shadowColor='#000b';c.shadowBlur=4
    if(W>750&&!sniper)radar(s,me)
    score(s,me)
    if(fps)txt(fps+' FPS'+(ping!==null?'   '+ping+' ms':''),W-22,touch?86:22,14,'#d9f4fc','right')
    for(let i=feed.length-1;i>=0;i--){
      const item=feed[i]
      item.time-=dt
      if(item.time<=0){feed.splice(i,1);continue}
      const label=item.a+(item.head?'   ◎   ':'   ▸   ')+item.b
      const y=(touch?120:57)+i*28
      if(W>680)txt(label,W-28,y,15,item.you?orange:white,'right')
    }
    if(me.hp>0){
      if(!sniper)for(const p of s.players) {
        if(!p.hp||p.id===me.id||s.mode==='free'||p.team!==me.team)continue
        const at=project({x:p.x,y:eye(p)+.48,z:p.z},camera)
        if(at&&visible(me,p,level,s.clouds))txt('◆  '+p.name,at[0],at[1],13,teamColors[p.team])
      }
      if(s.zone) {
        const spot=project({...s.zone,y:(s.zone.y??0)+1.83},camera)
        const [x,y]=markerPosition(spot)
        const bearing=Math.atan2(me.x-s.zone.x,me.z-s.zone.z)
        const label=(spot?'◆ ':angleDiff(bearing,me.yaw)>0?'◀ ':'▶ ')+'据点 '+Math.round(dist(me,s.zone))+' m'
        rect(x-63,y-14,126,28)
        txt(label,x,y,15,'#ffe3ad')
      }
      if(s.intel) {
        const carrying=s.intel.carrier===me.id
        const destination=carrying?extraction(me.team):s.intel
        const marker=project({...destination,y:destination.y+(s.intel.carrier&&!carrying?2.54:1.24)},camera)
        const bearing=Math.atan2(me.x-destination.x,me.z-destination.z)
        const [x,y]=markerPosition(marker)
        const label=(marker?'◆ ':angleDiff(bearing,me.yaw)>0?'◀ ':'▶ ')+(carrying?'交付点':'情报箱')+' '+Math.round(dist(me,destination))+' m'
        rect(x-72,y-14,144,28)
        txt(label,x,y,15,'#ffcc6d')
        if(carrying)txt('携带中 · 返回己方交付点',mid,119,15,'#ffcd79')
        else if(s.intel.returnAt)txt(Math.max(0,Math.ceil(s.intel.returnAt-s.elapsed))+' 秒后归位',mid,119,14,white)
      }
      for(const device of s.devices)if(device.kind==='frag'&&dist(me,device)<8) {
        const at=project({...device,y:device.y+.46},camera)
        const x=clamp(at?.[0]??mid,46,W-46),y=clamp(at?.[1]??horizon+145,65,H-79)
        rect(x-38,y-14,76,28,'#9b2518cf')
        txt('⚠ '+device.ttl.toFixed(1)+'s',x,y,15,white)
      }
      if(!ads&&!me.sprint) {
        const r=6+spread
        for(const k of [-1,1]){
          rect(mid+(k>0?r:-r-7),horizon-1,7,2,white)
          rect(mid-1,horizon+(k>0?r:-r-7),2,7,white)
        }
      }
      dot(mid,horizon,ads?2.38:1.6,ads?'#ff4b22':white)
      if(hit>0 && lastHit) {
        c.save();c.translate(mid,horizon);c.rotate(Math.PI/4)
        for(let i=0;i<4;i++){rect(7,-1,10,2.4,lastHit.kill?'#ff6736':white);c.rotate(Math.PI/2)}
        c.restore()
        txt(lastHit.damage,mid+30,horizon-23,15,lastHit.head?'#ffba63':white)
      }
      if(kill>0 && lastKill)txt((lastKill.head?'爆头击杀  ':'击杀  ')+lastKill.name,mid,horizon+84,18,orange)
      if(med>0)txt(itemLabel,mid,horizon+113,16,'#72ffc0')
      const y=H-(touch?36:48),x=touch?18:38
      rect(x,y-29,185,58)
      txt('+',x+22,y-4,25,'#8ce6bb')
      txt(me.hp,x+43,y-5,30,me.hp<35?'#ff6454':white,'left',800)
      if(me.shield>0)txt('保护中',x+140,y-4,14,'#a1dfff')
      rect(x+14,y+15,156,5,'#ffffff30');rect(x+14,y+15,1.56*me.hp,5,me.hp<35?'#ff6d53':'#8ce6bb')
      if(me.armor>0){
        rect(x+14,y+7,156,4,'#0c293e')
        rect(x+14,y+7,3.12*me.armor,4,'#5bbeff')
        if(!me.shield)txt('护甲 '+me.armor,x+137,y-4,14,'#75caff')
      }
      if(!touch){
        rect(x+193,y-29,128,58)
        txt('G   手雷   × '+me.frag,x+257,y-12,14,me.frag?white:'#889297')
        txt('Q   烟雾   × '+me.smoke,x+257,y+11,14,me.smoke?white:'#889297')
        if(W>1125){
          for(let i=0;i<weapons.length;i++){
            const cx=mid-209+i*61,active=i===me.weapon
            rect(cx,y-19,58,40,active?'#e46525d9':shade)
            txt(i+1,cx+29,y-8,12,white)
            txt(weapons[i].name,cx+29,y+9,11,white)
          }
        }
      }
      const w=weapons[me.weapon],ammo=me.mags[me.weapon]
      rect(W-x-202,y-29,202,58)
      txt(w.name,W-x-187,y-9,18,white,'left',800)
      txt(w.type,W-x-187,y+12,12,'#ced7df','left')
      txt(ammo,W-x-65,y,33,ammo<5?orange:white,'right',800)
      txt('/ '+me.reserve[me.weapon],W-x-38,y+3,17,'#acbbc5')
      if(me.reload>0) {
        rect(mid-61,horizon+52,122,4,'#111b21dc')
        rect(mid-61,horizon+52,122*(1-me.reload/w.reload),4,orange)
        txt('换弹中',mid,horizon+37,14)
      }else if(ammo<=Math.ceil(w.capacity*.2))txt(me.reserve[me.weapon]?'弹药不足 · 换弹':'备弹耗尽 · 切枪或寻找黄色补给箱',mid,horizon+46,14,'#ffaf68')
    } else {
      rect(0,0,W,H,'#13100f52')
      txt(killer+' 击倒了你',mid,horizon-21,27)
      txt(Math.ceil(me.dead)+' 秒后重返战场',mid,horizon+25,18,'#ffd3ae')
    }
    hit-=dt;kill-=dt;med-=dt
    if(s.phase==='count'){
      txt(Math.ceil(s.time),mid,horizon-86,55)
      txt(s.mode==='free'?'自由混战':teamNames[me.team]+' 小队',mid,horizon-42,18,white)
    }
    if(board)scoreboard(s,me)
    c.shadowBlur=0
  }
  return {resize,draw,event,reset(){feed.length=0;kill=hit=damage=med=0}}
}
