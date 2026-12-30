import {solids,zones,supplies,spawns,colors} from './map.js'

const yard={id:'yard',label:'04 号水电站',area:'峡谷工业区',description:'雨后厂区 · 三线交锋，适合全枪种',solids,zones,supplies,spawns,view:[1.3,1.64,18.6,-.025,.073]}
function arena(id,label,area,description,view) {
  const level={id,label,area,description,view,solids:[],spawns:[[],[]],zones:[],supplies:[],stairs:[]}
  function put(kind,x,z,w,h,d,y=0,tint) {
    const b={kind,x,z,w,h,d,y,tint,x0:x-w/2,x1:x+w/2,z0:z-d/2,z1:z+d/2,top:y+h}
    level.solids.push(b)
    return b
  }
  function mirror(s) {
    const add=(k,x,z,w,h,d,y,tint)=>put(k,x*s,z*s,w,h,d,y,tint)
    function stairs(x,z,dir,y=0) {
      // 16 risers of 20 cm. The thin treads also leave headroom underneath.
      for(let i=0;i<16;i++)add('stair',x,z+dir*(i+.5)*.5,2.6,.22,.5,y+.2*(i+1)-.22)
      level.stairs.push({x:s*x,z:s*z,dir:dir*s,y})
    }
    const deck=(x,z,w,d,h)=>add('deck',x,z,w,.28,d,h-.28)
    const spawn=(x,z)=>level.spawns[s===1?0:1].push([x*s,z*s])
    return {add,stairs,deck,spawn}
  }
  for(const side of [-1,1]) {
    const h=id==='sky'?2.25:id==='dock'?11.6:6.9
    put('boundary',0,side*31,50,h,2)
    put('boundary',25*side,0,2,h,60)
  }
  return {level,put,mirror}
}

function skyline() {
  const {level,put,mirror}=arena('sky','云端双塔','金融区 · 天际线','四层高楼 · 玻璃幕墙、长距狙击与空中连桥',[-8.8,11.22,12.8,-.57,-.19])
  for(const s of [1,-1]){
    const {add,stairs,deck,spawn}=mirror(s)
    // Towers have three usable floors above the plaza. Stairs alternate ends.
    for(const y of [3.2,6.4,9.6]){
      deck(-7,17,16,12,y)
      for(const x of [-14.65,-6.9,.65])for(const z of [11.4,22.6])add('post',x,z,.56,3.2,.56,y-3.2)
      for(const x of [-12,-4.8])add('rail',x,11.18,4.7,1.12,.36,y)
      add('rail',-7,22.82,15.9,1.04,.36,y)
      add('rail',-14.82,15.35,.36,1.04,3.3,y)
      add('rail',.82,18.1,.36,1.04,4.1,y)
      add('vent',-9.5,18.6,2.8,1.42,1.6,y)
    }
    add('core',-5.4,17,4.1,10.72,4.9)
    add('screen',-12,22.6,3.6,2.1,.18,4.25)
    add('screen',-9.3,11.16,1.6,2.05,.16,6.4)
    add('screen',-14.82,14.7,.18,1.92,3.2,7.44)
    add('rail',-12,11.18,5.2,1,.36)
    stairs(2.65,22,-1)
    deck(2.5,12.5,3,3,3.2)
    stairs(-17.8,12,1,3.2)
    deck(-17.25,11.2,4.5,1.6,3.2)
    add('deck',-17.25,14.2,4.5,.28,4.4,2.92)
    deck(-17.25,21.5,4.5,3,6.4)
    deck(3.1,21.8,4.2,3.3,6.4)
    stairs(3.64,22,-1,6.4)
    deck(3.1,12.5,4.2,3,9.6)
    add('wall',-16.68,20.55,2.2,6.2,.45)
    add('rail',-19.32,21.5,.36,1.08,3,6.4)
    add('rail',3.82,12.5,.36,1,3,3.2)
    add('rail',5,12.5,.36,1,3,9.6)
    add('vent',-18,4.1,4,2.28,3.6)
    add('vent',-6.5,5.8,3.9,1.17,2.4)
    add('wall',9.4,18,3.1,3.8,8)
    add('crate',17.5,15.7,2.4,1.24,2)
    add('rail',14.6,2.7,5,1.09,.58)
    add('wall',7.7,3.2,3,2.85,2.5)
    add('crate',-3,23.95,1.9,1.7,1.82)
    add('rail',11.5,23.4,6,1.08,.55)
    for (const [x,z] of [[-19,26],[-11,27],[-3,27],[5.5,26],[12,27],[20,25],[19,20]])spawn(x,z)
  }
  put('deck',0,0,3.6,.32,22,2.88)
  for(const s of [-1,1]){
    put('rail',s*1.68,0,.24,1.02,22,3.2)
    put('post',s*1.55,s*5,.44,3.05,.44)
  }
  level.zones=[[0,0,3.2],[-11,14,9.6],[16,8],[11,-14,9.6],[-16,-8]]
  level.supplies=[[0,0,3.2],[-12.5,20,6.4],[12.5,-20,6.4],[-20,10],[20,-10]]
  return level
}

