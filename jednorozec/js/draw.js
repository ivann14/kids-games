'use strict'

// All pictures of the game. The functions only draw, they do not change the state of the game.

const RAINBOW = ['#ff5f8f', '#ffa14a', '#ffe066', '#6fdc8c', '#58b8ff', '#b07cff']
const FONT = '"Baloo 2", ui-rounded, "Trebuchet MS", sans-serif'

/** Draws the sky, the sun, the rainbow, the clouds and the hills. They move slower than the ground. */
function drawBackground(ctx, view, progress, time) {
  const { width, height, cameraX, offsetY } = view
  const sky = ctx.createLinearGradient(0, 0, 0, offsetY + GROUND_Y)
  sky.addColorStop(0, mixColor([92, 184, 255], [92, 70, 168], progress))
  sky.addColorStop(1, mixColor([226, 244, 255], [255, 178, 150], progress))
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, width, height)

  circle(ctx, width * 0.78, offsetY + 110 + progress * 190, 46, mixColor([255, 240, 150], [255, 120, 100], progress))

  ctx.save()
  ctx.globalAlpha = 0.45
  ctx.lineWidth = 13
  RAINBOW.forEach((color, i) => {
    ctx.strokeStyle = color
    ctx.beginPath()
    ctx.arc(width * 0.35 - cameraX * 0.015, offsetY + 440, 330 - i * 13, Math.PI, 0)
    ctx.stroke()
  })
  ctx.restore()

  repeat(view, 0.12, 360, (x, i) => cloud(ctx, x + Math.sin(time * 0.1 + i) * 20, offsetY + 70 + random(i) * 130, 0.7 + random(i + 9) * 0.6))
  hills(ctx, view, 0.2, 90, 400, mixColor([164, 214, 205], [150, 110, 170], progress))
  hills(ctx, view, 0.45, 48, 270, mixColor([124, 200, 140], [110, 120, 150], progress))
}

/** Draws the ground with the streams, the trees and the flowers. */
function drawGround(ctx, view, time) {
  const { cameraX, width, bottom } = view
  const right = cameraX + width
  repeatWorld(view, 310, (x, i) => {
    const treeX = x + random(i) * 120
    if (!isOverGap(treeX, 50) && !isNearObstacle(treeX, 110)) tree(ctx, treeX, 0.8 + random(i + 3) * 0.5, i)
  })

  let start = -1000
  for (const gap of [...LEVEL.gaps, { x: LEVEL.width + 1000, width: 0 }]) {
    if (start < right && gap.x > cameraX) soil(ctx, start, gap.x, bottom)
    if (gap.width && gap.x < right && gap.x + gap.width > cameraX) water(ctx, gap, bottom, time)
    start = gap.x + gap.width
  }

  repeatWorld(view, 95, (x, i) => {
    const flowerX = x + random(i + 50) * 60
    if (!isOverGap(flowerX, 14) && !isNearObstacle(flowerX, 55)) flower(ctx, flowerX, RAINBOW[Math.floor(random(i + 7) * 6)])
  })
}

/** Draws a platform: a small island with grass. */
function drawPlatform(ctx, platform) {
  const y = GROUND_Y - platform.height
  const { x, width } = platform
  ctx.fillStyle = '#b9794f'
  ctx.beginPath()
  ctx.moveTo(x + 4, y + 8)
  ctx.lineTo(x + width - 4, y + 8)
  ctx.quadraticCurveTo(x + width - 20, y + 36, x + width / 2, y + 38)
  ctx.quadraticCurveTo(x + 20, y + 36, x + 4, y + 8)
  ctx.fill()
  box(ctx, x, y, width, 16, 8, '#4fb85c')
  box(ctx, x + 4, y, width - 8, 6, 3, '#8be07f')
}

