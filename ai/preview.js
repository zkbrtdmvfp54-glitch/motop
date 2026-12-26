import { createModel } from './model.js?v=1'
import { preparePalette } from './palette.js?v=1'

const $=q=>document.querySelector(q)
const studio=$('.studio'), stage=$('#stage'), canvas=$('#picture'),frame=$('.frame')
const reduced=matchMedia('(prefers-reduced-motion:reduce)')
const mobile=matchMedia('(max-width:860px)')
const pressed=(node,flag)=>node.setAttribute('aria-pressed',String(flag))
const scenes=[
  {title:'CLOWN 分色',kind:'map',split:46},
  {title:'朱红 · 透明顶盖',kind:'tint',scope:'shell',hex:'#CE523D',split:34},
  {title:'钴蓝 · 整机',kind:'tint',scope:'whole',hex:'#405F97',split:38},
  {title:'碳纤维 · 透明顶盖',kind:'carbon',scope:'shell',split:33},
]

function setupTour(isTour,redraw){
  const buttons=[...document.querySelectorAll('[data-step]')]
  const slider=$('#reveal'),play=$('#play-tour')
  const duration=4600
  let step=0,started=0,animation=0,finished=false
  function split(value){
    studio.style.setProperty('--slice',(432.5+(value-50)*5.5)/8.64+'%')
    studio.style.setProperty('--position',(value-50)/100)
    slider.value=Math.round(value)
    slider.setAttribute('aria-valuetext','原图占 '+Math.round(value)+'%')
  }
  function stop(end=false){
    cancelAnimationFrame(animation)
    animation=0
    finished=end
    play.querySelector('use').setAttribute('href','#play')
    play.querySelector('span').textContent=end?'重新播放':'播放演示'
    studio.style.removeProperty('--progress')
  }
  function select(index){
    step=index
    buttons.forEach((b,i)=>pressed(b,i===step))
    $('#right-label').textContent=scenes[step].title
    $('#counter').textContent='0'+(step+1)+' / 04'
    $('#live').textContent=buttons[step].textContent
    split(scenes[step].split)
    redraw()
  }
  function tick(time){
    if(!isTour()||document.hidden){stop();return}
    const u=Math.max(0,Math.min(1,(time-started)/duration))
    if(!reduced.matches) {
      studio.style.setProperty('--progress',String(u))
      const t=Math.min(1,u/.70)
      split(81-63*t*t*(3-2*t))
    }
    if(u>=1){
      if(step===scenes.length-1){stop(true);return}
      started=time
      select(step+1)
    }
    animation=requestAnimationFrame(tick)
  }
  play.addEventListener('click',()=>{
    if(animation){stop();return}
    if(finished)select(0)
    play.querySelector('use').setAttribute('href','#pause')
    play.querySelector('span').textContent='暂停演示'
    started=performance.now()
    animation=requestAnimationFrame(tick)
  })
  buttons.forEach((btn,i)=>btn.addEventListener('click',()=>{
    stop();select(i)
    if(mobile.matches && stage.getBoundingClientRect().top<0)stage.scrollIntoView({block:'center',behavior:reduced.matches?'instant':'smooth'})
  }))
  slider.addEventListener('input',()=>{stop();split(Number(slider.value))})
  slider.addEventListener('pointerdown',()=>stop())
  document.addEventListener('visibilitychange',()=>{if(document.hidden && animation)stop()})
  window.addEventListener('pagehide',()=>stop())
  return {get scene(){return scenes[step]},start(){select(step)},stop}
}

