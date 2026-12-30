import {execFileSync} from 'node:child_process'
import {readFileSync} from 'node:fs'
import {read} from './seal.mjs'
const git=(...args)=>execFileSync('git',args,{encoding:'utf8'}).trim()
if(git('branch','--show-current')!=='main'||git('remote','get-url','origin')!=='https://github.com/HAHA03092006/a-little-graduation-gift.git') throw new Error('Vui lòng chạy từ kho Git gốc của khu vườn.')
if(git('diff','--cached','--name-only'))throw new Error('Có tệp khác đang chờ commit. Hãy kiểm tra Git trước.')
execFileSync(process.execPath,['tools/check.mjs'],{stdio:'inherit'})
const {invite,key}=read('keys')
const gate=readFileSync('public/vault/gate.json','utf8')
if(gate.includes(invite)||gate.includes(key))throw Error('Phát hiện dữ liệu riêng')
const {build}=await import('vite')
await build({logLevel:'error'})
git('add','--','public/vault')
if(git('diff','--cached','--name-only'))git('commit','-m','Cập nhật nội dung đã mã hóa của khu vườn')
execFileSync('git',['push','origin','main'],{stdio:'inherit'})
console.log('GitHub đã nhận nội dung. Theo dõi kết quả triển khai trong Actions.')