/** Draws an obstacle. The position is the center of its bottom edge. */
function drawObstacle(ctx, { type, x }) {
  const { width, height } = OBSTACLE_SIZES[type]
  ctx.save()
  ctx.translate(x, GROUND_Y)
  ctx.fillStyle = 'rgb(20 60 30 / .22)'
  ellipse(ctx, 0, 2, width * 0.6, 6)
  if (type === 'log') {
    box(ctx, -35, -38, 70, 38, 18, '#9a5b36')
    box(ctx, -26, -33, 40, 5, 2, '#b87748')
    box(ctx, -18, -16, 34, 4, 2, '#7d4526')
    ctx.fillStyle = '#f0c896'
    ellipse(ctx, 24, -19, 12, 18)
    ctx.strokeStyle = '#b87748'
    ctx.lineWidth = 2.5
    ctx.beginPath()
    ctx.ellipse(24, -19, 6, 10, 0, 0, Math.PI * 2)
    ctx.stroke()
  } else if (type === 'rock') {
    // A light edge around a dark rock keeps it visible in front of each background.
    const shape = [-35, 0, -32, -27, -12, -51, 15, -48, 32, -23, 35, 0]
    ctx.lineJoin = 'round'
    ctx.strokeStyle = '#fff8ec'
    ctx.lineWidth = 11
    polygon(ctx, shape, '#4b3f72')
    ctx.stroke()
    ctx.strokeStyle = '#2b2147'
    ctx.lineWidth = 4
    polygon(ctx, shape, '#5d4f8c')
    ctx.stroke()
    polygon(ctx, [-29, -27, -11, -48, 13, -45, 3, -29], '#a99bdb')
    polygon(ctx, [3, -29, 13, -45, 29, -22, 14, -14], '#7a6bb0')
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.moveTo(-14, -26)
    ctx.lineTo(-8, -15)
    ctx.lineTo(-15, -6)
    ctx.stroke()
  } else if (type === 'mushroom') {
    box(ctx, -10, -26, 20, 26, 7, '#fff1dc')
    ctx.fillStyle = '#e63c4f'
    ctx.beginPath()
    ctx.moveTo(-26, -20)
    ctx.bezierCurveTo(-26, -58, 26, -58, 26, -20)
    ctx.quadraticCurveTo(0, -13, -26, -20)
    ctx.fill()
    circle(ctx, -11, -31, 5, '#fff')
    circle(ctx, 6, -39, 5, '#fff')
    circle(ctx, 15, -25, 4, '#fff')
  } else {
    box(ctx, -27, -40, 54, 8, 3, '#e6cfae')
    box(ctx, -27, -20, 54, 8, 3, '#e6cfae')
    for (const post of [-22, -6, 10]) polygon(ctx, [post, 0, post, -46, post + 6, -55, post + 12, -46, post + 12, 0], '#fffaf0')
  }
  ctx.restore()
}

/** Draws a carrot. The position is its center. */
function drawCarrot(ctx, x, y, scale = 1) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(0.45)
  ctx.scale(scale, scale)
  ctx.strokeStyle = '#2f9e44'
  ctx.lineWidth = 4.5
  ctx.lineCap = 'round'
  for (const tip of [-8, 0, 8]) line(ctx, 0, -9, tip, -22)
  ctx.fillStyle = '#ff7f1f'
  ctx.beginPath()
  ctx.moveTo(-9, -9)
  ctx.quadraticCurveTo(0, -15, 9, -9)
  ctx.quadraticCurveTo(8, 8, 0, 21)
  ctx.quadraticCurveTo(-8, 8, -9, -9)
  ctx.fill()
  ctx.strokeStyle = '#d65d08'
  ctx.lineWidth = 2
  line(ctx, -7, -3, -1, -3)
  line(ctx, 6, 3, 1, 3)
  ctx.restore()
}

