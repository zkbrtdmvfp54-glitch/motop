import { $, reduced } from './ui.js'

// The source of every destination is the alpha channel of the real motop wordmark.
const TAU = 2 * Math.PI
const clamp = (x, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x))
const smooth = x => clamp(x) ** 2 * (3 - 2 * clamp(x))

function sampleLogo(img, columns) {
  const aspect = img.naturalHeight / img.naturalWidth
  const reference = document.createElement('canvas')
  reference.width = columns * 3
  reference.height = Math.round(reference.width * aspect)
  const context = reference.getContext('2d', { willReadFrequently: true })
  context.drawImage(img, 0, 0, reference.width, reference.height)
  const { data } = context.getImageData(0, 0, reference.width, reference.height)
  // Jitter the sampling grid to avoid moiré, while keeping an even density in each letter.
  let state = 983311
  const random = () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0
    return state / 4294967296
  }
  const dots = []
  for (let j = 0; j < columns * aspect; j++) {
    for (let i = 0; i < columns; i++) {
      const x = (i + .08 + .84 * random()) / columns
      const y = (j + .08 + .84 * random()) / columns
      const index = Math.floor(y * reference.width) * reference.width + Math.floor(x * reference.width)
      if (!(data[index * 4 + 3] > 117)) continue
      const depth = random()
      const orbit = .0014 + .004 * depth + .03 * depth ** 3 + .196 * depth ** 8
      dots.push(x - .5, y - aspect / 2, orbit, random() * TAU, random(), random(), depth, random())
    }
  }
  return new Float32Array(dots)
}

const vertex = `
precision highp float;
attribute vec4 aPoint;
attribute vec4 aSeed;
uniform vec2 uScale;
uniform vec2 uPointer;
uniform float uTime;
uniform float uGather;
uniform float uPitch;
uniform float uHover;
varying vec4 vColor;
void main() {
  vec2 home = aPoint.xy;
  float radius = aPoint.z;
  float phase = aPoint.w;
  float depth = aSeed.z;
  float t = uTime * (.29 + aSeed.x * .48);
  float angle = t * (aSeed.w > .5 ? 1. : -1.) + phase;
  float delay = .16 * aSeed.y + .053 * abs(home.x);
  float gathered = smoothstep(delay, .805 + delay, uGather);
  float free = 1. - gathered;
  vec2 orbit = vec2(cos(angle), sin(angle));
  vec2 drift = vec2(sin(t * 1.47 + phase * 2.36), cos(t * 1.28 + phase * 4.7));
  vec2 wave = vec2(sin(t + home.x * 12.), cos(t * .74 + home.x * 16. + phase * .22));
  vec2 offset = radius * (orbit * vec2(1.28, .78) + drift * .45) + wave * .005;
  float arc = 4. * free * gathered;
  vec2 pos = home + offset * free;
  vec2 delta = uPointer - pos;
  float local = exp(-dot(delta,delta) * 36.);
  // Curl past the pointer while gathering. Every particle finishes at its own sampled point.
  pos += vec2(-offset.y,offset.x) * arc * .74;
  pos += delta * arc * (.36 * depth + .09) * exp(-dot(delta,delta)*2.8);
  pos -= delta * local * uHover * free * (.064 + .44 * depth);
  pos += uPointer * arc * .023;
  float pulse = .73 + .27 * sin(phase + uTime * (1.22 + aSeed.w * 1.94));
  float blaze = pow(aSeed.y, 9.);
  float shine = smoothstep(-.5,.31,home.x);
  vec3 blue = mix(vec3(.58,.66,1.), vec3(.52,.76,1.), shine);
  vec3 color = mix(blue, vec3(.984,.986,1.), aSeed.w * .89 + .1);
  float brightness = (.68 + .41 * aSeed.y) * (.77 + .36 * pulse);
  brightness *= mix(1.,.57,smoothstep(.59,1.,depth)*free);
  brightness += .53 * blaze * pulse + .17 * arc;
  brightness += uHover * local * .48;
  brightness *= 1.-smoothstep(.174,.231,pos.y);
  float size = mix(2.18 + 1.23 * aSeed.x + 1.70 * blaze, 3.25 + .53 * aSeed.x, gathered);
  size *= 1. + free * (.28 * pulse - .14);
  vColor = vec4(color, brightness);
  gl_PointSize = max(2., uPitch * size);
  gl_Position = vec4(pos * uScale, 0., 1.);
}`

