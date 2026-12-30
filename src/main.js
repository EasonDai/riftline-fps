import {graphics} from './renderer.js'
import {connect,lan,shareBase} from './net.js'
import {audio} from './audio.js'
import {controls} from './controls.js'
import {getMode,weapons} from './arsenal.js'
import {playerName,STEP} from './match.js'
import { $,initUI,modal,notice,modePanel,mapPanel,joinPanel,showGuide,settingsPanel,lobby,results,safe } from './ui.js'

const defaults={name:'突击手'+Math.floor(Math.random()*900+100),quality:3,sens:80,volume:62,fov:69,mode:'team',map:'yard',fps:false}
const settings={...defaults}
try{Object.assign(settings,JSON.parse(localStorage.getItem('rift-v1')||'{}'))}catch{}
function save(){
  try{localStorage.setItem('rift-v1',JSON.stringify(settings))}catch{}
}
const sound=audio(settings)
let display,connection,state,me,id,code,solo=false,paused=false,ping=null,isJoining=false
let previousTime=performance.now(),lobbyKey='',lastVolume=62
const pending=[]
const playing=()=>state?.phase==='live'||state?.phase==='count'
const active=()=>playing()&&!paused
const keys=controls(settings,{notice,active,waiting:()=>isJoining||state?.phase==='lobby',
  index:()=>me?.weapon??0,pause,closeModal})
const invite=new URLSearchParams(location.search).get('room')?.toUpperCase()||''
const validCode=c=>/^[A-Z2-9]{6}$/.test(c)
initUI(settings)

const reloadButton=$(keys.touch?'touchReload':'manualReload')
function updateReload(p) {
  const w=weapons[p.weapon],ammo=p.mags[p.weapon]
  const status=!p.hp||p.throwLock>0?'blocked':p.reload>0?'busy':
    ammo===w.capacity?'full':!p.reserve[p.weapon]?'empty':
    ammo<=Math.ceil(w.capacity*.2)?'low':'ready'
  if(reloadButton.dataset.state!==status) {
    reloadButton.dataset.state=status
    reloadButton.disabled=status!=='ready'&&status!=='low'
    reloadButton.title=({full:'弹匣已满',empty:'备弹耗尽，寻找黄色补给箱',busy:'换弹中'})[status]??'换弹'
  }
  const label=status==='busy'?'换弹'+(keys.touch?'\n':' ')+(Math.ceil(p.reload*10)/10).toFixed(1)+'s':
    status==='empty'?'无备弹':'换弹'
  if(reloadButton.firstChild.textContent!==label)reloadButton.firstChild.textContent=label
  if(status==='busy')reloadButton.style.setProperty('--progress',Math.round(100*(1-p.reload/w.reload))+'%')
}

