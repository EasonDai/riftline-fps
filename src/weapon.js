import * as T from 'three'
import {group,mesh,rod,box,surface,canvasMap,batch,seeded} from './geometry.js'
import {weapons} from './arsenal.js'
import {sunDir} from './sky.js'

const black=0x202326, parker=0x363c40, steel=0x565f63, rubber=0x171819, bronze=0x94795a, gold=0xf1ab43

function stencil(text,color) {
  const map=canvasMap(512,128,(c)=>{
    c.fillStyle=color
    c.font='bold 70px monospace'
    c.textAlign='center'
    c.fillText(text,256,91,491)
  })
  return new T.MeshStandardMaterial({map,transparent:true,depthWrite:false})
}

function localUV(m) {
  const a=m.geometry.attributes
  for(let i=0;i<a.uv.count;i++) {
    const u=Math.abs(a.normal.getX(i))>.68?a.position.getZ(i):a.position.getX(i)
    const v=Math.abs(a.normal.getY(i))>.68?a.position.getZ(i):a.position.getY(i)
    a.uv.setXY(i,u*3.2+.37,v*3.2+.63)
  }
}

function buildGun(index,mats) {
  const gun=new T.Group()
  const body=group(gun), hand=group(gun), magazine=group(gun)
  const smg=index===1,sniper=index===2,shotgun=index===3,dmr=index===5,heavy=index===6
  const finish=[bronze,0x4b5851,0x766e54,0x3c4041,0x454947,0x656e63,0x6d6b4d][index]
  const end=smg?-.243:sniper||dmr||heavy?-.452:shotgun?-.314:-.358
  const muzzle=end+(sniper||shotgun?-.257:smg?-.139:heavy?-.18:-.115)
  const metal=mats.weapon
  function part(parent,color,x,y,z,w,h,d,r=.0016) {
    const a=box(parent,metal,x,y,z,w,h,d,r)
    a.userData.tint=color
    localUV(a)
    return a
  }
  function shaft(color,z0,z1,r,x=0,y=0,segments=20) {
    const a=rod(body,metal,[x,y,z0],[x,y,z1],r,segments)
    a.userData.tint=color
    return a
  }
  const add=(...args)=>part(body,...args)
  function fastener(x,y,z,r=.0039) {
    for(const [offset,radius,color] of [[.001,r*1.23,black],[.002,r,steel],[.0029,r*.52,rubber]]) {
      const s=Math.sign(x)
      rod(body,metal,[x,y,z],[x+s*offset,y,z],radius,offset>.002?6:12).userData.tint=color
    }
  }
  if(index===4) {
    // Separate reciprocating slide, front blade and twin rear sight posts.
    const slide=group(gun)
    const grip=group(hand)
    add(black,0,-.013,.003,.045,.042,.204,.004)
    add(0x444941,0,-.069,.061,.048,.118,.074,.009).rotation.x=-.26
    add(black,0,-.048,-.014,.028,.008,.076)
    add(black,0,-.03,-.05,.029,.045,.009)
    part(slide,parker,0,.022,0,.046,.048,.232,.006)
    part(slide,black,0,.023,.117,.037,.036,.004)
    part(slide,0x53585c,0,.046,-.016,.031,.003,.187,.0005)
    for(const s of [-1,1]){
      for(let j=0;j<10;j++)part(slide,black,s*.023,.022,.051+j*.0062,.003,.032,.003,.0004).rotation.x=-.26
      part(slide,black,s*.014,.051,.098,.014,.017,.024)
      part(slide,0xc0e1b4,s*.014,.053,.111,.005,.005,.001,.0004)
    }
    part(slide,black,0,.053,-.1,.008,.014,.018)
    part(slide,0xff6829,0,.055,-.09,.004,.006,.003,.0004)
    shaft(black,-.106,-.13,.014,0,.024)
    part(magazine,black,0,-.053,.075,.045,.091,.053,.005)
    magazine.position.y=-.053
    for(const s of [-1,1]){
      const wrist=[s*.047,-.098,.097]
      rod(grip,mats.fabric,[s*.18,-.265,.332],wrist,.079,14,.053).userData.tint=0x5c5a51
      part(grip,0x373a35,s*.04,-.076,.071,.066,.094,.094,.026)
      for(let j=0;j<4;j++)part(grip,0x242726,s*.035,-.044-j*.019,.017,.04,.021,.063,.009)
    }
    part(grip,0x444639,-.034,-.025,.022,.03,.032,.094,.013).rotation.x=.12
    batch(body,false);batch(slide,false);batch(hand,false);batch(magazine,false)
    return {gun,hand,magazine,slide,muzzle:-.13,axis:.061}
  }

  // Receiver, stock, charging handle, trigger housing.
  add(finish,0,-.003,.005,.062,.079,.241,.009)
  add(parker,0,.024,.008,.054,.034,.234,.005)
  add(black,0,-.039,-.079,.067,.054,.099,.005)
  add(finish,0,-.034,.081,.053,.043,.085,.004)
  add(black,0,-.065,.024,.024,.009,.076)
  add(rubber,0,-.103,.069,.043,.133,.056,.009).rotation.x=-.28
  shaft(parker,.112,.289,.024,0,.005)
  for(let i=0;i<6;i++)shaft(i%2?black:steel,.118+i*.004,.122+i*.004,.028)
  add(black,0,-.014,.215,.064,.078,.139,.013)
  add(finish,0,.009,.216,.066,.043,.114,.008)
  add(black,0,.023,.127,.091,.016,.018,.004)
  for (const s of [-1,1]) {
    add(parker,.031*s,-.004,.016,.009,.035,.179,.003)
    add(rubber,.036*s,.004,-.009,.003,.016,.097)
    add(steel,.038*s,.004,-.012,.002,.011,.077)
    add(black,.038*s,-.024,.057,.008,.012,.035).rotation.x=.36
    for(const z of [-.084,.047,.092])fastener(.036*s,-.005,z)
    for(let i=0;i<6;i++)add(black,.035*s,.021,.041+i*.01,.004,.008,.004,.0006)
    for(let j=0;j<4;j++)add(parker,.045*s,.023,.122+j*.0035,.006,.014,.0013,.0004)
  }
  const text=stencil('RF  /  '+weapons[index].name,'#e8deca')
  surface(body,text,-.0321,-.029,-.006,.073,.014,-Math.PI/2)
  part(magazine,black,0,-.071,0,.048,.144,.073,.006)
  part(magazine,parker,0,-.139,0,.053,.015,.078)
  for(let i=0;i<4;i++)part(magazine,parker,0,-.064,-.024+i*.016,.049,.11,.009)
  magazine.position.set(0,-.053,-.075)
  magazine.rotation.x=.17
  // Floating handguard, vent slots and an interrupted top rail.
  const mid=(end-.112)/2
  add(finish,0,.001,mid,.059,.071,-end-.11,.009)
  for (const s of [-1,1]) {
    add(parker,.029*s,.004,mid,.006,.021,-end-.106)
    for(let z=-.14;z>end+.012;z-=.032) {
      add(rubber,.032*s,.006,z,.003,.012,.023,.0014)
      add(black,.029*s,-.018,z,.005,.008,.023,.0015)
      add(black,.029*s,.024,z,.004,.006,.022,.001)
    }
    for (const z of [-.13,end+.024]) fastener(.031*s,-.005,z)
  }
  add(black,0,.039,mid,.037,.012,-end-.103)
  add(black,0,.04,.004,.038,.009,.229)
  for(let z=.113;z>end;z-=.012) add(parker,0,.047,z,.043,.007,.007,.0009)
  shaft(black,end,muzzle,.013)
  shaft(steel,end-.004,end-.025,.016)
  shaft(black,muzzle+(smg?.118:.059),muzzle,smg?.024:.018)
  for(let j=0;j<6;j++)shaft(parker,muzzle+.009*j,muzzle+.009*j+.004,smg?.025:.019)
  add(parker,0,.055,end+.031,.026,.021,.034)
  add(black,0,.071,end+.03,.004,.018,.006)
  const pump=group(gun)
  if(shotgun){
    shaft(parker,-.148,muzzle+.046,.016,0,-.032)
    shaft(black,muzzle+.048,muzzle+.034,.017,0,-.032)
    part(pump,0x69442d,0,-.025,-.278,.076,.061,.162,.014)
    for(let i=0;i<14;i++)part(pump,0x3d2c20,0,-.025,-.346+i*.011,.079,.062,.004)
    add(black,0,.058,.094,.052,.022,.017)
    for(const side of [-1,1])add(parker,side*.018,.071,.097,.012,.021,.014)
    add(0xff6a21,0,.076,end+.031,.007,.008,.008)
    for(let i=0;i<5;i++){
      const z=-.08+i*.033
      rod(body,metal,[-.05,-.035,z],[-.05,.025,z],.014,12).userData.tint=0x96281d
      rod(body,metal,[-.05,.025,z],[-.05,.037,z],.014,12).userData.tint=gold
    }
    magazine.visible=false
  }else if(heavy){
    part(magazine,finish,-.024,-.065,-.006,.156,.14,.12,.012)
    for(let i=0;i<10;i++){
      const x=-.048-i*.014,y=.008-i*i*.0011
      shaft(0xbd8b42,-.071,.001,.0068,x,y,10)
      shaft(0x744121,-.086,-.071,.0047,x,y,8)
      add(black,x,y,-.021,.014,.016,.018,.001)
    }
    for(let j=0;j<7;j++)add(black,0,-.043,end+.035+j*.034,.074,.018,.014)
  }
  if(!shotgun){
  // Optic mount with recessed adjustment screws.
  add(black,0,.054,-.017,.064,.018,.098,.003)
  add(steel,0,.062,-.017,.054,.005,.09)
  add(black,0,.066,-.017,.051,.009,.09)
  for(let s of [-1,1]) {
    for(let z of [-.045,.012])fastener(s*.032,.054,z,.005)
    add(parker,s*.029,.065,-.017,.011,.017,.088)
  }
  }
  const axis=shotgun?.083:.102
  if(sniper||dmr) {
    for(const [z0,z1,r,c] of [[-.23,.117,.028,black],[-.248,-.127,.044,parker],[.035,.129,.04,black],[.122,.135,.042,parker],[.135,.136,.035,0x142a32]])shaft(c,z0,z1,r,0,axis,32)
    for(let z of [-.076,.015]) {
      shaft(steel,z,z+.018,.034,0,axis)
      add(parker,0,.084,z,.062,.047,.018)
    }
    for(let k=0;k<8;k++)shaft(parker,.052+k*.006,.055+k*.006,.041,0,axis,32)
    rod(body,metal,[0,axis,-.038],[0,axis+.054,-.038],.023,24).userData.tint=black
    shaft(0x0e151b,.136,.137,.032,0,axis,36)
    if(dmr){
      shaft(0x3d4c40,.032,.045,.043,0,axis,30)
      shaft(0xc39540,.118,.123,.042,0,axis,30)
    }
  } else if(!shotgun) {
    // Extruded hood leaves a genuine opening for the aligned sight picture.
    const hood=new T.Shape()
    hood.moveTo(-.041,.062);hood.lineTo(-.041,.118);hood.quadraticCurveTo(-.04,.143,-.018,.144)
    hood.lineTo(.018,.144);hood.quadraticCurveTo(.04,.143,.041,.118);hood.lineTo(.041,.062);hood.closePath()
    const cut=new T.Path()
    cut.moveTo(-.033,.075);cut.lineTo(.033,.075);cut.lineTo(.033,.116);cut.quadraticCurveTo(.033,.136,.016,.136)
    cut.lineTo(-.016,.136);cut.quadraticCurveTo(-.033,.136,-.033,.116);cut.closePath()
    hood.holes.push(cut)
    const shell=mesh(body,new T.ExtrudeGeometry(hood,{depth:.038,bevelSegments:2,bevelThickness:.0018,bevelSize:.0016,curveSegments:7}),metal,0,0,-.043)
    shell.userData.tint=smg ? parker : black
    localUV(shell)
    const glass=new T.MeshBasicMaterial({color:0x5db2a8,transparent:true,opacity:.074,depthWrite:false})
    surface(body,glass,0,.104,-.025,.066,.061)
    add(parker,0,.068,.011,.068,.022,.044,.004)
    for(let s of [-1,1]) {
      shaft(black,.033,.036,.006,s*.019,.068,14)
      shaft(steel,.036,.037,.0049,s*.019,.068,14)
      add(black,s*.019,.068,.037,.005,.001,.001,.0004)
      if (s>0)add(black,.019,.068,.037,.001,.005,.001,.0004)
      add(parker,.041*s,.084,-.024,.011,.033,.036,.004)
      fastener(.046*s,.087,-.024,.008)
    }
    surface(body,stencil('NX–4','#f3c880'),0,.068,.034,.021,.009)
  }
  add(gold,0,.049,.105,.016,.003,.009)
  const fore=smg ? -.194:-.267
  const fabric=mats.fabric
  function glove(color,x,y,z,w,h,d,r) {
    const a=box(hand,fabric,x,y,z,w,h,d,r)
    a.userData.tint=color
    localUV(a)
    return a
  }
  // Support arm, cuff, padded glove and curled fingers.
  const elbow=[-.318,-.29,.066], wrist=[-.077,-.078,fore+.042]
  rod(hand,fabric,elbow,wrist,.091,14,.059).userData.tint=0x545345
  for(let i=0;i<3;i++) {
    const a=new T.Vector3(...wrist).lerp(new T.Vector3(...elbow),i*.047)
    const b=a.clone().lerp(new T.Vector3(...elbow),.033)
    rod(hand,fabric,a.toArray(),b.toArray(),.06+i*.001,16,.063+i*.001).userData.tint=i<1?black:0x464635
  }
  glove(0x333432,-.05,-.046,fore,.091,.081,.122,.036).rotation.x=.25
  glove(0x212222,-.078,-.026,fore+.003,.027,.056,.096,.012).rotation.z=.34
  for(let j=0;j<4;j++){
    const z=fore-.043+j*.024
    glove(0x353635,-.006,-.048,z,.091,.043,.023,.011).rotation.z=.22
    glove(0x212222,.034,-.03,z,.028,.047,.023,.009).rotation.z=.24
    glove(0x4c4a41,-.083,-.023,z,.023,.029,.021,.008)
  }
  glove(0x393a34,-.051,.003,fore+.005,.035,.042,.085,.017).rotation.x=.53
  glove(0x272926,-.042,.025,fore-.035,.033,.035,.047,.015).rotation.x=.32
  glove(0x444642,-.076,-.009,fore+.014,.013,.007,.058,.003)
  batch(body,false);batch(hand,false);batch(magazine,false);batch(pump,false)
  return {gun,hand,magazine,muzzle,axis,pump}
}

