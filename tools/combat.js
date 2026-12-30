import {chromium} from 'playwright'
import {WebSocket} from 'ws'
import {strict as assert} from 'node:assert'
import {setTimeout as delay} from 'node:timers/promises'
import {route} from '../src/bots.js'
import {levelFor} from '../src/levels.js'
import {dist,angleDiff,visible} from '../src/physics.js'

const origin='http://127.0.0.1:8091'
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
const host=new WebSocket('ws://127.0.0.1:8091/match',{origin})
const send=m=>host.send(JSON.stringify(m))
let state,code,me,guest
const events=[],errors=new Set()
host.on('open',()=>send({t:'join',name:'North',mode:'intel',map:'sky',fill:false}))
host.on('message',raw=>{
  const msg=JSON.parse(raw.toString())
  if(msg.t==='hello')code=msg.code
  if(msg.t==='state'){
    state=msg.state
    me=state.players[0];guest=state.players[1]
    events.push(...state.events)
  }
})
async function until(check,label,wait=18000){
  const at=Date.now()
  while(!check()){
    if(errors.size || Date.now()-at>wait)throw Error(label+' '+[...errors]+' '+JSON.stringify([me,guest]))
    await delay(28)
  }
}
try {
  const page=await browser.newPage({viewport:{width:1152,height:720}})
  page.on('pageerror',err=>errors.add(err.message))
  page.on('console',m=>{if(m.type()==='error')errors.add(m.text().slice(0,320))})
  const shot=id=>page.screenshot({path:'/private/tmp/rift-'+id+'.png'})
  await page.addInitScript(()=>localStorage.setItem('rift-v1', JSON.stringify({quality:1,volume:32})))
  await until(()=>code,'no room')
  await page.goto(origin+'/?room='+code)
  await page.click('[data-action=enter]')
  await page.waitForSelector('#lobby .code')
  await until(()=>guest,'no guest')
  send({t:'start'})
  await page.waitForSelector('#hud',{state:'visible'})
  await page.mouse.click(608,300)
  await until(()=>state.phase==='live','not live')
  await delay(250)
  if(await page.isVisible('#pause'))await page.click('[data-action=resume]')
  await page.mouse.click(608,300)
  await until(()=>events.some(e=>e.type==='shot'&&e.from===guest.id),'no shot')
  await page.keyboard.press('r')
  await until(()=>guest.reload>0,'no reload')
  await shot('reload')
  console.log('Shot and manual reload passed')
  await until(()=>guest.reload===0,'stuck reload')
  for(const key of [4,5,6,7,1]){
    await page.keyboard.press(String(key))
    await until(()=>guest.weapon===key-1,'switch '+key)
    await delay(430)
    if(key!==1)await shot('gun'+key)
    await page.mouse.click(608,300)
    await delay(175)
  }
  console.log('All additional weapons selected',events.filter(e=>e.type==='shot').map(e=>e.weapon))
  await page.keyboard.press('g')
  await until(()=>state.devices.some(g=>g.kind==='frag'),'no grenade')
  await until(()=>events.some(e=>e.type==='frag'),'no blast')
  await page.keyboard.press('q')
  await until(()=>state.clouds.length,'no smoke')
  await delay(1050)
  await shot('smoke')
  console.log('Frag and smoke passed')
  const level=levelFor(state.map)
  const target={x:0,z:-26,y:0}
  const path=route(me,target,level)
  let seq=0
  await until(()=>{
    while(path.length&&dist(me,path.at(-1))<.42)path.pop()
    if(!path.length){send({t:'input',seq:++seq});return true}
    const node=path.at(-1)
    send({t:'input',yaw:Math.atan2(me.x-node.x,me.z-node.z),dz:1,seq:++seq})
    return false
  },'walk',30000)
  // Place the human player in the same open spawn lane as the test opponent.
  const path2=route(me,{x:guest.x,z:guest.z,y:0},level)
  await until(()=>{
    if(dist(me,guest)<4.4 && visible(me,guest,level)){
      send({t:'input',yaw:Math.atan2(me.x-guest.x,me.z-guest.z),seq:++seq})
      return true
    }
    while(path2.length && dist(me,path2.at(-1))<.41)path2.pop()
    const node=path2.at(-1)??guest
    send({t:'input',yaw:Math.atan2(me.x-node.x,me.z-node.z),dz:1,seq:++seq})
    return false
  },'approach',36000)
  await delay(600)
  const targetYaw=Math.atan2(guest.x-me.x,guest.z-me.z)
  const steer=async()=>{
    const yaw=angleDiff(targetYaw,guest.yaw),pitch=-.07-guest.pitch
    await page.evaluate(({x,y})=>document.dispatchEvent(new MouseEvent('mousemove',{movementX:x,movementY:y,bubbles:true})),{x:Math.round(-yaw/.00184),y:Math.round(-pitch/.00184)})
    await delay(220)
  }
  await steer()
  await steer()
  console.log('Aligned',targetYaw,guest.yaw,'distance',dist(me,guest))
  await shot('standing')
  await page.mouse.down()
  await until(()=>!me.hp,'no hit',4000)
  await page.mouse.up()
  await delay(900)
  await shot('fallen')
  assert.equal(guest.kills,1)
  await until(()=>me.hp>0,'no respawn')
  assert.equal(errors.size,0)
  console.log('Kill, visible knockdown and respawn passed')
}finally{
  host.close()
  await browser.close()
}
