const fs=require('node:fs'),vm=require('node:vm'),read=f=>fs.readFileSync(f,'utf8')
const src=read('data/materials.js')+'
'+read('data/treatment.js')+'
'+['core','process','toolpath','seam','heat','mechanics','strength','circuit','world','shape','render','gizmo','help','touch','wild','land','adventure','game'].map(n=>'src/'+n+'.js').map(read).join('
')
for(const f of fs.readdirSync('tests').filter(x=>x.endsWith('.js')).sort())vm.runInNewContext(src+'\n'+read('tests/'+f),{console,structuredClone,assert:require('node:assert/strict'),performance},{filename:f})
fs.mkdirSync('build',{recursive:true})
fs.writeFileSync('build/Forge.html','<!doctype html><html lang="ja"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>FORGE | 風の開拓地</title><style>*{margin:0}body{overflow:hidden;background:#151d24}canvas{display:block;width:100vw;height:100vh}</style><canvas id="screen"></canvas><script>\n'+src+'\n</script></html>')
