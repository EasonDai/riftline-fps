import {chromium} from 'playwright'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {strict as assert} from 'node:assert'
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({offline:true,viewport:{width:1296,height:810}})
  const errors=new Set()
  page.on('pageerror',e=>errors.add(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.add(m.text().slice(0,600))})
  await page.goto(pathToFileURL(resolve('index.html')).href)
  await page.waitForFunction(()=>window.ready)
  for(const id of ['sky','dock','sand','yard']){
    await page.click('.map')
    await page.click('[data-id="'+id+'"]')
    await page.waitForTimeout(360)
    await page.screenshot({path:'/private/tmp/rift-'+id+'.png'})
    console.log(id,await page.textContent('#mapName'),[...errors])
    assert.equal(errors.size,0)
  }
}finally{await browser.close()}
