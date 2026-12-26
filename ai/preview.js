import { createModel } from './model.js?v=4'
import { preparePalette } from './palette.js?v=4'
import { materialPicker, prepareMaterials } from './surface-panel.js?v=4'

const $=q=>document.querySelector(q)
const studio=$('.studio'), stage=$('#stage'), canvas=$('#picture'),frame=$('.frame')
const reduced=matchMedia('(prefers-reduced-motion:reduce)')
const mobile=matchMedia('(max-width:860px)')
const pressed=(node,flag)=>node.setAttribute('aria-pressed',String(flag))
const scenes=[
  {title:'CLOWN 分色',kind:'map',split:46},
  {title:'朱红 · 透明顶盖',kind:'tint',scope:'shell',hex:'#CE523D',split:34},
  {title:'钴蓝 · 整机',kind:'tint',scope:'whole',hex:'#405F97',split:38},
  {title:'顶盖换材质',kind:'material',scope:'shell',split:26},
]

function setupTour(isTour,redraw,finishes){
  const buttons=[...document.querySelectorAll('[data-step]')]
  const slider=$('#reveal'),play=$('#play-tour'),action=$('#try-scene')
  const last=scenes.length-1
  let step=0,started=0,animation=0,finished=false,playlist=[]
  const samples=materialPicker(true,material=>{
    stop()
    displayMaterial(material)
  })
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
  function displayMaterial(material){
    $('#right-label').textContent=material.name
    $('#live').textContent='顶盖换材质 · '+material.name
    action.href=material.fabric?'#fabric':'#material'
    action.querySelector('span').textContent='试用这款材质'
    const hash=material.fabric?'#fabric-demo':'#material-demo'
    if(location.hash!==hash)history.replaceState(history.state,'',hash)
    redraw()
  }
  function select(index,materialId){
    step=index
    buttons.forEach((b,i)=>pressed(b,i===step))
    $('#counter').textContent='0'+(step+1)+' / 0'+scenes.length
    $('#demo-finishes').hidden=step!==last
    split(scenes[step].split)
    if(step===last){
      displayMaterial(samples.select(materialId||samples.current.id))
    }else{
      if(location.hash.endsWith('-demo'))history.replaceState(history.state,'','#demo')
      $('#right-label').textContent=scenes[step].title
      $('#live').textContent=buttons[step].textContent
      action.href='#color'
      action.querySelector('span').textContent='自己试试换色'
      redraw()
    }
  }
  action.addEventListener('click',event=>{
    if(step===last&&!event.ctrlKey&&!event.metaKey&&!event.shiftKey)finishes.apply(samples.current.id)
  })
  function nextFinishes(){
    const first=samples.current.id
    playlist=(samples.current.fabric?['linen','denim','knit','mesh']:['aluminum','carbon','walnut','linen']).filter(id=>id!==first)
  }
  function tick(time){
    if(!isTour()||document.hidden){stop();return}
    const u=Math.max(0,Math.min(1,(time-started)/(step===last?3200:4600)))
    if(!reduced.matches) {
      studio.style.setProperty('--progress',String(u))
      const t=Math.min(1,u/.70)
      split((step===last?49:81)-(step===last?40:63)*t*t*(3-2*t))
    }
    if(u>=1){
      started=time
      if(step===last){
        if(!playlist.length){stop(true);return}
        select(last,playlist.shift())
      }else{
        select(step+1)
        if(step===last)nextFinishes()
      }
    }
    animation=requestAnimationFrame(tick)
  }
  play.addEventListener('click',()=>{
    if(animation){stop();return}
    if(finished)select(0)
    if(step===last)nextFinishes()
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
  return {
    get scene(){return step===last?{...scenes[step],material:{id:samples.current.id}}:scenes[step]},
    start(type){
      stop()
      if(type){
        const current=finishes.current
        const id=(!!current.fabric===(type==='fabric'))?current.id:samples.open(type).id
        select(last,id)
      }else select(0)
    },
    stop,
  }
}

// Inspect the same rendered surface, including any brush changes. The loupe
// samples a fixed 108px area so the crop does not drift at small viewport sizes.
function detailLens(model,position,getScope){
  const button=$('#inspect'),lens=$('#detail-lens'),source=$('#lens-source')
  const ctx=lens.getContext('2d')
  let point={x:432,y:536},active=false,pending=0
  function draw(){
    pending=0
    if(!active)return
    const crop=[point.x-54,point.y-54,108,108,0,0,lens.width,lens.height]
    ctx.clearRect(0,0,lens.width,lens.height)
    ctx.drawImage(canvas,...crop)
    ctx.globalCompositeOperation='destination-in'
    ctx.drawImage($('#outline'),...crop)
    ctx.globalCompositeOperation='source-over'
    const x=point.x/canvas.width
    source.style.left=x*100+'%'
    source.style.top=point.y/canvas.height*100+'%'
    if(x<.47)lens.dataset.right='true'
    if(x>.53)lens.dataset.right='false'
  }
  function toggle(flag){
    active=flag
    source.hidden=lens.hidden=!flag
    pressed(button,flag)
    stage.dataset.inspect=String(flag)
    button.querySelector('span').textContent=flag?'退出放大':'看细节'
    button.setAttribute('aria-label',flag?'退出放大':'放大纹理细节')
    if(flag){
      const p=Math.floor(point.y)*canvas.width+Math.floor(point.x)
      if(getScope()==='local'&&!model.selected[p]){
        const selected=model.sets.find(group=>model.count(group.pixels))
        if(selected){
          const indices=selected.pixels
          for(let i=0;i<indices.length;i++){
            const index=indices[(i+(indices.length>>1))%indices.length]
            if(model.selected[index]){
              point={x:index%canvas.width,y:Math.floor(index/canvas.width)}
              break
            }
          }
        }
      }
      draw()
    }
  }
  function move(event){
    if(!active||!event.isPrimary)return
    const p=position(event)
    if(!model.hit(p))return
    point=p
    if(!pending)pending=requestAnimationFrame(draw)
  }
  canvas.addEventListener('pointerdown',event=>{
    if(active&&event.isPrimary){canvas.setPointerCapture(event.pointerId);move(event)}
  })
  canvas.addEventListener('pointermove',move)
  button.addEventListener('click',()=>toggle(!active))
  window.addEventListener('keydown',event=>{
    if(active&&event.key==='Escape')toggle(false)
  })
  return {
    get active(){return active},
    sync(enabled){
      if(!enabled&&active)toggle(false)
      button.hidden=!enabled
      if(active)draw()
    },
    cancel(){if(active)toggle(false)},
  }
}

function start(model){
  let mode='demo',scope='local',compare=false,showMask=false
  let raf=0,edit=null,stroke=null,brush=1,hintTimer
  const ring=$('#brush-ring'),size=$('#size'),undo=$('#undo'),partHint=$('#part-hint')
  const palette=preparePalette(()=>preview())
  const finishes=prepareMaterials(palette,()=>preview())
  const tour=setupTour(()=>mode==='demo',redraw,finishes)
  const loupe=detailLens(model,position,()=>scope)
  const buttons=model.sets.map(group=>{
    const btn=document.createElement('button')
    btn.type='button'
    btn.style.setProperty('--part',group.color)
    btn.append(document.createElement('i'),group.name)
    btn.addEventListener('click',()=>{
      preview()
      loupe.cancel()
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
      const view=mode==='demo'?tour.scene:{
        kind:showMask?'map':mode==='material'?'material':'tint',
        scope,hex:palette.value,keep:palette.keep,editing:!!edit,
        material:mode==='material'?finishes.settings:null,
      }
      stage.dataset.mask=String(view.kind==='map')
      model.render(view)
      loupe.sync(mode==='material'&&!edit&&!showMask&&!compare)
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
    $('#parts').toggleAttribute('inert',!!edit)
    $('#tools').toggleAttribute('inert',!edit)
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
      buttons[i].disabled=whole
      buttons[i].setAttribute('aria-pressed',whole?'true':mixed?'mixed':String(n>0))
      buttons[i].title=name+(whole?' · 切换到局部可单独选择':mixed?' · 部分选中，点击全选':'')
      partial=partial||mixed
      if(n)names.push(name)
      total+=n
    })
    const selected=whole?'整机':!total?'未选中':names.length===1?names[0]:'已选 '+names.length+' 组'
    const status=selected+(partial&&!whole?' · 局部':'')
    $('#chosen').textContent=status
    $('#chosen').title=whole?'整机':names.join('、')
    $('#instruction span').textContent=edit?'在图上拖动笔刷。点击「完成」保留选区。':
      whole?'整机包含所有零件，切到「局部」可单独选取。':!total?'点图中零件或用「微调选区」手绘。':
      '点图中零件可多选，点零件名可整组选取。'
    redraw()
  }
  function setScope(value){
    if(edit)return
    scope=value
    preview();update()
  }
  $('#local').addEventListener('click',()=>setScope('local'))
  $('#whole').addEventListener('click',()=>setScope('whole'))
  const backToTrial=()=>mode==='material'?'已返回换材质':'已返回试色'
  $('#compare').addEventListener('click',()=>{
    preview(!compare)
    hint(compare?'正在查看原图':backToTrial())
  })
  $('#show-mask').addEventListener('click',()=>{
    preview(false,!showMask)
    hint(showMask?(scope==='whole'?'整机分色图':'点击色块即可选取零件'):backToTrial())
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
    loupe.cancel()
    edit=null;scope='local'
    model.reset()
    const material=mode==='material'
    if(material)finishes.reset()
    else palette.reset()
    preview()
    size.value=46
    $('output[for=size]').value=size.value
    update();hint(material?'已重置材质':'已重置试色')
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
    if(!edit||mode==='demo'||event.target.matches('input:not([type=range]),select'))return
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
    if(mode==='demo'||edit||loupe.active)return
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
    const hash=location.hash
    const next=hash==='#color'?'color':hash==='#material'||hash==='#fabric'?'material':'demo'
    if(!first&&next===mode&&hash===route.hash)return
    route.hash=hash
    if(edit)exitEdit(false)
    loupe.cancel()
    mode=next
    studio.dataset.view=next
    const title={demo:'功能演示',color:'在线试色',material:'在线换材质'}[mode]
    const label=mode==='material'?'重置材质':'重置试色'
    $('#reset').title=label
    $('#reset').setAttribute('aria-label',label)
    document.title=title+' · CMF-FLOW AI 版 | motop'
    if(mode==='material')finishes.show(hash==='#fabric'?'fabric':'solid')
    for(const link of document.querySelectorAll('.modes a')){
      if(link.dataset.mode===next)link.setAttribute('aria-current','page')
      else link.removeAttribute('aria-current')
    }
    hint('');preview();fit()
    if(mode==='demo')tour.start(hash==='#fabric-demo'?'fabric':hash==='#material-demo'?'solid':null)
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
