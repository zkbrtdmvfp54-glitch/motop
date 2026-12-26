import { swatches } from './swatches.js?v=1'
import { channels } from './model.js?v=1'

const common = [
  ['#CE523D','朱红'],['#E39A39','琥珀橙'],['#EADBBF','沙米色'],['#327D69','松石绿'],
  ['#405F97','钴蓝'],['#635675','灰紫'],['#333739','石墨黑'],['#E5E7E3','雾白'],
]
const $=selector=>document.querySelector(selector)
const clamp=(value,max=1)=>Math.min(max,Math.max(0,value))
const asHex=arr=>'#'+arr.map(value=>Math.round(value).toString(16).padStart(2,'0')).join('').toUpperCase()
function hsv(hex,lastHue=0) {
  const [r,g,b]=channels(hex)
  const max=Math.max(r,g,b),d=max-Math.min(r,g,b)
  const x=d===0?lastHue:(((max===r?(g-b)/d:max===g?(b-r)/d+2:(r-g)/d+4)*60)+360)%360
  return [x,max?d/max:0,max/255]
}
function color([h,s,v]) {
  return asHex([5,3,1].map(n=>{
    const k=(n+h/60)%6
    return (1-s*clamp(Math.min(k,4-k)))*v*255
  }))
}
// sRGB to CIELAB, D65 reference white.
export function lab(hex) {
  const [r,g,b]=channels(hex).map(component=>{
    const q=component/255
    return q<=.04045?q/12.92:((q+.055)/1.055)**2.4
  })
  const pivot=t=>t>216/24389?Math.cbrt(t):(t*24389/27+16)/116
  const x=pivot((.4124564*r+.3575761*g+.1804375*b)/.95047)
  const y=pivot(.2126729*r+.7151522*g+.072175*b)
  const z=pivot((.0193339*r+.119192*g+.9503041*b)/1.08883)
  return [116*y-16,500*(x-y),200*(y-z)]
}
const candidates=swatches.map(([library,code,hex])=>({library:String(library),code,hex,lab:lab(hex)}))
export function closest(hex,source) {
  const [l,a,b]=lab(hex), matches=[], seen=new Set()
  for (const choice of candidates) {
    if(source!=='all'&&source!==choice.library||seen.has(choice.hex)) continue
    seen.add(choice.hex)
    const [ll,aa,bb]=choice.lab
    const distance=(l-ll)**2+(a-aa)**2+(b-bb)**2
    const before=matches.findIndex(m=>m.distance>distance)
    if(before===-1&&matches.length===5)continue
    matches.splice(before===-1?matches.length:before,0,{...choice,distance})
    if(matches.length>5)matches.pop()
  }
  return matches
}

export function preparePalette(changed) {
  const input=$('#hex'),native=$('#native'),hue=$('#hue'),sv=$('#sv'),knob=$('#sv .knob')
  const saturation=$('#saturation'), brightness=$('#brightness')
  const source=$('#library'),finish=$('#finish')
  const rgb=[...document.querySelectorAll('#rgb input')]
  const root=document.documentElement
  let hex=common[0][0], coords=hsv(hex), pointer=null
  const quick=common.map(([value,name])=>{
    const btn=document.createElement('button')
    btn.type='button'
    btn.title=name+' '+value
    btn.setAttribute('aria-label',btn.title)
    btn.style.setProperty('--choice',value)
    btn.innerHTML='<svg aria-hidden="true"><use href="#check"></use></svg>'
    btn.style.color=lab(value)[0]>60?'#12171c':'#fff'
    btn.addEventListener('click',()=>apply(value))
    $('#quick').append(btn)
    return btn
  })
  // Keep the focus of each button while live matches change.
  const rows=Array.from({length:5},()=>{
    const btn=document.createElement('button')
    btn.type='button'
    btn.innerHTML='<i></i><b></b><span></span><span></span>'
    btn.addEventListener('click',()=>apply(btn.dataset.hex))
    $('#matches').append(btn)
    return btn
  })
  function match(){
    closest(hex,source.value).forEach(({code,hex:value,library},i)=>{
      const row=rows[i]
      row.style.setProperty('--choice',value)
      row.dataset.hex=value
      row.children[1].textContent=code
      row.children[2].textContent=library==='0'?'Open Color':'Carbon'
      row.children[3].textContent=value
      row.setAttribute('aria-pressed',String(value===hex))
    })
  }
  function sync(edit) {
    const [h,s,v]=coords
    root.style.setProperty('--sample',hex)
    root.style.setProperty('--spectrum',h+'deg')
    knob.style.left=s*100+'%'
    knob.style.top=(1-v)*100+'%'
    saturation.value=Math.round(s*100)
    brightness.value=Math.round(v*100)
    hue.value=Math.min(359,Math.round(h))
    if(input!==edit) input.value=hex
    native.value=hex
    channels(hex).forEach((value,n)=>{if(rgb[n]!==edit)rgb[n].value=value})
    quick.forEach((btn,i)=>btn.setAttribute('aria-pressed',String(common[i][0]===hex)))
    match()
  }
  function apply(value,edit) {
    if(value){
      hex=value.toUpperCase()
      coords=hsv(hex,coords[0])
    }else hex=color(coords)
    sync(edit)
    changed()
  }
  source.addEventListener('change',match)
  native.addEventListener('input',()=>apply(native.value))
  hue.addEventListener('input',()=>{coords[0]=Number(hue.value);apply()})
  saturation.addEventListener('input',()=>{coords[1]=Number(saturation.value)/100;apply()})
  brightness.addEventListener('input',()=>{coords[2]=Number(brightness.value)/100;apply()})
  input.addEventListener('input',()=>{
    const valid=input.value.trim().match(/^#?([0-9a-f]{6})$/i)
    if(valid) apply('#'+valid[1],input)
  })
  rgb.forEach((node,index)=>node.addEventListener('input',()=>{
    if(!/^\d{1,3}$/.test(node.value))return
    const arr=channels(hex)
    arr[index]=clamp(Number(node.value),255)
    if(Number(node.value)>255)node.value=255
    apply(asHex(arr),node)
  }))
  for(const node of [input,...rgb]){
    node.addEventListener('focus',()=>node.select())
    node.addEventListener('blur',()=>sync())
    node.addEventListener('keydown',event=>{
      if(event.key==='Enter'||event.key==='Escape'){event.preventDefault();node.blur()}
    })
  }
  function move(event){
    if(pointer!==event.pointerId)return
    const rect=sv.getBoundingClientRect()
    coords[1]=clamp((event.clientX-rect.left)/rect.width)
    coords[2]=1-clamp((event.clientY-rect.top)/rect.height)
    apply()
  }
  sv.addEventListener('pointerdown',event=>{
    if(event.button!==0||pointer!==null)return
    pointer=event.pointerId
    sv.setPointerCapture(pointer)
    move(event)
  })
  sv.addEventListener('pointermove',move)
  sv.addEventListener('lostpointercapture',event=>{if(event.pointerId===pointer)pointer=null})
  finish.addEventListener('change',changed)
  sync()
  return {
    get value(){return hex},
    get keep(){return finish.checked},
    reset(){finish.checked=true;source.value='all';apply(common[0][0])}
  }
}
