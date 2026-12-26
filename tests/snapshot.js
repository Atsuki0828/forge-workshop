let original=scene(),p=original.parts[0]
thread(p,[25,0,0],9,1)
let save=serialize(original)
let copy=snapshot(original)
assert.equal(copy.parts[0].cells,p.cells)
copy.parts[0].T[0]=120
copy.parts[0].pos[0]=10
copy.parts[0].history.push('test')
copy.parts[0].hard[0]=200
copy.video.next={width:1}
copy.parts[0].cells=slice(copy.parts[0].cells,X,-20)
assert.equal(serialize(original),save)
let g=raster(80,60)
g.look([10,5,5],O);g.block(0,0,0,4,4,4,0x112233)
let b=g.save(),expected=g.pixels.slice()
g.look([5,5,1],O);g.load(b)
assert.deepEqual(g.pixels,expected)
assert.equal(g.save(b),b)
console.log('geometry snapshot isolation and reusable depth target OK')
