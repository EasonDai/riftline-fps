import {chromium} from 'playwright'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {strict as assert} from 'node:assert'
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
try {
  const page=await browser.newPage({offline:true,isMobile:true,hasTouch:true,viewport:{width:844,height:390}})
  const errors=new Set()
  page.on('pageerror',err=>errors.add(err.message))
  await page.goto(pathToFileURL(resolve('index.html')).href)
  await page.waitForFunction(()=>window.ready)
  await page.tap('.map')
  await page.tap('[data-id=dock]')
  await page.tap('[data-action=modes]')
  await page.tap('[data-id=zone]')
  await page.tap('[data-action=solo]')
  await page.waitForSelector('#touch',{state:'visible'})
  await page.waitForTimeout(3350)
  const tap=key=>page.tap('[data-touch="'+key+'"]')
  await tap('fire')
  await page.waitForTimeout(260)
  await tap('reload')
  await page.waitForTimeout(230)
  await page.screenshot({path:'/private/tmp/rift-touch.png'})
  await tap('weapon')
  await page.waitForTimeout(550)
  await tap('frag')
  await tap('menu')
  await page.waitForSelector('#pause',{state:'visible'})
  await page.tap('[data-action=resume]')
  await page.waitForTimeout(420)
  assert.equal(errors.size,0,[...errors].join(','))
  console.log('Touch gameplay, buttons and pause/resume passed')
}finally{await browser.close()}
