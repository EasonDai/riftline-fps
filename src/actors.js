import * as T from 'three'
import {box,rod,mesh,group,batch,canvasMap} from './geometry.js'
import {teamColors} from './arsenal.js'
import {direction,wallDistance,support} from './physics.js'

const charcoal=0x343e43, cloth=0x9c9783, boots=0x322f2c, webbing=0x5c6358, trim=0x9a8b72
const base=new T.MeshStandardMaterial({vertexColors:true,roughness:.79})
const shadowMap=()=>canvasMap(128,128,(c)=>{
  const gradient=c.createRadialGradient(64,64,0,64,64,64)
  gradient.addColorStop(0,'rgba(0,0,0,.91)')
  gradient.addColorStop(.42,'rgba(0,0,0,.55)')
  gradient.addColorStop(1,'rgba(0,0,0,0)')
  c.fillStyle=gradient
  c.fillRect(0,0,128,128)
})

function block(g,col,...args){
  const a=box(g,base,...args)
  a.userData.tint=col
  return a
}
function oval(g,color,x,y,z,w,h,d) {
  const a=mesh(g,new T.SphereGeometry(1,12,9),base,x,y,z)
  a.scale.set(w,h,d)
  a.userData.tint=color
  return a
}
function tube(g,color,a,b,r,r2=r) {
  const t=rod(g,base,a,b,r,10,r2)
  t.userData.tint=color
  return t
}

// Tapered fabric with stacked folds at the joints. Lighting uses the same
// stitched surface across skin sections, independently of the team's colours.
function sleeve(g,color,a,b,r1,r2) {
  const u=new T.Vector3(...a),v=new T.Vector3(...b)
  const len=u.distanceTo(v)
  const profile=[[0,.88],[.075,1],[.22,1.05],[.45,1.01],[.56,1.08],[.6,.95],[.72,1.11],[.78,.9],[.87,1.08],[.95,1],[1,.93]]
  const section=profile.map(([t,f])=>new T.Vector2((r1+(r2-r1)*t)*f,(t-.5)*len))
  const geo=new T.LatheGeometry(section,10)
  const pos=geo.attributes.position
  for(let i=0;i<pos.count;i++) {
    const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i)
    const crease=1+.052*Math.sin(52*x+31*y+8*z)
    pos.setXYZ(i,x*crease,y+.008*Math.cos(z*24+x*30+y*9),z*crease)
  }
  geo.computeVertexNormals()
  const item=mesh(g,geo,base)
  item.position.lerpVectors(u,v,.5)
  item.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),v.sub(u).normalize())
  item.userData.tint=color
}

