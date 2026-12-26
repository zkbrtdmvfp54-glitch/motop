import { $, $$, element, setupSwitch, slideIn } from './ui.js'

const clips = {
  'cmf-flow': {
    title: 'CMF-FLOW', duration: 21.88, version: '4.0.0',
    chapters: [
      [0, '应用 CMF 预设', '为录音机前壳换上浅香槟色铝合金。'],
      [8.45, '智能排版', '拖动标注卡片，再一键对齐引线。'],
      [15.28, '核对数据清单', '选中主操作转盘，查看部件与工艺。']
    ]
  },
  'design-canvas': {
    title: 'Design Canvas', duration: 24.52, version: '2.0.0',
    chapters: [
      [0, '挑选参考图', '从本地灵感库选出四张产品图。'],
      [4.5, '多图对比', '在同一视图中对比材质与造型。'],
      [11.32, '整理灵感画布', '把图片放上画布，拖动排列设计方案。']
    ]
  }
}

const formatTime = seconds => '00:' + String(Math.floor(seconds)).padStart(2, '0')

export function setupDemos() {
  const screen = $('#screen')
  const video = $('#video')
  const controls = $('.controls')
  const central = $('.center-play')
  const toggle = $('.toggle')
  const fullscreen = $('.fullscreen')
  const duration = $('.total')
  const position = $('.position')
  const range = $('input', controls)
  const error = $('.media-error')
  const list = $('.chapters')
  let id = 'cmf-flow'
  let rows = []
  let timer
  let active = -1
  let scrubbing = false
  let seen = false
  let seekTarget = null
  let seekableFile = null
  let loadingFile = null
  const switchTo = setupSwitch($('#demo-switch'), app => change(app))

  const length = () => Number.isFinite(video.duration) && video.duration > 0 ? video.duration : clips[id].duration

  function sync() {
    const end = length()
    const now = seekTarget ?? video.currentTime
    if (!scrubbing) {
      range.value = String(now)
      range.style.setProperty('--progress', Math.min(100, now / end * 100) + '%')
    }
    const timestamp = formatTime(video.ended ? Math.round(end) : now)
    position.textContent = timestamp
    range.setAttribute('aria-valuetext', timestamp + ' / ' + formatTime(Math.round(end)))
    const chapters = clips[id].chapters
    let next = 0
    for (let i = 1; i < chapters.length; i++) if (now >= chapters[i][0]) next = i
    if (active !== next) {
      active = next
      rows.forEach((button,i) => {
        button.setAttribute('aria-current', String(i === next))
        button.style.removeProperty('--played')
      })
    }
    const start = chapters[next][0]
    const stop = chapters[next + 1]?.[0] ?? end
    rows[next].style.setProperty('--played', Math.max(0, Math.min(1, (now - start) / (stop - start))))
  }

  function wake() {
    screen.classList.remove('idle')
    clearTimeout(timer)
    if (!video.paused) timer = setTimeout(() => {
      if (!scrubbing) screen.classList.add('idle')
    }, 2300)
  }

  function state() {
    const playing = !video.paused && !video.ended
    toggle.setAttribute('aria-label', playing ? '暂停' : '播放')
    central.setAttribute('aria-label', video.ended ? '重新播放演示' : '播放演示')
    screen.classList.toggle('playing', playing)
    wake()
    sync()
  }

  function fail() {
    if (!video.error) return
    error.hidden = false
    controls.hidden = true
    $('a',error).href = video.getAttribute('src')
  }

  function play() {
    if (video.error) {
      error.hidden = true
      controls.hidden = false
      video.load()
    }
    video.play().catch(err => {
      if (err.name !== 'AbortError') { state(); fail() }
    })
  }

  // Some static preview servers ignore byte ranges. Let the browser seek within a
  // local copy of the small clip only if native seeking actually failed.
  async function recoverSeek(target) {
    seekTarget = target
    if (loadingFile) return
    const task = new AbortController()
    loadingFile = task
    try {
      const response = await fetch(video.currentSrc, { signal: task.signal })
      if (!response.ok) throw new Error('Clip unavailable')
      const data = await response.blob()
      if (task.signal.aborted) return
      const playing = !video.paused
      seekableFile = URL.createObjectURL(data)
      video.preload = 'auto'
      video.src = seekableFile
      video.load()
      if (playing) play()
    } catch {
      if (!task.signal.aborted) seekTarget = null
    } finally {
      if (loadingFile === task) loadingFile = null
    }
  }

  function seek(seconds) {
    const target = Math.max(0, Math.min(length(), seconds))
    if (video.readyState < 1) {
      seekTarget = target
      if (video.preload === 'none') video.preload = 'metadata'
      if (!video.networkState) video.load()
    } else {
      video.currentTime = target
      seekTarget = null
      if (target > .05 && video.currentTime === 0 && !seekableFile && video.currentSrc &&
          video.seekable.length && video.seekable.end(0) === 0) {
        recoverSeek(target)
      }
    }
    sync()
    wake()
  }

  function chapters() {
    const current = clips[id]
    $('#demo-name').textContent = current.title
    video.setAttribute('aria-label', current.title + ' ' + current.version + ' 实机演示')
    range.max = String(current.duration)
    duration.textContent = formatTime(Math.round(current.duration))
    active = -1
    rows = current.chapters.map(([seconds, title, text]) => {
      const button = element('button', 'chapter')
      const label = element('span', '', title)
      label.append(element('small', '', text))
      button.type = 'button'
      button.append(label, element('time','',formatTime(seconds)))
      button.addEventListener('click', () => { seek(seconds); play() })
      return button
    })
    list.replaceChildren(...rows)
    sync()
  }

  function change(next) {
    if (next === id || !clips[next]) return
    const playing = !video.paused
    video.pause()
    loadingFile?.abort()
    loadingFile = null
    if (seekableFile) URL.revokeObjectURL(seekableFile)
    seekableFile = null
    video.preload = 'none'
    id = next
    seekTarget = null
    scrubbing = false
    switchTo(id)
    error.hidden = true
    controls.hidden = false
    const revision = id === 'design-canvas' ? '?v=2' : ''
    video.poster = 'assets/' + id + '.jpg' + revision
    video.src = 'assets/' + id + '.mp4' + revision
    video.load()
    chapters()
    slideIn($('.chapter-panel'), next === 'cmf-flow' ? -1 : 1)
    if (playing) play()
  }

  const flip = () => video.paused || video.ended ? play() : video.pause()
  async function maximize() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else if (screen.requestFullscreen) await screen.requestFullscreen()
      else if (video.webkitEnterFullscreen) video.webkitEnterFullscreen()
    } catch { if (video.webkitEnterFullscreen) video.webkitEnterFullscreen() }
    wake()
  }

  chapters()
  video.controls = false
  controls.hidden = false
  screen.tabIndex = 0
  screen.setAttribute('role', 'group')
  screen.setAttribute('aria-label', '演示播放器，空格键播放或暂停，方向键快进或后退')
  if (!document.fullscreenEnabled && !video.webkitEnterFullscreen) fullscreen.hidden = true
  video.addEventListener('loadedmetadata', () => {
    range.max = String(length())
    duration.textContent = formatTime(Math.round(length()))
    if (seekTarget !== null) seek(seekTarget)
    sync()
  })
  for (const event of ['play','pause','ended']) video.addEventListener(event, state)
  video.addEventListener('timeupdate', sync)
  video.addEventListener('error', fail)
  video.addEventListener('click', () => {
    if (screen.classList.contains('idle') && matchMedia('(pointer:coarse)').matches) wake()
    else flip()
  })
  central.addEventListener('click', () => {
    if (central.matches(':focus-visible')) toggle.focus({preventScroll:true})
    play()
  })
  toggle.addEventListener('click', flip)
  screen.addEventListener('pointermove', wake, { passive: true })
  screen.addEventListener('focusin', wake)
  range.addEventListener('pointerdown', () => { scrubbing = true; wake() })
  const stopScrub = () => { scrubbing = false; wake() }
  range.addEventListener('change', stopScrub)
  range.addEventListener('pointercancel', stopScrub)
  range.addEventListener('pointerup', stopScrub)
  range.addEventListener('input', () => {
    range.style.setProperty('--progress', range.valueAsNumber / length() * 100 + '%')
    seek(range.valueAsNumber)
  })
  fullscreen.addEventListener('click', maximize)
  document.addEventListener('fullscreenchange', () => {
    fullscreen.setAttribute('aria-label', document.fullscreenElement ? '退出全屏' : '全屏')
    wake()
  })
  screen.addEventListener('keydown', e => {
    if (e.target.tagName === 'INPUT' || e.altKey || e.metaKey || e.ctrlKey) return
    if (e.key === ' ' && e.target === screen) flip()
    else if (e.key === 'ArrowLeft') seek(video.currentTime - 5)
    else if (e.key === 'ArrowRight') seek(video.currentTime + 5)
    else if (e.key.toLowerCase() === 'f') maximize()
    else return
    e.preventDefault()
  })
  for (const link of $$('.hero-ctas a[href="#demo"], [data-preview]')) {
    link.addEventListener('click', e => {
      if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return
      if (link.dataset.preview) change(link.dataset.preview)
      if (video.ended) seek(0)
      play()
    })
  }
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting && seen && !document.fullscreenElement) video.pause()
      seen = entry.isIntersecting
    }).observe(screen)
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) video.pause() })
  for (const panel of $$('.product-download')) {
    panel.addEventListener('toggle', e => { if (e.newState === 'open') video.pause() })
  }
}
