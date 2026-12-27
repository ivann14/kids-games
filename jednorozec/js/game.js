'use strict'

const STEP = 1 / 120 // Length of one physics step in seconds
const RUN_SPEED = 290
const JUMP_SPEED = 780
const GRAVITY = 1800
const MAX_HEARTS = 3
const SAFE_TIME = 1.8 // Seconds without damage after a hit
const HALF_WIDTH = 26 // Half of the width of the unicorn for collisions
const HALF_FEET = 14 // Half of the width that must stand on the ground
const JUMP_MEMORY = 0.13 // A jump key counts for this time before the unicorn lands
const EDGE_TIME = 0.09 // A jump is possible for this time after an edge
const GOAL_X = LEVEL.castleX - 150

const PET_TEXTS = {
  cat: { voice: 'Mňau!', found: 'Mačička je tu!', behind: 'Mňau! Mačička zostala vzadu. Vráť sa po ňu.', missing: 'mačička' },
  dog: { voice: 'Hav!', found: 'Psík je tu!', behind: 'Hav! Psík zostal vzadu. Vráť sa po neho.', missing: 'psík' },
}

const byId = (id) => document.getElementById(id)
const canvas = byId('game')
const ctx = canvas.getContext('2d')
const messageElement = byId('message')
const overlay = byId('overlay')
const leftButton = document.querySelector('[data-action=left]')
const rightButton = document.querySelector('[data-action=right]')

let state = createState()
let lastFrame = 0
let restTime = 0

/** Makes the state of a new game. `mode` is 'ready', 'playing', 'won' or 'lost'. */
function createState() {
  return {
    mode: 'ready',
    time: 0,
    hearts: MAX_HEARTS,
    carrotCount: 0,
    carrots: createCarrots(),
    foundPets: [],
    remindedPets: [],
    particles: [],
    messageUntil: 0,
    cameraX: 0,
    cameraY: 0,
    player: {
      x: LEVEL.startX, y: GROUND_Y, speedY: 0, knockSpeed: 0,
      direction: 0, facing: 1, grounded: true, stride: 0,
      safeX: LEVEL.startX, safeUntil: 0, jumpUntil: 0, edgeUntil: 0,
    },
  }
}

/** Does one action of the player: 'left', 'right' or 'jump'. */
function act(action) {
  // The browser can stop the sound during a game, for example when the screen locks.
  unlockSound()
  if (state.mode !== 'playing') return
  const { player } = state
  if (action === 'jump') {
    player.jumpUntil = state.time + JUMP_MEMORY
  } else {
    // The direction stays until the player selects the other direction.
    player.direction = action === 'left' ? -1 : 1
    player.facing = player.direction
  }
}

/** Moves the game forward by one physics step. */
function update() {
  state.time += STEP
  updateParticles()
  if (messageElement.textContent && state.time > state.messageUntil) messageElement.textContent = ''
  if (state.mode !== 'playing') return
  movePlayer()
  hitObstacles()
  takeCarrots()
  findPets()
  reachCastle()
}

function movePlayer() {
  const { player, time } = state
  const canMove = Math.abs(player.knockSpeed) < 40
  const speed = canMove ? player.direction * RUN_SPEED : player.knockSpeed
  player.knockSpeed *= canMove ? 0 : 0.985
  player.x = Math.max(40, Math.min(GOAL_X, player.x + speed * STEP))
  player.stride += Math.abs(speed) * STEP * 0.052

  if (time < player.jumpUntil && (player.grounded || time < player.edgeUntil)) {
    player.speedY = -JUMP_SPEED
    player.grounded = false
    player.jumpUntil = 0
    player.edgeUntil = 0
    playSound('jump')
  }

  const oldY = player.y
  player.speedY += GRAVITY * STEP
  player.y += player.speedY * STEP
  const floor = player.speedY >= 0 ? findFloor(player.x, oldY, player.y) : null
  if (floor !== null) {
    player.y = floor
    player.speedY = 0
    player.grounded = true
    player.edgeUntil = time + EDGE_TIME
    if (floor === GROUND_Y && isSafePlace(player.x)) player.safeX = player.x
  } else {
    player.grounded = false
  }

  if (player.y > GROUND_Y + 70) {
    burst(player.x, GROUND_Y + 30, 'drop', 16)
    player.x = player.safeX
    player.y = GROUND_Y
    player.speedY = 0
    player.knockSpeed = 0
    loseHeart()
  }
}

/** Finds the surface that the feet went through in this step. Returns `null` when there is none. */
function findFloor(x, oldY, newY) {
  const surfaces = LEVEL.platforms
    .filter((platform) => x + HALF_FEET > platform.x && x - HALF_FEET < platform.x + platform.width)
    .map((platform) => GROUND_Y - platform.height)
  // The unicorn falls only when all its feet are over the stream.
  if (!isOverGap(x, -HALF_FEET)) surfaces.push(GROUND_Y)
  const crossed = surfaces.filter((y) => oldY <= y + 0.01 && newY >= y)
  return crossed.length ? Math.min(...crossed) : null
}