function clothTexture(){
  let seed=814
  function rng(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
  const map=canvasMap(256,256,(c,w,h)=>{
    c.fillStyle='#ced0c1'
    c.fillRect(0,0,w,h)
    for(let i=0;i<475;i++){
      c.fillStyle=['#a09f87','#eef0d7','#9ea496','#666b62','#d0ceb2'][Math.floor(rng()*5)]
      let x=rng()*w,y=rng()*h
      for(let j=0;j<7;j++){
        c.fillRect(x,y,4+rng()*12,5+rng()*6)
        x+=(rng()-.5)*18;y+=(rng()-.5)*10
      }
    }
    for(let j=0;j<256;j+=3){
      c.fillStyle='#29272024';c.fillRect(j,0,1,256);c.fillRect(0,j,256,1)
    }
  })
  map.wrapS=map.wrapT=T.RepeatWrapping
  return map
}

function soldier(team) {
  const suit=new T.Group()
  base.map??=clothTexture()
  const upper=group(suit,0,1.26,0)
  const gear=group(upper)
  const stripe=teamColors[team]
  oval(gear,cloth,0,-.025,0,.244,.343,.164)
  block(gear,charcoal,0,-.007,-.016,.418,.465,.329,.069)
  block(gear,webbing,0,.02,-.179,.315,.326,.068,.026)
  block(gear,webbing,0,.015,.192,.374,.447,.161,.047)
  block(gear,cloth,0,-.02,.274,.3,.23,.074,.023)
  block(gear,stripe,0,.135,.281,.213,.044,.019)
  for(let j=-1;j<=1;j++) {
    block(gear,cloth,j*.116,-.094,-.216,.11,.162,.069,.012)
    block(gear,webbing,j*.116,-.051,-.251,.105,.065,.022)
    block(gear,charcoal,0,j*.05,.31,.26,.019,.019)
  }
  block(gear,stripe,0,.113,-.219,.19,.055,.017)
  for(const s of [-1,1]){
    block(gear,trim,s*.147,.183,-.036,.062,.12,.312,.025)
    block(gear,webbing,s*.206,-.234,.006,.113,.153,.153,.023)
    oval(gear,cloth,s*.251,.126,.005,.104,.121,.129)
    const elbow=[s*(s>0?.355:.293),s>0?-.044:-.102,s>0?-.191:-.24]
    const palm=[s*.05+.033,.062,s>0?-.277:-.487]
    sleeve(gear,cloth,[s*.247,.141,.016],elbow,.098,.079)
    tube(gear,stripe,[s*.261,.105,-.012],[s*.278,.05,-.054],.104,.103)
    oval(gear,charcoal,...elbow,.088,.09,.092)
    sleeve(gear,cloth,elbow,palm,.083,.061)
    oval(gear,boots,...palm,.074,.068,.098)
    block(gear,trim,s*.139,-.043,-.27,.021,.144,.012)
    for(let i=0;i<4;i++)block(gear,trim,s*.109,.038+i*.033,-.216,.094,.015,.017)
    block(gear,charcoal,s*.16,.159,-.205,.061,.084,.043,.01)
    block(gear,0x899498,s*.16,.167,-.231,.043,.013,.012)
    block(gear,webbing,s*.093,-.247,-.197,.141,.064,.037,.008)
  }
  tube(gear,charcoal,[0,.175,0],[0,.3,0],.097)
  oval(gear,boots,0,.338,-.084,.126,.163,.136)
  oval(gear,webbing,0,.42,-.071,.155,.132,.179)
  block(gear,cloth,0,.416,-.086,.303,.066,.358,.031)
  block(gear,charcoal,0,.352,-.19,.259,.095,.092,.032)
  block(gear,0x191d21,0,.413,-.231,.293,.023,.129,.009)
  block(gear,trim,0,.468,-.252,.08,.096,.057,.01)
  block(gear,boots,0,.47,-.28,.051,.056,.025)
  oval(gear,charcoal,0,.269,-.21,.096,.067,.053)
  for(let j=-2;j<=2;j++)block(gear,boots,j*.026,.266,-.261,.012,.042,.011)
  block(gear,0x966339,0,.356,-.232,.244,.056,.042,.019)
  block(gear,0xd9b577,0,.371,-.257,.177,.006,.002)
  block(gear,webbing,0,.445,-.217,.074,.086,.037)
  for(const s of [-1,1]) {
    block(gear,charcoal,s*.144,.348,-.036,.057,.132,.118,.017)
    block(gear,stripe,s*.151,.419,-.046,.011,.034,.166)
  }
  tube(gear,charcoal,[-.168,.064,.172],[-.196,.453,.206],.008)
  batch(gear,false)
  const gun=group(upper,.056,.129,-.248)
  block(gun,0x111514,0,.01,-.093,.078,.089,.503,.01)
  block(gun,trim,0,.013,-.24,.081,.063,.182)
  block(gun,charcoal,0,-.09,-.105,.053,.129,.077)
  block(gun,charcoal,0,.077,-.02,.052,.062,.087)
  tube(gun,charcoal,[0,.008,-.327],[0,.008,-.509],.02)
  for(let i=0;i<7;i++)block(gun,boots,0,.046,-.158-i*.022,.069,.012,.01)
  tube(gun,trim,[0,.008,-.46],[0,.008,-.525],.023)
  block(gun,0x151b1e,0,.142,-.02,.049,.043,.072)
  batch(gun,false)
  const flash=mesh(upper,new T.OctahedronGeometry(.104),new T.MeshBasicMaterial({color:new T.Color(9,3,.55)}),.056,.143,-.816)
  const waist=group(suit)
  oval(waist,cloth,0,.907,.014,.219,.164,.161)
  block(waist,boots,0,1,.004,.458,.093,.338,.032)
  for(const s of [-1,1]){
    block(waist,webbing,s*.172,.969,-.126,.115,.121,.092,.021)
    block(waist,trim,s*.172,.996,-.171,.108,.038,.019)
    block(waist,charcoal,s*.061,.965,-.159,.083,.09,.05)
  }
  block(waist,0x988b6e,0,.993,-.178,.091,.058,.021)
  batch(waist,false)
  for(const s of [-1,1]){
    const leg=group(suit,s*.124,.899,0)
    const thigh=group(leg)
    sleeve(thigh,cloth,[0,.031,0],[s*.043,-.461,-.052],.124,.095)
    block(thigh,webbing,s*.102,-.209,0,.108,.197,.152,.023)
    oval(thigh,webbing,s*.042,-.422,-.054,.108,.11,.094)
    block(thigh,boots,s*.043,-.421,-.135,.153,.151,.078,.032)
    block(thigh,trim,s*.043,-.412,-.177,.104,.018,.012)
    block(thigh,trim,s*.142,-.16,-.002,.066,.06,.147,.009)
    tube(thigh,boots,[s*.035,-.291,-.042],[s*.036,-.32,-.042],.12)
    batch(thigh,false)
    const shin=group(leg,s*.043,-.425,-.052)
    sleeve(shin,cloth,[0,.017,0],[0,-.337,.045],.104,.081)
    tube(shin,boots,[0,-.272,.044],[0,-.416,.031],.081,.091)
    block(shin,boots,0,-.402,-.021,.171,.138,.281,.035)
    block(shin,charcoal,0,-.455,-.022,.176,.037,.286,.008)
    for(let i=0;i<4;i++)block(shin,trim,0,-.313-i*.018,-.05,.091,.009,.019)
    batch(shin,false)
  }

  return suit
}

// Rotate about the planted feet. Pick a free fall direction on ledges or near walls.
function topple(a,p,level) {
  const o={x:p.x,y:p.y+.52,z:p.z}
  const yaw=p.fallYaw??p.yaw+Math.PI
  let best=-Infinity
  for(const turn of [0,.61,-.61,1.24,-1.24,1.91,-1.91,Math.PI]){
    const d=direction(yaw+turn,0)
    const clearance=wallDistance(o,d,1.97,.17,level)
    const ground=support(level,p.x+d.x*1.38,p.z+d.z*1.38,p.y)
    const score=clearance-Math.abs(turn)*.12-Math.abs(ground-p.y)*.45
    if(score>best) {
      best=score
      a.axis=new T.Vector3(d.z,0,-d.x)
      a.down=d
    }
  }
  a.fall=0
  a.omega=1.68
  a.bounced=false
  a.dead=true
  a.phase=p.id%2?1:-1
}
function fall(a,p,dt) {
  const [upper,waist,left,right]=a.figure.children
  for(let leftTime=dt;leftTime>0;leftTime-=.012){
    const sub=Math.min(.012,leftTime)
    a.omega+=(3.8+9.8*Math.sin(a.fall))*sub
    a.fall+=a.omega*sub
    if(a.fall>=1.56){
      a.fall=1.56
      a.omega=a.bounced?0:-a.omega*.22
      a.bounced=true
    }
  }
  const t=a.fall/1.56
  const bend=Math.sin(t*Math.PI)
  a.figure.quaternion.setFromAxisAngle(a.axis,a.fall).multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),p.yaw))
  a.figure.position.y=p.y+.19*Math.sin(a.fall)
  a.shadow.position.x+=a.down.x*t*.87
  a.shadow.position.z+=a.down.z*t*.87
  a.shadow.scale.set(1+.22*t,1+1.52*t,1)
  a.shadow.rotation.set(-Math.PI/2,Math.atan2(-a.down.x,-a.down.z),0,'YXZ')
  const dip=.25*bend+(p.crouch?.49:0)*(1-t)
  waist.position.y=-dip
  upper.position.y=1.26-dip
  upper.rotation.set(-.36*bend-.12*t,.72*t*a.phase,.12*t*a.phase)
  upper.children[1].rotation.set(-.25*t,1.22*t*a.phase,-.82*t)
  upper.children[2].visible=false
  left.position.y=right.position.y=.899-dip
  for(const leg of [left,right]){
    const sign=leg===left?1:-1
    leg.rotation.set(.66*bend+sign*.05*t,sign*.15*t,-sign*.26*t)
    leg.children[1].rotation.x=-1.2*bend-.18*t
  }
}

