// Procedural surface preview for the bundled cleaner. No network or model calls.
// All material colours below are display references, not production standards.
export const materials = [
  {id:'aluminum',name:'拉丝铝合金',color:[164,173,185],gloss:68,angle:0},
  {id:'carbon',name:'碳纤维',color:[43,47,55],gloss:56,angle:0},
  {id:'walnut',name:'胡桃木',color:[140,84,48],gloss:27,angle:90},
  {id:'polymer',name:'细砂哑光塑料',color:[62,111,101],gloss:14},
  {id:'ceramic',name:'釉面陶瓷',color:[222,213,194],gloss:83},
  {id:'frost',name:'磨砂玻璃',color:[126,182,199],gloss:39},
  {id:'linen',name:'亚麻平纹',color:[199,177,147],gloss:12,angle:0,fabric:true},
  {id:'denim',name:'牛仔斜纹',color:[59,93,137],gloss:16,angle:0,fabric:true},
  {id:'canvas',name:'棉帆布',color:[177,116,44],gloss:9,angle:0,fabric:true},
  {id:'knit',name:'针织布',color:[169,76,64],gloss:13,angle:0,fabric:true},
  {id:'herringbone',name:'人字纹',color:[124,123,118],gloss:11,angle:0,fabric:true},
  {id:'mesh',name:'网眼布',color:[47,67,70],gloss:24,angle:0,fabric:true},
]

export const materialById = id=>materials.find(m=>m.id===id) || materials[0]
const clamp=x=>Math.max(0,Math.min(1,x))
const fade=x=>x*x*(3-2*x)
const blend=(a,b,t)=>a+(b-a)*t
const bell=x=>Math.exp(-x*x)

// Fixed grain in object coordinates avoids shimmer as the user fine-tunes a selection.
function random(x,y) {
  let n=Math.imul(x,374761393)+Math.imul(y,668265263)
  n=Math.imul(n^(n>>>13),1274126177)
  return ((n^(n>>>16))>>>0)/2147483648-1
}
function noise(x,y) {
  const i=Math.floor(x), j=Math.floor(y)
  const u=fade(x-i),v=fade(y-j)
  return blend(blend(random(i,j),random(i+1,j),u),blend(random(i,j+1),random(i+1,j+1),u),v)
}
function fiber(x,y) {
  // Two over, two under. Each bundle has a rounded cross-section and fine fibres.
  const a=x/7.3,b=y/7.3,i=Math.floor(a),j=Math.floor(b)
  const warp=((i-j)&3)<2
  const u=warp?a-i:b-j
  const dome=Math.sin(u*Math.PI)
  const over=warp?b:a
  const along=(warp?i-j:j-i+1)&1
  const end=Math.sin((over-Math.floor(over)+1-along)*Math.PI*.5)
  const filament=.065*Math.cos(u*25.13)+.044*random(i,j)
  return .28+(.48+.52*end)*(.35+.65*dome)*(warp?1.18:.47)+filament
}
function walnut(x,y) {
  // Tangential cut, with long wavy growth rings, thin vessels and short pores.
  const curl=9*noise(x/114,y/98)+2*noise(x/66,y/19)+.55*noise(x/15,y/7)
  const v=y+curl+Math.sin(x/74+y/31)*3.5
  const ring=(v+15*noise(x/241,v/70))*.53
  const vessel=Math.pow(.5+.5*Math.sin(ring),8)
  return 1+.19*noise(x/155,v/18)+.10*noise(x/36,v/3)+.12*noise(x/11,v)
    +.05*Math.cos(ring-1.4)-.19*vessel-.13*Math.max(0,noise(x/7,y*1.5))
}

