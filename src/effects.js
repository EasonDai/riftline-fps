import * as T from 'three'
import {canvasMap,mesh,box,group,batch} from './geometry.js'
import {supplies,solids} from './map.js'
import {eye,direction} from './physics.js'
import {teamColors} from './arsenal.js'

export function effects(scene) {
  const root=group(scene)
  const cases=supplies.map(([x,z])=>{
    const kit=group(root,x,0,z)
    const shell=new T.MeshStandardMaterial({color:0x35694e,roughness:.65})
    const band=new T.MeshStandardMaterial({color:0x192927})
    const green=new T.MeshBasicMaterial({color:0x63ffab})
    box(kit,shell,0,.235,0,.78,.46,.55,.034)
    box(kit,band,0,.34,0,.81,.059,.58)
    for(const s of [-1,1]){
      box(kit,band,.278*s,.24,0,.073,.476,.571)
      box(kit,green,0,.204,.28*s,.207,.057,.01)
      box(kit,green,0,.204,.28*s,.057,.207,.01)
    }
    box(kit,green,0,.47,0,.237,.01,.068)
    box(kit,green,0,.47,0,.068,.01,.237)
    return batch(kit,false)
  })
  const zone=group(root)
  zone.visible=false
  const glow=new T.MeshBasicMaterial({transparent:true,opacity:.81,depthWrite:false,side:T.DoubleSide})
  mesh(zone,new T.RingGeometry(3.57,3.67,80),glow,0,.025,0).rotation.x=-Math.PI/2
  for(let i=0;i<32;i++){
    const a=Math.PI*i/16
    box(zone,glow,Math.cos(a)*3.61,.16,Math.sin(a)*3.61,.041,.32,.041)
  }
  batch(zone,false)
  const tracer=new T.MeshBasicMaterial({color:new T.Color(4,2.7,1.4),transparent:true,opacity:.68,depthWrite:false,blending:T.AdditiveBlending})
  const bolt=new T.CylinderGeometry(.008,.003,1,5)
  const markMap=canvasMap(64,64,(ctx)=>{
    const gradient=ctx.createRadialGradient(32,32,0,32,32,31)
    gradient.addColorStop(0,'#131212')
    gradient.addColorStop(.32,'#161515')
    gradient.addColorStop(.34,'#c1af90ba')
    gradient.addColorStop(.62,'#594c40a0')
    gradient.addColorStop(1,'#31272200')
    ctx.fillStyle=gradient
    ctx.fillRect(0,0,64,64)
  })
  const markMat=new T.MeshBasicMaterial({transparent:true,map:markMap,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2})
  const sprite=new T.SphereGeometry(.011,4,3)
  const hits=new T.MeshBasicMaterial({color:0xe9c39a})
  const bullet=new T.PlaneGeometry(.13,.13)
  const live=[],marks=[]
  const up=new T.Vector3(0,1,0)
  function impact(e) {
    const b=solids.find(b=>e.x>b.x0-.003&&e.x<b.x1+.003&&e.z>b.z0-.003&&e.z<b.z1+.003&&e.y<=b.top+.003)
    const n=new T.Vector3(0,1,0)
    if(!b && e.y>.01)return
    if(b&&Math.abs(b.top-e.y)>.003){
      if(Math.abs(e.x-b.x0)<.003)n.set(-1,0,0)
      else if(Math.abs(e.x-b.x1)<.003)n.set(1,0,0)
      else n.set(0,0,e.z>b.z?1:-1)
    }
    const dot=mesh(root,bullet,markMat,e.x,e.y,e.z)
    dot.position.addScaledVector(n,.012)
    dot.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),n)
    marks.push(dot)
    if(marks.length>52)root.remove(marks.shift())
    for(let i=0;i<6;i++){
      const particle=mesh(root,sprite,i===0?tracer:hits,e.x,e.y,e.z)
      const v=new T.Vector3(Math.random()-.5,Math.random(),Math.random()-.5).multiplyScalar(2.2).addScaledVector(n,1.41)
      live.push({obj:particle,v,time:.13+Math.random()*.24})
    }
  }
  function shot(e,p,own){
    const dir=direction(p.yaw,p.pitch)
    const start=new T.Vector3(p.x,eye(p),p.z).addScaledVector(dir,.76)
    start.y-=own?.135:.205
    if(own){start.x+=Math.cos(p.yaw)*.128;start.z-=Math.sin(p.yaw)*.128}
    const end=new T.Vector3(e.x,e.y,e.z)
    const delta=end.clone().sub(start)
    const line=mesh(root,bolt,tracer)
    line.position.copy(start).lerp(end,.5)
    line.quaternion.setFromUnitVectors(up,delta.clone().normalize())
    line.scale.y=delta.length()
    live.push({obj:line,time:.064})
    if(!e.target && Math.hypot(e.x-p.x,e.z-p.z)>.64)impact(e)
  }
  function update(state,dt){
    zone.visible=!!state.zone
    if(zone.visible){
      zone.position.set(state.zone.x,0,state.zone.z)
      glow.color.set(teamColors[state.zoneOwner]??(state.zoneOwner===-2?0xffb226:0xffffff))
    }
    cases.forEach((kit,i)=>kit.visible=!(state.med[i]>0))
    for(let i=live.length-1;i>=0;i--){
      const item=live[i]
      item.time-=dt
      if(item.time<=0){
        root.remove(item.obj)
        live.splice(i,1)
      }else if(item.v){
        item.v.y-=9.8*dt
        item.obj.position.addScaledVector(item.v,dt)
        item.obj.scale.setScalar(Math.min(1,item.time*7))
      }
    }
  }
  return {update,shot,clear(){
    for(const item of live)root.remove(item.obj)
    for(const mark of marks)root.remove(mark)
    marks.length=live.length=0
    zone.visible=false
  }}
}
