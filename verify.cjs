// Clean build and tests. Native Canvas is used solely for screenshots.
const {execFileSync}=require('node:child_process')
const path=require('node:path')
const fs=require('node:fs')
process.chdir(__dirname)
function run(file){
 execFileSync(process.execPath,[file],{stdio:'inherit'})
}
run('tests/probe.cjs')
run('build.cjs')
try{require.resolve('@napi-rs/canvas')}catch{
 const out=path.resolve('build/native')
 fs.mkdirSync(out,{recursive:true})
 const npm=process.platform==='win32'?'npm.cmd':'npm'
 execFileSync(npm,['install','--ignore-scripts','--no-audit','--no-fund','--no-save','--prefix','build/native','--cache','build/npm-cache','@napi-rs/canvas@0.1.100'],{stdio:'inherit',shell:process.platform==='win32'})
 process.env.NODE_PATH=path.join(out,'node_modules')
}
run('tests/screen.cjs')
run('tests/layers.cjs')
run('tests/touch.cjs')
run('tests/adventure.cjs')
run('tests/sandbox.cjs')
run('tests/machines.cjs')
run('tests/play.cjs')
run('tests/recovery.cjs')
run('tests/software.cjs')
run('tests/intro.cjs')
run('tests/fuzz.cjs')
run('tests/lessons.cjs')
run('tests/benchmark.cjs')
execFileSync(process.execPath,['tests/benchmark.cjs','--layers'],{stdio:'inherit'})
console.log('Build and automated checks passed. Hardware and novice trials require separate evidence.')
