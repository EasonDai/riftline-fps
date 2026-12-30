// Verify the clickable desktop control in browsers which deny pointer lock.
import {chromium} from 'playwright'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {strict as assert} from 'node:assert'

const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
try {
  const page=await browser.newPage({offline:true,viewport:{width:1080,height:690}})
  const errors=[]
  page.on('pageerror',err=>errors.push(err.message))
  await page.addInitScript(()=>{
    localStorage.setItem('rift-v1',JSON.stringify({quality:0,volume:0,map:'sky'}))
    HTMLCanvasElement.prototype.requestPointerLock=()=>Promise.reject(new Error('Pointer lock declined'))
  })
  await page.goto(pathToFileURL(resolve('index.html')).href)
  await page.waitForFunction(()=>window.ready)
  await page.click('[data-action=solo]')
  const reload=page.locator('#manualReload')
  const wait=state=>page.waitForSelector('#manualReload[data-state="'+state+'"]',{timeout:6500})
  await wait('full')
  assert.equal(await reload.isDisabled(),true)
  await page.waitForTimeout(3350)
  await page.mouse.click(512,320)
  await wait('ready')
  await reload.click()
  await wait('busy')
  assert.match(await reload.textContent(),/换弹 \d\.\ds/)
  await page.keyboard.press('2')
  await wait('full')
  await page.keyboard.press('1')
  await wait('ready')
  await page.keyboard.press('r')
  await wait('busy')
  await wait('full')
  assert.deepEqual(errors,[])
  console.log('Offline drag mode, click reload, cancel, keyboard reload and refill passed')
} finally {await browser.close()}
