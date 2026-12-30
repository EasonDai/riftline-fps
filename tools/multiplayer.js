// Exercise the actual HTML through two isolated Chromium profiles.
// Start the local server first, or pass the published Pages URL to test WebRTC.
import {chromium} from 'playwright'
import {strict as assert} from 'node:assert'
const url=process.argv[2]??'http://127.0.0.1:8091/'
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows']})
const errors=[]
const peers=[]
try{
  for(const name of ['Ridge','Delta']) {
    const page=await browser.newPage({viewport:{width:960,height:620}})
    peers.push(page)
    page.setDefaultTimeout(25000)
    page.on('pageerror',err=>{if(!errors.length)errors.push(err.message)})
    page.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,260))})
    await page.addInitScript(()=>localStorage.setItem('rift-v1', JSON.stringify({quality:0,volume:0})))
    await page.goto(url,{waitUntil:'domcontentloaded',timeout:60000})
    await page.waitForFunction(()=>window.ready)
    await page.fill('#name',name)
    console.log(name,'loaded')
  }
  const [host,guest]=peers
  await host.click('[data-action=create]')
  await host.waitForSelector('#lobby .code')
  const code=await host.textContent('#lobby .code')
  console.log('Room created')
  await guest.click('[data-action=join]')
  await guest.fill('#joinCode',code)
  await guest.click('[data-action=enter]')
  await guest.waitForSelector('#lobby .code')
  await host.waitForFunction(()=>document.querySelector('#lobby').textContent.includes('Delta'))
  assert.match(await guest.textContent('#lobby'),/Ridge/)
  console.log('Bidirectional lobby state received')
  await host.uncheck('#fill')
  await guest.waitForFunction(()=>document.querySelector('#fill')?.checked===false)
  await host.screenshot({path:'/private/tmp/rift-lobby.png'})
  await host.click('[data-action=start]')
  await Promise.all(peers.map(p=>p.waitForSelector('#hud',{state:'visible'})))
  await guest.waitForTimeout(3300)
  await guest.bringToFront()
  if(await guest.isVisible('#pause'))await guest.click('[data-action=resume]')
  await guest.mouse.click(451,311)
  await guest.keyboard.down('w')
  await guest.mouse.down()
  await guest.waitForTimeout(610)
  await guest.keyboard.up('w')
  await guest.mouse.up()
  await guest.waitForSelector('#manualReload[data-state=ready]',{timeout:8000})
  await guest.keyboard.press('r')
  await guest.waitForSelector('#manualReload[data-state=busy]',{timeout:8000})
  await guest.waitForSelector('#manualReload[data-state=full]',{timeout:8000})
  console.log('Guest shots and server-confirmed reload passed')
  await guest.screenshot({path:'/private/tmp/rift-guest.png'})
  await guest.close()
  await host.waitForSelector('#lobby .code')
  assert.doesNotMatch(await host.textContent('#lobby'),/Delta/)
  assert.deepEqual(errors,[])
  console.log('Both entered gameplay. Disconnect and lobby return passed.')
} catch(e) {
  for(const p of peers)if(!p.isClosed())console.log(await p.locator('#toast').textContent().catch(()=>''), (await p.locator('body').innerText().catch(()=>'' )).slice(0,300))
  console.error(errors)
  throw e
} finally {await browser.close()}
