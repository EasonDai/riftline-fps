import {clamp} from './physics.js'
import {weapons} from './arsenal.js'
import {$} from './ui.js'

export function controls(settings,hooks) {
  const keys=new Set()
  const touch=matchMedia('(pointer: coarse)').matches || (navigator.maxTouchPoints>0 && !matchMedia('(pointer: fine)').matches)
  const pad=$('touch'),stick=$('stick')
  const sticks={x:0,z:0}
  let stickId,dragId,lastX,lastY,mouseDrag=false,pending=false,locked=false,dragMode=false
  let shot=false,ads=false,duck=false,jump=false,reload=false,tap=false,weapon,device,tab=false
  let yaw=0,pitch=0,driftX=0,driftY=0,center=0,seq=0
  const panel=()=>!$('modal').hidden||!$('pause').hidden
  function aim(x,y){
    const speed=settings.sens*.000023*(ads?1/weapons[hooks.index()].zoom:1)
    yaw-=x*speed
    pitch=clamp(pitch-y*speed,-1.45,1.45)
    driftX=clamp(driftX+x*.00008,-.018,.018)
    driftY=clamp(driftY-y*.00008,-.018,.018)
  }
  function reset() {
    shot=ads=duck=jump=reload=tap=tab=mouseDrag=false
    device=weapon=stickId=dragId=undefined
    keys.clear()
    sticks.x=sticks.z=0
    stick.firstChild.style.transform=''
    for(const b of pad.querySelectorAll('button'))b.classList.remove('pressed')
  }
  function lock() {
    if(touch||document.pointerLockElement||pending)return
    pending=true
    const fail=()=>{
      if(!pending)return
      pending=false
      dragMode=true
      if(hooks.active())hooks.notice('鼠标未锁定，右键拖动瞄准，左键开火')
    }
    try{ $('world').requestPointerLock()?.catch(fail) }catch{fail()}
    setTimeout(fail,1400)
  }
  function release(){
    pending=false
    locked=false
    if(document.pointerLockElement)document.exitPointerLock()
    reset()
  }
  document.addEventListener('pointerlockchange',()=>{
    pending=false
    if(document.pointerLockElement) {
      if(!hooks.active()&& !hooks.waiting()){document.exitPointerLock();return}
      locked=true
      dragMode=false
    } else if(locked) {
      locked=false
      if(hooks.active())hooks.pause()
    }
  })
  window.addEventListener('blur',()=>{
    reset()
    if(hooks.active())hooks.pause()
  })
  $('manualReload').addEventListener('click',()=>{if(hooks.active())reload=true})
  document.addEventListener('keydown',e=>{
    if(e.code==='Escape'){
      if(!$('modal').hidden)hooks.closeModal()
      else if(hooks.active()&&!document.pointerLockElement)hooks.pause()
      return
    }
    if(!hooks.active()||panel())return
    if(['Space','Tab','ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.code))e.preventDefault()
    if(e.repeat)return
    keys.add(e.code)
    if(e.code==='Tab')tab=true
    if(e.code==='Space')jump=true
    if(e.code==='KeyR')reload=true
    if(e.code==='KeyG')device='frag'
    if(e.code==='KeyQ')device='smoke'
    if(/^Digit[1-7]$/.test(e.code))weapon=Number(e.code.slice(-1))-1
  })
  document.addEventListener('keyup',e=>{
    keys.delete(e.code)
    if(e.code==='Tab')tab=false
  })
  document.addEventListener('wheel',e=>{
    if(hooks.active()&&!panel())weapon=(hooks.index()+(e.deltaY>0?1:weapons.length-1))%weapons.length
  },{passive:true})
  document.addEventListener('contextmenu',e=>{if(hooks.active())e.preventDefault()})
  document.addEventListener('mousemove',e=>{
    if(!hooks.active()||panel()||(!document.pointerLockElement&&!mouseDrag))return
    aim(e.movementX,e.movementY)
  })
  document.addEventListener('mousedown',e=>{
    if(!hooks.active()||panel()||touch||e.target.closest('button'))return
    if(!document.pointerLockElement){
      mouseDrag=true
      if(!dragMode){lock();return}
    }
    if(e.button===0)tap=shot=true
    if(e.button===2)ads=true
  })
  document.addEventListener('mouseup',e=>{
    mouseDrag=dragMode && !!(e.buttons&3)
    if(e.button===0)shot=false
    if(e.button===2)ads=false
  })
  function stickInput(e) {
    const b=stick.getBoundingClientRect()
    let x=e.clientX-b.left-b.width/2,y=e.clientY-b.top-b.height/2
    const r=Math.max(39,Math.hypot(x,y))
    sticks.x=x/r;sticks.z=-y/r
    stick.firstChild.style.transform='translate('+sticks.x*35+'px,'+(-sticks.z*35)+'px)'
  }
  pad.addEventListener('pointerdown',e=>{
    if(!hooks.active())return
    e.preventDefault()
    const b=e.target.closest('button'),action=b?.dataset.touch
    if(b?.disabled)return
    if(action==='menu'){hooks.pause();return}
    pad.setPointerCapture(e.pointerId)
    if(stick.contains(e.target)){
      stickId=e.pointerId
      stickInput(e)
      return
    }
    if(action==='fire')tap=shot=true
    if(action==='ads'){ads=!ads;b.classList.toggle('pressed',ads)}
    if(action==='jump')jump=true
    if(action==='crouch'){duck=!duck;b.classList.toggle('pressed',duck)}
    if(action==='reload')reload=true
    if(action==='frag'||action==='smoke')device=action
    if(action==='weapon')weapon=(hooks.index()+1)%weapons.length
    if(action==='board')tab=true
    if(!action||action==='fire'){
      dragId=e.pointerId;lastX=e.clientX;lastY=e.clientY
    }
    if(b)b.dataset.pointer=e.pointerId
  })
  pad.addEventListener('pointermove',e=>{
    if(stickId===e.pointerId)stickInput(e)
    if(dragId===e.pointerId){
      aim((e.clientX-lastX)*2.2,(e.clientY-lastY)*2.2)
      lastX=e.clientX;lastY=e.clientY
    }
  })
  function up(e) {
    if(e.pointerId===stickId){
      stickId=undefined
      sticks.x=sticks.z=0
      stick.firstChild.style.transform=''
    }
    if(dragId===e.pointerId)dragId=undefined
    const b=pad.querySelector('[data-pointer="'+e.pointerId+'"]')
    if(b?.dataset.touch==='fire')shot=false
    if(b?.dataset.touch==='board')tab=false
    if(b)delete b.dataset.pointer
  }
  pad.addEventListener('pointerup',up)
  pad.addEventListener('pointercancel',up)

  function read(pop=false) {
    const result={t:'input',dx:sticks.x+Number(keys.has('KeyD'))-Number(keys.has('KeyA')),
      dz:sticks.z+Number(keys.has('KeyW'))-Number(keys.has('KeyS')),
      fire:shot,ads,crouch:duck||keys.has('KeyC')||keys.has('ControlLeft'),
      sprint:keys.has('ShiftLeft')||keys.has('ShiftRight')||sticks.z>.92,
      jump,reload,tap,yaw,pitch,weapon,device,seq}
    if(pop){jump=reload=tap=false;weapon=device=undefined;seq++}
    return result
  }
  return {touch,lock,release,reset,read,
    orient(p){yaw=p.yaw;pitch=p.pitch;center=0},
    recoil(w,burst=0,crouch=false) {
      const amount=w.recoil*(ads?.68:1)*(crouch?.71:1)*(1+Math.min(burst*.055,.52))
      pitch=clamp(pitch+amount,-1.45,1.45)
      center+=amount*.77
      yaw+=(Math.sin(burst*.83+hooks.index())*.35+(Math.random()-.5)*.4)*amount
    },
    frame(dt) {
      driftX*=Math.exp(-dt*11);driftY*=Math.exp(-dt*11)
      const fall=center*(1-Math.exp(-dt*8))
      pitch=clamp(pitch-fall,-1.45,1.45);center-=fall
      return {yaw,pitch,ads,lookX:driftX,lookY:driftY,board:tab}
    }
  }
}
