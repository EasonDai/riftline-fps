import {build} from 'esbuild'
import {readFile,writeFile,readdir} from 'node:fs/promises'

const assets={}
for(const [folder,mime] of [['art','image/webp'],['sfx','audio/mpeg']]){
  for(const file of await readdir('public/'+folder)){
    if(!/\.(webp|mp3)$/.test(file))continue
    const key=folder+'/'+file
    assets[key]='data:'+mime+';base64,'+await readFile('public/'+key,'base64')
  }
}

const bundle=await build({
  entryPoints:['src/main.js'],target:'es2022',write:false,
  bundle:true,format:'esm',minify:true,legalComments:'eof'
})
const shell=await readFile('src/shell.html','utf8')
const css=await readFile('src/style.css','utf8')
const script=bundle.outputFiles[0].text.replace(/<\/script/gi,'<\\/script')
const credits=await readFile('THIRD-PARTY.txt','utf8')+'\n'+await readFile('音效来源.md','utf8')
const html=shell.replace('</body>',()=>'<template id="credits">'+credits.replaceAll('&','&amp;').replaceAll('<','&lt;')+'</template>\n</body>').replace('/*STYLE*/',()=>css).replace('/*GAME*/',()=>
  'window.riftAssets='+JSON.stringify(assets)+';\n'+script)
await writeFile('index.html',html)
await build({entryPoints:['server.js'],platform:'node',target:'node20',outfile:'server.cjs',
  format:'cjs',footer:{js:'/* '+credits.replaceAll('*/','* /')+' */'},bundle:true,minify:true,external:['bufferutil','utf-8-validate'],legalComments:'eof'})
console.log('Standalone index.html · '+(Buffer.byteLength(html)/1048576).toFixed(2)+' MiB')
