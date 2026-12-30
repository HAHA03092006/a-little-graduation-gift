import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const {sin, cos, exp, sqrt, PI, abs, max, min} = Math
const V = (...v) => new T.Vector3(...v)
const clamp = v => max(0, min(1, v))
const smooth = (a, b, x) => {
  const u = clamp((x - a) / (b - a))
  return u * u * (3 - 2 * u)
}
const mix = (a, b, t) => a + (b - a) * t
const pulse = (t, a, b, c, d) => smooth(a,b,t) * (1 - smooth(c,d,t))
const bell = (x, y) => exp(-x*x-y*y)
const sides = [-1,1]
const white = 0xfff9e4, gold = 0xffc124, ink = 0x302130, navy = 0x142780
const royal = 0x234dd7, sky = 0x18b3ff, ivory = 0xfffdf0
const pink = 0xff8290, blush = 0xffa699, green = 0x96d573

// Model space: up = Y, face forward = +Z. Unit distances are relative to the head.
function group(parent, name, x=0, y=0, z=0) {
  const node = new T.Group()
  node.name = name
  node.position.set(x,y,z)
  parent.add(node)
  return node
}

function paint(geometry, shade) {
  const p = geometry.attributes.position
  const rgb = new Float32Array(3*p.count)
  const c = new T.Color()
  for (let i=0; i<p.count; i++) {
    shade(c, p.getX(i),p.getY(i),p.getZ(i))
    c.toArray(rgb, i*3)
  }
  geometry.setAttribute('color',new T.BufferAttribute(rgb,3))
  return geometry
}

// A single surface blends two raised eye sockets into the elliptical face.
function faceField(x,y,z) {
  const cheek = (sqrt((x/1.18)**2 + (y/.735)**2 + (z/.81)**2) - 1)*.8
  const brow = sqrt((abs(x)-.635)**2 + (y-.422)**2 + (z-.162)**2) - .49
  const h = max(0,.225-abs(cheek-brow))
  return min(cheek,brow) - h*h/.9
}
function boundary(field, limit) {
  let lo=0, hi=limit
  for (let i=0; i<15; i++) {
    const x = (lo+hi)/2
    if (field(x) < 0) lo=x
    else hi=x
  }
  return (lo+hi)/2
}
const faceZ = (x,y) => boundary(z=>faceField(x,y,z),1)
function sculptFace() {
  const g = new T.SphereGeometry(1,112,72)
  const p = g.attributes.position, n = g.attributes.normal
  const v = V(), e = .001
  for (let i=0; i<p.count; i++) {
    let x=p.getX(i), y=p.getY(i), z=p.getZ(i)
    const d = boundary(r=>faceField(x*r,y*r,z*r),1.5)
    x*=d; y*=d; z*=d
    p.setXYZ(i,x,y,z)
    v.set(faceField(x+e,y,z)-faceField(x-e,y,z),
          faceField(x,y+e,z)-faceField(x,y-e,z),
          faceField(x,y,z+e)-faceField(x,y,z-e)).normalize()
    n.setXYZ(i,v.x,v.y,v.z)
  }
  const leaf = new T.Color(0xb9ec83), jade = new T.Color(0x77c377)
  const shadow = new T.Color(0x42866a), peach = new T.Color(0xffbf84)
  const milk = new T.Color(0xfff7bd)
  return paint(g,(c,x,y,z)=>{
    const u = abs(x), f = smooth(.05,.44,z)
    c.copy(jade).lerp(leaf,smooth(-.83,.47,y))
      .lerp(milk, f * .27 * bell(x/.66,(y+.22)/.34))
      .lerp(peach, f * .56 * bell((u-.798)/.24,(y+.057)/.18))
      .lerp(shadow,.83 * bell((x+.06)/.643,(y-.765)/.213) * smooth(.72,.16,z))
      .multiplyScalar(1 - .50*f*bell((u-.592)/.273,(y-.375)/.286))
  })
}

