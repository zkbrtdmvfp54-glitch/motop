import { $, $$, element, icon, setupSwitch, slideIn, reduced, expandRow } from './ui.js'
import { bundled, compareVersion, directLink, refreshReleases } from './releases.js'

const systems = {
  win: 'Windows x64',
  arm: 'macOS · Apple 芯片',
  intel: 'macOS · Intel 芯片'
}
const device = navigator.userAgentData?.platform || navigator.platform || ''
const isWindows = /^Win/i.test(device)
const isMac = /^Mac/i.test(device) && navigator.maxTouchPoints < 2
const dialog = $('#download-dialog')
const hashes = $('#hashes')
const panel = $('.download-inner')
let releases = bundled
let displayed
let noticeTimer
let returnFocus

function newest(id) {
  return releases.filter(item => item.id === id)
    .sort((a,b) => compareVersion(b.version, a.version))[0]
}

function notify(message) {
  clearTimeout(noticeTimer)
  const node = dialog.open ? $('.notice', dialog) : $('#page-notice')
  node.textContent = message
  noticeTimer = setTimeout(() => { node.textContent = '' }, 3400)
}

function copyButton(value, label, onFailure) {
  const button = element('button', 'copy')
  button.type = 'button'
  button.title = label
  button.setAttribute('aria-label', label)
  button.append(icon('copy'))
  button.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(value)
      button.classList.add('success')
      button.replaceChildren(icon('check'))
      notify(label.replace('复制', '') + '已复制')
      setTimeout(() => {
        button.classList.remove('success')
        button.replaceChildren(icon('copy'))
      }, 2100)
    } catch {
      onFailure()
      notify('浏览器未允许复制，请手动复制选中的内容。')
    }
  })
  return button
}

function clientRow(release, platform) {
  const data = release.assets[platform]
  const href = directLink(release, platform)
  const label = systems[platform]
  const row = element('div', 'package')
  const a = element('a')
  a.href = href
  a.download = data.name
  a.setAttribute('aria-label', '下载 ' + release.title + ' ' + label + ' 安装包')
  const span = element('span', '', label)
  span.append(element('small', '', data.name.split('.').pop().toUpperCase() + '  ·  ' + (data.size / 1e6).toFixed(1) + ' MB'))
  a.append(icon(platform === 'win' ? 'windows' : 'apple'), span, icon('download'))
  row.append(a, copyButton(href, '复制' + label + '下载链接', () => {
    let input = row.nextElementSibling
    if (!input?.matches('input')) {
      input = element('input', 'manual-copy')
      input.setAttribute('aria-label', label + ' 下载链接')
      input.readOnly = true
      input.value = href
      row.after(input)
    }
    input.focus()
    input.select()
  }))
  return row
}

function digestRow(release, platform) {
  const { name, sha256 } = release.assets[platform]
  const row = element('div', 'digest')
  const file = element('span', '', name)
  const hash = element('code', '', sha256)
  file.append(hash)
  row.append(file, copyButton(sha256, '复制' + systems[platform] + ' 校验值', () => {
    const range = document.createRange()
    range.selectNodeContents(hash)
    const selection = getSelection()
    selection.removeAllRanges()
    selection.addRange(range)
  }))
  return row
}

function renderDownload(release) {
  const startHeight = panel.offsetHeight
  panel.getAnimations?.().forEach(animation => animation.cancel())
  panel.style.overflow = ''
  const isCMF = release.id === 'cmf-flow'
  const order = (isMac ? ['arm','intel','win'] : ['win','arm','intel']).filter(os => release.assets[os])
  if (displayed && dialog.open && displayed.id !== release.id) {
    slideIn($('#downloads'), isCMF ? -1 : 1)
  }
  displayed = release
  $('.notice', dialog).textContent = ''
  $('#download-meta').textContent = release.title + '  v' + release.version + '  ·  选择安装包'
  $('#downloads').replaceChildren(...order.map(os => clientRow(release, os)))
  $('#digests').replaceChildren(...order.map(os => digestRow(release, os)))
  hashes.getAnimations?.().forEach(anim => anim.cancel())
  hashes.style.overflow = ''
  delete hashes.dataset.closing
  hashes.open = false
  $('#install-tip').textContent = isCMF
    ? '安装后在软件内激活。一个码最多激活两台电脑，Windows 与 Mac 共用名额。Windows 包未签名，Mac 包未经 Apple 公证。'
    : '目前提供 Windows x64 版。打开软件左上角的 Design Canvas 菜单，查看试用与授权状态。Windows 包未签名。'
  dialog.scrollTop = 0
  if (dialog.open && !reduced.matches && panel.animate) {
    const endHeight = panel.offsetHeight
    panel.style.overflow = 'hidden'
    const motion = panel.animate([{ height: startHeight + 'px' }, { height: endHeight + 'px' }], {
      duration: 390, easing: 'cubic-bezier(.19,.84,.28,1)'
    })
    motion.onfinish = () => { panel.style.overflow = '' }
  }
}

