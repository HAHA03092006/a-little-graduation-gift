import {readFileSync, writeFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {join} from 'node:path'
import sharp from 'sharp'
import {chromium} from 'playwright'
import jsQR from 'jsqr'
import QRCode from 'qrcode'

// Chạy lệnh mặc định để dựng ảnh Open Graph. Chỉ thêm --qr sau khi thử liên kết thật.
// Tất cả tài nguyên dựng tại máy, không gọi API bên ngoài hay xuất liên kết ra log.
const project = fileURLToPath(new URL('../', import.meta.url))
const privatePath = fileURLToPath(new URL('../../private-garden/', import.meta.url))
const publicAsset = name => join(project, 'public', name)
const data = (buf, type) => `data:${type};base64,${buf.toString('base64')}`
const font = name => data(readFileSync(join(project, 'node_modules', name)), 'font/woff2')
const script = font('@fontsource-variable/dancing-script/files/dancing-script-latin-wght-normal.woff2')
const serif = font('@fontsource-variable/lora/files/lora-latin-wght-normal.woff2')
const sans = font('@fontsource/be-vietnam-pro/files/be-vietnam-pro-latin-600-normal.woff2')
const viet = font('@fontsource/be-vietnam-pro/files/be-vietnam-pro-vietnamese-600-normal.woff2')
const garden = data(readFileSync(publicAsset('garden.webp')), 'image/webp')
const frog = data(await sharp(publicAsset('bouquet.png')).trim({threshold: 3}).png().toBuffer(), 'image/png')
const ink = '#214F3D'
const cream = '#FFFAEF'
const scriptFont = `@font-face{font-family:Dancing;src:url("${script}") format("woff2");font-weight:400 700}`
const styles = `
${scriptFont}
@font-face{font-family:Lora;src:url("${serif}") format("woff2");font-weight:400 700}
@font-face{font-family:Be;src:url("${sans}") format("woff2");font-weight:600}
@font-face{font-family:Be;src:url("${viet}") format("woff2");font-weight:600;unicode-range:U+0102-0103,U+0110-0111,U+0128-0129,U+0168-0169,U+01A0-01A1,U+01AF-01B0,U+0300-0301,U+0303-0304,U+0308-0309,U+0323,U+0329,U+1EA0-1EF9,U+20AB}
*{box-sizing:border-box}
html,body{margin:0;width:100%;height:100%;overflow:hidden}
body{position:relative;color:${ink};background:${cream};text-align:center}
.photo{position:absolute;inset:0;background:center center/cover no-repeat url("${garden}")}
.frog,.reflection{object-fit:contain;object-position:center bottom;position:absolute;filter:drop-shadow(3px 14px 10px #1f65492e)}
.reflection{opacity:.21;filter:blur(4px);transform:scaleY(-1);transform-origin:center bottom;mask-image:linear-gradient(transparent 70%,black)}
.shadow{position:absolute;border-radius:50%;background:#1c7b54;filter:blur(14px);opacity:.33}
.star{position:absolute;filter:drop-shadow(0 0 5px #fff2c3)}
.overline{font:600 16px/1.5 Be;letter-spacing:.28em;text-transform:uppercase}
h1,p{margin:0}
`

const sparkle = (x,y,r,color,angle=0) => `<svg class="star" style="left:${x}px;top:${y}px;width:${r}px;transform:rotate(${angle}deg)" viewBox="-20 -22 40 44"><path fill="${color}" d="M0 -22 C2 -5 5 -2 19 0 C5 2 2 5 0 22 C-2 5 -5 2 -19 0 C-5 -2 -2 -5 0 -22"/></svg>`
const glints = [[158,225,39,'#fffce5',-10],[204,199,17,'#fff4c2'],[147,387,15,'#fff'],[566,159,29,'#fffcdf',12],[590,188,12,'#fff'],[531,406,35,'#fff'],[584,354,13,'#fff9db'],[989,174,34,'#fffae9',9],[1033,217,14,'#fff6c1'],[1053,354,21,'#fff'],[917,468,18,'#ffffe9']].map(a=>sparkle(...a)).join('')
const heart = `<svg width="205" height="35" viewBox="0 0 205 35" fill="none">
<path d="M0 21Q45 13 79 18M126 18Q160 13 205 21" stroke="#71976A" stroke-width="1.8" stroke-linecap="round"/>
<path d="M102 28C96 24 86 17 90 10C92 5 99 4 102 11C106 4 113 5 115 10C119 17 109 24 102 28Z" fill="#df8581" transform="rotate(-8 102 16)"/></svg>`

function scene() {
  return `<div class="photo"></div><div class="fog"></div><div class="shadow"></div>
  <img alt="" class="reflection" src="${frog}"><img alt="" class="frog" src="${frog}">${glints}`
}

async function screenshot(browser, {width, height, html, css, scale=1}) {
  const page = await browser.newPage({viewport:{width,height},deviceScaleFactor:scale})
  try {
    await page.setContent(`<!doctype html><html><head><meta charset="UTF-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; font-src data:;"><style>${styles}${css}</style></head><body>${html}</body></html>`)
    await page.evaluate(async()=> {
      await Promise.all(Array.from(document.images).map(img=>img.decode()))
      await document.fonts.ready
    })
    return await page.screenshot({type:'png',omitBackground:true})
  } finally { await page.close() }
}

async function share(browser) {
  const result = await screenshot(browser, {
    width:1200,height:630,scale:2,
    css:`
    .fog{position:absolute;inset:0;background:radial-gradient(ellipse 350px 275px at 68% 47%,#fffdefde,#fffef389 60%,transparent)}
    .frog,.reflection{left:175px;top:104px;width:409px;height:398px}
    .shadow{width:332px;height:42px;left:219px;top:474px}
    .text{position:absolute;top:161px;left:567px;width:485px;text-shadow:0 2px 20px #fffbe5}
    .overline{font-size:15px;letter-spacing:.29em;color:#45684f}
    h1{font:500 89px/1.1 Lora;letter-spacing:-.045em;margin-top:17px}
    span{display:block;font:650 102px/1 Dancing;letter-spacing:-.035em;transform:rotate(-4deg);margin-top:-2px;color:#235f49}
    .flourish{margin-top:24px}
    `,
    html:`${scene()}<div class="text"><p class="overline">Happy Graduation</p><h1>A Little <span>Gift For You</span></h1><div class="flourish">${heart}</div></div>`
  })
  await sharp(result).resize(1200,630).jpeg({quality:93,chromaSubsampling:'4:4:4'}).toFile(publicAsset('share.jpg'))
  console.log('public/share.jpg · 1200 × 630')
}

// Dùng các hàng liền nhau để SVG nhỏ và không hở khe giữa mô-đun QR khi phóng to.
function modules(symbol) {
  let result=''
  for (let y=0; y<symbol.size; y++) {
    let x=0
    while (x<symbol.size) {
      if (!symbol.get(y,x)) { x++; continue }
      const start=x
      while (x<symbol.size && symbol.get(y,x)) x++
      result+=`M${start} ${y}h${x-start}v1H${start}z`
    }
  }
  return result
}

function qrDrawing(symbol, icon, transparent=false, bare=false) {
  const unit = Math.floor(1200/(symbol.size + 8))
  const side = symbol.size * unit
  const top = (1400-side)/2
  const badge = Math.round(side*.088)
  const h = bare ? 1400 : 1600
  const frame = `<rect x="28" y="28" width="1344" height="1544" rx="69" stroke="#78a081" stroke-width="4" fill="none"/>
    <rect x="43" y="43" width="1314" height="1514" rx="57" stroke="#93b396" stroke-width="1.8" fill="none"/>
    <path d="M135 1405q75-8 153 0M1112 1405q75-8 153 0" stroke="#78a081" stroke-width="4" fill="none" stroke-linecap="round"/>
    <text x="700" y="1436" font-family="Dancing,serif" font-size="95" font-weight="650" fill="${ink}" text-anchor="middle">A little surprise for you!</text>`
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1400" height="${h}" viewBox="0 0 1400 ${h}">
    <style>${scriptFont}</style>
    ${transparent?'':`<rect width="1400" height="${h}" fill="${cream}"/>`}
    <path d="${modules(symbol)}" fill="${ink}" shape-rendering="crispEdges" transform="translate(${top} ${top}) scale(${unit})"/>
    ${icon?`<circle cx="700" cy="700" r="${badge}" fill="${cream}"/><image x="${700-badge}" y="${700-badge}" width="${badge*2}" height="${badge*2}" xlink:href="${icon}" preserveAspectRatio="xMidYMid meet"/>`:''}
    ${bare?'':frame}
  </svg>`
}

async function verify(buf, url, width) {
  const {data:rgba,info} = await sharp(buf).flatten({background:cream}).resize({width}).ensureAlpha().raw().toBuffer({resolveWithObject:true})
  const result = jsQR(new Uint8ClampedArray(rgba),info.width,info.height,{inversionAttempts:'dontInvert'})
  if(process.argv.includes('--debug')) console.log(info.width,info.height,info.channels,Boolean(result),result?.data===url)
  return result?.data === url
}

async function qrCard(browser) {
  let invite
  try { invite = JSON.parse(readFileSync(join(privatePath,'keys.json'),'utf8')).invite }
  catch { throw Error('Không đọc được private-garden/keys.json') }
  if (typeof invite !== 'string' || !/^[\w-]{43}$/.test(invite)) throw Error('Mã mời không hợp lệ.')
  const target = 'https://haha03092006.github.io/a-little-graduation-gift/#'+invite
  const symbol = QRCode.create(target,{errorCorrectionLevel:'H'}).modules
  const icon = data(await sharp(publicAsset('froggy.png')).trim().resize(212,212,{fit:'contain',background:'#0000'}).png().toBuffer(),'image/png')
  for (const logo of [icon,null]) {
    const vector = qrDrawing(symbol,logo)
    const raster = async svg => screenshot(browser,{
      width:1400,height:1600,css:'html,body{background:transparent}svg{display:block}',html:svg,
    })
    const plain = await raster(vector)
    const transparent = await raster(qrDrawing(symbol,logo,true))
    const embedded = data(Buffer.from(qrDrawing(symbol,logo,false,true)),'image/svg+xml')
    const card = await screenshot(browser,{
      width:1200,height:1600,
      css:`
      .photo{height:650px;background-size:cover;mask-image:linear-gradient(black 0 66%,transparent 100%)}
      .shadow{width:325px;height:47px;left:438px;top:415px}
      .frog,.reflection{left:396px;top:62px;width:408px;height:387px}
      .star:nth-of-type(4),.star:nth-of-type(5),.star:nth-of-type(6),.star:nth-of-type(7){left:330px!important}
      .outline{position:absolute;inset:28px;border:3px solid #fffcec;border-radius:45px;box-shadow:0 0 0 1px #73a1817a,inset 0 0 0 1px #73a1817a}
      .heading{position:absolute;top:485px;width:100%}
      .overline{font-size:22px;letter-spacing:.32em}
      h1{font:650 99px/1.3 Dancing;letter-spacing:-.03em;transform:rotate(-3deg);margin:8px auto 4px}
      .code{position:absolute;left:220px;top:710px;width:760px;height:760px;border-radius:35px;border:2px solid #9cb194;box-shadow:0 10px 28px #214f3d0b}
      .caption{position:absolute;top:1495px;width:100%;font:600 22px/1.4 Be;letter-spacing:.1em;color:#446752}
      `,
      html:`${scene()}<div class="outline"></div><div class="heading"><p class="overline">Happy Graduation</p><h1>A little surprise for you!</h1>${heart}</div>
        <img class="code" alt="QR" src="${embedded}"><p class="caption">Chị quét mã để mở quà nhé!</p>`
    })
    let valid=true
    // Kiểm tra cả bản SVG bằng bộ kết xuất độc lập với Chrome.
    for (const bytes of [Buffer.from(vector),plain,transparent,card]) {
      for(const width of [980,540]) if(!await verify(bytes,target,width)) valid=false
    }
    if (!valid) continue
    for (const [name,content] of Object.entries({'QR.svg':vector,'QR.png':plain,'QR-transparent.png':transparent,'Card.png':card})) {
      writeFileSync(join(privatePath,name),content)
    }
    console.log('Đã đọc đúng mã trên cả bốn bản ở hai kích thước. Biểu tượng ếch:', logo?'có':'không')
    return
  }
  throw Error('Kiểm tra QR thất bại. Chưa lưu bản nào.')
}

const browser = await chromium.launch({channel:'chrome'})
try {
  if (process.argv.includes('--qr')) await qrCard(browser)
  else await share(browser)
} finally {
  await browser.close()
}
