// This preview uses a static sample, a vector part map and its matching silhouette.
import { partColors } from './swatches.js?v=1'

const cover=41
export const groups = [
  { name: '透明顶盖', ids: [cover] },
  { name: '履带', ids: [8, 12, 18, 22] },
  { name: '轮罩', ids: [13, 23, 6, 7, 9, 10, 11, 16, 17, 19, 20, 21] },
  { name: '灯带', ids: [36, 35] },
  { name: '前饰条', ids: [34, 26, 27, 28, 29, 30, 31, 32, 33] },
  { name: '机身', ids: [1, 2, 3, 4, 5, 14, 15, 24, 25, 37, 38, 39, 40] },
]

export function channels(hex) {
  return [1,3,5].map(n => parseInt(hex.slice(n,n+2),16))
}

export async function createModel(photo, map, canvas, outline) {
  await Promise.all([photo,map,outline].map(img=>img.decode()))
  const {width:w, height:h} = canvas
  const ctx = canvas.getContext('2d', {willReadFrequently:true})
  function pixels(image) {
    if(image.naturalWidth !== w || image.naturalHeight !== h) throw Error('Mask and photo sizes must match')
    ctx.clearRect(0,0,w,h)
    ctx.drawImage(image,0,0)
    return ctx.getImageData(0,0,w,h)
  }
  const base=pixels(photo), mask=pixels(map), edge=pixels(outline).data
  const original=base.data, rgb=mask.data
  const result=ctx.createImageData(w,h)
  const byRgb=new Map(partColors.map((hex,i)=>[parseInt(hex.slice(1),16),i+1]))
  const region=new Uint8Array(w*h)
  const list=Array.from({length:partColors.length+1},()=>[])
  const owner=new Map(groups.flatMap(group=>group.ids.map(id=>[id,group])))
  const occupied=[], seams=[]
  for(let i=0;i<region.length;i++) {
    const k=i*4
    if(!edge[k+3] || !rgb[k+3]) continue
    const id=byRgb.get(rgb[k]*65536 + rgb[k+1]*256 + rgb[k+2])
    if(id)region[i]=id
    else seams.push(i)
    occupied.push(i)
  }

  // An anti-aliased edge pixel isn't an extra part. Assign it to the nearer
  // adjacent part for picking and retain fractional coverage for tinting.
  const colors=[null,...partColors.map(channels)]
  const offsets=[-1,1,-w,w,-w-1,-w+1,w-1,w+1]
  const borders=[]
  for(const p of seams){
    const k=p*4
    let closest=Infinity,second=Infinity,firstId=0,nextId=0,firstPixel=0,nextPixel=0
    for(const delta of offsets){
      const id=region[p+delta]
      if(!id||id===firstId||id===nextId)continue
      const [r,g,b]=colors[id]
      const dist=(r-rgb[k])**2+(g-rgb[k+1])**2+(b-rgb[k+2])**2
      if(dist<closest){
        second=closest;nextId=firstId;nextPixel=firstPixel
        closest=dist;firstId=id;firstPixel=p+delta
      }else if(dist<second){second=dist;nextId=id;nextPixel=p+delta}
    }
    region[p]=firstId||1
    if(nextId){
      const ratio=Math.sqrt(closest)/(Math.sqrt(closest)+Math.sqrt(second))
      borders.push({p,other:nextPixel,ratio})
    }
  }
  for(const i of occupied)list[region[i]].push(i)
  if(occupied.length<150000 || !list[cover].length) throw Error('No regions in sample')
  const all=Uint32Array.from(occupied)
  const selected=new Uint8Array(w*h)
  const indices=list.map(bucket=>Uint32Array.from(bucket))
  const sets=groups.map(group=>{
    const pixels=Uint32Array.from(group.ids.flatMap(id=>list[id]))
    return {name:group.name, key:group.ids[0], color:partColors[group.ids[0]-1], pixels}
  })
  const count = bucket => {
    let n=0
    for(let i=0;i<bucket.length;i++) n+=selected[bucket[i]]
    return n
  }
  function toggle(bucket) {
    const next=Number(count(bucket)!==bucket.length)
    for(let i=0;i<bucket.length;i++) selected[bucket[i]]=next
  }
  function reset() {
    selected.fill(0)
    toggle(indices[cover])
  }
  reset()
  // The two screen axes are aligned to the source image by the responsive frame.
  // A stroke may cross a part seam but cannot paint the transparent background.
  function stroke(from,to,radius,value) {
    const dx=to.x-from.x, dy=to.y-from.y
    const steps=Math.max(1,Math.ceil(Math.hypot(dx,dy)/Math.max(1,radius*.55)))
    let changed=false
    for(let n=0;n<=steps;n++) {
      const x=from.x+dx*n/steps,y=from.y+dy*n/steps
      for(let j=Math.max(0,Math.ceil(y-radius));j<=Math.min(h-1,Math.floor(y+radius));j++) {
        const half=Math.sqrt(Math.max(0,radius*radius-(j-y)**2))
        for(let k=Math.max(0,Math.ceil(x-half));k<=Math.min(w-1,Math.floor(x+half));k++) {
          const p=j*w+k
          if(region[p] && selected[p]!==value) {selected[p]=value;changed=true}
        }
      }
    }
    return changed
  }

  // A small twill pattern is for the labelled material simulation only.
  function carbon(data,p,light) {
    const x=p%w, y=Math.floor(p/w), k=p*4
    const a=(x+y*.68)/8,b=(y-x*.68)/8
    const warp=((Math.floor(a)-Math.floor(b)+400)%4)<2
    const strand=warp?a:b
    const curve=Math.sin((strand-Math.floor(strand))*Math.PI)
    const reflect=(warp?40:17)*curve + 5*Math.cos(strand*32)
    const value=9+reflect+light*.27+Math.max(0,light-120)*.65
    data[k]=value*.92
    data[k+1]=value*.98
    data[k+2]=value*1.06
  }

  let tableKey='', table=new Uint8ClampedArray(256*3)
  // Match the editor's luminosity blend. Precalculate all 256 brightness levels
  // so dragging the hue control only needs three table lookups per selected pixel.
  function shades(hex,keep) {
    const key=hex+keep
    if(key===tableKey) return table
    tableKey=key
    const target=channels(hex)
    const baseLight=target[0]*.3+target[1]*.59+target[2]*.11
    const min=Math.min(...target),max=Math.max(...target)
    const mix=keep?.78:.36
    for(let i=0;i<256;i++) {
      const factor=i+min-baseLight<0 ? i/(baseLight-min) :
        i+max-baseLight>255 ? (255-i)/(max-baseLight) : 1
      for(let c=0;c<3;c++){
        const shaded=i+(target[c]-baseLight)*factor
        table[i*3+c]=target[c]*(1-mix)+shaded*mix
      }
    }
    return table
  }

  function render({kind='tint',scope='local',hex='#CE523D',keep=true,editing=false}) {
    if(kind==='map')return // Display the SVG directly at the device's pixel density.
    const out=result.data, lookup=shades(hex,keep)
    out.set(original)
    function shade(p) {
      const k=p*4
      const light=Math.round(.3*original[k]+.59*original[k+1]+.11*original[k+2])
      if(kind==='carbon') {carbon(out,p,light);return}
      const idx=light*3
      out[k]=lookup[idx];out[k+1]=lookup[idx+1];out[k+2]=lookup[idx+2]
      if(editing && (!selected[p-w]||!selected[p+w]||!selected[p-1]||!selected[p+1])){
        out[k]=156;out[k+1]=222;out[k+2]=255
      }
    }
    for(let n=0;n<all.length;n++){
      const p=all[n]
      if(scope==='shell' ? region[p]!==cover : scope==='local' && !selected[p])continue
      shade(p)
    }
    if(scope!=='whole' && !editing){
      for(const {p,other,ratio} of borders){
        const active=scope==='shell'?region[p]===cover:!!selected[p]
        const adjacent=scope==='shell'?region[other]===cover:!!selected[other]
        if(active===adjacent)continue
        const amount=active?1-ratio:ratio
        if(!active)shade(p)
        for(let k=p*4;k<p*4+3;k++)out[k]=Math.round(original[k]+amount*(out[k]-original[k]))
      }
    }
    ctx.putImageData(result,0,0)
  }
  function hit({x,y}){
    if(x<0||y<0||x>=w||y>=h)return null
    const id=region[Math.floor(y)*w+Math.floor(x)]
    const group=owner.get(id)
    if(!group)return null
    return {id, name:group.name, pixels:indices[id]}
  }
  return {sets,selected,hit,reset,render,stroke,toggle,count,
    selectAll(){for(const i of all)selected[i]=1},
    length:all.length}
}