function start(model){
  let mode='demo',scope='local',compare=false,showMask=false
  let raf=0,edit=null,stroke=null,brush=1,hintTimer
  const ring=$('#brush-ring'),size=$('#size'),undo=$('#undo'),partHint=$('#part-hint')
  const tour=setupTour(()=>mode==='demo',redraw)
  const palette=preparePalette(()=>{preview();redraw()})
  const buttons=model.sets.map(group=>{
    const btn=document.createElement('button')
    btn.type='button'
    btn.style.setProperty('--part',group.color)
    btn.append(document.createElement('i'),group.name)
    btn.addEventListener('click',()=>{
      preview()
      model.toggle(group.pixels)
      update()
    })
    $('#parts').append(btn)
    return btn
  })
  function redraw(){
    if(raf)return
    raf=requestAnimationFrame(()=>{
      raf=0
      const view=mode==='demo'?tour.scene:{kind:showMask?'map':'tint',scope,hex:palette.value,keep:palette.keep,editing:!!edit}
      stage.dataset.mask=String(view.kind==='map')
      model.render(view)
    })
  }
  function hint(message){
    clearTimeout(hintTimer)
    partHint.textContent=message
    partHint.hidden=!message
    if(message)hintTimer=setTimeout(()=>{partHint.hidden=true},1350)
  }
  function preview(original=false,mask=false){
    compare=original
    showMask=mask
    stage.dataset.original=String(compare)
    stage.dataset.readonly=String(compare||scope==='whole')
    pressed($('#compare'),compare)
    pressed($('#show-mask'),showMask)
    redraw()
  }
  function update(){
    const whole=scope==='whole'
    pressed($('#local'),!whole)
    pressed($('#whole'),whole)
    $('#parts').hidden=!!edit||whole
    $('#tools').hidden=!edit
    $('#refine').hidden=!!edit
    $('#refine').setAttribute('aria-expanded',String(!!edit))
    $('#show-mask').disabled=!!edit
    $('#compare').disabled=!!edit
    $('#local').disabled=$('#whole').disabled=!!edit
    stage.dataset.brush=String(!!edit)
    stage.dataset.readonly=String(compare||whole)
    if(!edit)ring.hidden=true
    undo.disabled=!edit?.history.length
    const names=[]
    let total=0,partial=false
    model.sets.forEach(({name,pixels},i)=>{
      const n=model.count(pixels)
      const mixed=n>0&&n<pixels.length
      buttons[i].setAttribute('aria-pressed',mixed?'mixed':String(n>0))
      buttons[i].title=name+(mixed?' · 部分选中，点击全选':'')
      partial=partial||mixed
      if(n)names.push(name)
      total+=n
    })
    const selected=whole?'整机':!total?'未选中':names.length===1?names[0]:'已选 '+names.length+' 组'
    const status=selected+(partial&&!whole?' · 局部':'')
    $('#chosen').textContent=status
    $('#chosen').title=whole?'整机':names.join('、')
    $('#instruction span').textContent=edit?'在图上拖动笔刷。点击「完成」保留选区。':
      whole?'只调整产品，背景保持不变。':!total?'请在图中选择零件，或用「微调选区」手绘。':
      '点击图中零件可单选或叠加，点击零件名可整组选取。'
    redraw()
  }
  function setScope(value){
    if(edit)return
    scope=value
    preview();update()
  }
  $('#local').addEventListener('click',()=>setScope('local'))
  $('#whole').addEventListener('click',()=>setScope('whole'))
  $('#compare').addEventListener('click',()=>{
    preview(!compare)
    hint(compare?'正在查看原图':'已返回试色')
  })
  $('#show-mask').addEventListener('click',()=>{
    preview(false,!showMask)
    hint(showMask?(scope==='whole'?'整机分色图':'点击色块即可选取零件'):'已返回试色')
  })
  function tool(value){
    brush=value
    pressed($('#add-paint'),brush===1)
    pressed($('#erase-paint'),brush===0)
    ring.dataset.op=brush?'add':'erase'
  }
  function finishStroke(){
    if(!stroke)return
    if(stroke.changed&&edit){
      edit.history.push(stroke.before)
      if(edit.history.length>12)edit.history.shift()
    }
    stroke=null
    update()
  }
  function exitEdit(accept){
    if(!edit)return
    finishStroke()
    if(!accept){scope=edit.scope; model.selected.set(edit.initial)}
    edit=null
    update()
    $('#refine').focus({preventScroll:true})
  }
  $('#refine').addEventListener('click',()=>{
    edit={scope,initial:model.selected.slice(),history:[]}
    if(scope==='whole')model.selectAll()
    scope='local'
    tool(1);preview();update()
    $('#add-paint').focus({preventScroll:true})
  })
  $('#add-paint').addEventListener('click',()=>tool(1))
  $('#erase-paint').addEventListener('click',()=>tool(0))
  $('#cancel').addEventListener('click',()=>exitEdit(false))
  $('#accept').addEventListener('click',()=>exitEdit(true))
  $('#reset').addEventListener('click',()=>{
    finishStroke()
    edit=null;scope='local'
    model.reset()
    palette.reset()
    size.value=46
    $('output[for=size]').value=size.value
    update();hint('已重置试色')
  })
  size.addEventListener('input',()=>{
    $('output[for=size]').value=size.value
    ring.hidden=true
  })
  undo.addEventListener('click',()=>{
    if(edit?.history.length){
      model.selected.set(edit.history.pop())
      update()
    }
  })
  window.addEventListener('keydown',event=>{
    if(!edit||mode!=='color'||event.target.matches('input:not([type=range]),select'))return
    if(event.key==='Escape')exitEdit(false)
    if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='z'){
      event.preventDefault()
      if(!stroke)undo.click()
    }
  })

  function position(event){
    const bounds=canvas.getBoundingClientRect()
    const scale=canvas.width/bounds.width
    return {x:(event.clientX-bounds.left)*scale,y:(event.clientY-bounds.top)*scale}
  }
  function showRing(p){
    ring.hidden=false
    ring.style.left=p.x/canvas.width*100+'%'
    ring.style.top=p.y/canvas.height*100+'%'
    ring.style.width=Number(size.value)/canvas.width*100+'%'
    ring.style.height=Number(size.value)/canvas.height*100+'%'
  }
  function paint(p){
    if(model.stroke(stroke.last,p,Number(size.value)/2,brush)){
      stroke.changed=true
      redraw()
    }
    stroke.last=p
  }
  canvas.addEventListener('pointerdown',event=>{
    if(!edit||stroke||event.button!==0||!event.isPrimary)return
    const p=position(event)
    canvas.setPointerCapture(event.pointerId)
    stroke={last:p,before:model.selected.slice(),id:event.pointerId,changed:false}
    showRing(p);paint(p)
  })
  canvas.addEventListener('pointermove',event=>{
    if(!edit||!event.isPrimary)return
    const p=position(event)
    showRing(p)
    if(stroke?.id===event.pointerId)paint(p)
  })
  canvas.addEventListener('pointerleave',()=>{ring.hidden=true})
  for(const type of ['pointerup','pointercancel','lostpointercapture']){
    canvas.addEventListener(type,event=>{
      if(stroke?.id!==event.pointerId)return
      if(type==='pointerup')paint(position(event))
      ring.hidden=true
      finishStroke()
    })
  }
  canvas.addEventListener('click',event=>{
    if(mode!=='color'||edit)return
    if(compare){preview();return}
    if(scope==='whole'){hint('切到「局部」可选取单个零件');return}
    const picked=model.hit(position(event))
    if(!picked){hint('请点击洗地机上的零件');return}
    model.toggle(picked.pixels)
    preview();update()
    hint(picked.name+(model.count(picked.pixels)?' · 已选中':' · 已移除'))
  })
  function fit(){
    const w=stage.clientWidth,h=stage.clientHeight
    // Keep both views centred on the visible 550 × 700 part of the source.
    const scaled=Math.min(w/620,h/790)
    stage.style.setProperty('--sweep',550*scaled+'px')
    frame.style.width=canvas.width*scaled+'px'
    frame.style.height=canvas.height*scaled+'px'
  }
  new ResizeObserver(fit).observe(stage)
  function route(first=false){
    const next=location.hash==='#color'?'color':'demo'
    if(!first&&next===mode)return
    if(edit)exitEdit(false)
    mode=next
    studio.dataset.view=next
    document.title=(mode==='demo'?'功能演示':'在线试色')+' · CMF-FLOW AI 版 | motop'
    for(const link of document.querySelectorAll('.modes a')){
      if(link.dataset.mode===next)link.setAttribute('aria-current','page')
      else link.removeAttribute('aria-current')
    }
    hint('');preview();fit()
    if(mode==='demo')tour.start()
    else {tour.stop();update()}
    if(!first&&studio.getBoundingClientRect().top<0) {
      $('.modes').scrollIntoView({block:'start',behavior:reduced.matches?'instant':'smooth'})
    }
  }
  window.addEventListener('hashchange',()=>route())
  window.addEventListener('pageshow',()=>{fit();route()})
  route(true)
  $('#loading').hidden=true
  studio.setAttribute('aria-busy','false')
}

createModel($('#original'),$('#mask'),canvas,$('#outline')).then(start).catch(error=>{
  $('#loading').hidden=true
  $('#failure').hidden=false
  console.error('Could not prepare the sample.',error)
})
