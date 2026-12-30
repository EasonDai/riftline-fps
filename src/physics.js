import {solids,blocked} from './map.js'

export const clamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,v))
export const eye=p=>p.y+(p.crouch?1.03:1.61)
export const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
export const angleDiff=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b))
export function direction(yaw,pitch) {
  return {x:-Math.sin(yaw)*Math.cos(pitch),y:Math.sin(pitch),z:-Math.cos(yaw)*Math.cos(pitch)}
}

export function move(p,input,dt) {
  const {yaw,dx,dz}=input
  const length=Math.max(1,Math.hypot(dx,dz))
  p.crouch=input.crouch
  p.sprint=input.sprint && dz>0 && !input.ads && !input.fire && !p.crouch && !p.reload
  const speed=p.crouch ? 2.23:p.sprint ? 7.05:input.ads ? 3.17:4.8
  const stride=speed*dt/length
  const vx=(dx*Math.cos(yaw)-dz*Math.sin(yaw))*stride
  const vz=(-dz*Math.cos(yaw)-dx*Math.sin(yaw))*stride
  if (!blocked(p.x+vx,p.z,.365,p.y))p.x+=vx
  if (!blocked(p.x,p.z+vz,.365,p.y))p.z+=vz
  let floor=0
  for(const b of solids) {
    if(p.x>b.x0-.365 && p.x<b.x1+.365 && p.z>b.z0-.365 && p.z<b.z1+.365 && p.y+.015>=b.top)
      floor=Math.max(floor,b.top)
  }
  if(input.jump && p.y<=floor+.01 && p.vy<=0)p.vy=6.61
  p.vy-=17*dt
  p.y+=dt*p.vy
  if(p.y<=floor){p.y=floor;p.vy=0}
}

export function wallDistance(o,d,limit=110,padding=0) {
  let best=d.y<0 ? Math.min(limit,-o.y/d.y):limit
  const ix=1/(d.x||1e-10),iy=1/(d.y||1e-10),iz=1/(d.z||1e-10)
  for(const b of solids) {
    const x0=(b.x0-padding-o.x)*ix, x1=(b.x1+padding-o.x)*ix
    const z0=(b.z0-padding-o.z)*iz, z1=(b.z1+padding-o.z)*iz
    const y0=(b.y-o.y)*iy,y1=(b.top-o.y)*iy
    const near=Math.max(0,Math.min(x0,x1),Math.min(y0,y1),Math.min(z0,z1))
    const far=Math.min(Math.max(x0,x1),Math.max(y0,y1),Math.max(z0,z1))
    if(near<=far && near<best)best=near
  }
  return best
}

export function visible(a,b) {
  const o={x:a.x,z:a.z,y:eye(a)}
  const dy=eye(b)-o.y
  const distance=Math.hypot(b.x-a.x,dy,b.z-a.z)
  if(distance<.01)return true
  return wallDistance(o,{x:(b.x-a.x)/distance,y:dy/distance,z:(b.z-a.z)/distance},distance)>=distance-.01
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