function closeModal(){
  if(isJoining){leave();return}
  $('modal').hidden=true
}
function pause(){
  if(!active())return
  paused=true
  keys.release()
  connection.pause(true)
  $('pauseInfo').textContent=solo?'练习已暂停':'比赛仍在进行 · '+code
  $('pause').hidden=false
  $('touch').hidden=true
  $('manualReload').hidden=true
  sound.ambience(false)
}
function resume(){
  if(!playing())return
  paused=false
  connection.pause(false)
  $('pause').hidden=true
  $('touch').hidden=!keys.touch
  $('manualReload').hidden=keys.touch
  keys.lock()
  previousTime=performance.now()
}
function leave(){
  connection?.close()
  connection=null
  state=me=id=ping=null
  lobbyKey=''
  paused=isJoining=false
  pending.length=0
  keys.release()
  sound.ambience(false)
  for(const element of ['manualReload','hud','modal','pause','lobby','result','touch'])$(element).hidden=true
  $('hub').hidden=false
  display.clear()
  display.menu()
}
function onState(snapshot){
  const next=snapshot.players.find(p=>p.id===id)
  if(!next)return
  const wasPlaying=playing()
  const changed=state?.phase!==snapshot.phase || state?.owner!==snapshot.owner
  state=snapshot;me=next
  if(changed && !(wasPlaying && playing())){
    isJoining=paused=false
    $('modal').hidden=true
    $('pause').hidden=true
    $('hub').hidden=true
    $('lobby').hidden=snapshot.phase!=='lobby'
    $('result').hidden=!['break','result'].includes(snapshot.phase)
    $('hud').hidden=!playing()
    $('touch').hidden=!playing()||!keys.touch
    $('manualReload').hidden=!playing()||keys.touch
    if(!playing()){
      keys.release()
      sound.ambience(false)
      display.clear()
      pending.length=0
    } else {
      if(snapshot.phase==='count'){
        keys.reset()
        previousTime=performance.now()
      }
      if(!keys.touch && !document.pointerLockElement){
        if(!document.hasFocus())pause()
        else if(!solo)notice('点击战场锁定鼠标 · Esc 打开菜单')
      }
    }
  }
  if(snapshot.phase==='lobby'){
    const signature=JSON.stringify([snapshot.players,snapshot.map,snapshot.mode,snapshot.fill,snapshot.owner])
    if(changed||lobbyKey!==signature){
      lobbyKey=signature
      display.menu(snapshot.map)
      lobby(snapshot,id,code)
    }
    return
  }
  if(!playing()){
    if(changed)results(snapshot,me,solo)
    if(snapshot.phase==='break'&&$('intervalTime'))$('intervalTime').textContent=Math.ceil(snapshot.time)
    return
  }
  while(pending.length && pending[0].seq<=me.ack)pending.shift()
  updateReload(me)
  for(const kind of ['frag','smoke']){
    const b=$('touch').querySelector('[data-touch="'+kind+'"]')
    b.disabled=!me[kind]||!!me.reload
  }
  display.update(snapshot,me,pending,keys)
}

function enter(kind,join=''){
  if(connection)return
  settings.name=playerName($('name').value)
  $('name').value=settings.name
  save()
  solo=kind==='solo'
  isJoining=true
  sound.unlock().catch(()=>notice('浏览器暂未启用音频'))
  if(solo)keys.lock()
  else modal(join?'正在加入房间':'正在创建房间','<p>'+(lan?'正在连接局域网主机…':'正在建立网页直连…')+'</p><button class="light" data-action="close">取消</button>',false)
  connection=connect({kind,name:settings.name,mode:settings.mode,map:settings.map,join,fill:true},{
    hello(msg){id=msg.id;code=msg.code},
    state:onState,ping:ms=>ping=Math.round(ms),
    notice:message=>{if(!playing())keys.release();notice(message)},fail:message=>{leave();notice(message)}
  })
}

async function copyInvite(){
  const link=location.protocol==='file:'?'https://EasonDai.github.io/riftline-fps/':shareBase()
  const url=link+'?room='+code
  try{
    await navigator.clipboard.writeText(url)
    notice('邀请链接已复制 · 房间码 '+code)
  }catch{
    modal('分享房间','<p>把下面的链接或房间码发给好友</p><input class="field" id="invite" readonly value="'+safe(url)+'"><p class="code">'+safe(code)+'</p>')
    $('invite').select()
  }
}