/** Draws a pet that sits and looks to the right. The position is the center of its bottom edge. */
function drawPet(ctx, type, x, y, scale, time) {
  const isCat = type === 'cat'
  const fur = isCat ? '#ffb65c' : '#fff3e0'
  const dark = isCat ? '#e58a2b' : '#a8683c'
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(scale, scale)
  ctx.strokeStyle = isCat ? dark : fur
  ctx.lineWidth = 7
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(-13, -7)
  ctx.quadraticCurveTo(-30, -8, -26 + Math.sin(time * 6) * 4, -28)
  ctx.stroke()
  ctx.fillStyle = fur
  ellipse(ctx, 0, -15, 15, 16)
  box(ctx, 1, -16, 7, 16, 3, fur)
  box(ctx, 9, -14, 7, 14, 3, fur)
  if (isCat) {
    polygon(ctx, [-9, -42, -8, -59, 4, -48], dark)
    polygon(ctx, [8, -48, 19, -59, 20, -42], dark)
  }
  circle(ctx, 5, -37, 16, fur)
  if (!isCat) {
    ctx.fillStyle = dark
    ellipse(ctx, 11, -43, 7, 8)
    ellipse(ctx, -9, -35, 6, 13)
    ellipse(ctx, 20, -35, 5, 12)
  }
  circle(ctx, 0, -39, 2.6, '#33203d')
  circle(ctx, 11, -39, 2.6, '#33203d')
  circle(ctx, 6, -33, isCat ? 2.2 : 3.4, isCat ? '#e8348b' : '#33203d')
  ctx.strokeStyle = '#33203d'
  ctx.lineWidth = 1.6
  ctx.beginPath()
  ctx.arc(3, -31, 3, 0, Math.PI)
  ctx.arc(9, -31, 3, Math.PI, 0, true)
  ctx.stroke()
  if (isCat) {
    line(ctx, -6, -33, -15, -35)
    line(ctx, -6, -31, -15, -30)
    line(ctx, 17, -33, 25, -35)
    line(ctx, 17, -31, 25, -30)
  }
  box(ctx, -5, -24, 20, 5, 2.5, isCat ? '#e8348b' : '#3b8ee8')
  ctx.restore()
}

/** Draws the unicorn, the princess and the pets that ride with her. */
function drawHero(ctx, player, foundPets, time) {
  const { x, y, facing, grounded, direction, stride } = player
  const running = grounded && direction !== 0
  const wave = Math.sin(time * (direction ? 11 : 3))
  const swing = (phase) => (running ? Math.sin(stride + phase) * 0.65 : 0)
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(facing, 1)
  if (grounded) {
    ctx.fillStyle = 'rgb(20 60 30 / .22)'
    ellipse(ctx, 2, 2, 42, 6)
  }
  ctx.translate(0, running ? -Math.abs(Math.sin(stride)) * 4 : 0)
  if (!grounded) ctx.rotate(Math.max(-0.16, Math.min(0.16, player.speedY / 4500)))

  strands(ctx, (i) => [-32, -52 + i * 2, -58, -66 + i * 4 + wave * 3, -58 - i, -34 + i * 3, -76 + i * 2, -28 + i * 4 + wave * 6])

  const front = grounded ? 0 : -0.85
  const back = grounded ? 0 : 0.85
  leg(ctx, 24, front + 0.2 * !grounded + swing(2.6), '#dccbe8')
  leg(ctx, -18, back - 0.2 * !grounded + swing(5.6), '#dccbe8')

  ctx.fillStyle = '#fff'
  ellipse(ctx, 0, -46, 37, 19)
  polygon(ctx, [12, -58, 38, -92, 54, -82, 36, -40], '#fff')
  leg(ctx, 18, front + swing(0), '#fff')
  leg(ctx, -24, back + swing(3), '#fff')

  polygon(ctx, [39, -98, 40, -114, 50, -101], '#fff')
  polygon(ctx, [49, -101, 66, -132, 59, -97], '#ffc93c')
  ctx.strokeStyle = '#e09a12'
  ctx.lineWidth = 2
  line(ctx, 53, -107, 60, -103)
  line(ctx, 57, -115, 62, -112)
  ctx.save()
  ctx.translate(55, -89)
  ctx.rotate(0.42)
  ctx.fillStyle = '#fff'
  ellipse(ctx, 0, 0, 21, 12)
  ctx.fillStyle = '#ffc9dd'
  ellipse(ctx, 14, 2, 8, 9)
  ctx.restore()
  circle(ctx, 54, -93, 3.2, '#33203d')
  circle(ctx, 55, -94, 1.1, '#fff')
  circle(ctx, 69, -83, 1.5, '#a81763')
  ctx.strokeStyle = '#a81763'
  ctx.lineWidth = 1.8
  ctx.beginPath()
  ctx.arc(61, -83, 5, 0.5, 1.8)
  ctx.stroke()

  strands(ctx, (i) => [46 - i * 3, -103 + i * 3, 30 - i * 3, -102 + i * 4 + wave * 2, 30 - i * 2, -78 + i * 3, 14 - i * 2, -68 + i * 3 + wave * 3])

  if (foundPets.includes('dog')) drawPet(ctx, 'dog', -29, -60, 0.62, time)
  princess(ctx, wave)
  if (foundPets.includes('cat')) drawPet(ctx, 'cat', 15, -60, 0.55, time)
  ctx.restore()
}