export function viewModel(renderer,world,mats) {
  const scene=new T.Scene()
  const sun=new T.DirectionalLight(0xffe1b6,3.3)
  const fill=new T.HemisphereLight(0xd5e5ff,0xb78d62,.62)
  scene.environment=world.environment
  scene.environmentIntensity=.6
  const light=new T.PointLight(0xffa340,0,.94,2)
  const camera=new T.PerspectiveCamera(54,1,.012,3)
  scene.add(sun,fill,light)
  const pivot=group(scene)
  const rng=seeded(28)
  const flashMap=canvasMap(256,256,c=>{
    const grad=c.createRadialGradient(128,128,0,128,128,127)
    grad.addColorStop(0,'#fff');grad.addColorStop(.21,'#ffea9e');grad.addColorStop(.54,'#fa681545');grad.addColorStop(1,'#ff420000')
    c.fillStyle=grad;c.fillRect(0,0,256,256)
    for(let i=0;i<28;i++){
      c.save();c.translate(128,128);c.rotate(rng()*6.28)
      c.fillRect(-2,0,rng()*9,32+rng()*88);c.restore()
    }
  })
  const flare=new T.Sprite(new T.SpriteMaterial({map:flashMap,blending:T.AdditiveBlending,depthWrite:false,transparent:true}))
  const fabricMap=canvasMap(512,512,(c,w,h)=>{
    c.fillStyle='#a49d8b';c.fillRect(0,0,w,h)
    for(let i=0;i<370;i++){
      c.fillStyle=['#464941','#a79a80','#323531','#787763'][Math.floor(rng()*4)]
      c.beginPath();c.ellipse(rng()*w,rng()*h,10+rng()*43,5+rng()*23,rng()*3.14,0,Math.PI*2);c.fill()
    }
    for(let i=0;i<w;i+=4){
      c.fillStyle='#ffffff33'; c.fillRect(i,0,1,h);c.fillRect(0,i,w,1)
    }
  })
  fabricMap.wrapS=fabricMap.wrapT=T.RepeatWrapping
  const library={weapon:mats.alloy.clone(),fabric:new T.MeshStandardMaterial({map:fabricMap,vertexColors:true,roughness:.93})}
  // Gun UVs are local. Use the packed micro-normal without the world weather pass.
  library.weapon.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <roughnessmap_fragment>','vec3 worn=texture2D(normalMap,vNormalMapUv).rgb; float roughnessFactor=clamp(worn.b*.85,.21,.72);')
      .replace('#include <normal_fragment_maps>','normal=normalize(tbn*vec3((worn.rg-.5)*.85,1.));')
  }
  library.weapon.metalness=.58
  const guns=[]
  let selected=-1, current, time=0, aim=0, kick=0, walk=0, stride=0, flareTime=0,cycle=0
  function select(index) {
    if(index===selected)return
    selected=index
    current=guns[index]??=buildGun(index,library)
    pivot.clear()
    pivot.add(current.gun,flare)
    flare.position.set(0,0,current.muzzle-.048)
    light.position.set(.073,-.056,current.muzzle-.24)
    kick=0
  }
  select(0)
  return {
    select,
    fire(){
      kick=Math.min(1.65,kick+(selected===2?1.55:.86))
      flareTime=.045;cycle=1
      flare.material.rotation=rng()*6.28
      flare.scale.setScalar(.17+rng()*.14)
    },
    draw(dt,view,{ads=false,moving=0,sprint=false,reload=0,swap=0,throwTime=0,shade=false,lookX=0,lookY=0}={}) {
      const blend=1-Math.exp(-dt*16)
      aim+=((ads?1:0)-aim)*blend
      time+=dt
      kick*=Math.exp(-dt*16)
      cycle=Math.max(0,cycle-dt*1.35)
      stride+=moving*dt*2.4
      walk+=(Math.min(1,moving*.24)-walk)*blend
      const side=Math.sin(stride)*.009*walk
      const bob=Math.sin(stride*2)*.007*walk
      const reach=Math.sin(Math.PI*reload)
      const throwing=Math.sin(Math.PI*throwTime/.76)
      const hip=1-aim
      const width=Math.min(1,view.aspect/.92)
      pivot.position.set(
        (.158*width+side+lookX)*hip+.021*reach,
        -current.axis+(-.082+bob+Math.sin(time*1.68)*.0017+lookY)*hip-.064*reach-.15*swap-.046*Number(sprint)-.18*throwing,
        -.385+kick*.045+.078*aim+.019*reach)
      pivot.rotation.set(.057*hip+kick*.087+.22*reach-.13*Number(sprint),.155*hip+.22*reach+.43*Number(sprint)+.31*throwing,
        (-.046+side*1.3)*hip-.64*reach-.26*Number(sprint),'YXZ')
      current.magazine.position.y=-.053-.26*Math.sin(Math.PI*Math.min(1,reload*1.54))
      current.hand.position.y=-.19*reach
      const pumping=selected===3?.07*Math.sin(Math.PI*Math.min(1,Math.max(0,(.83-cycle)*1.8))):0
      current.hand.position.z=.175*reach+pumping
      if(current.pump)current.pump.position.z=pumping
      if(current.slide)current.slide.position.z=kick*.038
      flare.visible=flareTime>0
      flareTime-=dt
      light.intensity=flare.visible?.55:0
      sun.position.copy(sunDir).applyQuaternion(view.quaternion.clone().invert())
      sun.intensity=shade?.42:3.5
      camera.aspect=view.aspect
      camera.updateProjectionMatrix()
      if((selected===2||selected===5)&&aim>.83)return
      renderer.autoClear=false
      renderer.clearDepth()
      renderer.render(scene,camera)
      renderer.autoClear=true
    }
  }
}
