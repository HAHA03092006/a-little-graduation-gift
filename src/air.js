const cvs=document.querySelector('#air'), context=cvs.getContext('2d')
const reduce=matchMedia('(prefers-reduced-motion:reduce)')
const rnd=Math.random, tau=2*Math.PI
const bits=[], rings=[]
const flecks=Array.from({length:navigator.deviceMemory<=2?30:68},(_,i)=>({x:rnd(),y:rnd(),v: .5+rnd(),r:rnd()*2+1,kind:i%8}))
let W,H,prev=0,fire=0,ending=0,lastRipple=0
function resize(){
  let scale=Math.min(1.6,devicePixelRatio)
  W=innerWidth;H=innerHeight
  cvs.width=W*scale;cvs.height=H*scale
  context.setTransform(scale,0,0,scale,0,0)
}
// Hai cánh mỏng gập quanh thân, đường bay giữ ở sát hai bờ.
function wings(g,t,x,y,angle,tone,size){
  g.save();g.translate(x,y);g.rotate(angle);g.scale(size,size)
  g.fillStyle='#7a532b'
  g.beginPath();g.ellipse(0,0,1.3,6,0,0,tau);g.fill()
  for(const side of [-1,1]){
    g.save();g.scale(side*(.18+.8*Math.abs(Math.cos(t*5.4))),1)
    g.fillStyle=tone;g.strokeStyle='#986332b3';g.lineWidth=.65
    g.beginPath();g.moveTo(0,-3);g.bezierCurveTo(20,-21,18,-3,9,1)
    g.bezierCurveTo(15,10,2,11,0,1);g.closePath();g.fill();g.stroke()
    g.fillStyle='#fff4bb';g.beginPath();g.ellipse(10,-5,2,1.2,-.8,0,tau);g.fill()
    g.restore()
  }
  g.restore()
}
addEventListener('resize',resize);resize()
const colors=['#fff6b4','#fffcef','#ffadae','#d9b7ff','#ffa1c0','#b3ffda']
export function burst(x=W/2,y=H*.46,mode='confetti'){
  if(reduce.matches)return
  const tone=colors[Math.floor(rnd()*6)]
  for(let i=0;i<60;i++){
    const angle=rnd()*tau,speed=mode==='sky'?rnd()*96+35:rnd()*290+55
    bits.push({mode,x,y,dx:Math.cos(angle)*speed,dy:Math.sin(angle)*speed-(mode==='sky'?30:140),t:0,r:rnd()*3+2,c:mode==='sky'?tone:colors[i%6]})
  }
}
export function ripple(x,y){if(!reduce.matches)rings.push({x,y,t:0})}
export function night(){ending=performance.now();fire=0}
function draw(ms){
  requestAnimationFrame(draw)
  if(ms-prev<1000/(reduce.matches?2:42))return
  const dt=Math.min(.06,(ms-prev)/1000),t=ms/1000
  prev=ms
  const g=context, scene=document.body.dataset.scene
  g.clearRect(0,0,W,H)
  if(scene==='gallery'||scene==='book')return
  const dark=scene==='end'
  if(dark&&ms-ending>2350&&ms-fire>1150&&!reduce.matches){
    fire=ms
    burst((.09+.82*rnd())*W,H*(.1+.33*rnd()),'sky')
    window.dispatchEvent(new Event('bloom'))
  }
  if(scene==='gate'&&ms-lastRipple>2300){
    lastRipple=ms
    const b=document.querySelector('#frog').getBoundingClientRect()
    ripple(b.left+b.width/2,b.top+b.height*.866)
  }
  if(scene==='gate'&&!reduce.matches){
    wings(g,t,W*(.147+Math.sin(t*.32)*.077),H*(.32+Math.cos(t*.61)*.062),.55*Math.sin(t*.8),'#ffbb5f',W>740?1:.63)
    wings(g,t+2,W*(.855+Math.sin(t*.41)*.066),H*(.465+Math.cos(t*.48)*.081),-.7*Math.cos(t*.84),'#ffbbb3',W>740?1.06:.67)
  }
  for(const p of flecks){
    if(!reduce.matches){p.y+=dt*p.v*(p.kind===0?.027:-.006);p.y=(p.y+1)%1}
    g.save();g.translate(W*p.x+Math.sin(t*.63+p.r*4)*18,p.y*H)
    g.globalAlpha=.65+.27*Math.sin(t*p.v+p.x*70)
    g.fillStyle=dark?'#fff7a3':'#fffedf'
    if(p.kind===0&&!dark){
      g.rotate(t*p.v)
      g.scale(Math.sin(t*p.v),1); g.fillStyle='#ffb3ac'
      g.beginPath();g.ellipse(0,0,p.r*3.2,p.r*1.66,0,0,tau);g.fill()
    }else if(p.kind===1){
      const r=p.r*3.7
      g.beginPath();g.moveTo(0,-r)
      for(let i=0;i<4;i++){g.quadraticCurveTo(0,0,r,0);g.rotate(Math.PI/2)}
      g.fill()
    }else{
      g.shadowColor=dark?'#fff183':'white';g.shadowBlur=8
      g.beginPath();g.arc(0,0,dark?p.r*.69:p.r,0,tau);g.fill()
    }
    g.restore()
  }
  for(let i=rings.length-1;i>=0;i--){
    let p=rings[i];p.t+=dt
    if(p.t>2.5){rings.splice(i,1);continue}
    g.strokeStyle='rgba(255,255,235,'+(.72-p.t*.285)+')';g.lineWidth=2
    for(let j=0;j<2;j++){const r=16+Math.min(W*.29,215)*Math.sin(.61*p.t)+j*10;g.beginPath();g.ellipse(p.x,p.y,r,r*.155,0,0,tau);g.stroke()}
  }
  for(let i=bits.length-1;i>=0;i--){
    const p=bits[i], sky=p.mode==='sky'
    p.t+=dt
    if(p.t>2.2){bits.splice(i,1);continue}
    p.dy+=(sky?63:250)*dt
    g.save();g.translate(p.x,p.y);g.fillStyle=g.strokeStyle=p.c;g.globalAlpha=1-p.t/2.2
    if(sky){
      g.shadowBlur=9;g.shadowColor=p.c;g.lineWidth=p.r*.55
      g.beginPath();g.moveTo(0,0);g.lineTo(p.dx*.085,p.dy*.085);g.stroke()
    }else{
      g.rotate(p.t*6)
      if(p.mode==='hearts'){g.font='20px serif';g.fillStyle='#fa8d9c';g.fillText('♥',0,0)}
      else g.fillRect(0,0,p.r*2,p.r)
    }
    g.restore()
    p.x+=p.dx*dt;p.y+=p.dy*dt
  }
}
requestAnimationFrame(draw)