function hideDialog() {
  if (!dialog.open || dialog.classList.contains('closing')) return
  const finish = () => {
    dialog.classList.remove('closing')
    dialog.close()
    document.documentElement.style.removeProperty('--scroll-gap')
    if (returnFocus?.isConnected) returnFocus.focus({ preventScroll: true })
  }
  if (reduced.matches) return finish()
  dialog.classList.add('closing')
  setTimeout(finish, 190)
}

function showProduct(release, select, trigger) {
  if (!release || !dialog.showModal) return
  returnFocus = trigger
  select(release.id)
  renderDownload(release)
  $('#page-notice').textContent = ''
  if (!dialog.open) {
    document.documentElement.style.setProperty('--scroll-gap', (innerWidth - document.documentElement.clientWidth) + 'px')
    dialog.showModal()
    $('#video').pause()
  }
}

function historyRow(release) {
  const row = element('details','row')
  row.dataset.release = release.id
  const head = element('summary')
  const title = element('span','',release.title + ' ')
  title.append(element('span','tag','v' + release.version))
  const date = element('time','',release.date.replaceAll('-','.'))
  date.dateTime = release.date
  head.append(title, date, icon('plus'))
  const content = element('div','answer')
  const list = element('ul')
  for (const note of release.notes) list.append(element('li','',note))
  const link = element('a', 'text-link', '下载此版本 ')
  link.href = '#' + release.id
  link.dataset.download = release.id
  link.dataset.build = release.version
  link.append(icon('download'))
  content.append(list, link)
  row.append(head, content)
  return row
}

function updateDisplay() {
  const latest = releases[0]
  $('#latest').textContent = latest.title + ' ' + latest.version + ' 已发布'
  for (const version of $$('[data-version]')) {
    const r = newest(version.dataset.version)
    version.textContent = 'v' + r.version
    version.setAttribute('aria-label', r.title + ' ' + r.version + ' 版本说明')
  }
  for (const link of $$('[data-primary]')) {
    const r = newest(link.dataset.primary)
    const isMacBuild = isMac && r.assets.arm
    if (isWindows || !dialog.showModal) {
      link.href = directLink(r, 'win')
      link.download = r.assets.win.name
      link.setAttribute('aria-label', '下载 ' + r.title + ' Windows x64 版')
    } else {
      link.removeAttribute('download')
      link.dataset.download = r.id
      $('span', link).textContent = isMacBuild ? '选择 Mac 版本' : '选择安装包'
      link.setAttribute('aria-label', r.title + ' ' + $('span', link).textContent)
    }
  }
}

export function setupDownloads() {
  const pick = setupSwitch($('#download-switch'), id => {
    if (id !== displayed?.id) renderDownload(newest(id))
  })
  updateDisplay()
  $('#close-dialog').addEventListener('click', hideDialog)
  dialog.addEventListener('cancel', e => {
    e.preventDefault()
    hideDialog()
  })
  dialog.addEventListener('click', e => {
    if (e.target !== dialog) return
    const rect = dialog.getBoundingClientRect()
    if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom) hideDialog()
  })

  document.addEventListener('click', e => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return
    const link = e.target.closest('a')
    if (!link) return
    if (link.dataset.download && dialog.showModal) {
      e.preventDefault()
      const id = link.dataset.download === 'all' ? displayed?.id || 'cmf-flow' : link.dataset.download
      const build = link.dataset.build
      showProduct(build ? releases.find(r => r.id === id && r.version === build) : newest(id), pick, link)
    } else if (link.hasAttribute('download') && link.host === 'github.com') {
      notify('已请求下载，请查看浏览器的下载列表。')
    } else if (link.dataset.version || link.classList.contains('headline')) {
      const id = link.dataset.version || releases[0].id
      for (const row of $$('#history details')) {
        const desired = row === $('#history [data-release="' + id + '"]')
        if (row.open !== desired) expandRow(row, desired)
      }
    }
  })

  refreshReleases().then(result => {
    if (result.length <= bundled.length) return
    releases = result
    const history = $('#history')
    const rows = releases.map(historyRow)
    rows[0].open = true
    history.replaceChildren(...rows)
    updateDisplay()
  })
}