function shipyard() {
  const {level,put,mirror}=arena('dock','极夜船坞','北港 · 维修库','三层室内 · 双侧回廊、集装箱迷宫与横跨栈桥',[8.1,1.61,20.4,.24,.126])
  for(const s of [1,-1]){
    const {add,stairs,deck,spawn}=mirror(s)
    deck(-18,0,10,38,3.2)
    stairs(-11.55,20,-1)
    deck(-11.5,10.45,3,3.1,3.2)
    stairs(-15.5,11,-1,3.2)
    deck(-15.65,1.5,4.7,3,6.4)
    add('rail',-13.15,-6,.3,1.02,17,3.2)
    add('rail',-13.15,15.56,.3,1.02,6.6,3.2)
    for (const z of [-17,-9,0,9,17])add('post',-13.4,z,.65,3.2,.66)
    add('vent',-19,-8,3.5,1.37,2.68,3.2)
    add('crate',-19,12,2.5,2.4,2.5,3.2)
    add('container',-18,7,3.32,2.7,8,0,s>0?colors.red:colors.blue)
    add('container',-17,-13,3.1,2.7,7.4,0,colors.olive)
    add('container',-5,17,8.2,2.66,3,0,s>0?colors.blue:colors.red)
    add('container',-5,17,8.2,2.66,3,2.66,colors.olive)
    add('container',6.5,8,3,2.66,8.1,0,colors.red)
    add('crate',4.4,10.8,1.9,1.05,2.15)
    add('crate',-5.8,6.4,2.35,1.86,2.3)
    add('rail',11,22,6.4,1.12,.65)
    add('crate',-17,22,2,1.91,2)
    add('post',-8,0,.76,6.4,.78)
    add('wall',-7,0,3.9,2.1,1.1)
    add('rail',-1.86,-2.5,.71,1.14,4.2)
    for(const [x,z] of [[-21,25],[-13,27],[-6,26],[1,25],[9,27],[15,25],[21,24]])spawn(x,z)
  }
  put('deck',0,0,36,.32,4.6,6.08)
  for(const s of [-1,1])put('rail',0,s*2.17,27,1.03,.26,6.4)
  level.supplies=[[0,0,6.4],[21,-1],[-21,1],[1,20],[-1,-20]]
  level.zones=[[0,0],[-19,-14,3.2],[0,0,6.4],[19,14,3.2],[8,-15]]
  return level
}

function desert() {
  const {level,put,mirror}=arena('sand','霞光古城','红沙谷 · 旧城','露台巷战 · 石拱市集、屋顶侧道与中庭火力线',[-2.4,1.65,16.8,-.14,.104])
  for(const s of [1,-1]){
    const {add,stairs,deck,spawn}=mirror(s)
    add('villa',-14.6,14,9.8,3.2,11)
    add('villa',-16.7,16.4,5.6,4.72,6.2,3.2)
    add('rail',-16.45,8.72,6.1,1,.44,3.2)
    add('rail',-19.3,11,.38,1,4.6,3.2)
    stairs(-8.25,19,-1)
    deck(-8.29,9.72,2.9,2.59,3.2)
    add('post',-7.35,9.22,.67,3.15,.64)
    deck(-11.5,4.35,3.54,8.3,3.2)
    add('villa',-12.4,-2.9,6.3,3.2,6.2)
    add('rail',-15.35,-2.9,.4,1,6.2,3.2)
    add('rail',-9.47,-3.5,.4,1.08,4.8,3.2)
    add('rail',-12.4,-5.82,6.3,1,.36,3.2)
    add('villa',-2.3,22,6.3,5.23,4.5)
    add('villa',9.2,18.5,8.4,8.6,7.9)
    add('villa',19.9,11,5.2,5.7,9)
    add('villa',5.7,8.8,4.9,4.9,4.59)
    add('rail',1,7.3,4.82,1.1,.58)
    add('post',-4.66,2.5,1.56,5.4,1.53)
    add('arch',0,2.5,8.05,1.91,1.35,3.49)
    add('post',4.66,2.5,1.56,5.4,1.53)
    add('crate',-3.18,3.12,1.42,1.18,1.34)
    add('crate',18.7,19.5,2.24,1.91,2.24)
    add('rail',17.9,22.75,6.1,1.09,.83)
    add('crate',-20.36,9.58,1.65,1,1.8)
    add('crate',-18,-3.83,2.4,1.82,2.6)
    for(const [x,z] of [[-20,25],[-13,27],[-6,26],[1,27],[8,25],[14,27],[21,26]])spawn(x,z)
  }
  put('rail',0,0,2.8,.94,2.8)
  level.supplies=[[0,12],[0,-12],[-12,-3,3.2],[12,3,3.2]]
  level.zones=[[2.8,0],[-12,11,3.2],[14,11],[12,-11,3.2],[-14,-11]]
  return level
}

export const maps=[yard,skyline(),shipyard(),desert()]
export function levelFor(id){return maps.find(level=>level.id===id)??yard}
export function overlaps(b,x,z,r=.365){
  return x>b.x0-r && x<b.x1+r && z>b.z0-r && z<b.z1+r
}
export function inside(p,zone){
  return Math.abs(p.y-(zone.y??0))<1.64 && Math.hypot(p.x-zone.x,p.z-zone.z)<=3.65
}
