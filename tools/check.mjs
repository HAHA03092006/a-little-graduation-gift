import assert from 'node:assert/strict'
import {albumSize} from './seal.mjs'
import {readFileSync, readdirSync,statSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
for (const root of ['src','tools']) for (const file of readdirSync(root)) {
  if(/\.m?js$/.test(file))execFileSync(process.execPath,['--check',root+'/'+file])
}
const path='public/vault/'
const gate=JSON.parse(readFileSync(path+'gate.json','utf8'))
assert.deepEqual(Object.keys(gate).sort(),['box','rounds','salt','slots'])
assert(gate.rounds>=600000&&gate.slots.length)
for (const slot of gate.slots) assert.equal(Buffer.from(slot,'base64').length,60)
const blobs=readdirSync(path).filter(n=>n!=='gate.json')
assert(blobs.length>=albumSize*2)
for (const file of blobs){
  assert(/^[a-f0-9]{24}\.bin$/.test(file))
  const head=readFileSync(path+file).subarray(0,8)
  assert(!['RIFF','GIF8','ID3'].includes(head.toString('ascii',0,4)))
  assert.notEqual(head.toString('hex',0,4),'89504e47')
  assert.notEqual(head.toString('hex',0,2),'ffd8')
}
const approved=['vault','garden.mp3','fx.mp3','sky.mp3','share.jpg','icon.png','tiny.png','touch.png','froggy.png','froggy.glb','bouquet.png','garden.webp','morning.webp']
for(const item of readdirSync('public'))assert(approved.includes(item),'Tệp ngoài danh sách công khai: '+item)
for(const f of approved)assert(statSync('public/'+f).isDirectory()||statSync('public/'+f).size>0)
console.log('Kiểm tra mã nguồn và định dạng dữ liệu thành công.')

