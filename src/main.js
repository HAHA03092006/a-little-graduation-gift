import '@fontsource-variable/lora'
import '@fontsource-variable/lora/wght-italic.css'
import '@fontsource-variable/dancing-script'
import '@fontsource/be-vietnam-pro/400.css'
import '@fontsource/be-vietnam-pro/500.css'
import '@fontsource/be-vietnam-pro/600.css'
import './style.css'
import {createElement,Eye,EyeOff,LockKeyhole,Gift,Maximize,Minimize,Menu,X,ArrowRight,ArrowLeft,ArrowDown,BookOpen,Mail,Images,Orbit,Flower2,Sparkle,RotateCcw,MailOpen,ChevronLeft,ChevronRight,Stars} from 'lucide'
import {unlock} from './vault.js'
import {burst,night,ripple} from './air.js'
import {initAudio,changeMusic,score,softer,sfx} from './sound.js'

const $=s=>document.querySelector(s)
const scene=$('#scene'), body=document.body, frog=$('#frog'), menu=$('#menu'), nav=$('nav')
const icon=i=>createElement(i).outerHTML
const esc=x=>String(x??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]))
const delay=ms=>new Promise(r=>setTimeout(r,ms))
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
const pick=list=>list[Math.floor(Math.random()*list.length)]
const chapter=()=>body.dataset.scene
const brand=$('.brand span'), daytimeBrand=brand.innerHTML
const envelopeMark=$('.brand svg')
const calendarMark=$('#calendar').content.firstElementChild
const cameraMark=$('#camera').content.firstElementChild
function showBrand(name){
  const words={
    tour:'Mong chị <strong>luôn vui</strong>',
    gallery:'Nơi lưu giữ <strong>kỉ niệm</strong>',
    letter:'Một chút nắng <strong>gửi riêng người</strong>',
    end:'Mừng chị tui <strong>tốt nghiệp!</strong>'
  }
  let mark=envelopeMark
  if(name==='book'&&data.date){
    const [day,month]=data.date.split(/[-/.]/)
    mark=calendarMark
    mark.querySelector('.day').textContent=day
    mark.querySelector('.month').textContent=month||''
    brand.textContent=data.date
  }else{
    if(name==='gallery')mark=cameraMark
    brand.innerHTML=words[name]||daytimeBrand
  }
  if(brand.previousElementSibling!==mark)brand.previousElementSibling.replaceWith(mark)
}
let mascot, data, ctx, album, speechTimer, clicks=0, step=0
const links=[['home','Lời chúc',Flower2],['tour','Miền ký ức',Orbit],['book','Sổ kỷ niệm',BookOpen],['gallery','Thư viện ảnh',Images],['letter','Lá thư',Mail],['end','Chương mới',Stars]]
initAudio()
function toggle(open=false){
  menu.innerHTML=icon(open?X:Menu)
  menu.setAttribute('aria-expanded',String(open));nav.hidden=!open
}
menu.onclick=e=>{e.stopPropagation();toggle(nav.hidden)}
document.addEventListener('keydown',e=>{if(e.key==='Escape')toggle()})
document.addEventListener('click',e=>{
  if(!nav.hidden&&!e.composedPath().includes(nav)&&!e.composedPath().includes(menu))toggle()
  let next=e.target.closest('[data-go]')?.dataset.go
  if(next&&data)go(next)
  if(e.target.closest('button,a,form,input,nav,dialog'))return
  if(e.clientY>innerHeight*.36&&['home','gate','letter'].includes(chapter())){
    ripple(e.clientX,e.clientY);sfx('water')
  }
})
$('#expand').innerHTML=icon(Maximize)
if(!document.fullscreenEnabled)$('#expand').hidden=true
$('#expand').onclick=async()=>{
  try{if(document.fullscreenElement)await document.exitFullscreen()
  else await document.documentElement.requestFullscreen()}catch{$('#expand').hidden=true}
}
document.addEventListener('fullscreenchange',()=>{
  $('#expand').innerHTML=icon(document.fullscreenElement?Minimize:Maximize)
  $('#expand').setAttribute('aria-label',document.fullscreenElement?'Thoát toàn màn hình':'Toàn màn hình')
})
addEventListener('pointermove',e=>{
  if(e.pointerType!=='mouse'||reduced.matches||!['gate','home','letter'].includes(chapter()))return
  body.style.setProperty('--x',e.clientX/innerWidth-.5)
  body.style.setProperty('--y',e.clientY/innerHeight-.5)
},{passive:true})
function speak(text){
  clearTimeout(speechTimer)
  const el=$('#speech');el.textContent=text;el.classList.add('say')
  speechTimer=setTimeout(()=>el.classList.remove('say'),2900)
}
frog.onclick=e=>{
  if(body.classList.contains('unlocked'))return
  clicks++
  let b=frog.getBoundingClientRect()
  if(clicks%5===0){
    mascot.act('flower');speak('Hoa mừng chị tốt nghiệp đây!');burst(b.x+b.width*.5,b.y+b.height*.5);sfx('bell');return
  }
  mascot.act(e.clientY<b.top+b.height*.25&&e.clientY!==0?'hat':pick(['wave','jump','clap','heart']))
  sfx('hop')
  speak(pick(data?.frog?.length?data.frog:['Chị ơi, có thư này!','Mũ Ếch có bị lệch không chị?','Chào chị tân cử nhân!']))
}
const starButton=`<button class="secret" aria-label="Ngôi sao nhỏ">${icon(Sparkle)}</button>`
function gate(){
  scene.innerHTML=`<section class="gate">
  <button class="lily" aria-label="Gọi ếch nhảy lên lá sen"></button>
  <div class="gatecopy">
  <div class="title-wrap">${starButton}<h1>A little surprise <em>for you...</em></h1><i>${icon(Sparkle)}</i></div>
  <p>Món quà nhỏ nhưng mong người sẽ có được hạnh phúc thật to</p>
  <form autocomplete="off">
    <label class="pass">${icon(LockKeyhole)}<input id="password" aria-label="Password" placeholder="Nhập mật khẩu" type="password" autocapitalize="off" spellcheck="false" autocomplete="off" enterkeyhint="go" maxlength="64">
    <button id="eye" type="button" title="Hiện mật khẩu" aria-label="Hiện mật khẩu">${icon(Eye)}</button></label>
    <button class="primary unlock" type="submit">${icon(Gift)} <span>Okee, gooo</span></button>
    <div id="error" role="status"></div>
  </form></div></section>`
  $('.secret').onclick=()=>{speak('Pháo giấy mừng chị ra trường nè!');burst();sfx('bell')}
  $('.lily').onclick=e=>{
    mascot.act('jump');sfx('hop');ripple(e.clientX,e.clientY)
    if(!reduced.matches)$('#mascot').animate([{translate:'-50% 0'},{translate:'-68% -5%'},{translate:'-50% 0'}],{duration:950,easing:'ease-in-out'})
  }
  const input=$('#password'), eye=$('#eye'), form=$('form'), error=$('#error')
  const buttonLabel=$('.unlock span').textContent
  let failures=0, lock=0
  eye.onclick=()=>{
    let show=input.type==='password'
    input.type=show?'text':'password'
    eye.innerHTML=icon(show?EyeOff:Eye);eye.title=show?'Ẩn mật khẩu':'Hiện mật khẩu';eye.setAttribute('aria-label',eye.title)
    input.focus()
  }
  input.addEventListener('focus',()=>setTimeout(()=>input.scrollIntoView({block:'nearest'}),320))
  form.onsubmit=async e=>{
    e.preventDefault()
    const button=$('.unlock')
    if(button.disabled)return
    if(lock>Date.now()){error.textContent='Đợi '+Math.ceil((lock-Date.now())/1000)+' giây rồi thử lại nhé.';return}
    button.disabled=true;error.textContent=''
    button.querySelector('span').textContent='Đang mở…'
    try{
      let result=await unlock(input.value)
      if(!result){
        failures++
        if(failures%6===0)lock=Date.now()+20000
        error.textContent=pick(['Hình như chị gõ nhầm rồi.','Chị thử lại lần nữa nhé!','Suýt nữa thì mở được rồi chị ơi!','Mật khẩu chưa đúng, chị thử lại nhé.'])
        if(failures>=3)error.innerHTML+='<br>Gợi ý nhỏ cho chị nhé. Đó là một ngày rất đặc biệt.'
        mascot.act('wrong');sfx('water')
        if(!reduced.matches)$('.pass').animate([0,-7,7,-5,5,0].map(x=>({transform:'translateX('+x+'px)'})),300)
        input.select()
        return
      }
      input.blur();input.value=''
      ctx={...result,go,sfx};data=ctx.content
      const albumReady=import('./album.js').then(({createAlbum})=>album=createAlbum(ctx))
      document.title=data.title
      if(data.music!=='garden.mp3')ctx.music().then(changeMusic).catch(()=>{})
      homePhotos().slice(0,innerWidth<700?10:12).forEach(id=>ctx.url(id).catch(()=>{}))
      body.classList.add('unlocked')
      $('#speech').classList.remove('say')
      mascot.act('unlock');sfx('bell')
      setTimeout(()=>{burst();sfx('paper')},650)
      await Promise.all([albumReady,delay(reduced.matches?150:2430)])
      go('home')
      body.classList.remove('unlocked')
    }catch(err){
      data=null;body.classList.remove('unlocked');mascot.act('idle')
      error.textContent=/^(Chị|Cần|Chưa)/.test(err.message)?err.message:'Kết nối bị gián đoạn. Chị thử lại nhé.'
    }finally{button.disabled=false;button.querySelector('span').textContent=buttonLabel}
  }
}
async function start(){
  gate()
  const loading=$('#loader')
  let done=0
  const texts=['Em đang gói quà cho chị…','Đang gom lại những khoảnh khắc đáng nhớ…','Ếch đang chọn hoa tặng chị…','Chị đợi em một chút nhé…','Mọi thứ đã sẵn sàng rồi đó!']
  const model=import('./frog.js').then(m=>m.mountFrog(frog)).then(x=>{if(!x)throw Error('3D');mascot=x}).catch(()=>{
    body.classList.add('flat')
    frog.innerHTML='<img src="./froggy.png" alt="Ếch cử nhân trên lá sen">'
    mascot={act(name){
      frog.firstElementChild.src=name==='flower'?'./bouquet.png':'./froggy.png'
      if(name!=='idle'&&!reduced.matches)frog.animate([{translate:'0'},{translate:'0 -9%',rotate:'-5deg'},{translate:'0'}],610)
    }}
  })
  const items=[$('#pond img').decode(),document.fonts.load('500 36px "Lora Variable"'),document.fonts.load('600 46px "Dancing Script Variable"'),model]
  await Promise.all(items.map(p=>p.catch(()=>{}).then(()=>{
    done++
    const pct=Math.round(done*100/items.length)+'%'
    $('#loader output').textContent=pct
    $('.progress i').style.width=pct
    $('#loader p').textContent=texts[done]
  })))
  loading.classList.add('out');setTimeout(()=>loading.remove(),420)
}
function go(name){
  if(!data||!links.some(l=>l[0]===name))return
  ++step
  toggle()
  $('#speech').classList.remove('say')
  body.dataset.scene=name
  showBrand(name)
  menu.hidden=false
  nav.innerHTML=links.map(([n,label,i])=>`<button data-go="${n}" ${name===n?'aria-current="page"':''}>${icon(i)}${label}</button>`).join('')
  album.dispose()
  scene.replaceChildren();scene.scrollTop=0;scene.scrollLeft=0;scene.onwheel=null;scene.className=name+'Scene'
  score(name);mascot.act(name==='letter'?'flower':'idle')
  if(name==='home')home()
  if(name==='tour'||name==='gallery')album[name](scene)
  if(name==='book')book()
  if(name==='letter')letter()
  if(name==='end')finale()
  if(!reduced.matches)scene.animate([{opacity:.2,transform:'translateY(9px)'},{opacity:1,transform:'none'}],{duration:640,easing:'ease-out'})
}
function photo(id,cls,css=''){
  const p=data.photos.find(p=>p.id===id)
  const btn=document.createElement('button')
  btn.className='polaroid '+cls;btn.style.cssText=css
  btn.setAttribute('aria-label','Xem ảnh '+p.alt)
  const img=document.createElement('img')
  img.width=p.width;img.height=p.height;img.alt=p.alt
  btn.append(img)
  ctx.url(id).then(src=>{img.src=src}).catch(()=>{img.alt='Chạm để tải lại'})
  btn.onclick=()=>album.open(id)
  return btn
}
function homePhotos(){
  const selected=[...new Set([data.cover,...data.hero,...data.photos.map(p=>p.id)])]
  const byId=new Map(data.photos.map(p=>[p.id,p.category]))
  const friends=selected.filter(id=>byId.get(id)==='Bạn bè')
  const inner=selected.filter(id=>byId.get(id)!=='Bạn bè')
  const chosen=[...inner.slice(0,6),...friends.slice(0,6)]
  return [...new Set([...chosen,...selected])].slice(0,12)
}
function home(){
  scene.innerHTML=`<div class="orbit"></div><div class="greeting">
    <h1>${esc(data.headline)}</h1>
    ${data.recipient?'<h2>'+esc(data.recipient)+'</h2>':''}
    <p>${esc(data.intro)}</p><p>${esc(data.wish)}</p>
    <button class="primary" data-go="tour">Cùng xem lại hôm ấy nhé ${icon(ArrowDown)}</button>
    </div>`
  const positions=[[16,43,-10,14],[84,57,10,14],[18,72,7,13],[82,28,-8,13],[30,16,-7,8],[70,84,-6,8],[6,25,9,8],[94,32,10,7],[5,78,-10,8],[93,84,8,7],[38,89,-9,8],[62,11,8,6]]
  const small=[[25,20,-8,23],[75,80,8,23],[24,80,6,23],[75,20,8,23],[50,19,-5,14],[50,81,5,14],[8,14,-10,12],[92,14,12,10],[92,89,9,12],[8,89,-10,10]]
  const ids=homePhotos()
  const holder=$('.orbit')
  function paint(){
    holder.replaceChildren()
    const mobile=matchMedia('(max-aspect-ratio:4/5), (max-width:740px) and (orientation:portrait)').matches
    const list=mobile?small:positions
    list.forEach(([x,y,r,w],i)=>{
      let node=photo(ids[i%ids.length],'memory m'+i,`left:${x}%;top:${y}%;--angle:${r}deg;--w:${w}vw;--d:${i%3+1};--wait:-${i*1.29}s`)
      holder.append(node)
    })
  }
  paint()
  let lastWidth=innerWidth, lastHeight=innerHeight
  const observer=new ResizeObserver(()=>{
    if(!holder.isConnected){observer.disconnect();return}
    if(lastWidth===innerWidth&&lastHeight===innerHeight)return
    lastWidth=innerWidth;lastHeight=innerHeight;paint()
  })
  observer.observe(holder)
  let handle=e=>{if(chapter()!=='home')return;if(e.deltaY>25){scene.onwheel=null;go('tour')}}
  scene.onwheel=handle
}
function book(){
  let page=0, busy=false
  scene.innerHTML=`<section class="scrap">
    <div class="mini">${icon(BookOpen)} Sổ kỷ niệm</div>
    <div class="book"></div>
    <div class="pages"><button class="round prev" aria-label="Trang trước">${icon(ChevronLeft)}</button><span></span><button class="round next" aria-label="Trang sau">${icon(ChevronRight)}</button></div>
    <button class="text-link" data-go="gallery">Xem toàn bộ ảnh ${icon(ArrowRight)}</button>
  </section>`
  const el=$('.book')
  function paint(){
    const [title,note,a,b]=data.pages[page]
    el.className='book spread'+page
    el.innerHTML=`<div class="paper left"><span class="stamp">N° 0${page+1}</span><h2>${esc(title)}</h2></div>
    <div class="paper right"><p>${esc(note)}</p><img class="sticker" alt="" src="./bouquet.png"></div>`
    el.firstElementChild.append(photo(a,'tape'))
    el.lastElementChild.prepend(photo(b,'tape'))
    $('.pages span').textContent='0'+(page+1)+'  /  0'+data.pages.length
    $('.prev').disabled=page===0
    $('.next').title=page===data.pages.length-1?'Mở thư viện':'Trang sau'
    $('.next').setAttribute('aria-label',$('.next').title)
  }
  async function flip(delta){
    if(busy||page+delta<0)return
    if(page+delta>=data.pages.length){go('gallery');return}
    busy=true;sfx('page')
    const sheet=el.querySelector(delta>0?'.right':'.left')
    const copy=sheet.cloneNode(true)
    page+=delta
    paint()
    if(!reduced.matches){
      copy.classList.add('turn');el.append(copy)
      copy.animate([{transform:'rotateY(0)'},{transform:`rotateY(${-delta*170}deg)`,filter:'brightness(.8)'}],{duration:720,easing:'ease-in-out'}).finished.then(()=>copy.remove())
      await delay(680)
    }
    busy=false
  }
  paint()
  $('.prev').onclick=()=>flip(-1);$('.next').onclick=()=>flip(1)
  let startX
  el.ontouchstart=e=>startX=e.touches[0].clientX
  el.ontouchend=e=>{const d=e.changedTouches[0].clientX-startX;if(Math.abs(d)>42)flip(d<0?1:-1)}
}
function letter(){
  scene.innerHTML=`<section class="letters">
    <h1>Vài dòng gửi chị cử nhân</h1>
    <div class="desk"></div>
    <button class="envelope" aria-label="Nhấn để mở thư">
      <i class="insert"></i><i class="pocket"></i><i class="lid"></i><span class="seal">${icon(Flower2)}</span>
    </button>
    <button class="primary read">${icon(MailOpen)} Nhấn để mở thư</button>
  </section>`
  const node=$('.letters')
  node.append(photo(data.cover,'print'),photo(data.favorite.at(-1),'print second'))
  let hold
  $('.envelope').onpointerdown=e=>{hold=setTimeout(()=>{burst(e.clientX,e.clientY);sfx('bell')},610)}
  $('.envelope').onpointerup=$('.envelope').onpointercancel=$('.envelope').onpointerleave=()=>clearTimeout(hold)
  async function read(){
    if(node.classList.contains('opening'))return
    node.classList.add('opening');sfx('paper');softer();mascot.act('read')
    await delay(reduced.matches?0:1250)
    if(!node.isConnected)return
    node.classList.add('reading')
    const lines=data.letter.trim().split(/\r?\n/).filter(x=>x.trim())
    const paper=document.createElement('article')
    paper.className='note'
    paper.innerHTML=`<div class="noteHead">${icon(MailOpen)}<button class="skip text-link">Hiện toàn bộ thư ${icon(ArrowDown)}</button></div>
    ${lines.map((x,i)=>`<p style="--delay:${i*1.48}s">${esc(x)}</p>`).join('')}
    <address style="--delay:${lines.length*1.48}s">${[data.signature,data.sender].filter(Boolean).map(esc).join('<br>')}</address>
    <button data-go="end" class="primary">Đến chương tiếp theo ${icon(ArrowRight)}</button>`
    node.append(paper);scene.scrollLeft=0;scene.scrollTop=0
    const finish=()=>{paper.classList.add('all');paper.querySelector('.skip').hidden=true}
    paper.querySelector('.skip').onclick=finish
    if(reduced.matches)finish()
    else setTimeout(finish,(lines.length*1.48+1)*1000)
  }
  $('.envelope').onclick=$('.read').onclick=read
}
function finale(){
  const epoch=step
  const dedication=esc(data.dedication).replace(/^(.+?,) /,'<span>$1</span> ')
  scene.innerHTML=`<div class="heartSky"></div>
  <section class="last"><h1>${dedication}</h1>
  <div class="lastlinks"><button data-go="home">${icon(RotateCcw)} Xem lại hành trình</button>
  <button data-go="gallery">${icon(Images)} Xem toàn bộ ảnh</button>
  <button data-go="letter">${icon(Mail)} Đọc lại lá thư</button></div></section>`
  const heart=$('.heartSky')
  const list=[...new Set([...data.favorite,...data.hero,...data.photos.map(p=>p.id)])]
  for(let i=0;i<30;i++){
    let a=i*Math.PI*2/30
    const x=50+47*Math.sin(a)**3, y=44-3*(13*Math.cos(a)-5*Math.cos(2*a)-2*Math.cos(3*a)-Math.cos(4*a))
    heart.append(photo(list[i],'sparkPhoto',`left:${x}%;top:${y}%;--a:${Math.cos(a)*12}deg;--lag:${i*.045}s`))
  }
  night();setTimeout(()=>{if(epoch===step){mascot.act('hat');sfx('bell')}},2700)
}
start()