function makeStudio(scene) {
  const materials = new Map(), spheres = new Map()
  const paintMat = new T.MeshStandardMaterial({vertexColors:true, roughness:.72})
  function clay(color) {
    if (color.isMaterial) return color
    if (!materials.has(color)) materials.set(color,new T.MeshStandardMaterial({color,roughness:.72}))
    return materials.get(color)
  }
  function solid(parent,g,color,x=0,y=0,z=0) {
    const m = new T.Mesh(g,clay(color))
    parent.add(m)
    m.position.set(x,y,z)
    return m
  }
  function ball(parent,color,x,y,z,w,h=w,d=w,detail=w<.086?12:16) {
    if (!spheres.has(detail)) spheres.set(detail,new T.SphereGeometry(1,detail, max(8,Math.round(.7*detail))))
    const b = solid(parent,spheres.get(detail),color,x,y,z)
    b.scale.set(w,h,d)
    return b
  }
  // Bake broad, soft contact shadows into surfaces that meet other pieces.
  // No second pass or shadow map is needed on a phone.
  function shade(m,ao) {
    const base = m.material.color
    m.geometry = paint(m.geometry.clone(), (c,x,y,z)=>{
      c.copy(base).multiplyScalar(1-clamp(ao(x,y,z)))
    })
    m.material = paintMat
    return m
  }
  function cord(parent,color,r,points,caps=false) {
    const curve = new T.CatmullRomCurve3(points.map(p=>V(...p)))
    const m = solid(parent,new T.TubeGeometry(curve, max(10,4*points.length),r,8),color)
    if (caps) for (const p of [points[0],points.at(-1)]) ball(parent,color,...p,r)
    return m
  }
  function rounded(parent,color,w,h,d,r,x,y,z) {
    return solid(parent,new RoundedBoxGeometry(w,h,d,2,r),color,x,y,z)
  }
  const glint = new T.MeshBasicMaterial({color:0xfffef3})
  const silk = new T.MeshStandardMaterial({color:gold,metalness:.10,roughness:.37,emissive:0x402200})
  const shadow = new T.Color(0x398468), stem = 0x549764
  const rig = group(scene,'Froggy the Graduate')

  // The pad has a wedge, a curled lip, radial veins and soft contact shadows.
  const pad = group(rig,'Lily pad')
  const padGeo = new T.BufferGeometry()
  const positions = [], indices = [], colors = []
  const rim = new T.Color(0xbddd80), lake = new T.Color(0x46ac76)
  const c = new T.Color(), segments=176, rings=38
  function padPoint(t,r,bottom=0) {
    const cut = 1 - .43*exp(-abs(t-1.06)*22)
    const l = cut*r*(1+.023*sin(5*t)+.013*cos(9*t))
    const y = r*r*(.035*sin(5*t)+.03*cos(3*t)+.083*r**5) - bottom
    return [1.85*l*cos(t), y, 1.54*l*sin(t)]
  }
  for (let i=0; i<=rings+5; i++) {
    const r = i<=rings ? i/rings : [1.003,1,.984,.955,0][i-rings-1]
    const b = i<=rings ? 0 : [.018,.05,.095,.122,.145][i-rings-1]
    for (let j=0; j<segments; j++) {
      const t = j * 2*PI/segments
      const [x,y,z] = padPoint(t,r,b)
      positions.push(x,y,z)
      const vein = (1-abs(sin(5.5*t+.24*r)))**6 * r * (1-r)
      const occlusion = .8*bell(x/.92,z/.79) + .84*bell((abs(x)-.68)/.361,(z-.635)/.338)
        + .65*bell((x+1.23)/.32,(z-.645)/.29) + .66*bell((x-1.25)/.37,(z-.32)/.35)
      c.copy(lake).lerp(rim,clamp(.7*r + vein + .24*r**16))
        .lerp(shadow,clamp(occlusion+.67*smooth(.01,.12,b)))
        .multiplyScalar(1-.667*clamp(occlusion))
      colors.push(c.r,c.g,c.b)
      if (i) {
        const a=(i-1)*segments+j, k=(i-1)*segments+(j+1)%segments
        indices.push(a,k,a+segments,k,k+segments,a+segments)
      }
    }
  }
  padGeo.setIndex(indices)
  padGeo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  padGeo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  padGeo.computeVertexNormals()
  solid(pad,padGeo,paintMat)

  // Flower petals have darker roots and curl toward the centre.
  const petals = new Map()
  function flower(parent,x,y,z,r,col,layers=1) {
    const f = group(parent,'Blossom',x,y,z)
    if (!petals.has(col)) {
      const tip = new T.Color(col), base = new T.Color(col===white ? 0xf4c294 : 0xf37492)
      const petal = paint(new T.SphereGeometry(1,12,8),(c,x,y)=>c.copy(base).lerp(tip,smooth(-1,.62,y)))
      petals.set(col,petal)
    }
    for (let j=0;j<layers;j++) {
      const n = layers===1 ? 6 : 9-j
      for (let i=0;i<n;i++) {
        const az = (i+.54*j)*2*PI/n, rise = layers===1 ? .13 : .25+.405*j
        const h = (.47-.05*j)
        const petal = solid(f,petals.get(col),paintMat,sin(az)*cos(rise)*h,cos(az)*cos(rise)*h,h*sin(rise))
        petal.rotation.set(rise,0,-az,'ZXY')
        petal.scale.set(layers===1?.294:.247-.028*j,.55-.05*j,.16-.026*j)
      }
    }
    ball(f,0xffbd43,0,0,layers===1?.156:.53,.305,.305,.213)
    if (layers>1) {
      for (let i=0;i<7;i++) ball(f,0xffdc77,.18*sin(i*.898),.18*cos(i*.898),.687,.072)
    }
    f.scale.setScalar(r)
    return f
  }
  flower(pad,1.25,.074,.325,.427,0xffdae4,3).rotation.set(-.943,-.3,.26)
  flower(pad,-1.24,.11,.618,.226,white).rotation.set(-.81,.16,-.36)
  flower(pad,-1.42,.084,.294,.144,0xffb0bc).rotation.set(-1.05,.22,.08)
  flower(pad,1.216,.108,.81,.127,white).rotation.set(-.74,.08,0)
  const dew = new T.MeshStandardMaterial({color:0x94e7d1,roughness:.18,metalness:.06})
  for (const [x,y,z,r] of [[-.42,.04,1.26,.084],[-.622,.034,1.204,.035],[1.617,.051,-.076,.068],[-1.048,.034,.974,.056],[.224,.037,1.34,.045],[-1.577,.093,-.23,.074]]) {
    ball(pad,dew,x,y,z,r,r*.89,r)
    ball(pad,glint,x-.247*r,y+.53*r,z+.713*r,r*.195)
  }

  const body = group(rig,'Graduate')
  const robe = group(body,'Gown')
  // The two satin panels follow the chest and turn out toward the hem.
  const gownRadius=.782
  shade(ball(robe,0x1d2988,0,.662,.03,gownRadius,.735,.652,40),
    (x,y,z)=>.51*bell(x/1.36,(y-.61)/.46)+.42*bell(z/.71,(y+.596)/.54))
  const skyBlue = new T.Color(sky), paperWhite = new T.Color(ivory)
  function stole(s) {
    const fabric = new T.PlaneGeometry(2,1,12,48)
    const p = fabric.attributes.position, rgb = new Float32Array(3*p.count)
    for (let i=0;i<p.count;i++) {
      const t=.5-p.getY(i), u=p.getX(i), v=s*u
      const x = s*(.253+.189*t-.085*exp(-9*t)) + u*(.103+.018*t)
      const y = 1.172-.946*t+.034*v*t
      const z = .065+.652*sqrt(max(.06,1-(x/gownRadius)**2-((max(y,.58)-.662)/.735)**2))
      p.setXYZ(i,x,y,z+.019*sin(t*4.62)+.017*cos(3.3*v)+.023*t*t)
      const band = t<.285||t>.858||(t>.783&&t<.818)
      c.copy(band?skyBlue:paperWhite)
        .multiplyScalar((1-.35*bell(t/.263,0))*(1-.27*abs(v)**6))
        .toArray(rgb,3*i)
    }
    fabric.setAttribute('color',new T.BufferAttribute(rgb,3))
    fabric.computeVertexNormals()
    solid(robe,fabric,paintMat)
  }
  cord(robe,0x12164f,.023,[[0,.15,.511],[0,.57,.683],[0,.864,.66],[0,1.098,.51]])
  ball(robe,silk,0,.886,.692,.034,.034,.021)
  for (const s of sides) {
    stole(s)
    shade(ball(body,0x65ad62,.668*s,.295,.118,.372,.342,.468,24),
      (x,y,z)=>.53*bell((s*x+.63)/.9,(y-.25)/1.16)+.49*bell((y+.26)/.56,(z-.95)/.42)+.5*smooth(-.39,-.96,y))
    const foot = group(body,'Webbed foot',.682*s,.147,.573)
    foot.rotation.y = s*.29
    shade(ball(foot,0x81c56a,0,0,0,.282,.159,.333,24),
      (x,y,z)=>.40*bell(z/.62,(y-.931)/.76)+.5*smooth(-.39,-.96,y))
    for (let j=-1;j<=1;j++) ball(foot,green,j*.134,-.012,.196-.039*abs(j),.111,.103,.171)
  }

  const head = group(body,'Head',0,1.60,.065)
  solid(head,sculptFace(),paintMat)
  const eyes = []
  const cocoa = new T.Color(0x291822), amber = new T.Color(0x98512f)
  const pupilGeo = paint(new T.SphereGeometry(1,36,24),(c,x,y,z)=>{
    c.copy(cocoa).lerp(amber,.88*bell(x/.8,(y+.687)/.31)*smooth(.03,.36,z))
  })
  const glossy = new T.MeshStandardMaterial({vertexColors:true,roughness:.31})
  for (const s of sides) {
    const x=.584*s, y=.407
    const socket = group(head,'Eye',x,y,faceZ(x,y)-.042)
    socket.rotation.set(-.102,.166*s,0)
    const iris = group(socket,'Iris')
    solid(iris,pupilGeo,glossy).scale.set(.228,.247,.156)
    ball(iris,glint,-.068,.089,.139,.064,.068,.03,20)
    ball(iris,glint,.074,.02,.151,.028,.027,.014)
    ball(iris,glint,-.124,-.117,.102,.017)
    const lid = group(socket,'Closed eyelid')
    cord(lid,ink,.022,[[-.155,.022,.04],[-.081,-.021,.082],[0,-.041,.1],[.081,-.021,.08],[.155,.022,.044]],true)
    eyes.push({iris,lid,s})
    const cheek = group(head,'Rosy cheek',.795*s,-.043,faceZ(.795,-.043)-.012)
    cheek.rotation.set(.052,s*.559,.056*s)
    ball(cheek,blush,0,0,0,.179,.104,.044,28)
    for (let i=-1; i<2; i++) {
      ball(cheek,0xff7f7e,.051*i,-.002,.042-.003*abs(i),.011,.037,.008).rotation.z=-.27
    }
    for (const [u,v,r] of [[.972,.128,.033],[.898,.176,.022],[.998,.212,.023]]) {
      ball(head,0xd3f093,u*s,v,faceZ(u,v),r)
    }
    ball(head,0x65904f,.078*s,.177,faceZ(.078,.177),.018,.028,.013).rotation.z=.31*s
  }
  const smile = group(head,'Smile',0,.017,.817)
  cord(smile,ink,.021,[[-.181,.005,-.011],[-.112,-.065,-.008],[0,-.087,-.006],[.112,-.065,-.008],[.181,.005,-.011]],true)
  const laugh = group(head,'Laugh',0,-.035,.806)
  ball(laugh,ink,0,0,0,.163,.098,.032,28)
  ball(laugh,0xff8891,0,-.044,.022,.108,.044,.017,24)

  // A velvet mortarboard, braided cord and a swinging, hand-threaded tassel.
  const cap = group(head,'Mortarboard',-.067,.867,-.068)
  const band = solid(cap,new T.CylinderGeometry(.668,.568,.339,56),navy,0,.028,0)
  band.scale.z=.9
  for (const [r,y,col] of [[.577,-.121,royal],[.586,-.092,gold]]) {
    const trim=solid(cap,new T.TorusGeometry(r,.013,8,56),col,0,y,0)
    trim.rotation.x=PI/2
    trim.scale.y=.9
  }
  const board = group(cap,'Velvet',0,.236,0)
  board.rotation.y=.696
  rounded(board,0x172e9b,1.666,.119,1.666,.044,0,0,0)
  rounded(board,royal,1.669,.026,1.669,.012,0,-.011,0)
  ball(cap,royal,0,.315,0,.083,.045,.083)
  cord(cap,silk,.023,[[0,.312,.012],[.482,.319,.079],[1.044,.311,.088],[1.143,.287,.099],[1.187,.22,.117]])
  const tassel = group(cap,'Golden tassel',1.187,.225,.117)
  cord(tassel,silk,.026,[[0,.005,0],[.046,-.119,.04],[.048,-.328,.07],[.042,-.45,.075]])
  ball(tassel,0xffdb59,.042,-.45,.075,.072,.077,.072)
  ball(tassel,0xd58817,.042,-.515,.075,.078,.025,.078)
  for(let i=0;i<9;i++) {
    const a = i*2*PI/9
    const t = ball(tassel,i%2?silk:0xffdb42,.044+.062*cos(a),-.665,.072+.062*sin(a),.045,.166,.045)
    t.rotation.set(-.199*sin(a),0,.199*cos(a))
  }
  flower(cap,-.162,.008,.546,.114,white).rotation.set(-.163,-.23,.04)

  function emboss(parent,shape,color,depth,bevel,x,y,z) {
    const g = new T.ExtrudeGeometry(shape,{depth,curveSegments:12,bevelSegments:4,bevelSize:bevel,bevelThickness:bevel})
    return solid(parent,g,color,x,y,z)
  }
  const heart = new T.Shape()
  heart.moveTo(0,.238)
  heart.bezierCurveTo(-.202,.571,-.6,.364,-.474,.048)
  heart.bezierCurveTo(-.418,-.094,-.158,-.328,0,-.434)
  heart.bezierCurveTo(.158,-.328,.418,-.094,.474,.048)
  heart.bezierCurveTo(.6,.364,.202,.571,0,.238)

  const letter = group(body,'Letter',0,.622,.905)
  rounded(letter,0xffe7c1,1.339,.778,.115,.054,0,0,0)
  rounded(letter,0xfff1d4,1.318,.761,.056,.028,0,0,.039)
  for (const s of sides) {
    cord(letter,0xe9b888,.011,[[.63*s,-.342,.065],[.36*s,-.135,.065],[.143*s,.011,.065]])
  }
  const flap = group(letter,'Flap',0,.367,.099)
  const triangle = new T.Shape()
  triangle.moveTo(-.61,0)
  triangle.lineTo(.61,0)
  triangle.quadraticCurveTo(.66,-.012,.6,-.06)
  triangle.lineTo(.075,-.442)
  triangle.quadraticCurveTo(0,-.498,-.075,-.442)
  triangle.lineTo(-.6,-.06)
  triangle.quadraticCurveTo(-.66,-.012,-.61,0)
  emboss(flap,triangle,0xd69462,.008,.014,0,-.024,-.016)
  emboss(flap,triangle,0xfff6e4,.019,.016,0,0,0)
  for (const s of sides) {
    for (let i=0;i<7;i++) {
      const x=.148+i*.071
      solid(flap,new T.BoxGeometry(.039,.009,.008),0xe9c99a,x*s,-.437+.721*x,.036).rotation.z=.626*s
    }
  }
  const seal = group(flap,'Heart seal',0,-.416,.061)
  emboss(seal,heart,0xd95562,.046,.055,0,-.044,0)
  emboss(seal,heart,0xff7184,.068,.065,0,0,.047)
  ball(seal,0xffc5c0,-.301,.254,.128,.094,.049,.026).rotation.z=.42
  seal.scale.setScalar(.341)
  const note = group(letter,'Notepaper',0,0,.123)
  rounded(note,0xfffdf6,1.148,.706,.02,.01,0,0,0)
  for (let i=0; i<3; i++) {
    rounded(note,0xf3bf95,i===2?.491:.798,.018,.009,.004,i===2?-.152:0,.121-i*.119,.014)
  }
  const hug = group(body,'Big heart',0,.642,.958)
  emboss(hug,heart,0xff7889,.085,.122,0,0,-.068)
  ball(hug,0xffbdb6,-.295,.242,.136,.081,.047,.023).rotation.z=.46
  const bouquet = group(body,'Bouquet',0,.516,.963)
  for (const s of sides) {
    const paper = solid(bouquet,new T.CylinderGeometry(.248,.082,.49,18),s===1?0xecaa7c:0xffd39a,.096*s,-.084,-.03)
    paper.rotation.z=-s*.32
    paper.scale.z=.71
    ball(bouquet,0xff94a3,s*.104,-.162,.162,.148,.078,.059).rotation.z=.347*s
    cord(bouquet,0xe37376,.029,[[.018*s,-.163,.184],[.092*s,-.256,.18],[.166*s,-.342,.16]])
  }
  ball(bouquet,pink,0,-.166,.208,.077)
  // Baby's breath. Each spray branches from one stem. Five cupped petals
  // surround a tiny butter-coloured centre. Small closed buds break up the rim.
  const petal = paint(new T.SphereGeometry(1,8,5),(c,x,y)=>{
    c.setHex(0xfff9ed).multiplyScalar(.74+.36*smooth(-1,.46,y))
  })
  function sprig(x,y,z,angle,r) {
    const origin = V(.041*x,-.101,.04)
    const fork = V(x*.726,y*.619,abs(x)>.4 ? .171 : z*.684)
    function stalk(a,b,d,color=stem) {
      const center=a.clone().lerp(b,.5)
      ball(bouquet,color,center.x,center.y,center.z,d,d,.5*a.distanceTo(b)+.011,8)
        .quaternion.setFromUnitVectors(V(0,0,1),b.clone().sub(a).normalize())
    }
    stalk(origin,fork,.013)
    for (const s of sides) {
      ball(bouquet,s===1?stem:0x83b976,fork.x+s*.037,fork.y-.015,fork.z,.036,.117,.018,9)
        .rotation.z=.6*x-s*.667
    }
    for (let i=0;i<6;i++) {
      const a = angle+1.255*i, offset = i===5?0:(1.07+.178*sin(a*3))*r
      const bud = V(x+sin(a)*offset,y+cos(a)*offset,z+(i===5?.064:.028*sin(a*1.838)))
      stalk(fork,bud,.007)
      if (i===3||i===1) {
        ball(bouquet,ivory,bud.x,bud.y,bud.z,r*.36,r*.405,r*.331,8)
        continue
      }
      const f=group(bouquet,'Gypsophila',bud.x,bud.y,bud.z)
      f.rotation.set(-.364+.324*sin(a),.348*cos(a)+.427*x,a)
      f.scale.setScalar((i===5?.931:.628+.134*cos(a*2))*r)
      for(let k=0;k<5;k++){
        const theta=2*PI*k/5
        const p=solid(f,petal,paintMat,.449*sin(theta),.449*cos(theta),0)
        p.rotation.set(.315,0,-theta,'ZXY')
        p.scale.set(.377,.532,.312)
      }
      ball(f,0xffdd89,0,0,.218,.237,.237,.193,8)
    }
  }
  for(const args of [
    [-.409,.286,.163,.421,.088],[-.283,.392,-.011,1.733,.082],
    [-.078,.456,-.048,.804,.091],[.138,.418,-.04,.508,.079],
    [.343,.352,-.046,.518,.082],[.429,.237,.143,2.148,.071],
    [-.234,.264,.13,1.642,.079],[.281,.233,.151,2.317,.084],
    [.067,.306,.126,.034,.077],[-.101,.187,.187,.417,.096],
    [.126,.166,.197,1.421,.081]
  ]) sprig(...args)

  // Each sleeve is a single closed sweep, including its rolled edge and dark
  // lining. The stripe is woven into the surface with vertex colours. Sharing
  // vertices all the way around keeps the highlight continuous at the seam.
  const cloth = new T.MeshStandardMaterial({vertexColors:true,roughness:.94})
  const navyCloth = new T.Color(navy), blueTrim = new T.Color(royal)
  function makeSleeve(side) {
    const count=48, pos=[], rgb=[], index=[]
    const ring = (z,r,stripe=0,light=1)=>{
      const start=pos.length/3
      const bend=bell((z+.426)/.827,0)*(1-smooth(-.223,.58,z))
      if(!r){
        pos.push(side*.054*bend,-.047*bend,z)
        c.copy(navyCloth).multiplyScalar(light)
        rgb.push(c.r,c.g,c.b)
        if(start) for(let j=0;j<count;j++){
          index.push(start-count+j,start-count+(j+1)%count,start)
        }
        return
      }
      for(let j=0;j<count;j++){
        const angle=2*PI*j/count, u=cos(angle), v=sin(angle)
        pos.push(r*u+side*.054*bend, r*v-.047*bend,z)
        c.copy(navyCloth).lerp(blueTrim,stripe).multiplyScalar(light)
        rgb.push(c.r,c.g,c.b)
        const a=start+j,b=start+(j+1)%count
        if(start===1) index.push(0,b,a)
        else index.push(a-count,b-count,a,b-count,b,a)
      }
    }
    for(let i=0;i<=10;i++) {
      const t=PI*.5*i/10
      ring(-.901-.59*cos(t),.232*sin(t),0,.66+.34*sin(t))
    }
    for(let i=1;i<=17;i++) {
      const t=i/17
      ring(-.901+1.02*t,.232+.009*smooth(0,1,t))
    }
    ring(.138,.241,1)
    ring(.26,.241,1)
    ring(.391,.241,1)
    ring(.411,.241)
    for(let i=1;i<=16;i++) {
      const t=PI*i/16
      ring(.411+.178*sin(t),.168+.073*cos(t),0,1-.859*smooth(1.26,2.73,t))
    }
    ring(.214,.095,0,.14)
    ring(.214,0,0,.14)
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
    g.setIndex(index)
    g.computeVertexNormals()
    return g
  }
  const paws = sides.map(s=>{
    const arm = group(body,'Sleeve')
    solid(arm,makeSleeve(s),cloth)
    shade(ball(arm,0x81c56a,0,0,.681,.155,.155,.461,24),
      (x,y,z)=>.41*smooth(.104,-.478,z))
    const hand = group(body,'Paw')
    shade(ball(hand,green,0,0,0,.166,.173,.123,20),
      (x,y,z)=>.41*smooth(.02,-.82,s*x)+.27*smooth(.1,-.9,z))
    for (let j=-1; j<=1; j++) {
      ball(hand,green,(-.119+.043*abs(j))*s,j*.089,.031,.098,.075,.09).rotation.z=s*j*-.255
    }
    return {arm,hand,s,shoulder:V(.689*s,.889,.301)}
  })

  // Each fixed group of clay pieces shares a vertex-coloured mesh. Animated
  // joints, glossy eyes, metal and the little highlights remain independent.
  function batch(parent, exclude=[]) {
    const remove=[], parts=[]
    parent.updateWorldMatrix(true,true)
    const inverse = parent.matrixWorld.clone().invert()
    function collect(m) {
      if (exclude.includes(m)) return
      if (m.isMesh && m.material.isMeshStandardMaterial && m.material.roughness===.72 && m.geometry.index && m.geometry.attributes.position.count<2000) {
        const g = m.geometry.clone()
        g.applyMatrix4(new T.Matrix4().multiplyMatrices(inverse,m.matrixWorld))
        g.deleteAttribute('uv')
        if (!g.attributes.color) paint(g,c=>c.copy(m.material.color))
        parts.push(g)
        remove.push(m)
      } else m.children.forEach(collect)
    }
    collect(parent)
    if (parts.length<2) return
    remove.forEach(m=>m.removeFromParent())
    solid(parent,mergeGeometries(parts),paintMat)
  }
  batch(pad)
  batch(bouquet)
  batch(robe)
  batch(flap)
  batch(tassel)
  batch(cap,[tassel])
  paws.forEach(({hand})=>batch(hand))
  body.children.filter(m=>m.name==='Webbed foot').forEach(m=>batch(m))
  batch(head,[cap,smile,laugh,...eyes.map(({iris})=>iris.parent)])

  // Feather opacity rather than RGB, so transparent areas stay clear.
  const glowGeo = new T.PlaneGeometry(1,1,40,40)
  const glowPos = glowGeo.attributes.position
  const glowTint = new T.BufferAttribute(new Float32Array(4*glowPos.count),4)
  for(let i=0;i<glowPos.count;i++){
    const r = Math.hypot(glowPos.getX(i),glowPos.getY(i))
    glowTint.setXYZW(i,1,1,1,exp(-13*r*r)*(1-smooth(.35,.5,r)))
  }
  glowGeo.setAttribute('color',glowTint)
  const halo = solid(scene,glowGeo,new T.MeshBasicMaterial({
    color:0xffe493, vertexColors:true, transparent:true, depthWrite:false,
    blending:T.AdditiveBlending
  }),0,.923,1.436)
  const light = new T.PointLight(0xffbe52,0,2.7)
  light.position.set(0,1.175,1.44)
  scene.add(light)

  function pose(name,t,clock,gazeX,gazeY,blink,doze,shock) {
    const key = action => name===action
    const soft = pulse(t,0,.347,1.86,2.377)
    const win = key('unlock')
    const puzzled = key('wrong') ? pulse(t,0,.219,1,1.47) : 0
    const open = win?smooth(.778,1.577,t):0
    const read = key('read')?pulse(t,0,.48,3.5,4.1):0
    const wave = key('wave')?soft:0
    const flower = key('flower')?pulse(t,0,.405,2.94,3.42):0
    const heart = key('heart')?soft:0
    const clap = key('clap')?soft:0
    const throwHat = win || key('hat')
    const jump = win || key('jump') || key('hat')
    const height = jump?max(0,1-((t-.49)/.32)**2):0
    const lift = throwHat?max(0,1-((t-.746)/.489)**2):0
    const sink = jump ? .121*pulse(t,0,.081,.112,.188)+.087*pulse(t,.775,.882,.905,1.049) : 0
    const happy = (jump?pulse(t,0,.242,1.536,1.961):0)+flower+clap+heart
    const breath = .014*sin(clock*2.357)
    const zoom = win ? smooth(1.146,2.416,t) : 0
    const closed = max(doze,blink)
    const mood = clamp(1.6*happy+shock)
    const hold = max(flower,heart,clap)
    const present = .817+.183*max(read,open)
    const tilt = .024*sin(.943*clock)
    body.position.set(0,.642*height+.152*shock,0)
    body.scale.set(1+.576*sink,1+breath-sink+.049*height,1+.471*sink)
    head.rotation.set(-.121-.123*gazeY+.165*read+.214*doze-.057*shock,
      gazeX*.144-.075*puzzled, tilt+.206*puzzled-.098*wave+.095*heart+.134*doze)
    head.scale.set(1+.053*puzzled,1-.04*puzzled,1)
    head.position.y = 1.6+breath-.074*doze
    for (const {iris,lid,s} of eyes) {
      iris.position.set(.039*gazeX-.023*puzzled*s,.037*gazeY-.056*read,0)
      iris.scale.set(1+.116*mood,max(.008,1-closed)*(1+.158*mood-.127*puzzled*s),1)
      iris.visible = closed<.84
      lid.visible = !iris.visible
    }
    smile.visible = mood<.45
    smile.scale.set(1-.256*puzzled,1-.315*puzzled,1)
    laugh.visible = !smile.visible
    laugh.scale.set(1-.31*shock,mood,1)
    cap.position.set(-.067-.26*lift,.867+lift*1.008,-.068)
    cap.rotation.set(.117+lift*.262,.066+lift*.686,.091+lift*.534)
    tassel.rotation.z = .134+.066*sin(clock*2.56)+.163*sin(t*14)*max(lift,wave)+.37*lift
    letter.visible = hold < .994
    letter.scale.setScalar(present*(1-.997*hold))
    letter.rotation.set(-.118-.332*read,0,-.038+.053*sin(2*clock)*read-.17*wave)
    // Keep the envelope corners in front of the cuff throughout the opening.
    letter.position.set(-.114*wave,.558+.110*read+.149*open,.994+.134*read+.169*open)
    flap.rotation.x = -3.31*read-2.77*open
    note.visible = read>.5
    note.position.y = .196*read
    hug.visible = heart>.005
    hug.scale.setScalar(heart*(1.079+.048*sin(t*9)))
    bouquet.visible = flower>.005
    bouquet.scale.setScalar(1.092*flower)
    bouquet.rotation.z = .033*sin(t*2.72)
    light.intensity = (.114+1.64*zoom)*open
    halo.visible = open>0
    halo.material.opacity = open*(.46+.59*zoom)
    halo.scale.setScalar(2.03+zoom*2.87)
    for (const {arm,hand,s,shoulder} of paws) {
      const hi = s===1?wave:0
      const clapIn = clap*(.208+.224*cos(t*15.2))
      const inset=(1-present)*(1-max(hold,hi))
      const x = (.635-.508*inset-.191*heart-.296*flower-clapIn+.551*hi+.129*sin(t*13)*hi)*s-.099*wave
      const y = .584-.556*inset-.025*s+.035*read+.677*hi+.047*clap+.085*open
      const z = 1.032+.273*inset+.20*open+.138*read-.431*hi+.054*heart-.061*clap+.095*flower
      hand.position.set(x,y,z)
      hand.rotation.z = s*.147+hi*(-1.61+.454*sin(t*13))
      hand.rotation.y = s*.412-.566*hi
      arm.position.copy(shoulder).lerp(hand.position,.5)
      arm.scale.z = shoulder.distanceTo(hand.position)*.5
      arm.lookAt(body.localToWorld(hand.position.clone()))
      hand.position.z += .047*read
    }
    return {zoom,pull:.462*lift+.152*height+.068*shock}
  }

  return {rig,pose}
}