/** Draws the castle at the end of the level. */
function drawCastle(ctx, x, time) {
  ctx.save()
  ctx.translate(x, GROUND_Y)
  const tower = (left, width, height, roof, color) => {
    const center = left + width / 2
    const top = -height - 100
    box(ctx, left, -height, width, height, 0, color)
    for (let i = 0; i < 3; i++) box(ctx, left - 5 + i * (width - 4) / 2, -height - 12, 14, 14, 0, color)
    polygon(ctx, [left - 8, -height - 10, center, top, left + width + 8, -height - 10], roof)
    ctx.strokeStyle = '#7a4a90'
    ctx.lineWidth = 3
    line(ctx, center, top, center, top - 28)
    const flap = Math.sin(time * 4 + left) * 4
    polygon(ctx, [center, top - 28, center + 28, top - 20 + flap, center, top - 11], '#ffc93c')
    box(ctx, center - 9, -height + 30, 18, 32, 9, '#7a4a90')
  }
  tower(-45, 90, 270, '#e8348b', '#f3d9f7')
  box(ctx, -130, -160, 260, 160, 0, '#ffeaf6')
  for (let i = 0; i < 7; i++) box(ctx, -130 + i * 40, -178, 20, 20, 0, '#ffeaf6')
  tower(-175, 70, 205, '#8a5be0', '#f8dff0')
  tower(105, 70, 205, '#8a5be0', '#f8dff0')
  box(ctx, -42, -108, 84, 150, 42, '#d9a9e0')
  ctx.save()
  ctx.beginPath()
  ctx.rect(-60, -120, 120, 120)
  ctx.clip()
  box(ctx, -34, -98, 68, 140, 34, '#8f4b2e')
  ctx.restore()
  heart(ctx, 0, -134, 15, '#e8348b')
  ctx.restore()
}

/** Draws the hearts, the number of carrots and the pets at the top of the screen. */
function drawHud(ctx, state, time) {
  ctx.save()
  box(ctx, 12, 12, 276, 48, 24, 'rgb(255 248 236 / .92)')
  for (let i = 0; i < MAX_HEARTS; i++) heart(ctx, 38 + i * 27, 36, 11, i < state.hearts ? '#e8348b' : '#dccbe0')
  drawCarrot(ctx, 128, 36, 0.75)
  ctx.fillStyle = '#4a1f5c'
  ctx.font = `800 23px ${FONT}`
  ctx.textBaseline = 'middle'
  ctx.fillText(String(state.carrotCount), 144, 38)
  for (const [i, { type }] of LEVEL.pets.entries()) {
    const found = state.foundPets.includes(type)
    ctx.globalAlpha = found ? 1 : 0.3
    drawPet(ctx, type, 220 + i * 40, 54, 0.62, found ? time : 0)
  }
  ctx.restore()
}

/** Draws a heart. The position is its center. */
function heart(ctx, x, y, size, color) {
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.moveTo(x, y + size)
  ctx.bezierCurveTo(x - size * 2, y - size * 0.3, x - size * 0.8, y - size * 1.6, x, y - size * 0.4)
  ctx.bezierCurveTo(x + size * 0.8, y - size * 1.6, x + size * 2, y - size * 0.3, x, y + size)
  ctx.fill()
}

