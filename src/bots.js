import {maps,overlaps} from './levels.js'
import {eye,dist,angleDiff,visible,clamp,wallDistance,closeBlocks,clearance} from './physics.js'

const caches=new WeakMap()
const width=96,height=120
const index=(x,z)=>clamp(Math.floor((z+30)*2),0,height-1)*width+clamp(Math.floor((x+24)*2),0,width-1)

// One cell can hold several nodes: a lane below a bridge, its deck and a roof.
function graph(level) {
  if(caches.has(level))return caches.get(level)
  const cells=Array.from({length:width*height},()=>[]),nodes=[]
  for(let i=0;i<cells.length;i++){
    const x=(i%width)*.5-23.75,z=Math.floor(i/width)*.5-29.75
    const blocks=closeBlocks(level,x,z)
    const floors=[0]
    for(const b of blocks)if((b.kind==='deck'||b.kind==='stair'||b.kind==='villa')&&overlaps(b,x,z,.375))floors.push(b.top)
    for(const y of floors) {
      if(!clearance(blocks,x,z,y,1.83,.375)||cells[i].some(n=>Math.abs(n.y-y)<.01))continue
      const node={x,y,z,id:nodes.length,links:[]}
      for(const j of [i-1,i-width]){
        if(j<0 || Math.abs(i%width-j%width)>1)continue
        for(const other of cells[j]){
          if(Math.abs(other.y-y)>.225)continue
          node.links.push(other.id)
          other.links.push(node.id)
        }
      }
      cells[i].push(node)
      nodes.push(node)
    }
  }
  const cache={nodes,cells,queue:new Int32Array(nodes.length),previous:new Int32Array(nodes.length)}
  caches.set(level,cache)
  return cache
}
function nearest(p,grid) {
  let best=Infinity,found=0
  const at=index(p.x,p.z)
  for(let ring=0;ring<9;ring++){
    for(let iz=-ring;iz<=ring;iz++)for(let ix=-ring;ix<=ring;ix++){
      if(Math.max(Math.abs(ix),Math.abs(iz))!==ring)continue
      for(const n of grid.cells[at+iz*width+ix]??[]){
        const distance=Math.hypot(n.x-p.x,n.z-p.z,1.6*(n.y-(p.y??0)))
        if(distance<best){best=distance;found=n.id}
      }
    }
    if(best<ring*.5+.24)break
  }
  return found
}

function straight(a,b,level) {
  if(Math.abs(a.y-b.y)>.05)return false
  const len=dist(a,b)
  if(len<.05)return true
  const dir={x:(b.x-a.x)/len,y:0,z:(b.z-a.z)/len}
  if(wallDistance({x:a.x,y:a.y+.12,z:a.z},dir,len,.38,level)<len)return false
  if(a.y>.1){
    for(let t=.45;t<len;t+=.45){
      const x=a.x+t*dir.x,z=a.z+t*dir.z
      if(!closeBlocks(level,x,z).some(v=>Math.abs(v.top-a.y)<.03&&overlaps(v,x,z,.2)))return false
    }
  }
  return true
}

export function route(a,b,level=maps[0]) {
  const grid=graph(level)
  const {queue,previous,nodes}=grid
  const start=nearest(a,grid),end=nearest(b,grid)
  previous.fill(-1)
  previous[start]=start
  queue[0]=start
  let size=1
  for(let head=0;head<size && previous[end]===-1;head++){
    const i=queue[head]
    for(const j of nodes[i].links){
      if(previous[j]!==-1)continue
      previous[j]=i
      queue[size++]=j
    }
  }
  if(previous[end]===-1)return []
  const path=[]
  for(let j=end;j!==start;j=previous[j])path.push(nodes[j])
  path.push(nodes[start])
  return path
}

export function think(p,opponents,zone,dt,level=maps[0],clouds=[]) {
  const brain=p.brain
  const enemies=opponents.filter(q=>q.hp>0)
  const input=p.input
  input.dx=input.dz=0
  input.fire=input.ads=input.sprint=false
  if(!enemies.length)return
  enemies.sort((a,b)=>dist(a,p)-dist(b,p))
  const target=enemies.find(q=>dist(p,q)<38 && q.shield<=0 && visible(p,q,level,clouds))
  const goal=zone ?? enemies[0]
  brain.timer-=dt
  if(brain.timer<=0){
    brain.path=route(p,goal,level)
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
    if(!zone || dist(p,zone)<2.45 && Math.abs(p.y-(zone.y??0))<1) {
      direction=yaw+(Math.sin(brain.reaction*2.7)>0 ? 1:-1)*(distance>14?1.11:1.69)
      pace=.56
    }
  } else {
    brain.lock=null
    input.pitch*=.87
    input.sprint=dist(p,goal)>14
    input.reload=p.mags[p.weapon]<6
    if(!p.mags[p.weapon]&&!p.reserve[p.weapon])input.weapon=(p.weapon+1)%7
  }
  if(direction===undefined) {
    const path=brain.path
    while(path.length>1 && straight(p,path[path.length-2],level))path.pop()
    const next=path.at(-1)??goal
    if(dist(p,next)<.29)path.pop()
    direction=Math.atan2(p.x-next.x,p.z-next.z)
    if(!target)input.yaw+=clamp(angleDiff(direction,input.yaw),-dt*5,dt*5)
    if(zone && dist(p,zone)<.93&&Math.abs(p.y-(zone.y??0))<1)pace=0
  }
  input.dx=-Math.sin(direction-input.yaw)*pace
  input.dz=Math.cos(direction-input.yaw)*pace
}
