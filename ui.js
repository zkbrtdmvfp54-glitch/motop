export const $ = (selector, root = document) => root.querySelector(selector)
export const $$ = (selector, root = document) => [...root.querySelectorAll(selector)]
export const reduced = matchMedia('(prefers-reduced-motion: reduce)')

export function element(tag, className = '', value = '') {
  const node = document.createElement(tag)
  if (className) node.className = className
  if (value) node.textContent = value
  return node
}

export function icon(id) {
  const ns = 'http://www.w3.org/2000/svg'
  const svg = document.createElementNS(ns, 'svg')
  const use = document.createElementNS(ns, 'use')
  svg.setAttribute('class', 'icon')
  svg.setAttribute('aria-hidden', 'true')
  use.setAttribute('href', 'assets/icons.svg#' + id)
  svg.append(use)
  return svg
}

export function setupSwitch(root, onSelect) {
  const options = $$('button', root)
  function select(id, notify = false) {
    const index = options.findIndex(el => el.dataset.app === id)
    if (index === -1) return
    root.style.setProperty('--side', index)
    options.forEach((el, i) => el.setAttribute('aria-pressed', String(i === index)))
    if (notify) onSelect(id)
  }
  options.forEach((option, i) => {
    option.addEventListener('click', () => select(option.dataset.app, true))
    option.addEventListener('keydown', e => {
      if (!['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(e.key)) return
      e.preventDefault()
      const next = e.key === 'Home' ? options[0] : e.key === 'End' ? options.at(-1)
        : options[(options.length + i + (e.key === 'ArrowRight' ? 1 : -1)) % options.length]
      next.focus()
      select(next.dataset.app, true)
    })
  })
  return select
}

export function slideIn(target, side = 1) {
  if (reduced.matches || !target.animate) return
  target.animate([
    { opacity: .35, transform: 'translateX(' + (12 * side) + 'px)' },
    { opacity: 1, transform: 'none' }
  ], { duration: 390, easing: 'cubic-bezier(.18,.75,.25,1)' })
}

// Keep the native summary keyboard behavior and let a second click reverse an in-flight transition.
export function expandRow(row, open) {
  const start = row.offsetHeight
  row.getAnimations?.().forEach(a => a.cancel())
  row.style.height = ''
  row.style.overflow = ''
  delete row.dataset.closing
  row.open = open
  const end = row.offsetHeight
  if (reduced.matches || !row.animate || start === end) return
  row.open = true
  if (!open) row.dataset.closing = 'true'
  row.style.overflow = 'hidden'
  const animation = row.animate([{ height: start + 'px' }, { height: end + 'px' }], {
    duration: open ? 380 : 260, easing: 'cubic-bezier(.22,.77,.27,1)'
  })
  animation.onfinish = () => {
    row.open = open
    row.style.overflow = ''
    delete row.dataset.closing
  }
}