// These are textile structures, separate from both the paint and the light model.
function roundThread(f) {
  return Math.sqrt(Math.max(0,4*f*(1-f)))
}
function woven(id) {
  const linen=id==='linen',denim=id==='denim',basket=id==='canvas'
  const pitch=linen?4.45:denim?3.15:basket?3.55:3.1
  return (x,y)=>{
    const a=x/pitch+.1*noise(x/27,y/19)
    const b=y/pitch+.1*noise(x/24,y/20)
    const i=Math.floor(a),j=Math.floor(b),u=a-i,v=b-j
    let warp,base,bend
    if(linen){
      warp=(i+j)%2===0
      base=warp?1.04+.13*random(i,18):.97+.14*random(16,j)
      bend=roundThread(warp?v:u)
    }else if(denim){
      const run=(i-j)&3
      warp=run!==0
      base=warp ? .9+.19*random(i,26):1.65+.14*random(16,j)
      bend=warp?roundThread((3-run+v)/3):roundThread(u)
    }else if(basket){
      warp=(((i>>1)+(j>>1))&1)===0
      base=warp?1.14:.91
      bend=roundThread(warp?((j&1)+v)*.5:((i&1)+u)*.5)
    }else{
      const reverse=!!(Math.floor(i/7)&1)
      const run=(j+(reverse?-i:i))&3
      warp=run<2
      base=warp?1.44:.6
      bend=roundThread(((run&1)+(warp?v:reverse?1-u:u))/2)
    }
    const across=warp?u:v
    const fleck=linen ? .14:.10
    const lint=fleck*noise(x*.85,y*.85)+.055*Math.cos(across*Math.PI*6)
    const spun=base*(.34+.82*roundThread(across))*(.69+.39*bend)+lint
    return linen ? .34+.64*spun+.045*noise(x*.07,y*.77):.14+.85*spun
  }
}
function knit(x,y) {
  // Paired loops with alternating ridges form vertical rows of V-shaped stitches.
  const a=x/11.6+.04*noise(x/35,y/24)
  const b=y/10+.05*noise(x/15,y/20)
  const u=Math.abs(a-Math.floor(a)-.5)*2
  const v=b-Math.floor(b)
  const ridge=v*.62+.19+.055*Math.sin(v*5+1)
  const strand=Math.abs(u-ridge)
  const crossing=bell((1-u)*4.5)*bell((v-.06)*4.9)
  const depth=bell(strand*2.76)*(.49+.51*roundThread(v))
  return .48+depth*.95+.34*crossing+.12*Math.cos(strand*26)*depth+.13*random(x,y)
}
function mesh(x,y) {
  const b=y/10,j=Math.floor(b)
  const a=x/11+(j&1)*.5
  const u=a-Math.floor(a)-.5,v=b-j-.5
  const radius=Math.sqrt(u*u*1.25+v*v*.98)
  const rim=bell((radius-.36)*14)
  return .12+fade(clamp((radius-.185)/.12))*(.98+.18*Math.cos(2.8*x)*Math.cos(y*2.5))
    +rim*(.34-.66*v)+.075*random(x,y)
}
function surfaceTexture(id,angle,scale) {
  const r=(angle||0)*Math.PI/180, c=Math.cos(r),s=Math.sin(r)
  let sample
  switch(id){
    case 'aluminum':sample=(x,y)=>1+.14*noise(x/38,y*1.38)+.06*noise(x/96,y*.49)+.054*noise(x/7,y*2);break
    case 'walnut':sample=walnut;break
    case 'carbon':sample=fiber;break
    case 'polymer':sample=(x,y)=>1+.14*noise(x*.82,y*.82)+.055*random(x,y);break
    case 'frost':sample=(x,y)=>1+.065*noise(x,y);break
    case 'linen':case 'denim':case 'canvas':case 'herringbone':sample=woven(id);break
    case 'knit':sample=knit;break
    case 'mesh':sample=mesh;break
    default:return ()=>1
  }
  return (x,y)=>sample((x*c+y*s)/scale,(y*c-x*s)/scale)
}

