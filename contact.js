import { $, $$, setupSwitch, slideIn, element, reduced } from './ui.js'
import { copyButton } from './downloads.js?v=11'

export function setupContact() {
  const dialog = $('#contact-dialog')
  const view = $('.contact-view', dialog)
  const profiles = $$('.profile', $('#contact'))
  const tabs = setupSwitch($('#contact-switch'), show)
  let opener

  function enableCopy(account, platform) {
    const handle = $('span', account)
    account.append(copyButton(handle.textContent, '复制' + platform + '号', () => {
      const range = document.createRange()
      range.selectNodeContents(handle)
      const selection = window.getSelection()
      selection.removeAllRanges()
      selection.addRange(range)
    }))
  }

  function show(id) {
    if (id === view.dataset.platform) return
    const source = profiles.find(card => card.dataset.platform === id)
    if (!source) return
    const platform = $('h3', source).textContent
    const code = $('.code-tile', source).cloneNode(true)
    $('img', code).loading = 'eager'
    const account = element('div', 'account')
    account.append($('.account span', source).cloneNode(true))
    enableCopy(account, platform)
    const save = $('.profile-save', source).cloneNode(true)
    save.className = 'pill solid'
    view.dataset.platform = id
    view.replaceChildren(code, element('p', '', '用' + platform + '扫一扫，或搜索下面的账号'), account, save)
    $('.notice', dialog).textContent = ''
    if (dialog.open) slideIn(view, id === profiles[0].dataset.platform ? -1 : 1)
  }

  for (const card of profiles) {
    enableCopy($('.account', card), $('h3', card).textContent)
    const link = $('.contact-zoom', card)
    link.addEventListener('click', e => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || !dialog.showModal) return
      e.preventDefault()
      opener = link
      const id = card.dataset.platform
      tabs(id)
      show(id)
      $('#page-notice').textContent = ''
      $('.notice', dialog).textContent = ''
      document.documentElement.style.setProperty('--scroll-gap', (innerWidth - document.documentElement.clientWidth) + 'px')
      dialog.showModal()
      dialog.scrollTop = 0
      $('#video').pause()
    })
  }

  function finish() {
    dialog.classList.remove('closing')
    dialog.close()
    document.documentElement.style.removeProperty('--scroll-gap')
    opener?.focus({preventScroll:true})
  }
  function close() {
    if (!dialog.open || dialog.classList.contains('closing')) return
    if (reduced.matches) return finish()
    dialog.classList.add('closing')
    setTimeout(finish, 190)
  }
  $('.dialog-top button', dialog).addEventListener('click', close)
  dialog.addEventListener('cancel', e => { e.preventDefault(); close() })
  dialog.addEventListener('click', e => {
    if (e.target !== dialog) return
    const rect = dialog.getBoundingClientRect()
    if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom) close()
  })
}