export function actors(scene) {
  const templates=new Map(),active=new Map()
  const shadowMaterial=new T.MeshBasicMaterial({transparent:true,depthWrite:false,map:shadowMap()})
  function create(p,team){
    if(!templates.has(team))templates.set(team,soldier(team))
    const figure=templates.get(team).clone()
    scene.add(figure)
    const shadow=mesh(scene,new T.PlaneGeometry(1.43,1.05),shadowMaterial)
    shadow.rotation.x=-Math.PI/2
    const actor={figure,shadow,team,phase:p.id,flash:0,life:-1,travel:0}
    active.set(p.id,actor)
    return actor
  }
  function remove(id){
    const a=active.get(id)
    scene.remove(a.figure,a.shadow)
    a.shadow.geometry.dispose()
    active.delete(id)
  }
  return {
    flash(id){const a=active.get(id);if(a)a.flash=.072},
    update(state,me,dt,level) {
      const present=new Set()
      for(const p of state.players){
        if(p.id===me.id||p.x===undefined)continue
        const team=state.mode==='free'?1:p.team
        let a=active.get(p.id)
        if(a && a.team!==team){remove(p.id);a=null}
        a??=create(p,team)
        present.add(p.id)
        const {figure,shadow}=a
        const [upper,waist,left,right]=figure.children
        const distance=Math.hypot(p.x-figure.position.x,p.z-figure.position.z)
        const factor=a.life!==p.life||distance>3 ? 1 : 1-Math.exp(-dt*20)
        if(a.life!==p.life) {
          a.dead=false
          shadow.scale.setScalar(1)
          shadow.rotation.set(-Math.PI/2,0,0)
          figure.rotation.set(0,p.yaw,0)
          upper.rotation.set(0,0,0)
          upper.children[1].rotation.set(0,0,0)
          for(const leg of [left,right])leg.rotation.set(0,0,0)
        }
        a.life=p.life
        const movement=distance*factor
        figure.position.lerp(p,factor)
        shadow.position.set(figure.position.x,support(level,p.x,p.z,p.y)+.019,figure.position.z)
        shadow.visible=p.y-shadow.position.y<.24
        if(!p.hp){
          if(!a.dead)topple(a,p,level)
          fall(a,p,dt)
          continue
        }
        figure.rotation.y=p.yaw
        const blend=1-Math.exp(-dt*15)
        a.phase+=movement*2.97
        a.travel+=(Math.min(1,movement/Math.max(.001,dt)*.24)-a.travel)*blend
        const gait=Math.sin(a.phase)*a.travel
        const crouch=Number(p.crouch)
        const dip=crouch*.49+Math.abs(gait)*.046+.016
        upper.position.y=1.26-dip
        upper.rotation.x=p.pitch*.67-.108+.049*gait
        waist.position.y=-dip
        left.position.y=right.position.y=.899-dip
        for(const leg of [left,right]){
          const step=gait*(leg===left?1:-1)
          leg.rotation.x=step*.61+crouch*.94+.17+(leg===left?.102:-.102)
          leg.children[1].rotation.x=-Math.max(0,-step)*.75-crouch*1.75-.32
        }
        a.flash-=dt
        upper.children[2].visible=a.flash>0

      }
      for (const id of active.keys())if(!present.has(id))remove(id)
    },
    clear(){for(const id of active.keys())remove(id)}
  }
}
