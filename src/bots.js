import {blocked} from './map.js'
import {eye,dist,angleDiff,visible,clamp,wallDistance} from './physics.js'

const width=47, height=59, count=width*height
const walkable=new Uint8Array(count)
const point=i=>({x:i%width-23,z:Math.floor(i/width)-29})
for(let i=0;i<count;i++){
  const {x,z}=point(i)
  walkable[i]=!blocked(x,z,.41)
}
const queue=new Int16Array(count),previous=new Int16Array(count)

function nearest(p) {
  const i=clamp(Math.round(p.z)+29,0,height-1)*width+clamp(Math.round(p.x)+23,0,width-1)
  if(walkable[i])return i
  let best=Infinity,found=0
  for(let j=0;j<count;j++){
    if(!walkable[j])continue
    const distance=dist(p,point(j))
    if(distance<best){best=distance;found=j}
  }
  return found
}

function straight(a,b) {
  const len=dist(a,b)
  return len<.05 || wallDistance({x:a.x,y:.35,z:a.z},{x:(b.x-a.x)/len,y:0,z:(b.z-a.z)/len},len,.39)>=len
}

// Fixed-size grid queue with line-of-sight smoothing.
export function route(a,b) {
  const start=nearest(a),end=nearest(b)
  previous.fill(-1)
  previous[start]=start
  queue[0]=start
  let size=1
  for(let head=0;head<size && previous[end]===-1;head++){
    const i=queue[head]
    for(const j of [i+1,i-1,i+width,i-width]){
      if(!walkable[j]||previous[j]!==-1||Math.abs(i%width-j%width)>1)continue
      previous[j]=i
      queue[size++]=j
    }
  }
  if(previous[end]===-1)return []
  const path=[]
  for(let j=end;j!==start;j=previous[j])path.push(point(j))
  path.push(point(start))
  return path
}

export function think(p,opponents,zone,dt) {
  const brain=p.brain
  const enemies=opponents.filter(q=>q.hp>0)
  const input=p.input
  input.dx=input.dz=0
  input.fire=input.ads=input.sprint=false
  if(!enemies.length)return
  enemies.sort((a,b)=>dist(a,p)-dist(b,p))
  const target=enemies.find(q=>dist(p,q)<38 && q.shield<=0 && visible(p,q))
  const goal=zone ?? enemies[0]
  brain.timer-=dt
  if(brain.timer<=0){
    brain.path=route(p,goal)
    brain.timer=.45+Math.random()*.48
  }
  let direction,pace=1
  if(target) {
    const distance=dist(p,target)
    if(brain.lock!==target.id){
      brain.lock=target.id
      brain.reaction=.43+Math.random()*.33
    }
    brain.reaction-=dt
    const yaw=Math.atan2(p.x-target.x,p.z-target.z)
    const pitch=Math.atan2(eye(target)-.39-eye(p),distance)
    const delta=angleDiff(yaw,input.yaw)
    input.yaw+=clamp(delta,-dt*4.4,dt*4.4)
    input.pitch+=(pitch-input.pitch)*Math.min(1,dt*7)
    input.fire=brain.reaction<=0 && Math.abs(delta)<.09
    input.ads=true
    if(!zone || dist(p,zone)<2.45) {
      direction=yaw+(Math.sin(brain.reaction*2.7)>0 ? 1:-1)*(distance>14?1.11:1.69)
      pace=.56
    }
  } else {
    brain.lock=null
    input.pitch*=.87
    input.sprint=dist(p,goal)>14
    input.reload=p.mags[p.weapon]<9
  }
  if(direction===undefined) {
    const path=brain.path
    while(path.length>1 && straight(p,path[path.length-2]))path.pop()
    const next=path.at(-1)??goal
    if(dist(p,next)<.28)path.pop()
    direction=Math.atan2(p.x-next.x,p.z-next.z)
    if(!target)input.yaw+=clamp(angleDiff(direction,input.yaw),-dt*5,dt*5)
    if(zone && dist(p,zone)<1.6)pace=0
  }
  input.dx=-Math.sin(direction-input.yaw)*pace
  input.dz=Math.cos(direction-input.yaw)*pace
}
