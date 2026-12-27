globalThis.Game ??= {}
;(() => {
  'use strict'

  const { GOALS_TO_WIN, MAX_ENERGY, STEP_SECONDS, TEAMS, canShoot, canUsePower, cancelPower, continueAfterGoal, createMatch, createRenderer, drawHero, getCustomIcon, getHero, loadCustomIcons, playSound, removeCustomIcon, setCustomIcon, setMuted, shoot, stepMatch, unlockSound, usePower } = Game

  const FULL_PULL = 190
  const MIN_PULL = 22
  const GOAL_PAUSE_MS = 1900

  const byId = (id) => document.getElementById(id)
  const canvas = byId('pitch')
  const renderer = createRenderer(canvas)
  const panels = [byId('panel-0'), byId('panel-1')]
  const landscape = window.matchMedia('(orientation: landscape)')

  let match = createMatch()
  let aim = null
  let pointerId = null
  let isPlaying = false
  let lastFrame = 0
  let unspentSeconds = 0
  let messageTimer = 0
  let goalTimer = 0

  buildPanels()
  buildHelp()
  buildIconSettings()
  bindEvents()
  resize()
  updatePanels()
  requestAnimationFrame(frame)
  loadCustomIcons(TEAMS.flatMap((team) => team.heroes.map((hero) => hero.id))).then(updateIcons)
  // A page from a file has no service worker, and does not need one.
  if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('./sw.js').catch(() => {})

  function frame(now) {
    const deltaSeconds = Math.min((now - lastFrame) / 1000, 0.05)
    lastFrame = now
    if (isPlaying && match.phase === 'moving') {
      unspentSeconds += deltaSeconds
      while (unspentSeconds >= STEP_SECONDS && match.phase === 'moving') {
        unspentSeconds -= STEP_SECONDS
        stepMatch(match).forEach(showEvent)
      }
    }
    renderer.draw(match, aim, now / 1000, deltaSeconds)
    requestAnimationFrame(frame)
  }

  function showEvent(event) {
    if (event.type === 'turn') {
      updatePanels()
    } else if (event.type === 'goal') {
      showGoal(event.team)
    } else if (event.power > 60) {
      playSound(event.type, Math.min(event.power / 900, 1))
      if (event.type !== 'wall') renderer.burst(event.x, event.y, event.type === 'shield' ? '#ffe45c' : '#fff', event.type === 'shield' ? 24 : 5, 220)
    }
  }

  function showGoal(team) {
    const { x, y } = match.world.ball
    renderer.burst(x, y, TEAMS[team].color, 60, 700)
    renderer.burst(x, y, '#ffe45c', 40, 600)
    playSound('goal')
    navigator.vibrate?.([80, 60, 160])
    updatePanels()
    showMessage(`Gól! ${TEAMS[team].name}`, GOAL_PAUSE_MS, true)
    goalTimer = setTimeout(() => {
      if (match.winner !== null) return showWinner()
      continueAfterGoal(match, team)
      updatePanels()
    }, GOAL_PAUSE_MS)
  }

  function showWinner() {
    const team = TEAMS[match.winner]
    isPlaying = false
    byId('winner-title').textContent = `Víťaz: ${team.name}!`
    byId('winner-score').textContent = `${match.score[0]} : ${match.score[1]}`
    byId('winner').style.setProperty('--team', team.color)
    byId('winner-heroes').replaceChildren(...team.heroes.map((hero) => createPortrait(hero.id, team.color, 88)))
    byId('winner').hidden = false
  }

  function startMatch() {
    clearTimeout(goalTimer)
    unlockSound()
    match = createMatch()
    aim = null
    unspentSeconds = 0
    isPlaying = true
    byId('menu').hidden = byId('winner').hidden = true
    document.body.classList.toggle('face-to-face', byId('face-to-face').checked)
    resize()
    updatePanels()
    showMessage('Začínajú Kométy. Potiahni hrdinu dozadu a pusti.', 3500)
  }

  function openMenu() {
    isPlaying = false
    aim = null
    byId('resume').hidden = match.winner !== null
    byId('winner').hidden = true
    byId('menu').hidden = false
  }

  function bindEvents() {
    byId('start').onclick = startMatch
    byId('again').onclick = startMatch
    byId('to-menu').onclick = openMenu
    byId('menu-button').onclick = openMenu
    byId('resume').onclick = () => {
      unlockSound()
      byId('menu').hidden = true
      document.body.classList.toggle('face-to-face', byId('face-to-face').checked)
      resize()
      // A goal pause can end while the menu is open.
      if (match.winner !== null) showWinner()
      else isPlaying = true
    }
    byId('sound').onchange = (event) => setMuted(!event.target.checked)
    canvas.addEventListener('pointerdown', startAim)
    canvas.addEventListener('pointermove', moveAim)
    canvas.addEventListener('pointerup', endAim)
    canvas.addEventListener('pointercancel', () => (aim = pointerId = null))
    new ResizeObserver(resize).observe(canvas)
    landscape.addEventListener('change', resize)
    // Safari zooms with these gestures although the viewport meta tag forbids it.
    document.addEventListener('gesturestart', (event) => event.preventDefault())
  }

  function resize() {
    renderer.resize(landscape.matches)
  }

  function startAim(event) {
    if (!isPlaying || aim) return
    const point = renderer.toPitch(event.clientX, event.clientY)
    const distance = (hero) => Math.hypot(hero.x - point.x, hero.y - point.y)
    const hero = match.world.heroes.filter((h) => canShoot(match, h) && distance(h) < h.r + 32).sort((a, b) => distance(a) - distance(b))[0]
    if (!hero) return
    // The message must not hide the ball while the player aims.
    byId('message').className = ''
    pointerId = event.pointerId
    canvas.setPointerCapture(pointerId)
    aim = { hero, startX: point.x, startY: point.y, dx: 0, dy: 0, power: 0 }
  }

  function moveAim(event) {
    if (!aim || event.pointerId !== pointerId) return
    const point = renderer.toPitch(event.clientX, event.clientY)
    aim.dx = aim.startX - point.x
    aim.dy = aim.startY - point.y
    const pull = Math.hypot(aim.dx, aim.dy)
    aim.power = pull < MIN_PULL ? 0 : Math.min(pull / FULL_PULL, 1)
  }

  function endAim(event) {
    if (!aim || event.pointerId !== pointerId) return
    moveAim(event)
    const { hero, dx, dy, power } = aim
    aim = pointerId = null
    if (!shoot(match, hero, dx, dy, power)) return
    unspentSeconds = 0
    playSound('shoot')
    if (match.armedHeroId === 'vichrica') renderer.burst(hero.x, hero.y, '#d9f1ff', 40, 500)
    updatePanels()
  }

  function pressPower(heroId) {
    if (!isPlaying) return
    const hero = getHero(match, heroId)
    if (match.armedHeroId === heroId && match.phase === 'aim') {
      cancelPower(match)
      aim = null
      showMessage('Schopnosť zrušená, energia sa vrátila.', 1800)
    } else if (usePower(match, hero)) {
      aim = null
      playSound('power')
      renderer.burst(hero.x, hero.y, '#ffe45c', 24, 350)
      showMessage(hero.instant ? `${hero.power}! Teraz vystreľ.` : `${hero.power}! Vystreľ hrdinom ${hero.name}.`, 2400)
    } else {
      showMessage(`${hero.name}: ${hero.info} Cena: ${hero.cost}.`, 3200)
    }
    updatePanels()
  }

  function showMessage(text, duration, isBig = false) {
    const message = byId('message')
    message.textContent = text
    message.className = isBig ? 'visible big' : 'visible'
    clearTimeout(messageTimer)
    messageTimer = setTimeout(() => (message.className = ''), duration)
  }

  function buildPanels() {
    TEAMS.forEach((team, index) => {
      const panel = panels[index]
      panel.style.setProperty('--team', team.color)
      panel.querySelector('h2').textContent = team.name
      panel.querySelector('.energy').innerHTML = '<i></i>'.repeat(MAX_ENERGY)
      panel.querySelector('.powers').replaceChildren(
        ...team.heroes.map((hero) => {
          const button = document.createElement('button')
          button.dataset.hero = hero.id
          const label = document.createElement('span')
          label.textContent = hero.power
          const cost = document.createElement('b')
          cost.textContent = hero.cost
          cost.setAttribute('aria-label', `cena ${hero.cost}`)
          button.append(createPortrait(hero.id, team.color, 40), label, cost)
          button.onclick = () => pressPower(hero.id)
          return button
        }),
      )
    })
  }

  function updatePanels() {
    panels.forEach((panel, team) => {
      panel.classList.toggle('active', match.turn === team && match.phase !== 'goal')
      panel.querySelector('.score').textContent = match.score[team]
      const energy = panel.querySelector('.energy')
      energy.setAttribute('aria-label', `energia ${match.energy[team]} z ${MAX_ENERGY}`)
      ;[...energy.children].forEach((pip, i) => pip.classList.toggle('full', i < match.energy[team]))
      for (const button of panel.querySelectorAll('button')) {
        const hero = getHero(match, button.dataset.hero)
        button.classList.toggle('ready', canUsePower(match, hero))
        button.classList.toggle('armed', match.armedHeroId === hero.id)
      }
    })
  }

  function buildHelp() {
    byId('goals-to-win').textContent = GOALS_TO_WIN
    byId('poster').replaceChildren(...TEAMS.flatMap((team) => team.heroes.map((hero) => createPortrait(hero.id, team.color, 96))))
    byId('hero-list').replaceChildren(
      ...TEAMS.flatMap((team) =>
        team.heroes.map((hero) => {
          const item = document.createElement('li')
          const text = document.createElement('p')
          const name = document.createElement('strong')
          name.textContent = `${hero.name}: ${hero.power} (${hero.cost})`
          text.append(name, document.createElement('br'), hero.info)
          item.append(createPortrait(hero.id, team.color, 48), text)
          return item
        }),
      ),
    )
  }

  function buildIconSettings() {
    byId('icon-list').replaceChildren(
      ...TEAMS.flatMap((team) =>
        team.heroes.map((hero) => {
          const item = document.createElement('li')
          const name = document.createElement('strong')
          name.textContent = hero.name
          const input = document.createElement('input')
          input.type = 'file'
          input.accept = 'image/*'
          input.id = `icon-${hero.id}`
          input.setAttribute('aria-label', `Obrázok pre hrdinu ${hero.name}`)
          input.onchange = () => changeIcon(hero, input)
          const pick = document.createElement('label')
          pick.append('Vybrať', input)
          const reset = document.createElement('button')
          reset.textContent = 'Pôvodný'
          reset.dataset.reset = hero.id
          reset.setAttribute('aria-label', `Vrátiť pôvodný obrázok: ${hero.name}`)
          reset.onclick = () => {
            removeCustomIcon(hero.id)
            byId('icon-status').textContent = `${hero.name} má pôvodný obrázok.`
            updateIcons()
          }
          item.append(createPortrait(hero.id, team.color, 56), name, reset, pick)
          return item
        }),
      ),
    )
  }

  async function changeIcon(hero, input) {
    const [file] = input.files
    // Without this, the browser sends no event when the player selects the same file again.
    input.value = ''
    if (!file) return
    const status = byId('icon-status')
    try {
      const isSaved = await setCustomIcon(hero.id, file)
      status.textContent = isSaved ? `${hero.name} má nový obrázok.` : `${hero.name} má nový obrázok, ale prehliadač ho nevie uložiť. Po zatvorení hry zmizne.`
    } catch {
      status.textContent = 'Tento súbor sa nedá otvoriť ako obrázok. Skús JPG alebo PNG.'
    }
    updateIcons()
  }

  function updateIcons() {
    document.querySelectorAll('canvas[data-portrait]').forEach(drawPortrait)
    document.querySelectorAll('[data-reset]').forEach((button) => (button.hidden = !getCustomIcon(button.dataset.reset)))
  }

  function createPortrait(heroId, color, size) {
    const portrait = document.createElement('canvas')
    portrait.width = portrait.height = size * 3
    portrait.style.width = portrait.style.height = `${size}px`
    portrait.setAttribute('aria-hidden', 'true')
    portrait.dataset.portrait = heroId
    portrait.dataset.color = color
    drawPortrait(portrait)
    return portrait
  }

  function drawPortrait(portrait) {
    const ctx = portrait.getContext('2d')
    const scale = portrait.width / 84
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.clearRect(0, 0, portrait.width, portrait.height)
    ctx.setTransform(scale, 0, 0, scale, 42 * scale, 44 * scale)
    drawHero(ctx, portrait.dataset.portrait, portrait.dataset.color)
  }
})()