function isSafePlace(x) {
  return !isOverGap(x, 60) &&
    !isNearObstacle(x, 110)
}

function hitObstacles() {
  const { player, time } = state
  if (time < player.safeUntil) return
  const obstacle = LEVEL.obstacles.find(({ type, x }) => {
    const { width, height } = OBSTACLE_SIZES[type]
    // The collision area is smaller than the picture, so that a near miss is not a hit.
    return Math.abs(player.x - x) < width / 2 + HALF_WIDTH - 10 && player.y > GROUND_Y - height + 8
  })
  if (!obstacle) return
  burst(player.x, player.y - 50, 'star', 12)
  player.knockSpeed = player.x < obstacle.x ? -340 : 340
  player.speedY = -260
  player.grounded = false
  loseHeart()
}

function loseHeart() {
  const { player } = state
  player.direction = 0
  player.jumpUntil = 0
  player.edgeUntil = 0
  playSound('hit')
  if (state.time < player.safeUntil) return
  player.safeUntil = state.time + SAFE_TIME
  state.hearts -= 1
  if (state.hearts === 0) endGame('lost')
}

function takeCarrots() {
  const { player } = state
  for (const carrot of state.carrots) {
    if (carrot.taken || Math.abs(carrot.x - player.x) > 48 || carrot.y > player.y + 10 || carrot.y < player.y - 125) continue
    carrot.taken = true
    state.carrotCount += 1
    burst(carrot.x, carrot.y, 'star', 5)
    playSound('carrot')
  }
}

function findPets() {
  const { player } = state
  for (const pet of LEVEL.pets) {
    if (state.foundPets.includes(pet.type)) continue
    const texts = PET_TEXTS[pet.type]
    // The player must be on the platform or above it, not below it.
    const heightAbovePet = GROUND_Y - pet.height - player.y
    if (Math.abs(pet.x - player.x) < 50 && heightAbovePet > -5 && heightAbovePet < 70) {
      state.foundPets.push(pet.type)
      burst(pet.x, player.y - 60, 'heart', 16)
      playSound('pet')
      showMessage(state.foundPets.length === LEVEL.pets.length ? `${texts.found} Teraz rýchlo domov do zámku!` : texts.found)
    } else if (player.x > pet.x + 650 && !state.remindedPets.includes(pet.type)) {
      state.remindedPets.push(pet.type)
      showMessage(texts.behind)
    }
  }
}

function reachCastle() {
  const { player } = state
  if (player.x < GOAL_X || !player.grounded) return
  const missing = LEVEL.pets.filter((pet) => !state.foundPets.includes(pet.type)).map((pet) => PET_TEXTS[pet.type].missing)
  if (missing.length) {
    player.direction = 0
    showMessage(`Ešte nám chýba ${missing.join(' a ')}. Vráť sa doľava!`)
    return
  }
  burst(player.x, player.y - 90, 'heart', 40)
  endGame('won')
}

function endGame(mode) {
  state.mode = mode
  state.player.direction = 0
  messageElement.textContent = ''
  const score = `Mrkvy: ${state.carrotCount} z ${state.carrots.length}.`
  if (mode === 'won') {
    playSound('win')
    showOverlay('Hurá, všetci sú doma!', `Mačička aj psík sú v bezpečí. ${score}`, 'Hrať znova')
  } else {
    showOverlay('Jednorožec si potrebuje oddýchnuť', `${score} Skúsime to ešte raz?`, 'Skúsiť znova')
  }
}

function startGame() {
  unlockSound()
  state = createState()
  state.mode = 'playing'
  overlay.hidden = true
  byId('start').blur()
  messageElement.textContent = ''
}

function showOverlay(title, text, button) {
  byId('title').textContent = title
  byId('text').textContent = text
  byId('keys').hidden = true
  byId('start').textContent = button
  overlay.hidden = false
  // The focus comes later, so that a key for a jump does not start a new game immediately.
  setTimeout(() => byId('start').focus(), 700)
}

function showMessage(text) {
  // The castle shows its message in each step. Write the text only when it is new.
  if (messageElement.textContent !== text) messageElement.textContent = text
  state.messageUntil = state.time + 4
}

function showDirection() {
  const { direction } = state.player
  leftButton.classList.toggle('active', direction < 0)
  rightButton.classList.toggle('active', direction > 0)
}

function burst(x, y, type, count) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2
    const speed = 60 + Math.random() * 220
    state.particles.push({
      x, y, type, life: 0.7 + Math.random() * 0.7,
      speedX: Math.cos(angle) * speed, speedY: Math.sin(angle) * speed - 140,
      color: RAINBOW[i % RAINBOW.length],
    })
  }
}