document.addEventListener('click',e=>{
  const button=e.target.closest('button[data-action]')
  if(!button)return
  const action=button.dataset.action,value=button.dataset.id
  if(!display)return
  switch(action) {
    case 'audio':
      if(settings.volume){lastVolume=settings.volume;settings.volume=0}
      else settings.volume=lastVolume
      initUI({...settings,name:$('name').value})
      sound.volume();save()
      break
    case 'guide':showGuide();break
    case 'settings':settingsPanel(settings);break
    case 'fullscreen':
      if(document.fullscreenElement)document.exitFullscreen()
      else if(document.documentElement.requestFullscreen)document.documentElement.requestFullscreen().catch(()=>notice('请通过浏览器菜单进入全屏'))
      else notice('请通过浏览器菜单进入全屏')
      break
    case 'maps':mapPanel(state?.map??settings.map);break
    case 'chooseMap':
      settings.map=value
      save()
      initUI(settings)
      if(state?.phase==='lobby')connection.send({t:'setup',map:value,mode:state.mode,fill:state.fill})
      else display.menu()
      closeModal()
      break
    case 'modes':modePanel(state?.mode??settings.mode);break
    case 'choose':
      settings.mode=getMode(value).id
      $('modeName').textContent=getMode(value).label
      save()
      if(state?.phase==='lobby')connection.send({t:'setup',mode:value,fill:state.fill})
      closeModal()
      break
    case 'solo':enter('solo');break
    case 'create':enter('web');break
    case 'join':joinPanel();break
    case 'enter':{
      const value=$('joinCode').value.trim().toUpperCase()
      if(!validCode(value)){notice('请输入六位有效房间码');return}
      enter('web',value)
      break
    }
    case 'side':connection.send({t:'side',team:Number(value)});break
    case 'copy':copyInvite();break
    case 'resume':resume();break
    case 'leave':leave();break
    case 'start':
      connection.send({t:'start'})
      if(!keys.touch && (solo||state?.fill||state?.players.length>=2))keys.lock()
      break
    case 'backLobby':connection.send({t:'lobby'});break
    case 'close':closeModal();break
  }
})
document.addEventListener('keydown',e=>{
  if(e.key==='Enter'&&e.target.id==='joinCode')document.querySelector('[data-action="enter"]')?.click()
})
document.addEventListener('input',e=>{
  const el=e.target
  if(el.id==='fill'){connection?.send({t:'setup',mode:state.mode,fill:el.checked});return}
  if(el.id==='name'){settings.name=el.value;save();return}
  if(el.id==='joinCode'){el.value=el.value.toUpperCase().replace(/[^A-Z0-9]/g,'');return}
  if(!['volume','sens','fov','fps','quality'].includes(el.id))return
  settings[el.id]=el.id==='fps'?el.checked:Number(el.value)
  if(el.nextElementSibling?.tagName==='OUTPUT')el.nextElementSibling.value=el.value
  if(el.id==='volume'){sound.volume();initUI(settings)}
  if(el.id==='quality'){display.resize();if(!playing())display.menu(state?.map??settings.map)}
  save()
})

window.addEventListener('resize',()=>{
  if(!display)return
  display.resize()
  if(!playing())display.menu(state?.map??settings.map)
})
window.addEventListener('pagehide',()=>connection?.close())
$('world').addEventListener('webglcontextlost',e=>{
  e.preventDefault()
  pause()
  notice('显卡上下文已丢失，请刷新页面恢复')
})
setInterval(()=>{
  if(!playing()||!connection||solo&&paused)return
  const cmd=keys.read(true)
  pending.push(cmd)
  if(pending.length>9)pending.shift()
  connection.send(cmd)
},STEP*1000)

function animate(now){
  requestAnimationFrame(animate)
  const delta=Math.max(0,(now-previousTime)/1000)
  previousTime=now
  if(!active()||document.hidden)return
  sound.ambience(true)
  display.draw(state,me,keys,Math.min(.09,delta),ping)
  display.sample(delta)
}

try{
  display=await graphics(settings,sound,keys.touch)
  window.ready=true
  $('loader').hidden=true
  if(validCode(invite))joinPanel(invite)
  requestAnimationFrame(animate)
}catch(e) {
  console.error(e)
  $('loadingText').textContent='无法启动三维画面。请开启硬件加速，并用支持 WebGL 2 的新版 Chrome、Edge 或 Safari 打开。'
  document.querySelector('.loadbar').hidden=true
}