// Bake a portable glTF animation from the same poses used on the web.
// Visibility in core glTF is represented by shrinking a prop out of view.
function bakeClips(rig,pose) {
  const actions = {idle:5,wave:2.5,flower:3.7,clap:2.5,heart:2.5,read:4.3,hat:2.5,jump:2.1,
    wrong:1.6,unlock:2.4,sleep:4.4}
  pose('idle',0,0,0,0,0,0,0)
  const model = rig.clone(), source=[], target=[]
  rig.traverse(m=>source.push(m))
  model.traverse(m=>{
    if (!m.visible) m.scale.setScalar(.00001)
    m.visible=true
    target.push(m)
  })
  const hidden = V(.00001,.00001,.00001)
  const animations = Object.entries(actions).map(([action,duration])=>{
    const n = Math.ceil(24*duration)
    const times = Array.from({length:n+1},(_,i)=>i*duration/n)
    const channels = source.flatMap((m,i)=>['position','quaternion','scale'].map(key=>({
      m, key, label:target[i].uuid+'.'+key, values:[]
    })))
    for (const t of times) {
      const blink = action==='idle'?pulse(t,2.1,2.19,2.24,2.34):0
      const sleep = action==='sleep'?pulse(t,.37,1.72,3.353,3.51):0
      const shock = action==='sleep'?pulse(t,3.43,3.57,3.63,3.95):0
      pose(action,t,t,0,0,blink,sleep,shock)
      for (const {m,key,values} of channels) {
        const v = key==='scale'&&!m.visible ? hidden : m[key]
        v.toArray(values,values.length)
      }
    }
    const tracks=[]
    for(const {key,label,values} of channels) {
      const size=key==='quaternion'?4:3
      if (!values.some((x,i)=>abs(x-values[i%size])>1e-6)) continue
      const Track=size===4?T.QuaternionKeyframeTrack:T.VectorKeyframeTrack
      tracks.push(new Track(label,times,values))
    }
    return new T.AnimationClip(action,duration,tracks).optimize()
  })
  return {model,animations}
}

