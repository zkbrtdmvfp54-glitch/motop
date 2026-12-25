import { $, element, reduced } from './ui.js'

// 60 Cycles renders per model. Frame 40 matches the still. Each sheet contains
// twelve poses (4 × 3) cropped symmetrically from the same 960 × 576 camera.
const REST = 40
const LAST = 59
const models = [
  { id: 'fan', name: 'CMF 材质样板', w: 816, h: 416 },
  { id: 'layers', name: 'Design Canvas 画板图层', w: 640, h: 528 }
]
const clamp = (x, a, b) => Math.max(a, Math.min(x, b))

function mount({ id, name, w, h }) {
  const stage = $('.' + id + ' .artwork')
  const canvas = element('canvas', 'product-motion')
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  canvas.width = 960
  canvas.height = 576
  canvas.setAttribute('aria-hidden', 'true')
  const button = element('button', 'model-control')
  button.type = 'button'
  button.setAttribute('aria-label', '收拢 ' + name)
  stage.append(canvas, button)

  const sheets = new Map()
  let compact = false, inside = false, focus = false, over = false
  let drag = null, moved = false, frame = 0, last = 0
  let position = REST, target = REST, speed = 0, lastPaint = -1, aim = 0
  let clearTimer

  // The still stays visible on slow connections. Only the current product is
  // decoded, and reduced motion needs just the requested end pose.
  function requestSheet(i) {
    if (sheets.has(i)) return
    const image = new Image()
    const entry = { image, ready: false }
    sheets.set(i, entry)
    image.decoding = 'async'
    image.fetchPriority = over || focus || compact ? 'auto' : 'low'
    image.src = 'assets/' + id + '-' + i + '.webp'
    image.decode().then(() => {
      if (sheets.get(i) !== entry) return
      if (image.naturalWidth !== w * 4 || image.naturalHeight !== h * 3) throw Error('Incomplete frame sheet')
      entry.ready = true
      wake()
    }).catch(() => {
      if (sheets.get(i) !== entry) return
      sheets.delete(i)
      // Keep the original illustration when the network drops mid-gesture.
      stage.classList.remove('show-motion')
      lastPaint = -1
    })
  }

  function prepare() {
    if (reduced.matches || navigator.connection?.saveData) {
      if (compact) requestSheet(0)
      return
    }
    for (const i of [3,4,2,1,0]) requestSheet(i)
  }

  function draw(n) {
    if (n === lastPaint) return
    if (n === REST && target === REST) {
      stage.classList.remove('show-motion')
    } else {
      const sheet = sheets.get(Math.floor(n / 12))
      if (!sheet?.ready) return
      const x = (n % 4) * w
      const y = Math.floor((n % 12) / 4) * h
      ctx.clearRect(0, 0, 960, 576)
      ctx.drawImage(sheet.image, x, y, w, h, (960-w)/2, (576-h)/2, w, h)
      stage.classList.add('show-motion')
    }
    lastPaint = n
  }

  function wake() {
    if (inside && !frame && !document.hidden) frame = requestAnimationFrame(tick)
  }
  function tick(now) {
    frame = 0
    if (!inside || document.hidden) { last = 0; return }
    const skip = reduced.matches || navigator.connection?.saveData
    if (!skip) {
      // Never animate across a frame that has not been decoded.
      const start = Math.floor(Math.min(target, position) / 12)
      const end = Math.floor(Math.max(target, position) / 12)
      for (let i = start; i <= end; i++) {
        if (!sheets.get(i)?.ready) { last = 0; return }
      }
    }
    const dt = last ? clamp((now - last) / 1000, .001, .041) : 1 / 60
    last = now
    // Critically damped motion can be reversed without restarting a clip.
    const rate = drag && moved ? 30 : Math.abs(target - position) > 18 ? 10 : 14
    const delta = position - target
    const v = speed + rate * delta
    const falloff = Math.exp(-rate * dt)
    position = clamp(target + (delta + v * dt) * falloff, 0, LAST)
    speed = (speed - v * rate * dt) * falloff
    if (skip || (Math.abs(position - target) < .1 && Math.abs(speed) < 1.5)) {
      position = target
      speed = last = 0
    } else wake()
    draw(Math.round(position))
  }

  function settle() {
    const interactive = !reduced.matches && !navigator.connection?.saveData
    target = compact ? 0 : (over || focus) && interactive ? Math.round(53 + 6 * aim) : REST
    button.setAttribute('aria-label', (compact ? '展开 ' : '收拢 ') + name)
    if (inside && target !== REST) prepare()
    wake()
  }

  function point(e) {
    const rect = button.getBoundingClientRect()
    const x = clamp(2 * (e.clientX - rect.left) / rect.width - 1, -1, 1)
    const y = clamp(2 * (e.clientY - rect.top) / rect.height - 1, -1, 1)
    aim = id === 'fan' ? x : -y
    if (!reduced.matches) {
      stage.style.setProperty('--light-x', (50 + x * 16).toFixed(1) + '%')
      stage.style.setProperty('--light-y', (50 + y * 14).toFixed(1) + '%')
    }
  }
  button.addEventListener('pointerenter', e => {
    if (e.pointerType === 'touch' || !e.isPrimary) return
    over = true
    point(e)
    settle()
  })
  button.addEventListener('pointerleave', () => {
    over = false
    aim = 0
    if (!drag) settle()
  })
  button.addEventListener('pointerdown', e => {
    if (!e.isPrimary || e.button !== 0) return
    moved = false
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, from: position }
    button.setPointerCapture(e.pointerId)
    prepare()
  })
  button.addEventListener('pointermove', e => {
    if (!e.isPrimary) return
    if (drag?.id === e.pointerId) {
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y
      const distance = id === 'layers' && e.pointerType === 'mouse' && Math.abs(dy) > Math.abs(dx) ? -dy : dx
      if (!moved && (Math.abs(distance) < 6 || (e.pointerType === 'touch' && Math.abs(dx) <= Math.abs(dy)))) return
      moved = true
      button.classList.add('scrubbing')
      target = clamp(drag.from + distance / (.46 * button.clientWidth) * LAST, 0, LAST)
      if (!reduced.matches && !navigator.connection?.saveData) wake()
    } else if (over) {
      point(e)
      settle()
    }
  }, { passive: true })
  function stop(e) {
    if (e.pointerId !== drag?.id) return
    if (moved && e.type === 'pointerup') compact = target < REST * .59
    drag = null
    button.classList.remove('scrubbing')
    settle()
  }
  for (const event of ['pointerup','lostpointercapture','pointercancel']) button.addEventListener(event, stop)
  button.addEventListener('click', e => {
    if (moved && e.detail) return
    compact = !compact
    settle()
  })
  button.addEventListener('focus', () => {
    focus = button.matches(':focus-visible')
    settle()
  })
  button.addEventListener('blur', () => { focus = false; settle() })
  reduced.addEventListener('change', settle)
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) wake()
  })

  // Release the large decoded sheets after leaving this part of the page.
  function visible(show) {
    inside = show
    clearTimeout(clearTimer)
    if (inside) {
      prepare()
      settle()
    } else {
      clearTimer = setTimeout(() => sheets.clear(), 6500)
    }
  }
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => visible(entry.isIntersecting), { rootMargin:'90px 0px' }).observe(stage)
  } else visible(true)
}

for (const model of models) mount(model)