// The same highlights, texture and colour response are used for the swatches and the product.
function prepareSurface(target,material,angle,scale=1) {
  const {id}=material
  const texture=surfaceTexture(id,angle,scale)
  return (p,x,y,ambient,u,v,edge,glare,mark,contrast=1)=>{
    const grain=1+contrast*(texture(x,y)-1)
    const soft=bell((u+.54)/.48)+.68*bell((u-.9)/.29)
    const strip=bell((u+.58)/.105)+.6*bell((u-.83)/.055)
    let light=ambient,reflect=glare
    if(material.fabric) {
      light*=.94+.11*soft
      reflect+=soft*.18+grain*.13
    }
    switch(id){
      case 'aluminum':
        light*=.62+.59*soft+.08*Math.sin(8*u+v)
        reflect+=.2*soft+.22*strip+.14*bell((u-.04)/.26)
        break
      case 'carbon':
        light*=.97+.38*soft
        reflect+=(.36*soft+.22*strip)*(.32+.68*grain)
        break
      case 'walnut':
        light*=.94+.17*soft
        reflect+=.35*soft+.19*strip
        break
      case 'polymer':
        light*=.92+.14*soft
        reflect+=.34*soft
        break
      case 'ceramic':
        light*=.87+.12*soft
        reflect+=.31*soft+.84*bell((u+.58)/.065)+.49*bell((u-.82)/.028)
          +.87*bell((u+.32)/.36)*bell((v+.75)/.034)
        break
      case 'frost':
        light*=.80+.19*soft
        reflect+=.40*soft+.42*strip+.16*edge
        break
    }
    const k=p*3
    target[k]=light*grain
    target[k+1]=reflect
    target[k+2]=mark
  }
}
function painter(data,field,material,gloss,tint) {
  // Reserve some reflected light even with a pure black tint and zero gloss.
  const [red,green,blue]=tint?tint.map(c=>.90*c+18):material.color
  const ink=red*.3+green*.59+blue*.11>164?49:250
  // A soft shoulder avoids clipping the broad reflection on metal and ceramic.
  const tone=x=>x<218?x:218+(x-218)*37/(x-181)
  const shine=gloss/100
  const diffuse=material.fabric||material.id==='polymer' ? .14:.055
  return p=>{
    const f=p*3,k=p*4
    const light=field[f]
    const spec=field[f+1]*blend(diffuse,1.235,shine)
    const print=field[f+2]
    const gain=light*(1-print)*(1-Math.min(.85,spec*.36))
    const add=spec*176*(1-print)+ink*print
    data[k]=tone(red*gain+add)
    data[k+1]=tone(green*gain+add)
    data[k+2]=tone(blue*gain+add*1.015)
    data[k+3]=255
  }
}

export function drawSample(canvas,material) {
  const {width,height}=canvas
  const ctx=canvas.getContext('2d')
  const field=new Float32Array(width*height*3)
  const fill=prepareSurface(field,material,material.angle)
  const sample=ctx.createImageData(width,height)
  const paint=painter(sample.data,field,material,material.gloss)
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const p=y*width+x
    const u=x/width*2-1,v=y/height*2-1
    const falloff=material.id==='frost'?1+.17*Math.sin(u*6+v*1.7):1
    fill(p,x*.82,y*.82,(.96-.13*v-.10*u)*falloff,u+.22*v,v,0,0,0)
    paint(p)
  }
  ctx.putImageData(sample,0,0)
}

// The centre is a scooped surface of the same moulded lid. Its side walls deepen
// gradually towards the logo and meet in a rounded U. These coordinates affect
// normals, light and texture projection only. They never create a picking region.
function lidRecess(x,y) {
  if(x<326||x>539||y<385||y>674)return null
  const across=Math.abs(x-432.5)-40.5
  const down=y-609
  let distance,nx=0,ny=0
  if(across>0&&down>0){
    // Rounded lower corners follow the photographed return into the flat lip.
    const n=2.45, r=Math.pow(across**n+down**n,1/n)
    distance=58-r
    nx=Math.sign(x-432.5)*Math.pow(across/r,n-1)
    ny=Math.pow(down/r,n-1)
  }else if(across>down){
    distance=58-across
    nx=Math.sign(x-432.5)
  }else{
    distance=58-down
    ny=1
  }
  if(distance < -4)return null
  const depth=fade(clamp((y-385)/194))
  const inside=depth*fade(clamp((distance+1.6)/3.2))
  const wall=inside*bell(Math.max(0,distance-4)/23)
  const lip=depth*bell((distance+1)/1.35)
  const wrap=inside*8*(1-Math.exp(-Math.max(0,distance)/8))*bell(distance/29)
  return {nx,ny,inside,wall,lip,wrap}
}

// Distance to the lid rim supplies a bevel normal without using the transparent
// internals as a bump map. Other parts retain their photographic relief.
function rimDistances(w,region,cover) {
  const d=new Float32Array(region.length)
  const q=Math.SQRT2
  for(let i=0;i<d.length;i++){
    if(region[i]===cover)d[i]=Math.min(d[i-1]+1,d[i-w]+1,d[i-w-1]+q,d[i-w+1]+q)
  }
  for(let i=d.length-1;i>=0;i--){
    if(region[i]===cover)d[i]=Math.min(d[i],d[i+1]+1,d[i+w]+1,d[i+w+1]+q,d[i+w-1]+q)
  }
  return d
}

