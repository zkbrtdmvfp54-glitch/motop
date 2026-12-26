import { $, $$, element, icon, reduced, expandRow } from './ui.js'
import { bundled, compareVersion, directLink, refreshReleases, repository } from './releases.js?v=9'

const systems = {
  win: 'Windows x64',
  arm: 'macOS · Apple 芯片',
  intel: 'macOS · Intel 芯片',
  universal: 'macOS · 通用版'
}
const device = navigator.userAgentData?.platform || navigator.platform || ''
const isMac = /^Mac/i.test(device) && navigator.maxTouchPoints < 2
const dialogs = new Map($$('dialog[data-product]').map(dialog => [dialog.dataset.product, dialog]))
let releases = bundled
let noticeTimer

function newest(id) {
  return releases.filter(item => item.id === id)
    .sort((a,b) => compareVersion(b.version, a.version))[0]
}

function releasePage(release) {
  return 'https://github.com/' + repository + '/releases/tag/' + release.id + '-v' + release.version
}

function notify(message) {
  clearTimeout(noticeTimer)
  const node = $('dialog[open] .notice') || $('#page-notice')
  node.textContent = message
  noticeTimer = setTimeout(() => { node.textContent = '' }, 3400)
}

export function copyButton(value, label, onFailure) {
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

function setupVerification(dialog, release, order) {
  const panel = $('.hashes', dialog)
  const input = $('input', panel)
  const choose = $('.verify-file button', panel)
  const result = $('.verify-result', panel)
  const report = (status, text) => {
    result.dataset.status = status
    result.textContent = text
  }
  $('.digests', panel).replaceChildren(...order.map(os => digestRow(release, os)))
  if (!globalThis.crypto?.subtle || !globalThis.Blob?.prototype.arrayBuffer) {
    $('.verify-file', panel).hidden = true
    report('manual', '此浏览器不支持自动校验，请手动比对下方的 SHA-256。')
    return
  }
  input.accept = order.some(os => os !== 'win') ? '.exe,.dmg' : '.exe'
  choose.addEventListener('click', () => input.click())
  input.addEventListener('change', async () => {
    const file = input.files[0]
    if (!file || choose.disabled) return
    input.value = ''
    // Browsers may add a suffix such as " (1)". Match the content, not the basename.
    const candidates = order.filter(os => release.assets[os].size === file.size)
    if (!candidates.length) {
      report('error', '大小不符，请勿安装。请确认文件已下载完成，并选择本产品对应版本的安装包。')
      return
    }
    choose.disabled = true
    report('busy', '正在本机校验，请稍候…')
    try {
      const bytes = await file.arrayBuffer()
      if (!panel.isConnected) return
      const hash = await crypto.subtle.digest('SHA-256', bytes)
      const sha256 = Array.from(new Uint8Array(hash), n => n.toString(16).padStart(2, '0')).join('')
      const match = candidates.find(os => release.assets[os].sha256 === sha256)
      if (!match) {
        report('error', 'SHA-256 不符，请勿打开文件。请核对版本并从 GitHub 发布页重新下载。')
      } else {
        report('match', release.title + ' ' + release.version + ' · ' + systems[match] +
          ' 与发布文件一致。校验仅核对文件内容，不能替代数字签名或病毒扫描。')
      }
    } catch {
      report('error', '未能读取或校验文件。请重新选择已下载的安装包，或手动比对下方的 SHA-256。')
    } finally {
      choose.disabled = false
    }
  })
}

function openPackageList(release, trigger) {
  const dialog = dialogs.get(release?.id)
  if (!dialog?.showModal || document.querySelector('dialog[open]')) return
  const isCMF = release.id === 'cmf-flow'
  const platforms = isMac ? ['universal','arm','intel','win'] : ['win','universal','arm','intel']
  const order = platforms.filter(os => release.assets[os])
  const tools = $('.download-tools', dialog)
  const latest = newest(release.id)
  const label = release.version === latest.version ? '正式版' : '历史版本'
  $('.download-meta span', dialog).textContent = 'v' + release.version + '  ·  ' + label
  $('.release-page', dialog).href = releasePage(release)
  $('.downloads', dialog).replaceChildren(...order.map(os => clientRow(release, os)))
  tools.replaceChildren($('#download-tools').content.cloneNode(true))
  setupVerification(dialog, release, order)
  const note = isCMF
    ? '此版本不含 AI 功能。Mac 请在「关于本机」中确认芯片型号。安装后在软件内激活。'
    : (release.assets.universal ? 'Mac 通用版支持 Apple 芯片和 Intel 处理器，需要 macOS 13 或更高版本。' : '此历史版本仅提供 Windows x64 安装包。') +
      '请在软件左上角的 Design Canvas 菜单中查看授权状态。'
  const signing = order.length > 1 ? 'Windows 包未签名，Mac 包未经 Apple 公证。' : 'Windows 包未签名。'
  $('.install-tip', dialog).textContent = note + (bundled.includes(release) ? signing : '签名信息请查看本版本的 GitHub 发布页。')
  $('.notice', dialog).textContent = ''
  $('#page-notice').textContent = ''
  document.documentElement.style.setProperty('--scroll-gap', (innerWidth - document.documentElement.clientWidth) + 'px')
  dialog.addEventListener('close', () => {
    tools.replaceChildren()
    document.documentElement.style.removeProperty('--scroll-gap')
    dialog.classList.remove('closing')
    if (location.hash === '#downloads-' + release.id)
      history.replaceState(history.state, '', '#' + release.id)
    if (trigger?.isConnected) trigger.focus({ preventScroll: true })
  }, { once: true })
  dialog.showModal()
  dialog.scrollTop = 0
  $('#video').pause()
}

function wireClose(dialog) {
  // Short screens can hide the whole answer below the dialog's scroll boundary.
  $('.download-tools', dialog).addEventListener('toggle', ({ target }) => {
    if (!target.open) return
    const reveal = () => {
      if (!target.open || !target.isConnected || !dialog.open || target.dataset.closing) return
      const row = target.getBoundingClientRect()
      const end = target.nextElementSibling?.querySelector('summary')?.getBoundingClientRect().bottom ?? row.bottom
      const gap = Math.min(end - dialog.getBoundingClientRect().bottom + 12,
        row.top - $('.dialog-top', dialog).getBoundingClientRect().bottom)
      if (gap > 0) dialog.scrollBy({ top: gap, behavior: reduced.matches ? 'instant' : 'smooth' })
    }
    const animation = target.getAnimations?.()[0]
    if (animation) animation.addEventListener('finish', reveal, { once: true })
    else reveal()
  }, true)
  const hide = () => {
    if (!dialog.open || dialog.classList.contains('closing')) return
    if (reduced.matches) return dialog.close()
    dialog.classList.add('closing')
    setTimeout(() => dialog.close(), 190)
  }
  $('.close-download', dialog).addEventListener('click', hide)
  dialog.addEventListener('cancel', e => {
    e.preventDefault()
    hide()
  })
  dialog.addEventListener('click', e => {
    if (e.target !== dialog) return
    const rect = dialog.getBoundingClientRect()
    if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom) hide()
  })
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
    link.setAttribute('aria-label', '下载 ' + r.title + ' ' + r.version)
  }
  for (const link of $$('[data-published]')) {
    const release = newest(link.dataset.published)
    link.href = releasePage(release)
    link.textContent = release.title + ' ' + release.version
  }
}

export function setupDownloads() {
  for (const dialog of dialogs.values()) wireClose(dialog)
  updateDisplay()
  const fromAddress = () => {
    const id = location.hash.match(/^#downloads-(cmf-flow|design-canvas)$/)?.[1]
    if (!id) return
    const product = document.getElementById(id)
    if (!product) return
    product.scrollIntoView({ block: 'start', behavior: 'instant' })
    openPackageList(newest(id), $('[data-primary]', product))
  }
  addEventListener('hashchange', fromAddress)
  fromAddress()
  document.addEventListener('click', e => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return
    const link = e.target.closest('a')
    if (!link) return
    if (dialogs.has(link.dataset.download)) {
      const { download: id, build } = link.dataset
      const release = build ? releases.find(r => r.id === id && r.version === build) : newest(id)
      e.preventDefault()
      if (release && dialogs.get(id).showModal) openPackageList(release, link)
      else if (release) location.href = releasePage(release)
    } else if (link.hasAttribute('download') && link.host === 'github.com') {
      notify(link.download.endsWith('.exe') && /Edg\//.test(navigator.userAgent)
        ? '请按 Ctrl + J 查看下载。若有提醒，见下方 Edge 说明。'
        : '已请求下载，请查看浏览器的下载列表。')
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
