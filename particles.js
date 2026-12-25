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
      // Birth positions are independent of the glyphs, even for points along the edges.
      // Each grain keeps its own path through the light when it returns from the logo.
      const east = (random() + random() - 1) * 1.12
      const north = (random() + random() + random() - 1.5) * .32
      dots.push(x - .5, y - aspect / 2, east, north, random(), random(), random(), random())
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
  float x = aPoint.z;
  float depth = aSeed.z;
  float phase = aSeed.w * 6.283185;
  float t = uTime * (.26 + aSeed.x * .37);
  float angle = t * (aSeed.y > .5 ? 1. : -1.) + phase;
  float delay = .16 * aSeed.y + .052 * abs(x);
  float gathered = smoothstep(delay, .78 + delay, uGather);
  float free = 1. - gathered;
  float arc = 4. * free * gathered;

  // Slow, overlapping currents carry the particles across the beam.
  float spread = .12 + .98 * smoothstep(.08, .84, depth);
  float lane = step(.62, aSeed.x);
  float wave = sin(6.9*x - uTime*.48 + 1.4 + lane*1.8) * .043
             + sin(11.*x + uTime*.29 + lane*2.7) * .018;
  vec2 drift = vec2(cos(angle) + .56*sin(t*1.39 + phase*2.67),
                    sin(angle) + .45*cos(t*1.67 + phase*3.95));
  vec2 cloud = vec2(x / uScale.x, aPoint.w * spread + wave * (1. - .62*depth) - .016);
  cloud += drift * vec2(.045, .028) * (.22 + spread);
  vec2 pos = mix(cloud, home, gathered);
  vec2 delta = uPointer - pos;
  float local = exp(-dot(delta,delta) * 36.);
  vec2 path = cloud - home;
  pos += vec2(-path.y, path.x) * arc * (.24 + .14 * sin(phase));
  pos += delta * arc * (.36 * depth + .09) * exp(-dot(delta,delta)*2.8);
  pos -= delta * local * uHover * free * (.13 + .44 * depth);
  pos += uPointer * arc * .023;

  float pulse = .66 + .34 * sin(phase + uTime * (.9 + aSeed.x * 1.6));
  float blaze = pow(aSeed.y, 12.);
  float shine = smoothstep(-.62,.4,pos.x);
  vec3 blue = mix(vec3(.59,.64,1.), vec3(.51,.75,1.), shine);
  vec3 color = mix(blue, vec3(.984,.986,1.), aSeed.w * .89 + .1);
  float brightness = (.46 + .54 * aSeed.y) * (.51 + .5 * pulse);
  brightness *= mix(1.,.62,depth*free);
  brightness += .62 * blaze * pulse + .28 * arc + .39 * gathered;
  brightness += uHover * local * .36;
  brightness *= (1.-smoothstep(.16,.225,pos.y)) * smoothstep(-.43,-.27,pos.y);
  float size = mix(1.81 + 1.14 * aSeed.x + 2.1 * blaze, 3.25 + .53 * aSeed.x, gathered);
  size *= 1. + free * (.32 * pulse - .18);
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
        const u = dots[i], v = dots[i + 1], east = dots[i + 2]
        const speed = dots[i + 4], seed = dots[i + 5], depth = dots[i + 6]
        const phase = dots[i + 7] * TAU
        const time = t * (.26 + speed * .37)
        const angle = time * (seed > .5 ? 1 : -1) + phase
        const g = smooth((gather - seed * .16 - .052 * Math.abs(east)) / .78)
        const arc = 4 * g * (1 - g)
        const spread = .12 + .98 * smooth((depth - .08) / .76)
        const lane = speed >= .62 ? 1 : 0
        const wave = Math.sin(6.9*east - t*.48 + 1.4 + lane*1.8) * .043
          + Math.sin(11*east + t*.29 + lane*2.7) * .018
        const startX = east * cx / width + Math.cos(angle) * .052 * (.22 + spread)
        const startY = dots[i + 3] * spread + wave * (1 - .62*depth) - .016
          + Math.sin(angle) * .034 * (.22 + spread)
        const sx = startX + (u - startX) * g, sy = startY + (v - startY) * g
        const a = x - sx, b = y - sy
        const near = 1 / (1 + (a*a + b*b) * 62)
        const pull = (arc * .53 - hover * (1 - g) * .48) * near
        const curl = arc * (.24 + .14 * Math.sin(phase))
        const px = sx - (startY - v) * curl + a * pull + x * arc * .023
        const py = sy + (startX - u) * curl + b * pull + y * arc * .023
        const pulse = .66 + .34 * Math.sin(phase + t * (.9 + speed * 1.6))
        const size = pitch * (.41 + speed * .52 + seed ** 12 * .38 + g * .25) * (1 + .32 * (pulse - .6))
        const light = (.42 + .56 * seed) * (.52 + .48 * pulse) * (1 - (1 - g) * depth * .42)
        context.globalAlpha = clamp((light + .35 * g + .32 * arc + .33 * hover * near) *
          (1 - smooth((py - .16) / .065)) * smooth((py + .43) / .16))
        context.fillRect(cx + px * width - size * .5, cy + py * width - size * .5, size, size)
      }
    }
  }
}

