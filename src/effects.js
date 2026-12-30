import * as T from 'three'
import {canvasMap,mesh,box,group,batch} from './geometry.js'
import {equipment,extraction,supplyPoints} from './equipment.js'
import {eye,direction} from './physics.js'
import {teamColors} from './arsenal.js'

export function effects(scene) {
  const root=group(scene)
  let cases=[],level
  const bundle=group(root)
  const smokeMap=canvasMap(256,256,(c)=>{
    const data=c.createImageData(256,256)
    for(let i=0;i<256*256;i++){
      const x=(i%256-128)/128,y=(Math.floor(i/256)-128)/128
      const cloud=Math.sin(6*x+Math.sin(y*13))+Math.cos(11*y+x*2)+.55*Math.cos(x*21+y*25)+.38*Math.sin(x*63-y*32)
      const value=148+14*cloud-24*y+Math.random()*9
      data.data.set([value,value+4,value+7,255*Math.max(0,1-Math.hypot(x,y)+.062*cloud)**1.7],4*i)
    }
    c.putImageData(data,0,0)
  })
  const smokeMaterial=new T.SpriteMaterial({map:smokeMap,transparent:true,opacity:.93,depthWrite:false})
  const smokeVolumes=new Map(),moving=new Map()
  const grenades=['frag','smoke'].map((kind,i)=>{
    const model=new T.Group()
    const shell=new T.MeshStandardMaterial({color:i?0x889da7:0x53603d,roughness:.65})
    const strip=new T.MeshBasicMaterial({color:i?0xd4e8ff:0xff7831})
    mesh(model,new T.CylinderGeometry(.076,.076,.193,10),shell)
    mesh(model,new T.CylinderGeometry(.08,.08,.048,10),strip,0,.03,0)
    box(model,shell,0,.116,0,.131,.053,.08)
    return model
  })
  const intel=group(root)
  const gold=new T.MeshStandardMaterial({color:0xe6962c,metalness:.37,roughness:.31})
  const rim=new T.MeshStandardMaterial({color:0x212327})
  const lamp=new T.MeshBasicMaterial({color:0xffe26b})
  box(intel,gold,0,.255,0,.728,.51,.315,.044)
  box(intel,rim,0,.553,0,.256,.1,.047,.021)
  for(const s of [-1,1]) {
    box(intel,rim,s*.26,.255,0,.082,.518,.334)
    box(intel,lamp,0,.277,.163*s,.237,.068,.018)
  }
  batch(intel,false)
  const pads=[0,1].map(t=>{
    const p=extraction(t)
    const ring=mesh(root,new T.RingGeometry(2.48,2.7,64),new T.MeshBasicMaterial({color:teamColors[t],side:T.DoubleSide}),p.x,.025,p.z)
    ring.rotation.x=-Math.PI/2
    return ring
  })
  function resetMap(next) {
    level=next
    for(const c of cases)c.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose()}})
    bundle.clear()
    cases=supplyPoints(next).map(({x,y,z,kind})=>{
      const kit=group(bundle,x,y,z)
      const shell=new T.MeshStandardMaterial({color:{med:0x35694e,armor:0x295a82,ammo:0x8e6526}[kind],roughness:.65})
      const band=new T.MeshStandardMaterial({color:0x192927})
      const color=new T.MeshBasicMaterial({color:equipment[kind].color})
      box(kit,shell,0,.235,0,.78,.46,.55,.034)
      box(kit,band,0,.34,0,.81,.059,.58)
      for(const s of [-1,1]){
        box(kit,band,.278*s,.24,0,.073,.476,.571)
        if(kind==='med'){
          box(kit,color,0,.204,.28*s,.207,.057,.01)
          box(kit,color,0,.204,.28*s,.057,.207,.01)
        }else for(let j=-1;j<2;j++)box(kit,color,j*.092,.204,.28*s,.048,.161,.012)
      }
      box(kit,color,0,.47,0,.237,.011,.068)
      if(kind==='med')box(kit,color,0,.47,0,.068,.011,.237)
      return batch(kit,false)
    })
    clear()
  }
  function devices(state,dt){
    intel.visible=!!state.intel&&!state.intel.carrier
    if(intel.visible){
      intel.position.copy(state.intel)
      intel.rotation.y+=dt
    }
    for(const pad of pads)pad.visible=!!state.intel
    for(const [id,g] of moving)if(!state.devices.some(d=>d.id===id)){root.remove(g);moving.delete(id)}
    for(const item of state.devices){
      if(!moving.has(item.id)){
        const grenade=grenades[item.kind==='frag'?0:1].clone()
        grenade.position.copy(item)
        root.add(grenade)
        moving.set(item.id,grenade)
      }
      const g=moving.get(item.id)
      g.position.lerp(item,1-Math.exp(-45*dt))
      g.rotation.z+=dt*8
    }
    for(const [id,g] of smokeVolumes)if(!state.clouds.some(d=>d.id===id)){root.remove(g);smokeVolumes.delete(id)}
    for(const cloud of state.clouds){
      if(!smokeVolumes.has(cloud.id)){
        const volume=group(root,cloud.x,cloud.y+1.5,cloud.z)
        for(let i=0;i<24;i++){
          const puff=new T.Sprite(smokeMaterial)
          const r=.73*Math.sin(i*12.7)
          puff.position.set(r*Math.cos(i*2.39),Math.sin(i*1.41)*.37,r*Math.sin(i*2.39))
          puff.scale.setScalar(1.73+.37*Math.sin(i*5.61))
          volume.add(puff)
        }
        smokeVolumes.set(cloud.id,volume)
      }
      const volume=smokeVolumes.get(cloud.id)
      volume.scale.setScalar(cloud.radius)
      volume.rotation.y+=dt*.15
    }
  }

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
    const b=level.solids.find(b=>e.x>b.x0-.003&&e.x<b.x1+.003&&e.z>b.z0-.003&&e.z<b.z1+.003&&e.y<=b.top+.003&&e.y>=b.y-.003)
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
    for(const [x,y,z,hit] of e.pellets??[])if(!hit&&Math.hypot(x-p.x,z-p.z)>1)impact({x,y,z})
    if(!e.target && Math.hypot(e.x-p.x,e.z-p.z)>.64)impact(e)
  }
  function explosion(e) {
    const flash=new T.PointLight(0xff9a39,34,10)
    flash.position.set(e.x,e.y+.33,e.z)
    root.add(flash)
    live.push({obj:flash,time:.135})
    for(let i=0;i<34;i++){
      const obj=mesh(root,sprite,i%2?tracer:hits,e.x,e.y,e.z)
      const v=new T.Vector3(Math.random()-.5,Math.random()*.71,Math.random()-.5).multiplyScalar(15)
      live.push({obj,v,time:.17+Math.random()*.4,scale:2.6})
    }
    const puff=new T.Sprite(smokeMaterial)
    puff.position.set(e.x,e.y+.67,e.z)
    root.add(puff)
    live.push({obj:puff,time:.68,v:new T.Vector3(0,2.7,0),scale:4})
  }
  function update(state,dt){
    devices(state,dt)
    zone.visible=!!state.zone
    if(zone.visible){
      zone.position.set(state.zone.x,state.zone.y??0,state.zone.z)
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
        item.obj.scale.setScalar((item.scale??1)*Math.min(1,item.time*7))
      }
    }
  }
  function clear(){
    intel.visible=false
    for(const pad of pads)pad.visible=false
    for(const obj of moving.values())root.remove(obj)
    for(const obj of smokeVolumes.values())root.remove(obj)
    moving.clear();smokeVolumes.clear()
    for(const kit of cases)kit.visible=true
    for(const item of live)root.remove(item.obj)
    for(const mark of marks)root.remove(mark)
    marks.length=live.length=0
    zone.visible=false
  }
  return {update,shot,clear,resetMap,explosion}
}