const fragment = `
precision mediump float;
varying vec4 vColor;
void main() {
  vec2 p = gl_PointCoord * 2. - 1.;
  float r = dot(p,p);
  float light = (1. - smoothstep(.02, .112, r)) + .195 * exp(-r * 4.87);
  float a = min(1.,light*vColor.w);
  gl_FragColor=vec4(vColor.rgb*a,a);
}`

function gpu(canvas) {
  const gl = canvas.getContext('webgl', {
    alpha: true, antialias: false, depth: false, stencil: false,
    premultipliedAlpha: true, preserveDrawingBuffer: false, powerPreference: 'low-power'
  })
  if (!gl) return null
  const program = gl.createProgram()
  for (const [source, type] of [[vertex,gl.VERTEX_SHADER], [fragment,gl.FRAGMENT_SHADER]]) {
    const shader = gl.createShader(type)
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    gl.attachShader(program, shader)
    gl.deleteShader(shader)
  }
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null
  gl.useProgram(program)
  gl.enable(gl.BLEND)
  gl.blendFunc(gl.ONE, gl.ONE)
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  for (const [name, offset] of [['aPoint', 0],['aSeed', 16]]) {
    const location = gl.getAttribLocation(program, name)
    gl.enableVertexAttribArray(location)
    gl.vertexAttribPointer(location, 4, gl.FLOAT, false, 32, offset)
  }
  const loc = name => gl.getUniformLocation(program, name)
  const scale = loc('uScale'), pointer = loc('uPointer'), pitch = loc('uPitch')
  const time = loc('uTime'), progress = loc('uGather'), hover = loc('uHover')
  let count = 0
  return {
    resize(data, word, spacing) {
      gl.viewport(0, 0, canvas.width, canvas.height)
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW)
      gl.uniform2f(scale, word * 2 / canvas.width, -word * 2 / canvas.height)
      gl.uniform1f(pitch, spacing)
      count = data.length / 8
    },
    draw(t, gather, x, y, intensity) {
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.uniform1f(time, t)
      gl.uniform1f(progress, gather)
      gl.uniform1f(hover, intensity)
      gl.uniform2f(pointer, x, y)
      gl.drawArrays(gl.POINTS, 0, count)
    }
  }
}

// Low-cost 2D renderer for browsers with disabled GPU acceleration.
function cpu(canvas) {
  const context = canvas.getContext('2d')
  if (!context) return null
  let dots, width, pitch
  return {
    resize(data, word, spacing) {
      dots = data
      width = word
      pitch = spacing
      context.globalCompositeOperation = 'lighter'
    },
    draw(t, gather, x, y, hover) {
      context.clearRect(0, 0, canvas.width, canvas.height)
      const cx = canvas.width * .5, cy = canvas.height * .5
      context.fillStyle = '#cee2ff'
      for (let i = 0; i < dots.length; i += 8) {
        const u = dots[i], v = dots[i + 1], radius = dots[i + 2]
        const phase = dots[i + 3], depth = dots[i + 6]
        const time = t * (.29 + dots[i + 4] * .48)
        const angle = time * (dots[i + 7] > .5 ? 1 : -1) + phase
        const g = smooth((gather - dots[i + 5] * .16) / .82)
        const orbitX = radius * (Math.cos(angle) * 1.28 + Math.sin(time * 1.47 + phase * 2.36) * .45)
        const orbitY = radius * (Math.sin(angle) * .78 + Math.cos(time * 1.28 + phase * 4.7) * .45)
        const a = (x - u), b = (y - v)
        const near = 1 / (1 + (a*a + b*b) * 62)
        const pull = (g * (1 - g) * 2 - hover * (1 - g) * .35) * near
        const px = u + (1 - g) * (orbitX - orbitY * g * 1.9 + .005 * Math.sin(time + u * 12)) + a * pull + x * g * (1 - g) * .092
        const py = v + (1 - g) * (orbitY + orbitX * g * 1.9 + .005 * Math.cos(time + u * 15)) + b * pull + y * g * (1 - g) * .092
        const pulse = .78 + .22 * Math.sin(phase + t * (1.25 + dots[i + 7]))
        const size = pitch * (.533 + dots[i + 4] * .504 + g * .25) * (1 + .36 * (pulse - .75))
        context.globalAlpha = clamp((.675 + .54 * dots[i + 5]) * pulse * (1 - (1 - g) * depth * .42) * (1 - smooth((py - .174) / .057)))
        context.fillRect(cx + px * width - size * .5, cy + py * width - size * .5, size, size)
      }
    }
  }
}