function updateParticles() {
  for (const particle of state.particles) {
    particle.life -= STEP
    particle.speedY += 420 * STEP
    particle.x += particle.speedX * STEP
    particle.y += particle.speedY * STEP
  }
  state.particles = state.particles.filter((particle) => particle.life > 0)
}

/** Calculates the visible part of the world. A tall screen shows more sky and more soil. */
function createView() {
  const scale = Math.min(innerHeight / 540, innerWidth / 560)
  const width = innerWidth / scale
  const height = innerHeight / scale
  return { scale, width, height, offsetY: (height - 540) * 0.62 }
}

function moveCamera(view, seconds) {
  const { player } = state
  const target = Math.max(0, Math.min(LEVEL.width - view.width, player.x - view.width * (0.5 - player.facing * 0.14)))
  state.cameraX += (target - state.cameraX) * (1 - Math.exp(-seconds * 3.5))
  // The camera goes up when the princess would leave the top of the screen.
  const targetY = Math.max(0, 215 - view.offsetY - player.y)
  state.cameraY += (targetY - state.cameraY) * (1 - Math.exp(-seconds * 6))
}

function draw(view) {
  const { player, time } = state
  const pixels = Math.min(devicePixelRatio || 1, 2)
  const pixelWidth = Math.round(innerWidth * pixels)
  const pixelHeight = Math.round(innerHeight * pixels)
  if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
    canvas.width = pixelWidth
    canvas.height = pixelHeight
  }
  const cameraX = state.cameraX
  const offsetY = view.offsetY + state.cameraY
  const world = { ...view, cameraX, offsetY, bottom: view.height - offsetY }
  const visible = (x, margin) => x > cameraX - margin && x < cameraX + view.width + margin

  ctx.setTransform(pixels * view.scale, 0, 0, pixels * view.scale, 0, 0)
  drawBackground(ctx, world, Math.min(1, cameraX / (LEVEL.width - view.width)), time)
  ctx.translate(-cameraX, offsetY)
  if (visible(LEVEL.castleX, 220)) drawCastle(ctx, LEVEL.castleX, time)
  drawGround(ctx, world, time)
  for (const platform of LEVEL.platforms) if (visible(platform.x, platform.width)) drawPlatform(ctx, platform)
  for (const obstacle of LEVEL.obstacles) if (visible(obstacle.x, 60)) drawObstacle(ctx, obstacle)
  for (const carrot of state.carrots) {
    if (!carrot.taken && visible(carrot.x, 30)) drawCarrot(ctx, carrot.x, carrot.y + Math.sin(time * 3 + carrot.x) * 4)
  }
  for (const pet of LEVEL.pets) {
    if (state.foundPets.includes(pet.type) || !visible(pet.x, 60)) continue
    drawPet(ctx, pet.type, pet.x, GROUND_Y - pet.height, 1, time)
    drawBubble(ctx, pet.x, GROUND_Y - pet.height - 70 + Math.sin(time * 4) * 3, PET_TEXTS[pet.type].voice)
  }
  // The unicorn blinks while a hit is not possible.
  const blinks = state.mode === 'playing' && time < player.safeUntil && Math.floor(time * 9) % 2 === 0
  ctx.globalAlpha = blinks ? 0.4 : 1
  drawHero(ctx, player, state.foundPets, time)
  ctx.globalAlpha = 1
  for (const particle of state.particles) {
    if (particle.type === 'heart') heart(ctx, particle.x, particle.y, 8, particle.color)
    else circle(ctx, particle.x, particle.y, 4, particle.type === 'drop' ? '#bfe8ff' : particle.color)
  }

  ctx.setTransform(pixels, 0, 0, pixels, 0, 0)
  if (state.mode !== 'ready') drawHud(ctx, state, time)
}

function frame(now) {
  // A long pause, for example a hidden tab, must not cause a jump in the game.
  const seconds = Math.min(0.1, (now - lastFrame) / 1000)
  lastFrame = now
  restTime += seconds
  while (restTime >= STEP) {
    update()
    restTime -= STEP
  }
  const view = createView()
  moveCamera(view, seconds)
  draw(view)
  showDirection()
  requestAnimationFrame(frame)
}

const KEYS = {
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'jump', KeyW: 'jump', Space: 'jump',
}

addEventListener('keydown', (event) => {
  const action = KEYS[event.code]
  if (!action || state.mode !== 'playing') return
  event.preventDefault()
  if (!event.repeat) act(action)
})

for (const button of document.querySelectorAll('[data-action]')) {
  button.addEventListener('pointerdown', (event) => {
    event.preventDefault()
    act(button.dataset.action)
  })
}

byId('start').addEventListener('click', startGame)
byId('mute').addEventListener('click', (event) => {
  event.currentTarget.setAttribute('aria-pressed', String(toggleSound()))
  event.currentTarget.blur()
})

requestAnimationFrame(frame)
