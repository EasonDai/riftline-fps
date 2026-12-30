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
  const reloadState=state=>page.waitForSelector('#touchReload[data-state="'+state+'"]',{timeout:6000})
  await reloadState('full')
  await tap('fire')
  await reloadState('ready')
  await tap('reload')
  await reloadState('busy')
  assert.match(await page.textContent('#touchReload'),/换弹\s*\d\.\ds/)
  await page.waitForTimeout(460)
  await page.screenshot({path:'/private/tmp/rift-touch.png'})
  await reloadState('full')
  await tap('weapon')
  await page.waitForTimeout(550)
  await tap('frag')
  await tap('menu')
  await page.waitForSelector('#pause',{state:'visible'})
  await page.tap('[data-action=resume]')
  await page.waitForTimeout(420)
  for(const [width,height] of [[844,390],[740,360],[667,375],[568,320]]){
    await page.setViewportSize({width,height})
    const overlaps=await page.evaluate(()=>{
      const buttons=[...document.querySelectorAll('#touch button,#stick')]
      const pairs=[]
      for(const [i,b] of buttons.entries())for(const other of buttons.slice(i+1)){
        const a=b.getBoundingClientRect(),c=other.getBoundingClientRect()
        if(Math.hypot(a.x+a.width/2-c.x-c.width/2,a.y+a.height/2-c.y-c.height/2)<(a.width+c.width)/2)
          pairs.push([b.dataset.touch,other.dataset.touch])
      }
      return pairs
    })
    assert.deepEqual(overlaps,[],'Overlapping touch controls at '+width+'px '+JSON.stringify(overlaps))
  }
  assert.equal(errors.size,0,[...errors].join(','))
  console.log('Touch reload countdown, refill, pause/resume and control spacing passed')
}finally{await browser.close()}