/** Draws a speech bubble above a position. */
function drawBubble(ctx, x, y, text) {
  ctx.save()
  ctx.font = `800 20px ${FONT}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  const width = ctx.measureText(text).width + 28
  box(ctx, x - width / 2, y - 36, width, 34, 17, '#fff8ec')
  polygon(ctx, [x - 8, y - 4, x + 8, y - 4, x, y + 8], '#fff8ec')
  ctx.fillStyle = '#4a1f5c'
  ctx.fillText(text, x, y - 18)
  ctx.restore()
}

function princess(ctx, wave) {
  // Hair behind the head
  ctx.fillStyle = '#7a3e1d'
  ctx.beginPath()
  ctx.moveTo(-1, -122)
  ctx.bezierCurveTo(-24, -124, -20, -96, -30 + wave * 2, -76)
  ctx.quadraticCurveTo(-12, -72, -4, -96)
  ctx.fill()
  // Dress
  ctx.fillStyle = '#e8348b'
  ctx.beginPath()
  ctx.moveTo(-8, -84)
  ctx.bezierCurveTo(-18, -66, -24, -50, -20, -34)
  ctx.quadraticCurveTo(-4, -26, 14, -34)
  ctx.bezierCurveTo(14, -52, 8, -68, 5, -84)
  ctx.fill()
  ctx.strokeStyle = '#ffb3d4'
  ctx.lineWidth = 4
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(-19, -37)
  ctx.quadraticCurveTo(-4, -29, 13, -37)
  ctx.stroke()
  box(ctx, -9, -95, 15, 20, 6, '#e8348b')
  box(ctx, -10, -80, 16, 4, 2, '#ffc93c')
  // Arm that holds the mane
  ctx.strokeStyle = '#ffd9bd'
  ctx.lineWidth = 5
  line(ctx, 0, -89, 20, -79)
  circle(ctx, -1, -91, 5, '#ff7fb5')
  // Head
  circle(ctx, 0, -107, 12, '#ffd9bd')
  ctx.fillStyle = '#7a3e1d'
  ctx.beginPath()
  ctx.arc(-1, -109, 13, Math.PI * 0.85, Math.PI * 1.95)
  ctx.quadraticCurveTo(0, -115, -12, -103)
  ctx.fill()
  circle(ctx, 5, -106, 1.9, '#33203d')
  circle(ctx, 3, -101, 2.4, '#ffab9f')
  ctx.strokeStyle = '#a81763'
  ctx.lineWidth = 1.6
  ctx.beginPath()
  ctx.arc(7, -102, 3, 0.4, 2.2)
  ctx.stroke()
  // Crown
  polygon(ctx, [-9, -119, -11, -132, -5, -126, 0, -135, 4, -126, 10, -132, 8, -119], '#ffc93c')
  circle(ctx, 0, -123, 2, '#e8348b')
}

function leg(ctx, x, angle, color) {
  ctx.save()
  ctx.translate(x, -36)
  ctx.rotate(angle)
  box(ctx, -5.5, -4, 11, 34, 5, color)
  box(ctx, -6.5, 27, 13, 9, 3, '#b07cff')
  ctx.restore()
}

/** Draws curved lines in the colors of the rainbow. `points` gives the eight numbers of a curve. */
function strands(ctx, points) {
  ctx.lineWidth = 6
  ctx.lineCap = 'round'
  for (let i = 0; i < RAINBOW.length; i++) {
    const [x, y, ...curve] = points(i)
    ctx.strokeStyle = RAINBOW[i]
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.bezierCurveTo(...curve)
    ctx.stroke()
  }
}

function soil(ctx, left, right, bottom) {
  box(ctx, left, GROUND_Y, right - left, bottom - GROUND_Y + 20, 14, '#b9794f')
  box(ctx, left, GROUND_Y, right - left, 26, 12, '#4fb85c')
  box(ctx, left + 4, GROUND_Y, right - left - 8, 8, 4, '#8be07f')
}

function water(ctx, { x, width }, bottom, time) {
  ctx.fillStyle = '#3aa5ea'
  ctx.fillRect(x - 14, GROUND_Y + 32, width + 28, bottom - GROUND_Y)
  ctx.strokeStyle = '#bfe8ff'
  ctx.lineWidth = 4
  ctx.lineCap = 'round'
  for (let i = 0; i < 2; i++) {
    ctx.beginPath()
    for (let dx = 8; dx <= width - 8; dx += 8) {
      ctx.lineTo(x + dx, GROUND_Y + 38 + i * 20 + Math.sin(dx * 0.09 + time * 3 + i * 2) * 3)
    }
    ctx.stroke()
  }
}

function tree(ctx, x, scale, seed) {
  ctx.save()
  ctx.translate(x, GROUND_Y + 4)
  ctx.scale(scale, scale)
  box(ctx, -8, -80, 16, 80, 4, '#a06a48')
  const color = ['#5fbf74', '#ff9ec4', '#7ccf7f'][Math.floor(random(seed + 20) * 3)]
  circle(ctx, -24, -92, 28, color)
  circle(ctx, 24, -92, 28, color)
  circle(ctx, 0, -120, 36, color)
  ctx.globalAlpha = 0.25
  circle(ctx, -10, -130, 16, '#fff')
  ctx.restore()
}

function flower(ctx, x, color) {
  ctx.strokeStyle = '#2f9e44'
  ctx.lineWidth = 2.5
  line(ctx, x, GROUND_Y + 2, x, GROUND_Y - 12)
  for (let i = 0; i < 5; i++) circle(ctx, x + Math.cos(i * 1.257) * 4, GROUND_Y - 14 + Math.sin(i * 1.257) * 4, 3.2, color)
  circle(ctx, x, GROUND_Y - 14, 2.4, '#fff')
}

function cloud(ctx, x, y, scale) {
  ctx.fillStyle = 'rgb(255 255 255 / .85)'
  ellipse(ctx, x, y, 58 * scale, 18 * scale)
  ellipse(ctx, x - 18 * scale, y - 14 * scale, 24 * scale, 20 * scale)
  ellipse(ctx, x + 14 * scale, y - 18 * scale, 30 * scale, 25 * scale)
}

function hills(ctx, view, speed, size, length, color) {
  const base = view.offsetY + GROUND_Y - size * 1.5
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.moveTo(0, view.height)
  for (let x = 0; x <= view.width + 12; x += 12) {
    const position = (x + view.cameraX * speed) / length
    ctx.lineTo(x, base - Math.sin(position * 2) * size * 0.6 - Math.sin(position * 3.3 + 1) * size * 0.4)
  }
  ctx.lineTo(view.width + 12, view.height)
  ctx.fill()
}

/** Calls `draw` for each item of a background layer that is visible. */
function repeat(view, speed, distance, draw) {
  const shift = view.cameraX * speed
  const first = Math.floor(shift / distance) - 1
  const last = Math.ceil((shift + view.width) / distance) + 1
  for (let i = first; i <= last; i++) draw(i * distance - shift, i)
}

/** Calls `draw` for each decoration in the world that is visible. */
function repeatWorld(view, distance, draw) {
  repeat(view, 1, distance, (_, i) => draw(i * distance, i))
}

/** Gives the same number between 0 and 1 for the same seed. */
function random(seed) {
  const value = Math.sin(seed * 127.1 + 11.7) * 43758.5453
  return value - Math.floor(value)
}

function mixColor(from, to, part) {
  return `rgb(${from.map((value, i) => Math.round(value + (to[i] - value) * part)).join(' ')})`
}

function box(ctx, x, y, width, height, radius, color) {
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.roundRect(x, y, width, height, radius)
  ctx.fill()
}

function circle(ctx, x, y, radius, color) {
  ctx.fillStyle = color
  ellipse(ctx, x, y, radius, radius)
}

function ellipse(ctx, x, y, radiusX, radiusY) {
  ctx.beginPath()
  ctx.ellipse(x, y, radiusX, radiusY, 0, 0, Math.PI * 2)
  ctx.fill()
}

function polygon(ctx, points, color) {
  ctx.fillStyle = color
  ctx.beginPath()
  for (let i = 0; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1])
  ctx.closePath()
  ctx.fill()
}

function line(ctx, x1, y1, x2, y2) {
  ctx.beginPath()
  ctx.moveTo(x1, y1)
  ctx.lineTo(x2, y2)
  ctx.stroke()
}
