import { chromium } from 'playwright'
import { read,home } from './seal.mjs'
import {mkdirSync,writeFileSync,readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const arg=process.argv.slice(2)
const live=arg.includes('live')
const base=live?'https://haha03092006.github.io/a-little-graduation-gift/':'http://127.0.0.1:4194/'
const {passwords,letter,photos}=read('content')
const {invite}=read('keys')
const dir=home+'/'+(live?'Screenshots':'Local')
mkdirSync(dir,{recursive:true})
const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader',...(arg.includes('flat')?['--disable-webgl']:[])]})
let errors=[]
async function run(label,w,h,pass){
 const mobile=w<700
 const page=await b.newPage({viewport:{width:w,height:h},isMobile:mobile,hasTouch:mobile,deviceScaleFactor:1,reducedMotion:arg.includes('flat')?'reduce':'no-preference',acceptDownloads:true})
 page.setDefaultTimeout(20000)
 // Browser checks must never contribute to the owner's real counters.
 await page.route('**/v1/events',route=>route.fulfill({status:204,headers:{'Access-Control-Allow-Origin':new URL(base).origin}}))
 page.on('pageerror',e=>{console.log(e.message.split('#')[0]);errors.push('JS')})
 page.on('response',r=>{if(r.status()>=400){errors.push(r.status());console.log(new URL(r.url()).pathname,r.status())}})
 let requests=0
 page.on('request',r=>{if(r.url().includes('/vault/'))requests++})
 const snap=async(s,t=1050)=>{
   await page.waitForTimeout(t)
   await page.screenshot({path:dir+'/'+label+'-'+s+'.jpg',type:'jpeg',quality:90,timeout:30000})
   console.log(label,s)
 }
 const click=async s=>page.locator(s).first().click()
 const submit=async s=>{await page.fill('#password',s);await page.press('#password','Enter')}
 try{
 if(arg.includes('slow')){
   const cd=await page.context().newCDPSession(page)
   await cd.send('Network.enable')
   await cd.send('Network.emulateNetworkConditions',{offline:false,latency:170,downloadThroughput:265000,uploadThroughput:64000})
 }
 await page.goto(base+'#'+invite,{waitUntil:'domcontentloaded',timeout:50000})
 await page.waitForSelector('#loader',{state:'detached',timeout:45000})
 assert.equal(requests,0)
 if(arg.includes('flat'))assert.equal(await page.locator('#frog img').count(),1)
 else assert.equal(await page.locator('#frog canvas').count(),1)
 await snap('01-gate',350)
 if(arg.includes('gate'))return
 if(!mobile){
  for(const bad of ['0000','12/11/2011','123456 ']){
    await submit(bad)
    await page.waitForSelector('#error:not(:empty)')
  }
  assert((await page.textContent('#error')).includes('xem lại mật khẩu'))
  await click('#eye');assert.equal(await page.getAttribute('#password','type'),'text');await click('#eye')
  await click('#levels');await page.fill('input[type=range]','46');await click('#levels')
  await click('#sound');await click('#sound')
 }
 await submit(pass)
 await page.waitForSelector('.greeting',{timeout:35000})
 await page.waitForFunction(()=>[...document.querySelectorAll('.memory img')].every(i=>i.naturalWidth>0),null,{timeout:45000})
 await snap('02-home')
 await click('[data-go=tour].primary')
 await page.waitForSelector('.ag-tour .ag-ready',{timeout:45000})
 await snap('03-tour',1700)
 await click('.ag-next')
 await snap('04-book')
 await click('.next')
 await page.waitForTimeout(930)
 await click('.text-link')
 await page.waitForSelector('.ag-gallery .ag-ready')
 assert.equal(await page.locator('.ag-gallery [data-id]').count(),photos.length)
 await snap('05-album',1750)
 await click('.ag-gallery [data-id] img')
 await page.waitForSelector('dialog[open]')
 await snap('06-viewer',1250)
 const dl=page.waitForEvent('download')
 await page.locator('dialog [aria-label*="Tải"]').first().click({force:true})
 const file=await dl
 assert(file.suggestedFilename().endsWith('.webp'))
 const src=readFileSync(await file.path())
 assert(src.equals(readFileSync(home+'/full/'+file.suggestedFilename())))
 await page.keyboard.press('Escape')
 await page.waitForSelector('dialog[open]',{state:'hidden'})
 await click('.ag-filter:nth-child(3)')
 assert(await page.locator('.ag-gallery [data-id]').count()<photos.length)
 await click('.ag-next')
 await snap('07-letter')
 await click('.read');await page.waitForSelector('.note')
 if(!arg.includes('flat'))await click('.skip')
 assert((await page.locator('.note').textContent()).includes(letter.trim().split('\n').at(-1).trim()))
 await snap('08-note')
 await click('[data-go=end].primary')
 await snap('09-end',4600)
 await click('.lastlinks [data-go=home]')
 await page.waitForSelector('.greeting')
 if(live)await page.reload()
 await page.close()
 }catch(e){
  if(!page.isClosed())await snap('error',0).catch(()=>{})
  throw e
 }
}
try{
 if(!arg.includes('mobile'))await run(arg.includes('flat')?'Fallback':'Desktop',1440,900,passwords[0])
 if(!arg.includes('desktop'))await run('Mobile',440,956,passwords[1]??passwords[0])
 assert.equal(errors.length,0);console.log('OK')
}catch(e){console.error(String(e).replaceAll(invite,'[redacted]').slice(0,1050));process.exitCode=1}finally{await b.close()}

