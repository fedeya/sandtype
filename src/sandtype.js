import './scene/index.js'
import flood from '../assets/audio/spill.wav'
import drops from '../assets/audio/drops.wav'
import abyss from '../assets/audio/abyss.wav'
import thunder from '../assets/audio/thunder.wav'
import { BloodPulse, Spill, placeBald, Storm } from './blood-mode.mjs'
import { languages, messages } from './languages.mjs'
import vocabulary from '../assets/words.json'
import codeWords from '../assets/blood-words.json'
import { typingInput } from './input.mjs'

(() => {
  'use strict'
  const $ = selector => document.querySelector(selector)
  const root = $('#sandtype')
  const panel = $('#panel')
  const typing = $('#typing')
  const field = $('#field')
  const words = $('#words')
  const caret = $('#caret')
  const languageList = $('#language-list')
  const meter = new Seismograph($('#wave'))
  const desert = new SandWorld($('#desert'))
  const touch = matchMedia('(pointer:coarse)')
  const icon = id => '<svg aria-hidden="true"><use href="#' + id + '"/></svg>'
  const get = (key, fallback) => {
    try { return JSON.parse(localStorage.getItem('sandtype.' + key)) ?? fallback }
    catch { return fallback }
  }
  const save = (key, value) => {
    try { localStorage.setItem('sandtype.' + key, JSON.stringify(value)) }
    catch { /* The game also works without persistent storage. */ }
  }
  const audio = new DesertAudio(get('sound', true))
  const rotation = new SandWorld.DeathRotation(get('lastDeath', null))
  let mode = 'stealth'
  let duration = 30
  const savedLanguage = get('language', 'en')
  let language = languages.includes(savedLanguage) ? savedLanguage : 'en'
  let text = messages[language]
  let state = 'ready'
  let run, started, letters, sentence, scroll, lastFeedback, activeDialog
  const played = new Set()
  audio.bloodBanks = {flood, drops, abyss, thunder}
  const storm = new Storm()
  const pulse = new BloodPulse()
  let blood = new URLSearchParams(location.search).has('blood')
  let regularWorld = get('landscape', 'dawn')
  if (!SandWorld.landscapes.some(world => world.id === regularWorld)) regularWorld = 'dawn'
  let spill = null
  function wordBank() {
    if (!blood) return language
    // Existing Blood records were all earned on the English list.
    return language === 'en' ? 'blood' : 'blood-' + language
  }
  let lastFrame = 0
  let attackStart, reducedAttack, death
  let example = null
  let immersive = false, exitHintTimer
  const records = get('records', {})
  const recordKey = (game = mode, length = duration) => [game, length, wordBank()].join('-')
  const isStealth = () => mode === 'stealth'
  const modeName = () => (blood ? 'Blood · ' : '') + text[mode]
  const title = (node, text) => {
    node.title = text
    node.setAttribute('aria-label', text)
  }
  function setText(selector, text) {
    const element = $(selector)
    if (element.textContent !== String(text)) element.textContent = text
  }

  function prepareText() {
    const bank = wordBank()
    const pool = (blood ? codeWords : vocabulary)[language]
    // One complete shuffle already covers the longest round.
    const list = SandRun.words(pool, !played.has(bank)).slice(0, pool.length)
    if (blood) placeBald(list)
    played.add(bank)
    sentence = list.join(' ') + ' '
    words.replaceChildren()
    for (const word of list) {
      const span = document.createElement('span')
      span.className = 'word'
      for (const char of word + ' ') {
        const cell = document.createElement('i')
        if (char === ' ') cell.className = 'space'
        else cell.textContent = char
        span.append(cell)
      }
      words.append(span)
    }
    letters = words.querySelectorAll('i')
    letters[0].parentElement.classList.add('current')
    $('#prompt').textContent = list.slice(0, 10).join(' ')
    scroll = 0
    positionCaret(true)
  }

  function positionCaret(snap = false) {
    const cell = letters?.[run.typed]
    if (!cell) return
    const word = cell.parentElement
    const line = parseFloat(getComputedStyle(field).lineHeight)
    const row = Math.round(word.offsetTop / line)
    scroll = Math.max(0, row - 1) * line
    words.style.transform = 'translateY(' + -scroll + 'px)'
    caret.style.transition = snap || cell.offsetLeft === 0 && word.offsetLeft === 0 ? 'none' : ''
    caret.style.transform = 'translate(' + (4 + word.offsetLeft + cell.offsetLeft) + 'px,' + (word.offsetTop - scroll) + 'px)'
  }

  function setState(next) {
    state = next
    desert.playing = state === 'running'
    root.dataset.state = state
    $('#start').hidden = state !== 'ready'
    $('#feedback').hidden = state !== 'running'
    $('#pause-game').disabled = state !== 'running' && state !== 'paused'
    if (state !== 'running' && state !== 'ready') {
      typing.blur()
      root.classList.remove('typing-focus')
    }
  }

  function localize() {
    text = messages[language]
    document.documentElement.lang = language
    document.title = blood ? 'Sandtype · ' + text.blood : text.pageTitle
    $('meta[name="description"]').content = text.description
    for (const node of document.querySelectorAll('[data-text]')) node.textContent = text[node.dataset.text]
    for (const node of document.querySelectorAll('[data-label]')) {
      const label = text[node.dataset.label]
      if (node.hasAttribute('title')) title(node, label)
      else node.setAttribute('aria-label', label)
    }
    for (const node of document.querySelectorAll('[data-title]')) node.title = text[node.dataset.title]
    setText('#language span', text.name)
    $('#language').setAttribute('aria-label', text.language + ' · ' + text.name)
    setText('#start span', touch.matches ? text.touch : text.start)
    setText('#announce', '')
    setText('#feedback', '')
    setText('#exit-hint', '')
    updateSound()
    fullscreenLabel()
    title($('#blood'), blood ? text.leaveBlood : text.enterBlood)
    $('#blood').setAttribute('aria-pressed', String(blood))
    selectLandscape(blood ? 'blood' : regularWorld)
  }

  function reset() {
    input.reset()
    closeLanguage()
    if (panel.open) panel.close()
    if (touch.matches) typing.blur()
    if (!spill) audio.stop()
    audio.blood = blood
    storm.reset(performance.now(), !!spill)
    pulse.reset()
    if (run) run.reset(mode, duration)
    else run = new SandRun(mode, duration)
    desert.reset()
    root.style.removeProperty('--blackout')
    root.style.removeProperty('--hud-opacity')
    lastFeedback = -Infinity
    root.dataset.mode = mode
    setState('ready')
    setText('#tip', isStealth()
      ? text.stealthTip
      : text.callTip)
    setText('#goal', '/' + run.goal + (isStealth() ? ' m' : ''))
    $('#score').closest('.progress').querySelector('use').setAttribute('href', isStealth() ? '#flag' : '#radio')
    $('.progress').title = isStealth() ? text.distance : text.onBeat
    for (const button of document.querySelectorAll('.setup button[aria-pressed]')) {
      const data = button.dataset
      button.setAttribute('aria-pressed', data.mode === mode || Number(data.time) === duration || data.lang === language)
    }
    typing.lang = $('#prompt').lang = language
    prepareText()
    updateStats()
    draw(performance.now())
  }

  function feedback(text, style = '') {
    lastFeedback = run.time
    setText('#feedback', text)
    $('#feedback').className = style
  }

  function updateStats() {
    setText('#seconds', run.remaining + 's')
    setText('#score', run.score)
    const danger = run.danger
    const high = run.reaction === 'hunt'
    root.classList.toggle('danger', high)
    const signal = isStealth() ? text[run.reaction] : '150 bpm'
    if (signal !== $('#signal-text').textContent) setText('#announce', signal)
    setText('#signal-text', signal)
    if (state === 'running' && run.time - lastFeedback > (isStealth() ? 570 : 500)) {
      const line = $('#feedback')
      line.className = high ? 'warn' : ''
      if (high) setText('#feedback', text.stopNow)
      else if (run.reaction === 'probe' && danger >= 32) setText('#feedback', text.vary)
      else setText('#feedback', '')
    }
  }

  function focusKeyboard() {
    audio.unlock()
    typing.focus({ preventScroll: true })
  }

  function type(char) {
    if (spill || panel.open || !languageList.hidden || (state !== 'ready' && state !== 'running')) return
    const now = performance.now()
    audio.unlock()
    if (state === 'ready') {
      started = now
      setState('running')
    }
    const index = run.typed
    const expected = sentence[index]
    const verdict = run.press(now - started, char, expected)
    if (!verdict) return finish()
    const {correct} = verdict
    const step = desert.strike(char, run.time, correct, verdict.hit, isStealth())
    audio.key(correct, verdict.hit, run, char, step)
    const cell = letters[index]
    if (correct) {
      cell.classList.remove('miss', 'next')
      cell.classList.add(!isStealth() && verdict.hit ? 'hit' : 'typed')
      const next = letters[run.typed]
      if (!next) return finish()
      next.classList.add('next')
      if (expected === ' ') {
        cell.parentElement.classList.remove('current')
        next.parentElement.classList.add('current')
        $('#prompt').textContent = sentence.slice(run.typed, run.typed + 64)
      }
      positionCaret()
      if (!isStealth()) {
        feedback(text[verdict.timing], verdict.hit ? 'good' : '')
      } else lastFeedback = -Infinity
    } else {
      cell.classList.add('miss')
      feedback(expected === ' ' ? text.space : text.retry.replace('{key}', expected), 'warn')
    }
    updateStats()
    if (run.outcome) finish()
  }

  function draw(now) {
    const idle = state === 'ready'
    const time = idle ? now : run.time
    if (isStealth()) meter.trace(run, time)
    else meter.rhythm(run, time, !idle)
    const threat = run.threat
    if (blood) storm.tick(now, threat, desert, audio)
    if (blood && !idle) {
      const beat = pulse.tick(run.time, threat, !isStealth(), audio)
      desert.params.heartbeat.value = desert.reduced.matches ? 0 : beat
    }
    desert.reaction = run.reaction
    desert.draw(now, run.time, threat)
    if (state === 'running') {
      audio.ambience(run.time, threat, run.reaction, desert.passage.bearing, desert.landscape.id, desert.passage.position)
      if (immersive && !isStealth()) {
        caret.style.setProperty('--pulse', run.pulse)
      }
    }
  }

  function frame(now) {
    requestAnimationFrame(frame)
    if (spill) return spillFrame(now)
    if (panel.open) {
      if (example) exampleFrame(now)
      return
    }
    if (state === 'attack') {
      if (blood) storm.tick(now, run.threat, desert, null)
      const elapsed = Math.max(0, now - attackStart)
      const cue = death.sequence(elapsed, reducedAttack)
      if (cue.done) return result()
      root.style.setProperty('--hud-opacity', cue.hud)
      attackFrame(now, elapsed, run.time, cue)
      return
    }
    if (state === 'running') {
      run.tick(now - started)
      if (run.outcome) return finish()
      if (!isStealth()) audio.beat(run.time)
      updateStats()
    } else if (now - lastFrame < (blood ? 30 : 45)) return
    draw(now)
    lastFrame = now
  }

  function attackFrame(now, elapsed, clock, cue) {
    if (cue.draw) desert.collapse(now, elapsed, clock, death.id)
    root.style.setProperty('--blackout', cue.blackout)
  }

  function freeze() {
    if (state !== 'running') return
    run.tick(performance.now() - started)
    if (run.outcome) return finish()
    audio.stop()
    setState('paused')
  }

  function resume() {
    stopExample()
    closeLanguage()
    if (panel.open) panel.close()
    if (state === 'paused') {
      started = performance.now() - run.time
      setState('running')
      focusKeyboard()
      positionCaret(true)
    }
  }

  function showPanel(kind, heading, content, buttons) {
    stopExample()
    activeDialog = kind
    closeLanguage()
    $('#panel-content').innerHTML = '<h2 id="panel-title">' + heading + '</h2>' + content +
      '<div class="dialog-buttons">' + buttons + '</div>'
    if (!panel.open) panel.showModal()
    panel.querySelector('.primary').focus({ preventScroll: true })
  }
  const button = (action, content, primary = true) =>
    '<button data-action="' + action + '" class="' + (primary ? 'primary' : '') + '">' + content + '</button>'
  const metric = (value, label) => '<div><b>' + value + '</b>' + label + '</div>'
  const seconds = time => {
    const value = (time / 1000).toFixed(1)
    return (language === 'en' ? value : value.replace('.', ',')) + ' s'
  }

  function pause() {
    freeze()
    if (state !== 'paused') return
    showPanel('pause', text.paused,
      '<p>' + modeName() + ' · ' + text.remaining.replace('{n}', run.remaining) + '</p>',
      button('reset', text.restart, false) + button('resume', icon('play') + text.resume))
  }

  function lastSteps() {
    const marks = run.chart()
    const start = marks[0]
    const caption = isStealth() ? text.steps : text.beats
    let plot = '<path d="M2 21H358" stroke="currentColor" opacity=".2"/>'
    for (let i = 1; i < marks.length; i += 3) {
      const x = marks[i], height = marks[i+1], warn = marks[i+2]
      if (!height) {
        plot += '<path d="M' + x + ' 3v36" stroke="currentColor" opacity=".35" stroke-dasharray="2 3"/>'
        continue
      }
      plot += '<path d="M' + x + ' ' + (21 - height) + 'v' + 2 * height +
        '" stroke="var(--' + (warn ? 'warning' : 'accent') + ')" stroke-width="3"/>'
    }
    const info = isStealth() ? text.stepsInfo : text.beatsInfo
    return '<figure class="track"><figcaption>' + caption + '<span>' + seconds(start) + ' – ' +
      seconds(run.time) + '</span></figcaption><svg viewBox="0 0 360 42" preserveAspectRatio="none" role="img" aria-label="' +
      info + '">' + plot + '</svg><small>' + info + '</small></figure>'
  }

  function finish() {
    if (state === 'finished' || state === 'attack') return
    if (run.outcome !== 'win') {
      closeLanguage()
      death = rotation.next()
      save('lastDeath', death.id)
      attackStart = performance.now()
      reducedAttack = desert.reduced.matches
      setState('attack')
      updateStats()
      setText('#announce', text[death.id + 'Info'])
      if (reducedAttack) audio.finish(false)
      else audio.attack(death)
      return
    }
    audio.finish(true)
    result()
  }

  function result() {
    const won = run.outcome === 'win'
    setState('finished')
    updateStats()
    if (won) draw(performance.now())
    else root.style.setProperty('--blackout', '1')
    const key = recordKey()
    const best = records[key]
    const record = won && (!best || run.time < best.time)
    if (record) {
      records[key] = { time:run.time, accuracy:run.accuracy }
      save('records', records)
    }
    const label = blood && !won ? text.bloodLost : won ? isStealth() ? text.crossed : text.answered
      : run.outcome === 'caught' ? text.caught : text.timeout
    const reason = won ? record ? text.best : text.won
      : run.outcome === 'caught' ? text.caughtTip
      : isStealth() ? text.slowTip : text.beatTip
    const content = (won ? '' : '<div class="death-name">' + text[death.id] + (blood ? ' · // ' + text.dax : '') + '</div>') +
      '<p>' + reason + '</p>' + lastSteps() + '<div class="metrics">' +
      metric(run.score + '/' + run.goal, isStealth() ? text.meters : text.pulses) +
      metric(run.wpm, text.wpm) + metric(run.accuracy + '%', text.accuracy) +
      '</div><p>' + modeName() + ' · ' + seconds(run.time) + ' ' + text.of + ' ' + duration + ' s</p>'
    showPanel('finish', label, content, button('reset', icon('again') + text.again))
  }

  // A separate trail lets the player hear a possible cadence without
  // advancing the active run or leaving footprints on its terrain.
  const stamps = [170,307,1032,1423,1545,1870,2590,2690,2860,3362,4273,4515,4705]
  function stopExample() {
    if (!example) return
    audio.stop()
    example.control.querySelector('span').innerHTML = icon('play') + text.example
    example.letters.forEach(letter => letter.classList.remove('played'))
    example = null
  }

  function playExample(control) {
    if (example) return stopExample()
    audio.unlock()
    example = {control, start:performance.now(), index:0, letters:control.querySelectorAll('i')}
    control.querySelector('span').innerHTML = icon('pause') + text.stop
  }

  function exampleFrame(now) {
    const elapsed = now - example.start
    if (elapsed > stamps[text.phrase.length-1] + 800) return stopExample()
    while (example.index < text.phrase.length && elapsed >= stamps[example.index]) {
      const i = example.index++
      const char = text.phrase[i]
      example.step = SandWorld.footfall(example.step, char, stamps[i], true, true, true)
      example.letters[i].classList.add('played')
      audio.key(true, true, {mode:'stealth'}, char, example.step)
    }
  }

  function guide() {
    freeze()
    if (state === 'finished' || state === 'attack') return
    const phrase = [...text.phrase].map(c => '<i>' + (c === ' ' ? '␣' : c) + '</i>').join('')
    showPanel('guide', text.help,
      '<p>' + text.intro + '</p>' + (blood ? '<p>' + text.bloodHelp + '</p>' : '') +
      '<h3>' + icon('steps') + text.stealth + '</h3><p>' + text.howStealth + '</p>' +
      '<button data-action="walk" class="walk-example"><span>' + icon('play') + text.example + '</span>' +
        '<code aria-label="' + text.phrase + '">' + phrase + '</code></button>' +
      '<h3>' + icon('radio') + text.call + '</h3><p>' + text.howCall + '</p>' +
      '<p>' + text.howView + '</p><p>' + text.howExit + '</p>',
      button('resume', state === 'paused' ? text.resume : text.ok))
  }

  function showRecords() {
    freeze()
    if (state === 'finished' || state === 'attack') return
    let content = '<p>' + (blood ? text.bloodTimes : text.bestTimes) + '</p>'
    let any = false
    for (const game of ['stealth', 'call']) {
      for (const length of [15, 30, 60]) {
        const best = records[recordKey(game, length)]
        if (!best) continue
        any = true
        content += '<div class="record">' + text[game] + ' · ' + length +
          ' s<span>' + Number(best.accuracy) + '% ' + text.acc + '</span><b>' + seconds(Number(best.time)) + '</b></div>'
      }
    }
    if (!any) content += '<p>' + text.noRecord + '</p>'
    showPanel('records', text.records, content, button('resume', state === 'paused' ? text.resume : text.back))
  }

  function selectLandscape(id) {
    const selected = desert.setLandscape(id)
    root.dataset.landscape = selected.id
    meter.accent = blood ? '255,99,111' : selected.id === 'night' ? '152,205,255' : '255,171,91'
    setText('#landscape span', text[selected.id])
    title($('#landscape'), text.changeView + ' · ' + text[selected.id])
  }

  function showLandscapes() {
    freeze()
    if (state !== 'ready' && state !== 'paused') return
    const options = SandWorld.landscapes.map(world =>
      '<button class="land-choice" data-world="' + world.id + '" aria-pressed="' +
      (world === desert.landscape) + '"><span class="horizon" style="--zenith:' + world.sky +
      ';--sunlight:' + world.glow + ';--ridge:' + world.sand + '"></span>' +
      text[world.id] + icon('check') + '</button>').join('')
    showPanel('landscapes', text.landscape, '<div class="landscapes">' + options + '</div>',
      button('resume', state === 'paused' ? text.resume : text.backGame))
    panel.querySelector('[data-world][aria-pressed=true]').focus({preventScroll:true})
  }

  function setImmersive(enabled) {
    immersive = enabled
    desert.immersive = enabled
    closeLanguage()
    root.classList.toggle('immersive', enabled)
    $('#immerse').setAttribute('aria-pressed', String(enabled))
    clearTimeout(exitHintTimer)
    setText('#exit-hint', enabled ? text.exitHint : '')
    if (enabled) {
      if (!touch.matches) typing.focus({ preventScroll:true })
      exitHintTimer = setTimeout(() => setText('#exit-hint', ''), 2300)
    }
  }

  function closeLanguage() {
    languageList.hidden = true
    $('#language').setAttribute('aria-expanded', 'false')
  }

  function dismiss() {
    if (activeDialog === 'finish') reset()
    else resume()
  }

  function updateSound() {
    const node = $('#toggle-sound')
    node.innerHTML = icon(audio.enabled ? 'sound' : 'muted')
    title(node, audio.enabled ? text.mute : text.unmute)
  }

  function fullscreenLabel() {
    const full = !!document.fullscreenElement
    $('#fullscreen').innerHTML = icon(full ? 'shrink' : 'expand')
    title($('#fullscreen'), full ? text.leaveFull : text.full)
  }

  $('#toggle-sound').onclick = () => {
    audio.enabled = !audio.enabled
    audio.stop()
    if (audio.enabled) {
      audio.unlock()
      audio.testSound()
    }
    save('sound', audio.enabled)
    updateSound()
  }
  if (!document.fullscreenEnabled) {
    $('#fullscreen').hidden = true
    $('nav .separator').hidden = true
  }
  $('#fullscreen').onclick = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    } catch { title($('#fullscreen'), text.noFull) }
  }
  document.addEventListener('fullscreenchange', fullscreenLabel)
  function changeEdition(enabled) {
    blood = enabled
    const url = new URL(location.href)
    if (blood) url.searchParams.set('blood', '')
    else url.searchParams.delete('blood')
    try {
      history.replaceState(history.state, '', url.href.replace(/([?&]blood)=(?=&|#|$)/, '$1'))
    } catch { /* Some file viewers disallow changing the URL. */ }
    localize()
    reset()
    setText('#announce', blood ? text.blood : text.pageTitle)
  }

  const introPulse = new BloodPulse()
  function spillFrame(now, skip = false) {
    if (spill.frame(now, skip || desert.reduced.matches)) {
      if (skip || desert.reduced.matches) audio.stop()
      spill = null
      root.inert = false
      if (document.activeElement === document.body && !touch.matches) $('#blood').focus({preventScroll:true})
      return
    }
    if (spill.entering) {
      if (blood && now - spill.start > 2480) draw(now)
      introPulse.tick(now - spill.start, .39, false, audio)
    } else if (!blood) draw(now)
  }
  $('#blood').onclick = () => {
    if (spill || state !== 'ready' || panel.open) return
    closeLanguage()
    const entering = !blood
    if (desert.reduced.matches) return changeEdition(entering)
    audio.stop()
    audio.unlock()
    if (entering) {
      audio.spill()
      introPulse.reset()
    } else audio.gust()
    spill = new Spill($('#spill'), $('#blood'), entering, () => changeEdition(entering))
    root.inert = true
    spillFrame(spill.start)
  }
  $('#spill').onclick = () => { if (spill) spillFrame(performance.now(), true) }
  $('#guide').onclick = guide
  $('#landscape').onclick = showLandscapes
  $('#immerse').onclick = () => setImmersive(!immersive)
  $('#records').onclick = showRecords
  // Keep the compact keyboard layout in place until the tap has finished.
  $('footer').addEventListener('mousedown', event => {
    if (document.activeElement === typing && event.target.closest('button')) event.preventDefault()
  })
  $('#restart').onclick = reset
  $('#pause-game').onclick = pause
  $('#start').onclick = focusKeyboard
  $('#dismiss').onclick = dismiss
  panel.addEventListener('cancel', e => { e.preventDefault(); dismiss() })
  panel.addEventListener('click', event => {
    if (event.target === panel) {
      const r = panel.getBoundingClientRect()
      if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) dismiss()
    }
    const action = event.target.closest('button')?.dataset.action
    const world = event.target.closest('[data-world]')?.dataset.world
    if (world) {
      regularWorld = world
      selectLandscape(world)
      save('landscape', world)
      resume()
      draw(performance.now())
      return
    }
    if (action === 'reset') reset()
    if (action === 'resume') resume()
    if (action === 'walk') playExample(event.target.closest('button'))
  })
  $('#language').onclick = () => {
    if (!languageList.hidden) return closeLanguage()
    languageList.hidden = false
    $('#language').setAttribute('aria-expanded', 'true')
    languageList.querySelector('[aria-pressed=true]').focus({ preventScroll:true })
  }
  document.addEventListener('pointerdown', event => {
    if (!event.target.closest('.languages')) closeLanguage()
  })
  $('.languages').addEventListener('focusout', e => {
    if (!e.currentTarget.contains(e.relatedTarget)) closeLanguage()
  })
  document.querySelectorAll('.setup button[aria-pressed]').forEach(btn => {
    btn.onclick = () => {
      const data = btn.dataset
      const changed = btn.getAttribute('aria-pressed') === 'false'
      mode = data.mode || mode
      duration = Number(data.time) || duration
      if (data.lang && changed) {
        language = data.lang
        save('language', language)
        localize()
      }
      closeLanguage()
      if (changed) reset()
      btn.blur()
    }
  })
  const input = typingInput(typing, () => {
    if (document.activeElement !== typing) focusKeyboard()
  }, type)
  window.addEventListener('keydown', event => {
    const key = event.key
    if (spill) {
      if (event.ctrlKey || event.metaKey) return
      event.preventDefault()
      if (key === 'Escape' || key === 'Enter' || key === ' ') spillFrame(performance.now(), true)
      return
    }
    const activateButton = key === ' ' && state === 'ready' && event.target.closest?.('button')
    if (!panel.open && languageList.hidden && !activateButton &&
        (state === 'ready' || state === 'running') && input.keydown(event)) return
    if (event.ctrlKey || event.metaKey || event.altKey || event.isComposing) return
    if (state === 'attack') {
      event.preventDefault()
      if (key === 'Escape' || key === 'Enter') skipAttack()
      return
    }
    if (!panel.open && key === 'F2') {
      event.preventDefault()
      if (!event.repeat) setImmersive(!immersive)
      return
    }
    if (key === 'Tab' && !event.shiftKey && languageList.hidden &&
        (event.target === document.body || event.target === typing || event.target === panel.querySelector('.primary'))) {
      if (!panel.open || activeDialog === 'finish') {
        event.preventDefault()
        if (immersive && !panel.open) setImmersive(false)
        if (panel.open) panel.querySelector('.primary').focus()
        else $('#restart').focus()
      }
      return
    }
    if (panel.open) return
    if (key === 'Escape') {
      event.preventDefault()
      if (!languageList.hidden) closeLanguage()
      else if (state === 'running') pause()
      else if (immersive) setImmersive(false)
      return
    }
    if (key === 'Backspace') {
      event.preventDefault()
      letters[run.typed]?.classList.remove('miss')
      return
    }
  })
  function skipAttack() {
    if (state !== 'attack') return
    audio.stop()
    result()
  }
  root.addEventListener('click', event => {
    if (event.target.closest('dialog, #toggle-sound')) return
    if (state === 'attack') skipAttack()
    else if (immersive && !event.target.closest('button, .field')) setImmersive(false)
  })
  function fitKeyboard() {
    if (!touch.matches || document.activeElement !== typing) return
    const available = Math.floor(window.visualViewport?.height || window.innerHeight)
    root.style.setProperty('--available-height', available + 'px')
    root.classList.toggle('compact', available < 415)
  }
  window.visualViewport?.addEventListener('resize', fitKeyboard)
  typing.addEventListener('focus', () => {
    if (touch.matches) {
      fitKeyboard()
      root.classList.add('typing-focus')
      setText('#start span', text.first)
    }
  })
  typing.addEventListener('blur', () => {
    root.classList.remove('typing-focus', 'compact')
    root.style.removeProperty('--available-height')
    if (touch.matches) setText('#start span', text.touch)
  })
  window.addEventListener('blur', () => {
    if (spill) spillFrame(performance.now(), true)
    input.reset()
    stopExample()
    if (state === 'running') pause()
    else if (state === 'attack') skipAttack()
  })
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && state === 'running') pause()
  })
  new ResizeObserver(() => positionCaret(true)).observe(field)
  document.fonts.ready.then(() => positionCaret(true))
  localize()
  reset()
  requestAnimationFrame(frame)
})()