// The light keeps its own clock, even while the pointer is still. Generate a
// low-frequency density field in ray coordinates, underneath the vector face.
function makeLightFlow() {
  const canvas = document.createElement('canvas')
  const cols = canvas.width = 320, rows = canvas.height = 180
  const context = canvas.getContext('2d')
  if (!context) return () => {}
  $('.illumination').append(canvas)
  const image = context.createImageData(cols, rows)
  const pixels = image.data
  const envelope = new Float32Array(cols * rows)
  const angle = new Float32Array(cols * rows)
  let previous = -1
  for (let i = 0; i < cols; i++) {
    const x = i / cols
    const spread = .078 + .228 * x
    for (let j = 0; j < rows; j++) {
      const at = j * cols + i
      const slope = (j / rows - .502) / spread
      angle[at] = slope
      envelope[at] = smooth(x / .58) * (1 - .92 * smooth((x - .73) / .28)) *
        Math.exp(-1.35 * slope * slope) * smooth(Math.min(j, rows - 1 - j) / 24)
    }
  }
  return t => {
    if (t - previous < .03) return
    previous = t
    // Phase advances from the bright edge towards the letters. Neighbouring
    // streams travel at different speeds so the light never moves as a sheet.
    for (let i = 0; i < cols; i++) {
      const x = i / cols
      const swell = Math.sin(4.6*x + t*1.32)
      const curl = Math.sin(7.8*x + t*2.18) * .12 + swell * .19
      const fringe = Math.cos(4.8*x - t*.95)
      const core = 1 + .09 * Math.cos(7*x + 1.42*t)
      for (let j = 0, at = i; j < rows; j++, at += cols) {
        if (envelope[at] < .002) continue
        const a = angle[at] * core
        const y = a + curl + .046 * Math.sin(7*a + t*1.16 + 6*x)
        const light = .46 * Math.cos(y*6.2 + x*3.4 + t*1.35)
                    + .32 * Math.cos(y*11.3 + x*5.5 + fringe - t*.92)
                    + .16 * Math.sin(y*19.4 + x*9.2 + t*2.3)
                    + .09 * Math.sin(y*31.2 + x*11.1 + t*2.28)
                    + .21 * swell
        const white = light > 0
        const p = at * 4
        pixels[p] = white ? 208 : 17
        pixels[p+1] = white ? 238 : 33
        pixels[p+2] = white ? 255 : 94
        pixels[p+3] = (white ? 85 : -68) * light * envelope[at]
      }
    }
    context.putImageData(image, 0, 0)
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
  if (!renderer) throw new Error('Canvas unavailable')
  canvas.className = 'particle-field'
  stage.append(canvas)
  const flow = makeLightFlow()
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
  let pointer = null, dragging = false, keyHeld = false, holdTo = 0, gather = 0, hovering = false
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
    if (!points.length) { hero.classList.add('particle-fallback'); return }
    renderer.resize(points, word * dpr, word * dpr / columns)
    renderer.draw(seconds, gather, px, py, strength)
    hero.classList.remove('particle-fallback')
    hero.classList.add('has-particles')
    schedule()
  }
  function schedule() {
    if (!frame && onscreen && !document.hidden && !lost) frame = requestAnimationFrame(tick)
  }
  function tick(now) {
    frame = 0
    if (!onscreen || document.hidden || lost) { last = 0; return }
    const held = dragging || keyHeld
    const collecting = held || now < holdTo
    const moving = gather !== (collecting ? 1 : 0)
    const rate = fast ? (moving ? 60 : 42) : 30
    if (last && now - last < 1000 / rate - 1.6 && !lowMotion()) { schedule(); return }
    const dt = last ? clamp((now - last) / 1000, .002, .16) : .024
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
    hero.classList.toggle('illuminated', gather > .22)
    hero.classList.toggle('is-gathered', gather > .884)
    if (!lowMotion() && gather > .22) flow(seconds)
    if (gather < 1 || lowMotion()) renderer.draw(seconds, gather, px, py, strength)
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
  }
  function release(cancel = false) {
    if (pointer === null && !keyHeld) return
    const held = pointer
    const activated = dragging || keyHeld
    dragging = keyHeld = false
    pointer = null
    if (held !== null && hero.hasPointerCapture(held)) hero.releasePointerCapture(held)
    if (!activated) return
    holdTo = cancel ? 0 : performance.now() + 1620
    hero.classList.remove('gathering')
    if (!cancel) hero.classList.add('has-tried')
    schedule()
  }
  function reset() {
    release(true)
    gather = holdTo = last = strength = 0
    hovering = false
    hero.classList.remove('is-gathered','illuminated')
    if (!lost && points?.length) renderer.draw(seconds, 0, 0, 0, 0)
  }
  hero.addEventListener('pointerdown', start)
  hero.addEventListener('pointermove', e => {
    if (!e.isPrimary) return
    if (e.pointerId === pointer) {
      const dx = e.clientX - startX, dy = e.clientY - startY
      const distance = Math.hypot(dx, dy)
      // Keep taps and vertical touch scrolling from briefly revealing any letters.
      if (!dragging) {
        if (distance < 5 || (e.pointerType === 'touch' && Math.abs(dx) <= Math.abs(dy))) return
        dragging = true
        hero.classList.add('gathering')
        schedule()
      }
      travel = Math.max(travel, clamp(distance / (word * .29)))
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
    if (document.hidden) { reset() } else schedule()
  })
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      onscreen = entry.isIntersecting
      if (onscreen) schedule()
      else reset()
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
    hero.classList.add('particle-fallback')
    reset()
  })
  canvas.addEventListener('webglcontextrestored', () => {
    renderer = gpu(canvas)
    lost = !renderer
    if (!lost) size()
  })
  size()
}
