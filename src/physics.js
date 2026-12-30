import {maps,overlaps} from './levels.js'

export const clamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,v))
export const eye=p=>p.y+(p.crouch?1.03:1.61)
export const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
export const angleDiff=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b))
export function direction(yaw,pitch) {
  return {x:-Math.sin(yaw)*Math.cos(pitch),y:Math.sin(pitch),z:-Math.cos(yaw)*Math.cos(pitch)}
}

const radius=.365
const stepHeight=.222
const grids=new WeakMap()
export function closeBlocks(level,x,z){
  if(!grids.has(level)) {
    const grid=Array.from({length:16*18},()=>[])
    for(const b of level.solids){
      const minX=Math.floor((b.x0-1+32)/4),maxX=Math.floor((b.x1+1+32)/4)
      const minZ=Math.floor((b.z0-1+36)/4),maxZ=Math.floor((b.z1+1+36)/4)
      for(let iz=minZ;iz<=maxZ;iz++)for(let ix=minX;ix<=maxX;ix++)grid[iz*16+ix]?.push(b)
    }
    grids.set(level,grid)
  }
  return grids.get(level)[Math.floor((z+36)/4)*16+Math.floor((x+32)/4)]??level.solids
}

export function clearance(boxes,x,z,y,h,r=radius) {
  return !boxes.some(b=>b.top>y+.005&&b.y<y+h-.005&&overlaps(b,x,z,r))
}

export function support(level,x,z,y) {
  let floor=0
  for(const b of closeBlocks(level,x,z))if(b.top<=y+.013&&b.top>floor&&overlaps(b,x,z))floor=b.top
  return floor
}

export function move(p,input,dt,level=maps[0]) {
  const {yaw,dx,dz}=input
  const length=Math.max(1,Math.hypot(dx,dz))
  const nearby=closeBlocks(level,p.x,p.z)
  const grounded=p.vy<=0&&p.y<=support(level,p.x,p.z,p.y)+.012
  p.crouch=input.crouch||!clearance(nearby,p.x,p.z,p.y,1.82)
  const height=p.crouch?1.24:1.82
  p.sprint=input.sprint && dz>0 && !input.ads && !input.fire && !p.crouch && !p.reload
  const speed=(p.crouch ? 2.23:p.sprint ? 7.05:input.ads ? 3.17:4.8)*(p.weapon===4?1.09:p.weapon===2?.94:1)
  const stride=speed*dt/length
  const vx=(dx*Math.cos(yaw)-dz*Math.sin(yaw))*stride
  const vz=(-dz*Math.cos(yaw)-dx*Math.sin(yaw))*stride
  function slide(x,z){
    let step=p.y
    for(const b of nearby){
      if(b.top<=p.y+.002||b.y>=p.y+height||!overlaps(b,x,z))continue
      if(b.top>p.y+stepHeight||p.vy>0)return
      step=Math.max(step,b.top)
    }
    if(step>p.y&&!clearance(nearby,x,z,step,height))return
    p.x=x;p.z=z;p.y=step
  }
  if(vx)slide(p.x+vx,p.z)
  if(vz)slide(p.x,p.z+vz)
  if(input.jump&&grounded)p.vy=6.61
  let bottom=0,ceiling=Infinity
  for(const b of nearby){
    if(!overlaps(b,p.x,p.z))continue
    if(b.top<=p.y+.005)bottom=Math.max(bottom,b.top)
    if(b.y>=p.y+height-.005)ceiling=Math.min(ceiling,b.y)
  }
  p.vy-=17*dt
  p.y+=dt*p.vy
  if(p.y+height>ceiling){p.y=ceiling-height;p.vy=0}
  p.landed=0
  if(p.y<=bottom){
    p.landed=Math.max(0,-p.vy)
    p.y=bottom;p.vy=0
  }
  p.x=clamp(p.x,-23.62,23.62)
  p.z=clamp(p.z,-29.62,29.62)
}

export function smokeBlocks(a,b,clouds=[]) {
  const dx=b.x-a.x,dz=b.z-a.z,dy=eye(b)-eye(a)
  const len=dx*dx+dz*dz+dy*dy
  for(const s of clouds){
    const t=clamp(((s.x-a.x)*dx+(s.z-a.z)*dz+(s.y+1.5-eye(a))*dy)/(len||1),0,1)
    if(Math.hypot(a.x+dx*t-s.x,eye(a)+dy*t-s.y-1.5,a.z+dz*t-s.z)<s.radius)return true
  }
  return false
}

export function wallDistance(o,d,limit=110,padding=0,level=maps[0]) {
  let best=d.y<0 ? Math.min(limit,-o.y/d.y):limit
  const ix=1/(d.x||1e-10),iy=1/(d.y||1e-10),iz=1/(d.z||1e-10)
  for(const b of level.solids) {
    const x0=(b.x0-padding-o.x)*ix, x1=(b.x1+padding-o.x)*ix
    const z0=(b.z0-padding-o.z)*iz, z1=(b.z1+padding-o.z)*iz
    const y0=(b.y-o.y)*iy,y1=(b.top-o.y)*iy
    const near=Math.max(0,Math.min(x0,x1),Math.min(y0,y1),Math.min(z0,z1))
    const far=Math.min(Math.max(x0,x1),Math.max(y0,y1),Math.max(z0,z1))
    if(near<=far && near<best)best=near
  }
  return best
}

export function visible(a,b,level=maps[0],clouds=[]) {
  if(smokeBlocks(a,b,clouds))return false
  const o={x:a.x,z:a.z,y:eye(a)}
  const dy=eye(b)-o.y
  const distance=Math.hypot(b.x-a.x,dy,b.z-a.z)
  if(distance<.01)return true
  return wallDistance(o,{x:(b.x-a.x)/distance,y:dy/distance,z:(b.z-a.z)/distance},distance,0,level)>=distance-.01
}

// A head sphere and two vertical cylinders allow precise head and leg hits.
export function intersectPlayer(o,d,p) {
  const x=p.x-o.x, z=p.z-o.z, y=eye(p)+.025-o.y
  const horizontal=x*d.x+z*d.z
  const t=horizontal+y*d.y
  const discriminant=t*t-(x*x+y*y+z*z)+.195**2
  if(discriminant>=0 && t>0)return {distance:Math.max(0,t-Math.sqrt(discriminant)),region:'head'}
  const a=Math.max(1e-9,d.x*d.x+d.z*d.z)
  const legs=p.y+(p.crouch?.4:.77)
  for(const [r,low,high,region] of [[.32,legs,eye(p)-.095,'body'],[.245,p.y,legs,'legs']]) {
    const delta=horizontal**2-a*(x*x+z*z-r*r)
    if(delta<0)continue
    const lo=(low-o.y)/(d.y||1e-10),hi=(high-o.y)/(d.y||1e-10)
    const near=Math.max(0,(horizontal-Math.sqrt(delta))/a,Math.min(lo,hi))
    if(near<=Math.min((horizontal+Math.sqrt(delta))/a,Math.max(lo,hi)))return {distance:near,region}
  }
  return null
}
