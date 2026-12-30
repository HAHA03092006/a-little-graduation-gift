import {createElement,Volume2,VolumeX,SlidersHorizontal} from 'lucide'
const $=s=>document.querySelector(s)
const toggle=$('#sound'), controls=$('#levels'), slider=$('#mixer input')
const saved=k=>{try{return localStorage.getItem('garden-'+k)}catch{return null}}
const save=(k,v)=>{try{localStorage.setItem('garden-'+k,String(v))}catch{}}
let volume=Number(saved('volume')??54), enabled=saved('on')!=='false', current='gate'
let ac, master, soundtrack, cues, sky, bus, busGain, custom=false, started=false
const ranges={gate:[0,21],home:[21,55.7],tour:[21,55.7],gallery:[21,55.7],book:[21,55.7],letter:[56,80.8],end:[81,101]}
function refresh(){
  toggle.replaceChildren(createElement(enabled&&volume?Volume2:VolumeX))
  toggle.setAttribute('aria-pressed',String(enabled))
  toggle.title=enabled?'Tắt âm thanh':'Bật âm thanh'
  toggle.setAttribute('aria-label',toggle.title)
  if(master)master.gain.setTargetAtTime(enabled?volume/100:0,ac.currentTime,.06)
  slider.value=volume
}
function play(force=false){
  if(!ac||!soundtrack)return
  const [a,b]=custom?[0,soundtrack.duration]:ranges[current]
  const now=ac.currentTime
  if(!force&&bus&&bus.loopStart===a)return
  if(bus){
    busGain.gain.cancelScheduledValues(now)
    busGain.gain.setTargetAtTime(0,now,.31)
    bus.stop(now+1.45)
  }
  bus=ac.createBufferSource()
  bus.buffer=soundtrack
  bus.loop=true;bus.loopStart=a;bus.loopEnd=b
  busGain=ac.createGain()
  busGain.gain.value=0
  busGain.gain.setTargetAtTime(current==='letter'?.49:.86,now,.44)
  bus.connect(busGain).connect(master)
  bus.start(now,a)
}
async function buffer(src){
  const response=await fetch(src)
  return ac.decodeAudioData(await response.arrayBuffer())
}
function ensure(){
  if(!enabled)return
  try{
    if(!ac){
      ac=new (window.AudioContext||window.webkitAudioContext)()
      master=ac.createGain();master.connect(ac.destination)
      refresh()
    }
    if(ac.state!=='running')ac.resume().catch(()=>{})
    if(started)return
    started=true
    buffer('./garden.mp3').then(b=>{if(!custom){soundtrack=b;play()}}).catch(()=>started=false)
    buffer('./fx.mp3').then(b=>cues=b).catch(()=>{})
    buffer('./sky.mp3').then(b=>sky=b).catch(()=>{})
  }catch{}
}
export function initAudio(){
  refresh()
  controls.append(createElement(SlidersHorizontal))
  controls.onclick=()=>{const node=$('#mixer');node.hidden=!node.hidden;controls.setAttribute('aria-expanded',String(!node.hidden))}
  document.addEventListener('pointerdown',e=>{
    if(!e.target.closest('.audio-controls')){$('#mixer').hidden=true;controls.setAttribute('aria-expanded','false')}
    if(!toggle.contains(e.target))ensure()
  })
  document.addEventListener('keydown',ensure)
  toggle.onclick=()=>{
    enabled=!enabled||!volume
    if(!volume){volume=54;save('volume',volume)}
    ensure();refresh();save('on',enabled)
  }
  slider.oninput=()=>{volume=Number(slider.value);enabled=volume>0;save('volume',volume);save('on',enabled);ensure();refresh()}
  document.addEventListener('visibilitychange',()=>{if(document.hidden)ac?.suspend().catch(()=>{});else if(ac)ensure()})
}
export async function changeMusic(url){
  if(!ac)return
  try{soundtrack=await buffer(url);custom=true;play(true)}finally{URL.revokeObjectURL(url)}
}
export function score(name){current=name;play();if(name==='home')sfx('wind');if(name==='tour')sfx('leaves')}
export function softer(){if(busGain)busGain.gain.setTargetAtTime(.33,ac.currentTime,.5)}
const times={paper:[0,1.95],page:[.91,1.05],water:[4,.94],bell:[5.93,1.5],hop:[8.3,.94],leaves:[13.15,1.9],fire:[1.5,4.9],wind:[6.2,1.4]}
let last=0
addEventListener('bloom',()=>{if(performance.now()-last>4900){last=performance.now();sfx('fire')}})
export function sfx(name){
  const audio=['fire','wind'].includes(name)?sky:cues
  if(!audio||!enabled||!times[name])return
  const source=ac.createBufferSource()
  source.buffer=audio
  source.connect(master)
  source.start(0,...times[name])
}

