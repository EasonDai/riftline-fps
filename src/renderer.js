import * as T from 'three'
import {materials} from './geometry.js'
import {sky,ridges,sunDir} from './sky.js'
import {weather,wetRoad} from './weather.js'
import {finish} from './finish.js'
import {foliage} from './foliage.js'
import {yard} from './yard.js'
import {levelFor} from './levels.js'
import {architecture} from './architecture.js'
import {viewModel} from './weapon.js'
import {weapons} from './arsenal.js'
import {actors} from './actors.js'
import {effects} from './effects.js'
import {hud} from './hud.js'
import {eye,wallDistance,dist,move} from './physics.js'
import {$} from './ui.js'
import {STEP} from './match.js'

export async function graphics(settings,sound,touch){
  const renderer=new T.WebGLRenderer({canvas:$('world'),antialias:true,alpha:false,powerPreference:'high-performance'})
  renderer.toneMapping=T.ACESFilmicToneMapping
  renderer.toneMappingExposure=1.03
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFSoftShadowMap
  renderer.shadowMap.autoUpdate=false
  renderer.shadowMap.needsUpdate=true
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(69,innerWidth/innerHeight,.04,260)
  camera.rotation.order='YXZ'
  const [m,sun]=await Promise.all([materials(),sky(scene,renderer)])
  sun.shadow.mapSize.setScalar(touch?1024:2048)
  await weather(m)
  const stages=new Map()
  let arena
  function selectMap(id) {
    const next=levelFor(id)
    if(arena===next)return
    arena=next
    let stage=stages.get(next.id)
    if(!stage) {
      stage=new T.Group()
      if(next.id==='yard'){
        ridges(stage,m)
        yard(stage,m)
        foliage(stage)
      }else{
        if(next.id==='sand')ridges(stage,m)
        architecture(stage,m,next)
      }
      stages.set(next.id,stage)
      scene.add(stage)
    }
    for(const entry of stages.values())entry.visible=entry===stage
    sun.userData.apply(next.id)
    fx.resetMap(next)
  }
  const reflect=wetRoad(scene,renderer,m.grit)
  const post=finish(renderer,camera)
  const vm=viewModel(renderer,scene,m)
  const models=actors(scene),fx=effects(scene),overlay=hud($('hud'))
  const footsteps=new Map()
  let level=2,life=-1,shownWeapon=-1,lastQuality=-1
  let player=null,stride=0,swap=0,spread=0,eyeHeight=1.61,zoom=1
  let frameCount=0,samplePeriod=0,fps=0,slowSamples=0,fastSamples=0
  function resize(next) {
    if(lastQuality!==settings.quality){
      lastQuality=settings.quality
      level=settings.quality===3?(touch?1:2):settings.quality
    }
    if(next!==undefined)level=next
    const budget=[710000,1250000,2320000][level]
    const ratio=Math.min(window.devicePixelRatio||1,Math.sqrt(budget/(innerWidth*innerHeight)),[.85,1.15,1.5][level])
    renderer.setPixelRatio(ratio)
    renderer.setSize(innerWidth,innerHeight,false)
    camera.aspect=innerWidth/innerHeight
    camera.updateProjectionMatrix()
    post.resize(level)
    overlay.resize(Math.min(window.devicePixelRatio||1,2))
  }
  function world(){
    if(level>0){
      reflect(camera,level===2&&(arena.id==='yard'||arena.id==='dock'))
      post.draw(scene)
    }else{
      reflect(camera,false)
      renderer.render(scene,camera)
    }
  }
  function menu(id=settings.map) {
    selectMap(id)
    const [x,y,z,yaw,pitch]=arena.view
    camera.position.set(x,y,z)
    camera.rotation.set(pitch,yaw,0,'YXZ')
    camera.fov=69
    camera.updateProjectionMatrix()
    vm.select(0)
    world()
    vm.draw(.65,camera)
  }
  function clear() {
    models.clear()
    fx.clear()
    overlay.reset()
    life=-1
    player=null
    shownWeapon=-1
    footsteps.clear()
  }
  function update(state,me,pending,keys) {
    selectMap(state.map)
    if(me.life!==life || !player) {
      life=me.life
      keys.orient(me)
      eyeHeight=eye(me)
      player={...me}
      pending.length=0
      spread=stride=swap=0
    }
    const now={...me}
    if(me.hp && state.phase==='live'){
      for(const cmd of pending)move(now,cmd,STEP,arena)
    }
    const snap=dist(player,now)>1.42 || !me.hp || state.phase!=='live'
    const x=player.x,z=player.z
    Object.assign(player,now)
    if(!snap){
      player.x=x+(now.x-x)*.51
      player.z=z+(now.z-z)*.51
    }
    if(shownWeapon!==me.weapon){
      if(shownWeapon!==-1)swap=1
      shownWeapon=me.weapon
      vm.select(me.weapon)
    }
    for(const p of state.players) {
      if(!p.hp)continue
      const prev=footsteps.get(p.id)
      let walked=0
      if(prev && prev.life===p.life && p.y<=.02 && !p.crouch) {
        walked=prev.walked+dist(prev,p)
        if(walked>1.82) {
          if(dist(p,me)<21)sound.step(p.sprint?7:4,p,me)
          walked=0
        }
      }
      footsteps.set(p.id,{x:p.x,z:p.z,life:p.life,walked})
    }
    for(const e of state.events) {
      const src=state.players.find(p=>p.id===e.from),target=state.players.find(p=>p.id===e.target)
      if(!src||src.x===undefined)continue
      sound.event(e,src,me)
      overlay.event(e,src,target,me)
      if(e.type==='frag')fx.explosion(e)
      if(e.type==='shot'){
        const own=e.from===me.id
        fx.shot(e,src,own)
        if(own) {keys.recoil(weapons[e.weapon],e.burst,me.crouch);vm.fire();spread=Math.min(16,spread+7)}
        else models.flash(e.from)
      }
    }
  }
  function draw(state,me,keys,dt,ping){
    if(!player)return
    const view=keys.frame(dt),input=keys.read()
    const weapon=weapons[me.weapon]
    const ads=view.ads && !me.reload && !me.sprint && me.hp>0
    const speed=me.hp && state.phase==='live' ? Math.min(1,Math.hypot(input.dx,input.dz))*(me.crouch?2.2:me.sprint?7:4.8):0
    for(let left=dt;left>0 && state.phase==='live' && me.hp;left-=STEP)move(player,input,Math.min(STEP,left),arena)
    stride+=speed*dt*2.4
    const sway=ads?.13:1
    const bob=Math.sin(stride*2)*speed*.0033*sway
    eyeHeight+=(eye(player)-eyeHeight)*(1-Math.exp(-dt*22))
    camera.position.set(player.x,me.hp?eyeHeight+bob:me.y+.69,player.z)
    camera.rotation.set(view.pitch,view.yaw,Math.sin(stride)*speed*.0011*sway,'YXZ')
    zoom+=((ads?weapon.zoom:1)-zoom)*(1-Math.exp(-dt*19))
    camera.fov=2*Math.atan(Math.tan(settings.fov*Math.PI/360)/zoom)*180/Math.PI+(me.sprint?4:0)
    camera.updateProjectionMatrix()
    models.update(state,me,dt,arena)
    fx.update(state,dt)
    world()
    swap=Math.max(0,swap-4*dt)
    spread*=Math.exp(-dt*8)
    if(me.hp)vm.draw(dt,camera,{...view,ads,moving:speed,sprint:me.sprint,swap,throwTime:me.throwLock,
      reload:me.reload>0?1-me.reload/weapon.reload:0,shade:wallDistance(camera.position,sunDir,48,0,arena)<48})
    overlay.draw(state,{...me,x:player.x,z:player.z,yaw:view.yaw},camera,
      {dt,ads,spread:spread+speed*.78,board:view.board,ping,touch,fps:settings.fps?fps:0})
  }
  function sample(seconds) {
    frameCount++;samplePeriod+=seconds
    if(samplePeriod<1)return
    fps=Math.round(frameCount/samplePeriod)
    frameCount=samplePeriod=0
    if(settings.quality!==3)return
    slowSamples=fps<36?slowSamples+1:0
    fastSamples=fps>58?fastSamples+1:0
    if(slowSamples>=2 && level>0){resize(level-1);slowSamples=fastSamples=0}
    else if(fastSamples>=15 && level<2 && !touch){resize(level+1);slowSamples=fastSamples=0}
  }
  resize()
  menu()
  return {clear,menu,update,draw,sample,resize}
}