export async function mountFrog(container) {
  const renderer = new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:'low-power'})
  const canvas = renderer.domElement
  canvas.setAttribute('aria-hidden','true')
  canvas.style.cssText = 'display:block;width:100%;height:100%;pointer-events:none'
  container.append(canvas)
  const scene = new T.Scene()
  const camera = new T.OrthographicCamera(-2,2,2,-2,.03,24)
  const {rig,pose} = makeStudio(scene)
  function lamp(color,intensity,x,y,z) {
    const light = new T.DirectionalLight(color,intensity)
    light.position.set(x,y,z)
    scene.add(light)
  }
  scene.add(new T.HemisphereLight(0xf9fff9,0xfff3e2,1.225))
  lamp(0xffefd7,2.72,-4,6,3)
  lamp(0xe3f6ff,.476,4,2,4.36)
  lamp(0xfff4d3,3.085,-3,.85,-4)
  lamp(0xfff2bf,5.4,4,1.459,-4.29)
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const now = ()=>performance.now()*.001
  let width=1,height=1, active=true, disposed=false, frame=0
  let name='idle', since=now(), last=since, interacted=since, startled=-100, blink=since+2.72
  let mouseX=0,mouseY=0,x=0,y=0
  let budget=min(2,window.devicePixelRatio||1)
  let frames=0, epoch=last, stillFrame=''
  function resize() {
    if (disposed) return
    width=max(1,container.clientWidth)
    height=max(1,container.clientHeight)
    const ratio = min(budget,1176/max(width,height))
    const w=max(1,Math.round(width*ratio)), h=max(1,Math.round(height*ratio))
    if (w!==canvas.width || h!==canvas.height) {
      renderer.setSize(w,h,false)
      stillFrame=''
    }
  }
  function interact() {
    const time = now()
    if (time-interacted>29) startled=time
    interacted=time
  }
  function pointer(event) {
    if (!active) return
    interact()
    const rect=container.getBoundingClientRect()
    mouseX = 2*clamp((event.clientX-rect.left)/max(1,rect.width))-1
    mouseY = 1-2*clamp((event.clientY-rect.top)/max(1,rect.height))
  }
  function act(next='idle') {
    interact()
    name=next
    since=now()
    stillFrame=''
  }
  function draw(action,age,time,aspect,dx=0,dy=0,closed=0,sleep=0,shock=0) {
    const {zoom,pull} = pose(action,age,time,dx,dy,closed,sleep,shock)
    const radius = mix(1.985*(1+pull),.297,zoom)
    camera.right = radius*max(1,aspect)
    camera.left = -camera.right
    camera.top = radius*max(1,1/aspect)
    camera.bottom = -camera.top
    camera.updateProjectionMatrix()
    const target = V(0,mix(1.319+1.79*pull,1.065,zoom),1.033*zoom)
    camera.position.copy(target).add(V((-.974+dx*.491)*(1-zoom),2.061+dy*.353,7.55))
    camera.lookAt(target)
    renderer.render(scene,camera)
  }
  function render(time) {
    if (disposed || !active) return
    time *= .001
    frame=requestAnimationFrame(render)
    if (document.hidden || width<2 || height<2) return
    const dt = time-last
    const age = max(0,time-since)
    const rest = name==='idle'||age>4.1
    if (dt<(rest?1/32:1/66)) return
    if (reduced.matches) {
      const fixed = rest?'idle':name
      if (stillFrame!==fixed) {
        draw(fixed,fixed==='unlock'?1.54:1,1,width/height)
        stillFrame=fixed
      }
      return
    }
    stillFrame=''
    last=time
    if (!rest && dt<.16) {
      if (!frames++) epoch=time
      if (frames===30) {
        if (time-epoch>1.36 && budget>.95) {
          budget=max(.883,budget*.769)
          resize()
        }
        frames=0
      }
    } else frames=0
    x=mix(x,mouseX,1-exp(-dt*6.66))
    y=mix(y,mouseY,1-exp(-dt*6.66))
    if (time>blink+.225) blink=time+2.345+3.26*Math.random()
    const closed = pulse(time-blink,0,.071,.12,.21)
    const sleep = smooth(27,29,time-interacted)
    const shock = pulse(time-startled,0,.126,.164,.48)
    draw(name,age,time,width/height,x,y,name==='unlock'?0:closed,sleep,shock)
  }
  const observer = new ResizeObserver(resize)
  observer.observe(container)
  const intersection = new IntersectionObserver(([entry])=>{
    if (disposed) return
    if (!active && entry.isIntersecting) frame=requestAnimationFrame(render)
    active=entry.isIntersecting
    if (!active) cancelAnimationFrame(frame)
  })
  intersection.observe(container)
  window.addEventListener('pointermove',pointer,{passive:true})
  window.addEventListener('pointerdown',pointer,{passive:true})
  window.addEventListener('keydown',interact)
  resize()
  draw('idle',0,1,width/height)
  frame=requestAnimationFrame(render)

  return {
    act,
    png(size=1024,action='idle',t=1) {
      renderer.setSize(size,size,false)
      draw(action,t,1,1)
      const src=canvas.toDataURL('image/png')
      resize()
      return src
    },
    async glb() {
      const {GLTFExporter}=await import('three/addons/exporters/GLTFExporter.js')
      const {model,animations}=bakeClips(rig,pose)
      draw('idle',0,1,width/height)
      return new GLTFExporter().parseAsync(model,{binary:true,animations})
    },
    dispose() {
      disposed=true
      cancelAnimationFrame(frame)
      observer.disconnect()
      intersection.disconnect()
      window.removeEventListener('pointermove',pointer)
      window.removeEventListener('pointerdown',pointer)
      window.removeEventListener('keydown',interact)
      const resources=new Set()
      scene.traverse(m=>{
        if (!m.isMesh) return
        resources.add(m.geometry)
        resources.add(m.material)
      })
      resources.forEach(r=>r.dispose())
      renderer.dispose()
      canvas.remove()
    }
  }
}
