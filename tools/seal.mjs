// Chỉ chạy trên máy của người tặng. Không đưa thư mục private-garden vào Git.
import {readFileSync,writeFileSync,mkdirSync,existsSync,copyFileSync} from 'node:fs'
import {createCipheriv,pbkdf2Sync,randomBytes,createHash} from 'node:crypto'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
export const home=resolve('../private-garden')
export const albumSize=114
export const read=name=>JSON.parse(readFileSync(home+'/'+name+'.json','utf8'))
const b64=data=>data.toString('base64')
const pack=(key,data,aad)=>{
  const iv=randomBytes(12), cipher=createCipheriv('aes-256-gcm',key,iv)
  cipher.setAAD(Buffer.from(aad))
  return Buffer.concat([iv,cipher.update(data),cipher.final(),cipher.getAuthTag()])
}
export function seal(config=read('content'),refresh=false) {
  const {invite,key}=read('keys'), secret=Buffer.from(key,'base64')
  if(secret.length!==32||invite.length!==43)throw Error('Cần khóa riêng 32 byte')
  const {passwords,...content}=structuredClone(config)
  if(!passwords.length||passwords.some(p=>!p||typeof p!=='string')||new Set(passwords).size!==passwords.length)throw Error('Mật khẩu trống hoặc bị trùng')
  const ids=new Set(content.photos.map(p=>p.id))
  if(content.letterPhoto && !ids.has(content.letterPhoto))throw Error('Kiểm tra mã ảnh cạnh phong thư')
  if(ids.size!==albumSize||content.photos.length!==albumSize||[...ids].some(x=>!/^([GT])[1-9]\d{0,2}$/.test(x)))throw Error('Kiểm tra danh sách ảnh')
  if(![...content.hero,...content.favorite,content.cover,...content.pages.flatMap(page=>page.slice(2))].every(id=>ids.has(id))||content.hero.length<12||content.favorite.length<2)throw Error('Kiểm tra ảnh được chọn, cần ít nhất 12 ảnh cho trang chính')
  const folder='public/vault'
  mkdirSync(folder,{recursive:true})
  for(const photo of content.photos){
    for(const size of ['thumb','full']){
      const source=readFileSync(home+'/'+size+'/'+photo.id+'.webp')
      const hash=createHash('sha256').update(source).update(secret).update(size+photo.id).digest('hex').slice(0,24)
      const output=folder+'/'+hash+'.bin'
      if(!existsSync(output)||refresh)writeFileSync(output,pack(secret,source,hash))
      photo[size]=hash
    }
  }
  if (content.music!=='garden.mp3'){
    if(!/^[a-z0-9_-]+\.mp3$/i.test(content.music))throw Error('Tên nhạc phải là tệp MP3 trong private-garden')
    const bytes=readFileSync(home+'/'+content.music)
    if(bytes.length>30000000)throw Error('Tệp nhạc quá lớn')
    const id=createHash('sha256').update(bytes).update(secret).digest('hex').slice(0,24)
    writeFileSync(folder+'/'+id+'.bin',pack(secret,bytes,id))
    content.music=id
  }
  const salt=randomBytes(24), rounds=600000
  const slots=passwords.map(pass=>b64(pack(pbkdf2Sync(invite+'|'+pass,salt,rounds,32,'sha256'),secret,'key')))
  writeFileSync(folder+'/gate.json',JSON.stringify({salt:b64(salt),rounds,slots,box:b64(pack(secret,Buffer.from(JSON.stringify(content)),'garden'))}))
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href)seal()

