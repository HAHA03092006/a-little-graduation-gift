const utf8=new TextEncoder()
const bytes=str=>Uint8Array.from(atob(str),c=>c.charCodeAt(0))
const importKey=raw=>crypto.subtle.importKey('raw',raw,'AES-GCM',false,['decrypt'])
const decrypt=(key,msg,aad)=>crypto.subtle.decrypt({name:'AES-GCM',iv:msg.subarray(0,12),additionalData:utf8.encode(aad)},key,msg.subarray(12))
export async function unlock(pass){
  const invite=location.hash.slice(1)
  if(!/^[\w-]{43}$/.test(invite))throw Error('Cậu mở lại đường dẫn riêng đầy đủ hoặc quét mã QR nhé.')
  if(!window.crypto?.subtle)throw Error('Cần mở liên kết HTTPS bằng Safari hoặc Chrome.')
  const res=await fetch('./vault/gate.json',{cache:'no-store'})
  if(!res.ok)throw Error('Chưa mở được cổng. Cậu thử tải lại trang nhé.')
  const {salt,rounds,slots,box}=await res.json()
  const seed=await crypto.subtle.importKey('raw',utf8.encode(invite+'|'+pass),'PBKDF2',false,['deriveKey'])
  const lock=await crypto.subtle.deriveKey({name:'PBKDF2',salt:bytes(salt),iterations:rounds,hash:'SHA-256'},seed,{name:'AES-GCM',length:256},false,['decrypt'])
  const raw=await Promise.any(slots.map(s=>decrypt(lock,bytes(s),'key'))).catch(()=>null)
  if(!raw)return null
  const key=await importKey(raw)
  const content=JSON.parse(new TextDecoder().decode(await decrypt(key,bytes(box),'garden')))
  const photos=new Map(content.photos.map(p=>[p.id,p]))
  const cache=new Map(), waiting=new Map(), full=new Set()
  async function file(hash,type){
    const response=await fetch('./vault/'+hash+'.bin',{cache:'force-cache'})
    if(!response.ok)throw Error('Không thể tải ký ức. Kiểm tra kết nối nhé.')
    const data=await decrypt(key,new Uint8Array(await response.arrayBuffer()),hash)
    return URL.createObjectURL(new Blob([data],{type}))
  }
  async function url(id,size='thumb'){
    const hash=photos.get(id)[size]
    if(cache.has(hash)){
      if(size==='full'){full.delete(hash);full.add(hash)}
      return cache.get(hash)
    }
    if(!waiting.has(hash)){
      waiting.set(hash,file(hash,'image/webp').then(src=>{
        cache.set(hash,src)
        if(size==='full'){
          full.add(hash)
          if(full.size>10){
            const old=full.values().next().value
            full.delete(old); URL.revokeObjectURL(cache.get(old));cache.delete(old)
          }
        }
        return src
      }).finally(()=>waiting.delete(hash)))
    }
    return waiting.get(hash)
  }
  return {content,photos:content.photos,url,music:()=>file(content.music,'audio/mpeg')}
}
