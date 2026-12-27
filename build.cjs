const fs=require('node:fs'),vm=require('node:vm'),read=f=>fs.readFileSync(f,'utf8')
const src=read('data/materials.js')+'\n'+read('data/treatment.js')+'\n'+['core','process','toolpath','seam','heat','mechanics','strength','circuit','world','shape','render','gizmo','help','touch','wild','assets','models','fx','view3d','audio','adventure','game'].map(n=>'src/'+n+'.js').map(read).join('\n')
for(const f of fs.readdirSync('tests').filter(x=>x.endsWith('.js')).sort())vm.runInNewContext(src+'\n'+read('tests/'+f),{console,structuredClone,assert:require('node:assert/strict'),performance},{filename:f})
fs.mkdirSync('build',{recursive:true})
// Images dropped into assets/ are listed in the page; three.js is inlined so the game needs no network.
const images=fs.existsSync('assets')?fs.readdirSync('assets').filter(f=>/\.(png|jpe?g|webp)$/i.test(f)).sort():[]
const three='/*! three.js r180, MIT License, Copyright 2010-2025 Three.js Authors (vendor/three.LICENSE.txt) */\n'+read('vendor/three.min.js')
fs.writeFileSync('build/Forge.html','<!doctype html><html lang="ja"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover"><title>FORGE | 風の開拓地</title><style>*{margin:0}body{overflow:hidden;background:#151d24;overscroll-behavior:none}canvas{display:block;width:100vw;height:100vh;height:100dvh}</style><canvas id="screen"></canvas><script id="three">\n'+three+'\n</script><script>\nconst assetFiles='+JSON.stringify(images)+'\n'+src+'\n</script></html>')
