import { $, expandRow, reduced } from './ui.js'
import { setupDownloads } from './downloads.js?v=11'
import { setupContact } from './contact.js?v=11'
import { setupDemos } from './demos.js?v=9'

function setupNavigation() {
  const header = $('#header')
  const burger = $('#burger')
  const nav = $('#nav')
  const menu = $('.nav-products')
  const small = matchMedia('(max-width:760px)')
  const toggle = open => {
    header.classList.toggle('nav-open', open)
    burger.setAttribute('aria-expanded', String(open))
    burger.setAttribute('aria-label', open ? '收起菜单' : '展开菜单')
    if (!open) menu.open = false
  }
  const scrolled = () => header.classList.toggle('scrolled', window.scrollY > 32)
  scrolled()
  addEventListener('scroll', scrolled, { passive: true })
  addEventListener('pageshow', scrolled)
  small.addEventListener('change', () => toggle(false))
  burger.addEventListener('click', () => {
    const show = !header.classList.contains('nav-open')
    toggle(show)
    if (show) $('summary', nav).focus({ preventScroll: true })
  })
  document.addEventListener('click', e => {
    if (e.target.closest('a') || !header.contains(e.target)) toggle(false)
    else if (!menu.contains(e.target)) menu.open = false
  })
  document.addEventListener('focusin', e => {
    if (!header.contains(e.target)) toggle(false)
    if (!menu.contains(e.target)) menu.open = false
  })
  header.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return
    if (menu.open) {
      menu.open = false
      $('summary', menu).focus()
    } else if (small.matches) {
      toggle(false)
      burger.focus()
    }
  })
  document.addEventListener('click', e => {
    const summary = e.target.closest('.row > summary')
    if (!summary || e.defaultPrevented) return
    e.preventDefault()
    const row = summary.parentElement
    expandRow(row, !row.open || !!row.dataset.closing)
  })
}

// Only move the light in response to a precise pointer. No idle render loop.
function setupLight() {
  const hero = $('.hero')
  const beam = $('.projection')
  const bloom = $('.flare')
  const metal = $('.metal')
  const precise = matchMedia('(pointer:fine)')
  let x = 0, y = 0, dx = 0, dy = 0, frame = 0
  function paint() {
    dx += (x - dx) * .075
    dy += (y - dy) * .075
    const still = Math.abs(dx - x) + Math.abs(dy - y) < .002
    if (still) { dx = x; dy = y }
    metal.style.setProperty('--reflection', (dx * 13).toFixed(2) + '%')
    beam.style.transform = 'translate3d(' + dx * 12 + 'px,calc(-50% + ' + dy * 15 + 'px),0) rotate(' + dy * 1.65 + 'deg)'
    bloom.style.transform = 'translate3d(' + dx * 54 + 'px,calc(-50% + ' + dy * 39 + 'px),0)'
    frame = still ? 0 : requestAnimationFrame(paint)
  }
  const center = () => {
    x = y = 0
    if (reduced.matches) dx = dy = 0
    if (!frame) frame = requestAnimationFrame(paint)
  }
  hero.addEventListener('pointermove', e => {
    if (!precise.matches || reduced.matches || e.pointerType === 'touch') return
    x = e.clientX / innerWidth * 2 - 1
    y = e.clientY / innerHeight * 2 - 1
    if (!frame) frame = requestAnimationFrame(paint)
  }, { passive: true })
  hero.addEventListener('pointerleave', center)
  reduced.addEventListener('change', center)
}

setupNavigation()
setupLight()
setupDownloads()
setupDemos()
setupContact()

// A plain two-image comparison. The workbench only loads when the visitor opens it.
const comparison = $('.ai-crop input')
if (comparison) {
  const align = () => {
    comparison.parentElement.style.setProperty('--split', comparison.value + '%')
    // The visible 550px span of the cleaner sits inside an 864px wide source.
    comparison.parentElement.style.setProperty('--panel-cut', (432.5 + (comparison.value - 50) * 5.5) / 8.64 + '%')
    comparison.setAttribute('aria-valuetext', '分色图占 ' + comparison.value + '%')
  }
  comparison.addEventListener('input', align)
  comparison.hidden = false
  align()
}

// Loading this separately leaves navigation, downloads and video usable if graphics are disabled.
import('./particles.js?v=8').then(({setupParticles}) => setupParticles()).catch(() => {
  $('.hero').classList.remove('has-particles')
  $('.hero').classList.add('particle-fallback')
})

// Product posters remain usable without the optional motion layer.
import('./artwork.js').catch(() => {})