export async function setupParticles() {
  const hero = $('.hero')
  const title = $('.logotype')
  const img = $('img', title)
  const stage = $('.lightstage')
  await img.decode()
  let canvas = document.createElement('canvas')
  let renderer = gpu(canvas)
  const fast = !!renderer
  if (!fast) {
    canvas = document.createElement('canvas')
    renderer = cpu(canvas)
  }
  if (!renderer) return
  canvas.className = 'particle-field'
  stage.append(canvas)
  const trigger = document.createElement('button')
  trigger.className = 'particle-handle'
  trigger.type = 'button'
  trigger.setAttribute('aria-label', '拖动或按空格键，凝聚 motop 标志')
  title.append(trigger)
  const hint = document.createElement('span')
  hint.className = 'particle-hint'
  hint.setAttribute('aria-hidden', 'true')
  hint.innerHTML = '<svg viewBox="0 0 32 14"><path d="m5 3-4 4 4 4m22-8 4 4-4 4M1 7h8m14 0h8"/><circle cx="16" cy="7" r="3.1"/></svg>拖动凝聚'
  title.append(hint)

  let field, word, columns = 0, points
  let onscreen = true, lost = false, frame = 0, last = 0, seconds = 1
  let pointer = null, keyHeld = false, holdTo = 0, gather = 0, hovering = false
  let wantedX = 0, wantedY = 0, px = 0, py = 0, strength = 0, travel = 0
  let startX = 0, startY = 0
  const lowMotion = () => reduced.matches
  const adjust = (x, y) => {
    const rect = canvas.getBoundingClientRect()
    wantedX = clamp((x - rect.x - rect.width / 2) / word, -.625, .625)
    wantedY = clamp((y - rect.y - rect.height / 2) / word, -.3, .3)
  }
  function size() {
    field = canvas.getBoundingClientRect()
    word = title.offsetWidth
    if (word < 1 || field.width < 1 || field.height < 1) return
    const dpr = Math.min(2.3, Math.max(1.25, devicePixelRatio), Math.sqrt(2250000 / (field.width * field.height)))
    canvas.width = Math.round(field.width * dpr)
    canvas.height = Math.round(field.height * dpr)
    const count = Math.round(clamp(word / (fast ? 1.85 : 2.28), fast ? 225 : 175, fast ? 451 : 297))
    if (count !== columns) {
      columns = count
      points = sampleLogo(img, count)
    }
    if (!points.length) return
    renderer.resize(points, word * dpr, word * dpr / columns)
    renderer.draw(seconds, gather, px, py, strength)
    hero.classList.add('has-particles')
    schedule()
  }
  function schedule() {
    if (!frame && onscreen && !document.hidden && !lost) frame = requestAnimationFrame(tick)
  }
  function tick(now) {
    frame = 0
    if (!onscreen || document.hidden || lost) { last = 0; return }
    const held = pointer !== null || keyHeld
    const collecting = held || now < holdTo
    const moving = held || collecting || gather > 0
    const rate = fast ? (moving ? 60 : 42) : 30
    if (last && now - last < 1000 / rate - 1.6 && !lowMotion()) { schedule(); return }
    const dt = last ? clamp((now - last) / 1000, .002, .07) : .024
    last = now
    const response = 1 - Math.exp(-dt * 10.2)
    px += ((hovering || held ? wantedX : 0) - px) * response
    py += ((hovering || held ? wantedY : 0) - py) * response
    strength += ((hovering ? 1 : 0) - strength) * response
    if (lowMotion()) {
      gather = collecting ? 1 : 0
      px = py = strength = 0
    } else {
      seconds += dt
      const speed = collecting ? 1.27 + travel * 1.95 : -.56
      gather = clamp(gather + dt * speed)
    }
    hero.classList.toggle('is-gathered', gather > .93)
    renderer.draw(seconds, gather, px, py, strength)
    if (!lowMotion() || (collecting && !held)) schedule()
  }
  function start(e) {
    if (!e.isPrimary || e.button !== 0 || pointer !== null) return
    if (e.target.closest('a,button:not(.particle-handle),input,summary')) return
    startX = e.clientX
    startY = e.clientY
    adjust(startX, startY)
    travel = 0
    pointer = e.pointerId
    hero.setPointerCapture(pointer)
    hero.classList.add('gathering')
    schedule()
  }
  function release(cancel = false) {
    if (pointer === null && !keyHeld) return
    const held = pointer
    keyHeld = false
    pointer = null
    if (held !== null && hero.hasPointerCapture(held)) hero.releasePointerCapture(held)
    holdTo = cancel ? 0 : performance.now() + 1620
    hero.classList.remove('gathering')
    if (!cancel) hero.classList.add('has-tried')
    schedule()
  }
  hero.addEventListener('pointerdown', start)
  hero.addEventListener('pointermove', e => {
    if (!e.isPrimary) return
    if (e.pointerId === pointer) {
      travel = clamp(Math.hypot(e.clientX - startX, e.clientY - startY) / (word * .29))
    } else if (e.pointerType !== 'touch') {
      hovering = !e.target.closest('a')
    }
    adjust(e.clientX, e.clientY)
  }, { passive: true })
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    hero.addEventListener(name, e => {
      if (e.pointerId === pointer) release(name !== 'pointerup')
    })
  }
  hero.addEventListener('pointerleave', () => { hovering = false })
  trigger.addEventListener('keydown', e => {
    if (![' ', 'Enter'].includes(e.key)) return
    e.preventDefault()
    if (e.repeat) return
    keyHeld = true
    wantedX = wantedY = travel = 0
    hero.classList.add('gathering')
    schedule()
  })
  trigger.addEventListener('keyup', e => { if (keyHeld && [' ', 'Enter'].includes(e.key)) release() })
  trigger.addEventListener('blur', () => { if (keyHeld) release(true) })
  trigger.addEventListener('click', e => {
    if (e.detail === 0) { holdTo = performance.now() + 1750; schedule() }
  })
  addEventListener('blur', () => { hovering = false; release(true) })
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { release(true); last = 0 } else schedule()
  })
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      onscreen = entry.isIntersecting
      if (onscreen) schedule()
      else { last = 0; release(true) }
    }).observe(canvas)
  }
  if ('ResizeObserver' in window) {
    const resize = new ResizeObserver(size)
    resize.observe(canvas)
    resize.observe(title)
  } else addEventListener('resize', size)
  reduced.addEventListener('change', schedule)
  canvas.addEventListener('webglcontextlost', e => {
    e.preventDefault()
    lost = true
    hero.classList.remove('has-particles')
    release(true)
  })
  canvas.addEventListener('webglcontextrestored', () => {
    renderer = gpu(canvas)
    lost = !renderer
    if (!lost) size()
  })
  size()
}
