import { materials, materialById, drawSample } from './materials.js?v=4'
import { channels } from './model.js?v=4'

const $=q=>document.querySelector(q)
const pressed=(button,state)=>button.setAttribute('aria-pressed',String(state))
const family=m=>m.fabric?'fabric':'solid'

function tile(material,compact){
  const button=document.createElement('button')
  button.type='button'
  button.dataset.material=material.id
  button.setAttribute('aria-label',material.name)
  button.title=material.name
  const canvas=document.createElement('canvas')
  canvas.width=compact?90:270
  canvas.height=compact?90:108
  canvas.setAttribute('aria-hidden','true')
  button.append(canvas)
  if(!compact){
    const caption=document.createElement('span')
    caption.textContent=material.name
    const check=document.createElement('i')
    check.innerHTML='<svg aria-hidden="true"><use href="#check"/></svg>'
    button.append(caption,check)
  }
  return {button,canvas}
}

// The demo and the interactive panel share a catalogue, not selection state.
export function materialPicker(compact,onChange){
  const grid=$(compact?'#demo-grid':'#surface-grid')
  const tabs=[...document.querySelectorAll(compact?'[data-showcase]':'[data-type]')]
  const recent={solid:'aluminum',fabric:'linen'}
  let current=materials[0]
  const tiles=materials.map(m=>{
    const node=tile(m,compact)
    grid.append(node.button)
    node.button.addEventListener('click',()=>{select(m.id);onChange(m)})
    return {...node,m}
  })
  function select(id){
    current=materialById(id)
    const category=family(current)
    recent[category]=current.id
    for(const {m,button,canvas} of tiles){
      button.hidden=category!==family(m)
      if(!button.hidden && !canvas.dataset.ready){
        drawSample(canvas,m)
        canvas.dataset.ready='true'
      }
      pressed(button,m===current)
    }
    for(const b of tabs)pressed(b,(b.dataset.showcase||b.dataset.type)===category)
    return current
  }
  for(const b of tabs)b.addEventListener('click',()=>{
    const type=b.dataset.showcase||b.dataset.type
    if(type!==family(current))onChange(select(recent[type]))
  })
  return {select,get current(){return current},open(type){return select(recent[type])}}
}

export function prepareMaterials(palette,onChange){
  const strength=$('#strength'),gloss=$('#gloss'),tint=$('#tint-finish')
  const angles=[...document.querySelectorAll('[data-angle]')]
  const scales=[...document.querySelectorAll('[data-scale]')]
  let angle=0,scale=1
  const picker=materialPicker(false,material=>{
    defaults(material)
    const hash=material.fabric?'#fabric':'#material'
    if(location.hash!==hash)history.replaceState(history.state,'',hash)
    $('#live').textContent=material.name
    onChange()
  })
  function defaults(material){
    angle=material.angle
    scale=1
    gloss.value=material.gloss
    sync()
  }
  function sync(){
    $('output[for=strength]').value=strength.value+'%'
    $('output[for=gloss]').value=gloss.value+'%'
    $('#tint-label').textContent=palette.value
    const directional=angle!==undefined
    // Keep both rows in the layout. Removing them also resizes the adjacent viewer.
    for(const row of document.querySelectorAll('.grain-control')){
      row.querySelector('.switch').toggleAttribute('inert',!directional)
      row.querySelector('.fixed-grain').hidden=directional
    }
    for(const b of angles)pressed(b,directional&&Number(b.dataset.angle)===angle)
    for(const b of scales)pressed(b,directional&&Number(b.dataset.scale)===scale)
    $('.modes [data-mode=material]').href=picker.current.fabric?'#fabric':'#material'
    $('.watch-finish').href=picker.current.fabric?'#fabric-demo':'#material-demo'
  }
  function update(){
    sync()
    onChange()
  }
  for(const range of [strength,gloss])range.addEventListener('input',update)
  tint.addEventListener('change',update)
  for(const b of angles)b.addEventListener('click',()=>{angle=Number(b.dataset.angle);update()})
  for(const b of scales)b.addEventListener('click',()=>{scale=Number(b.dataset.scale);update()})
  return {
    get current(){return picker.current},
    get settings(){
      return {
        id:picker.current.id,angle,scale,gloss:Number(gloss.value),
        strength:Number(strength.value),tint:tint.checked?channels(palette.value):null,
      }
    },
    show(type){
      const previous=picker.current
      const active=picker.open(type)
      if(previous!==active)defaults(active)
      else sync()
    },
    apply(id){
      strength.value=100
      tint.checked=false
      defaults(picker.select(id))
    },
    reset(){
      strength.value=100
      tint.checked=false
      defaults(picker.select(picker.current.fabric?'linen':'aluminum'))
    },
  }
}
