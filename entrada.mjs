// US Mac dead keys. Keep the prefix silent, including on the first key of a run.
const marks = {KeyN:'\u0303', KeyE:'\u0301', KeyI:'\u0302', KeyU:'\u0308', Backquote:'\u0300'}

export function typingInput(field, focus, type) {
  let mark = '', composing = false, nativeDead = false, lastCommit = ''

  function reset() {
    mark = lastCommit = field.value = ''
    composing = nativeDead = false
  }

  function commit(value) {
    const letter = value.normalize('NFC')
    const combined = (letter + mark).normalize('NFC')
    mark = ''
    nativeDead = false
    if (letter.length === 1) type(combined.length === 1 ? combined : letter)
  }

  function keydown(event) {
    const {key, code} = event
    lastCommit = ''
    if (event.metaKey || event.ctrlKey || composing || event.isComposing) return false
    const tilde = code === 'KeyN' || (!code && /^[nN˜~]$/.test(key))
    if (event.altKey && (tilde || key === 'Dead' && marks[code])) {
      event.preventDefault()
      if (!event.repeat) {
        focus()
        mark = tilde ? marks.KeyN : marks[code]
      }
      return true
    }
    // Other keyboard layouts can compose through the browser's text field.
    if (key === 'Dead') {
      focus()
      nativeDead = true
      return true
    }
    if (key === 'Backspace' || key === 'Escape') {
      const cancel = !!mark
      reset()
      if (cancel) event.preventDefault()
      return cancel
    }
    if (nativeDead || key.normalize('NFC').length !== 1 || event.keyCode === 229) return false
    if (event.altKey && !/^[çÇ]$/.test(key)) return false
    event.preventDefault()
    if (!event.repeat) {
      focus()
      commit(key)
    }
    return true
  }

  field.addEventListener('compositionstart', () => {
    composing = true
    lastCommit = ''
  })
  field.addEventListener('compositionend', event => {
    if (!composing) return
    const value = event.data ?? field.value
    reset()
    if (!value) return
    // Some engines send a second input for the same IME transaction.
    lastCommit = value.normalize('NFC')
    setTimeout(() => { lastCommit = '' }, 0)
    commit(value)
  })
  field.addEventListener('input', event => {
    if (composing || event.isComposing) return
    const value = (event.data ?? field.value).normalize('NFC')
    field.value = ''
    if (value !== lastCommit && !/^(delete|insertFromPaste|insertFromDrop)/.test(event.inputType)) commit(value)
    lastCommit = ''
  })
  field.addEventListener('blur', reset)
  field.addEventListener('paste', event => event.preventDefault())
  field.addEventListener('drop', event => event.preventDefault())
  return {reset, keydown}
}