export function createMaterialRenderer(w,original,region,all,cover) {
  const distance=rimDistances(w,region,cover)
  const light=new Uint8ClampedArray(region.length)
  for(let i=0;i<light.length;i++){
    const k=i*4
    light[i]=.3*original[k]+.59*original[k+1]+.11*original[k+2]
  }
  const field=new Float32Array(region.length*3)
  const data=new Uint8ClampedArray(original.length)
  let fieldKey='',paintKey=''
  function prepare(material,angle,scale) {
    const fill=prepareSurface(field,material,angle,scale)
    const glass=material.id==='frost'
    const textile=material.fabric
    const matte=textile||material.id==='polymer'
    const screen=textile ? .76:material.id==='carbon' ? .42:.53
    const weave=({linen:.94,denim:.7,canvas:.81,knit:.85,herringbone:.51,mesh:.64})[material.id]??1
    for(let i=0;i<all.length;i++){
      const p=all[i],x=p%w,y=(p-x)/w
      const u=(x-432)/212,v=(y-550)/192
      if(region[p]!==cover) {
        const value=light[p]
        const form=.065+.77*(1-Math.exp(-value/48))+.26*value/255
        fill(p,x,y,form,u+.18*v,v,0,.12*value/255,0,textile?weave*.66:1)
        continue
      }
      const d=distance[p]
      const edge=Math.exp(-d/17)
      const dx=(distance[p-5]-distance[p+5])*.1
      const dy=(distance[p-5*w]-distance[p+5*w])*.1
      const tilt=dx*.72+dy*.55
      const rim=bell((d-3)/1.6)
      let spec=.18*bell((d-10)/6)+rim*(.59-.48*tilt)
      let ambient=.965-.13*v-.09*u-edge*(.48+tilt*.31)
      if(glass){
        let total=0
        for(let a=-8;a<=8;a+=4)for(let b=-8;b<=8;b+=4)total+=light[p+w*a+b]
        ambient=.53*ambient+.48*total/(25*152)
      }
      // The print sits on the weave. Keep its contrast independent of gloss.
      let contrast=weave
      if(textile){
        const printArea=fade(clamp((93-Math.abs(x-432))/22))*fade(clamp((119-Math.abs(y-488))/34))
        const logo=bell((y-620)/7)*fade(clamp((76-Math.abs(x-432))/20))
        contrast*=1-.54*printArea-.82*logo-.28*edge
      }
      let mark=0
      if(x>371&&x<491&&y>=616&&y<=624){
        mark=.99*clamp((light[p]-(light[p-7*w]+light[p+7*w])*.5-6)/60)
      }else if(x>=352&&x<515&&y>=388&&y<600){
        const low=(light[p-2]+light[p+2]+light[p-2*w]+light[p+2*w])*.25
        mark=screen*clamp((light[p]-low-10)/65)
      }
      let curve=u+.16*v+.14*u*v+.61*edge*dx+.08*Math.sin(v*2.4)
      let tx=x-dx*edge*5,ty=y-dy*edge*5
      const recess=lidRecess(x,y)
      if(recess){
        const {nx,ny,inside,wall,lip,wrap}=recess
        if(matte){
          // Cloth and sanded surfaces scatter light diffusely. The near wall is
          // occluded, while the return catches light even at minimum gloss.
          ambient*=1-.17*inside+wall*(.54*nx+.38*ny-.045)+lip*(.05-.12*ny)
          contrast*=1-.63*wall-.32*lip
          spec+=wall*(.15*Math.max(0,nx)+.23*ny)
        }else ambient*=1-.12*inside+wall*(.42*nx+.26*ny-.035)
        spec+=wall*(.38*Math.max(0,nx)+.18*ny)+.12*lip
        curve+=wall*(nx<0?-.54*nx:.21*nx)-.13*ny*wall
        tx-=nx*wrap
        ty-=ny*wrap
      }
      // On opaque finishes the hardware behind the original transparent lid
      // must not project onto the new surface.
      if(matte)ambient+=rim*(.16-.10*tilt)
      fill(p,tx,ty,ambient,curve,v,edge,spec,mark,contrast)
    }
  }
  return ({id,angle,gloss,tint,scale=1})=>{
    const material=materialById(id)
    const key=material.id+':'+(angle??material.angle)+':'+scale
    if(fieldKey!==key){
      prepare(material,angle??material.angle,scale)
      fieldKey=key
    }
    const next=key+':'+gloss+':'+tint
    if(paintKey!==next){
      const paint=painter(data,field,material,gloss??material.gloss,tint)
      for(let i=0;i<all.length;i++)paint(all[i])
      paintKey=next
    }
    return data
  }
}
