import * as T from 'three'
import {box,rod,mesh,group,batch,canvasMap} from './geometry.js'
import {teamColors} from './arsenal.js'

const charcoal=0x22292b, cloth=0x565951, boots=0x262829, webbing=0x3d433e, trim=0x797564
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

function soldier(team) {
  const suit=new T.Group()
  const upper=group(suit,0,1.26,0)
  const gear=group(upper)
  const stripe=teamColors[team]
  oval(gear,cloth,0,-.025,0,.244,.343,.164)
  block(gear,charcoal,0,-.007,-.016,.419,.496,.342,.069)
  block(gear,webbing,0,.02,-.179,.315,.326,.068,.026)
  block(gear,webbing,0,.015,.192,.374,.447,.161,.047)
  block(gear,cloth,0,-.02,.274,.3,.23,.074,.023)
  block(gear,stripe,0,.135,.281,.213,.044,.019)
  for(let j=-1;j<=1;j++) {
    block(gear,cloth,j*.116,-.094,-.216,.11,.162,.069,.012)
    block(gear,webbing,j*.116,-.051,-.251,.105,.065,.022)
    block(gear,charcoal,0,j*.05,.31,.26,.019,.019)
  }
  block(gear,stripe,0,.113,-.219,.19,.039,.017)
  for(const s of [-1,1]){
    block(gear,trim,s*.147,.183,-.036,.062,.12,.312,.025)
    block(gear,webbing,s*.206,-.234,.006,.113,.153,.153,.023)
    oval(gear,cloth,s*.251,.126,.005,.104,.121,.129)
    const elbow=[s*.312,-.075,s>0?-.102:-.197]
    const palm=[s*.05,.018,s>0?-.272:-.477]
    tube(gear,cloth,[s*.247,.141,.016],elbow,.102,.078)
    tube(gear,stripe,[s*.261,.105,-.012],[s*.278,.05,-.054],.104,.103)
    oval(gear,charcoal,...elbow,.088,.09,.092)
    tube(gear,cloth,elbow,palm,.081,.059)
    oval(gear,boots,...palm,.074,.068,.098)
  }
  tube(gear,charcoal,[0,.175,0],[0,.3,0],.097)
  oval(gear,boots,0,.344,-.042,.142,.179,.151)
  oval(gear,webbing,0,.424,-.022,.173,.125,.191)
  block(gear,cloth,0,.411,-.035,.329,.079,.38,.033)
  block(gear,charcoal,0,.352,-.159,.265,.096,.095,.024)
  block(gear,0x966339,0,.356,-.19,.242,.059,.047,.02)
  block(gear,0xd9b577,0,.371,-.216,.177,.006,.002)
  block(gear,webbing,0,.445,-.217,.074,.086,.037)
  for(const s of [-1,1]) {
    block(gear,charcoal,s*.144,.348,.002,.057,.132,.118,.017)
    block(gear,stripe,s*.166,.423,-.024,.011,.034,.166)
  }
  tube(gear,charcoal,[-.168,.064,.172],[-.196,.453,.206],.008)
  batch(gear,false)
  const gun=group(upper,0,.085,-.25)
  block(gun,0x111514,0,.01,-.093,.078,.089,.503,.01)
  block(gun,trim,0,.013,-.24,.081,.063,.182)
  block(gun,charcoal,0,-.09,-.105,.053,.129,.077)
  block(gun,charcoal,0,.077,-.02,.052,.062,.087)
  tube(gun,charcoal,[0,.008,-.327],[0,.008,-.509],.02)
  batch(gun,false)
  const flash=mesh(upper,new T.OctahedronGeometry(.104),new T.MeshBasicMaterial({color:new T.Color(9,3,.55)}),0,.099,-.816)
  const waist=group(suit)
  block(waist,cloth,0,.906,.004,.404,.278,.301,.059)
  block(waist,boots,0,1,.004,.458,.093,.338,.032)
  batch(waist,false)
  for(const s of [-1,1]){
    const leg=group(suit,s*.124,.899,0)
    const thigh=group(leg)
    tube(thigh,cloth,[0,0,0],[s*.043,-.425,-.052],.121,.094)
    block(thigh,webbing,s*.102,-.209,0,.108,.197,.152,.023)
    oval(thigh,boots,s*.042,-.425,-.073,.109,.12,.1)
    batch(thigh,false)
    const shin=group(leg,s*.043,-.425,-.052)
    tube(shin,cloth,[0,0,0],[0,-.326,.045],.096,.074)
    tube(shin,boots,[0,-.272,.044],[0,-.416,.031],.081,.091)
    block(shin,boots,0,-.402,-.021,.171,.138,.281,.035)
    block(shin,charcoal,0,-.455,-.022,.176,.037,.286,.008)
    batch(shin,false)
  }
  // Reduce draw calls for rigid sections without losing the limb pivots.
  return suit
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
    update(state,me,dt,follow) {
      const present=new Set()
      for(const p of state.players){
        if(p.id===me.id||p.x===undefined||!p.hp||p.id===follow)continue
        const team=state.mode==='free'?1:p.team
        let a=active.get(p.id)
        if(a && a.team!==team){remove(p.id);a=null}
        a??=create(p,team)
        present.add(p.id)
        const {figure,shadow}=a
        const [upper,waist,left,right]=figure.children
        const distance=Math.hypot(p.x-figure.position.x,p.z-figure.position.z)
        const factor=a.life!==p.life||distance>3 ? 1 : 1-Math.exp(-dt*20)
        a.life=p.life
        const movement=distance*factor
        figure.position.lerp(p,factor)
        figure.rotation.y=p.yaw
        const blend=1-Math.exp(-dt*15)
        a.phase+=movement*2.97
        a.travel+=(Math.min(1,movement/Math.max(.001,dt)*.24)-a.travel)*blend
        const gait=Math.sin(a.phase)*a.travel
        const crouch=Number(p.crouch)
        const dip=crouch*.49+Math.abs(gait)*.046
        upper.position.y=1.26-dip
        upper.rotation.x=p.pitch*.67
        waist.position.y=-dip
        left.position.y=right.position.y=.899-dip
        for(const leg of [left,right]){
          const step=gait*(leg===left?1:-1)
          leg.rotation.x=step*.61+crouch*1.11
          leg.children[1].rotation.x=-Math.max(0,-step)*.83-crouch*2.05
        }
        a.flash-=dt
        upper.children[2].visible=a.flash>0
        shadow.position.set(figure.position.x,.019,figure.position.z)
        shadow.visible=p.y<.24
      }
      for (const id of active.keys())if(!present.has(id))remove(id)
    },
    clear(){for(const id of active.keys())remove(id)}
  }
}
