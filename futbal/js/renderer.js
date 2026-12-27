// Draws the match on the canvas. In landscape the pitch turns, but the heroes stay upright.
globalThis.Game ??= {}
;(() => {
  'use strict'

  const { PITCH, TEAMS, canShoot, drawBall, drawHero } = Game

  const GOAL_DEPTH = 54
  const SIDE_MARGIN = 14

  function createRenderer(canvas) {
    const ctx = canvas.getContext('2d')
    let view = { scale: 1, left: 0, top: 0, isLandscape: false, ratio: 1 }
    let particles = []

    function resize(isLandscape) {
      const { width, height } = canvas.getBoundingClientRect()
      const ratio = Math.min(window.devicePixelRatio || 1, 3)
      canvas.width = Math.round(width * ratio)
      canvas.height = Math.round(height * ratio)
      const across = PITCH.width + SIDE_MARGIN * 2
      const along = PITCH.height + GOAL_DEPTH * 2
      const scale = isLandscape ? Math.min(width / along, height / across) : Math.min(width / across, height / along)
      const drawnWidth = (isLandscape ? PITCH.height : PITCH.width) * scale
      const drawnHeight = (isLandscape ? PITCH.width : PITCH.height) * scale
      view = { scale, left: (width - drawnWidth) / 2, top: (height - drawnHeight) / 2, isLandscape, ratio }
    }

    function toScreen(x, y) {
      const { scale, left, top, isLandscape } = view
      return isLandscape ? [left + (PITCH.height - y) * scale, top + x * scale] : [left + x * scale, top + y * scale]
    }

    function toPitch(clientX, clientY) {
      const { scale, left, top, isLandscape } = view
      const bounds = canvas.getBoundingClientRect()
      const x = (clientX - bounds.left - left) / scale
      const y = (clientY - bounds.top - top) / scale
      return isLandscape ? { x: y, y: PITCH.height - x } : { x, y }
    }

    function burst(x, y, color, count, speed) {
      for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2
        const velocity = speed * (0.3 + Math.random() * 0.7)
        particles.push({ x, y, vx: Math.cos(angle) * velocity, vy: Math.sin(angle) * velocity, life: 1, color })
      }
      particles = particles.slice(-250)
    }

    function draw(match, aim, time, deltaSeconds) {
      const { scale, left, top, isLandscape, ratio } = view
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
      ctx.clearRect(0, 0, canvas.width, canvas.height)

      ctx.save()
      if (isLandscape) ctx.transform(0, scale, -scale, 0, left + PITCH.height * scale, top)
      else ctx.transform(scale, 0, 0, scale, left, top)
      drawPitch(ctx)
      for (const shield of match.world.shields) drawShield(ctx, shield, time)
      if (aim) drawAim(ctx, aim)
      ctx.restore()

      const drawAt = (x, y, size, build) => {
        ctx.save()
        ctx.translate(...toScreen(x, y))
        ctx.scale(scale * size, scale * size)
        build()
        ctx.restore()
      }
      const { ball, heroes } = match.world
      drawAt(ball.x, ball.y, 1, () => drawBall(ctx, (ball.x + ball.y) / 30))
      // A hero that jumps is above the other heroes.
      for (const hero of [...heroes].sort((a, b) => a.jumping - b.jumping)) {
        const speed = Math.hypot(hero.vx, hero.vy)
        const lift = hero.jumping ? 1 + Math.min(speed / 1500, 1) * 0.35 : 1
        drawAt(hero.x, hero.y, (hero.r / 34) * lift, () => {
          if (canShoot(match, hero)) drawTurnRing(ctx, time, match.armedHeroId === hero.id)
          if (hero.magnetic) drawMagnetField(ctx, time)
          drawHero(ctx, hero.id, TEAMS[hero.team].color, time)
          if (hero.isFrozen) drawIce(ctx)
        })
      }

      particles = particles.filter((particle) => (particle.life -= deltaSeconds * 1.6) > 0)
      for (const particle of particles) {
        particle.x += particle.vx * deltaSeconds
        particle.y += particle.vy * deltaSeconds
        drawAt(particle.x, particle.y, particle.life, () => {
          ctx.fillStyle = particle.color
          ctx.fillRect(-6, -6, 12, 12)
        })
      }
    }

    return { resize, toPitch, burst, draw }
  }

  function drawPitch(ctx) {
    const { width, height, goalLeft, goalRight, boxLeft, boxRight, boxDepth } = PITCH
    for (const [team, y] of [[1, -GOAL_DEPTH + 6], [0, height]]) {
      ctx.fillStyle = TEAMS[team].color
      ctx.beginPath()
      ctx.roundRect(goalLeft - 8, y, goalRight - goalLeft + 16, GOAL_DEPTH - 6, 10)
      ctx.fill()
      ctx.strokeStyle = 'rgba(255,255,255,.4)'
      ctx.lineWidth = 2
      ctx.beginPath()
      for (let x = goalLeft + 10; x < goalRight; x += 20) {
        ctx.moveTo(x, y)
        ctx.lineTo(x, y + GOAL_DEPTH - 6)
      }
      for (let i = 1; i < 3; i++) {
        ctx.moveTo(goalLeft - 8, y + i * 16)
        ctx.lineTo(goalRight + 8, y + i * 16)
      }
      ctx.stroke()
    }

    ctx.save()
    ctx.beginPath()
    ctx.roundRect(0, 0, width, height, 14)
    ctx.clip()
    for (let i = 0; i < 10; i++) {
      ctx.fillStyle = i % 2 ? '#2f9e5b' : '#37ad66'
      ctx.fillRect(0, i * 100, width, 100)
    }
    // The keeper cannot leave this area.
    ctx.fillStyle = 'rgba(255,255,255,.09)'
    ctx.fillRect(boxLeft, 0, boxRight - boxLeft, boxDepth)
    ctx.fillRect(boxLeft, height - boxDepth, boxRight - boxLeft, boxDepth)
    ctx.restore()

    ctx.strokeStyle = 'rgba(255,255,255,.85)'
    ctx.lineWidth = 5
    ctx.beginPath()
    ctx.roundRect(0, 0, width, height, 14)
    ctx.moveTo(0, height / 2)
    ctx.lineTo(width, height / 2)
    ctx.moveTo(width / 2 + 85, height / 2)
    ctx.arc(width / 2, height / 2, 85, 0, Math.PI * 2)
    ctx.rect(boxLeft, 0, boxRight - boxLeft, boxDepth)
    ctx.rect(boxLeft, height - boxDepth, boxRight - boxLeft, boxDepth)
    ctx.stroke()

    for (const [team, y] of [[1, 0], [0, height]]) {
      ctx.strokeStyle = TEAMS[team].color
      ctx.lineWidth = 6
      ctx.beginPath()
      ctx.moveTo(goalLeft, y)
      ctx.lineTo(goalRight, y)
      ctx.stroke()
      ctx.fillStyle = '#fff'
      for (const x of [goalLeft, goalRight]) {
        ctx.beginPath()
        ctx.arc(x, y, 9, 0, 7)
        ctx.fill()
      }
    }
  }

  function drawShield(ctx, shield, time) {
    ctx.lineCap = 'round'
    for (const [width, color] of [[26, `rgba(255,236,120,${0.35 + Math.sin(time * 5) * 0.12})`], [10, '#fff6b8']]) {
      ctx.strokeStyle = color
      ctx.lineWidth = width
      ctx.beginPath()
      ctx.moveTo(shield.left, shield.y)
      ctx.lineTo(shield.right, shield.y)
      ctx.stroke()
    }
  }

  function drawAim(ctx, { hero, dx, dy, power }) {
    const length = hero.r + 24 + power * 230
    const color = `hsl(${55 - power * 55} 100% 60%)`
    ctx.save()
    ctx.translate(hero.x, hero.y)
    ctx.rotate(Math.atan2(dy, dx))
    // The rubber band shows how far the player pulls the hero.
    ctx.strokeStyle = 'rgba(36,18,58,.45)'
    ctx.lineWidth = 10
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.lineTo(-hero.r - power * 130, 0)
    ctx.stroke()
    ctx.fillStyle = color
    ctx.strokeStyle = '#24123a'
    ctx.lineWidth = 4
    ctx.lineJoin = 'round'
    ctx.beginPath()
    ctx.moveTo(hero.r + 6, -7)
    ctx.lineTo(length - 14, -11)
    ctx.lineTo(length - 14, -24)
    ctx.lineTo(length + 18, 0)
    ctx.lineTo(length - 14, 24)
    ctx.lineTo(length - 14, 11)
    ctx.lineTo(hero.r + 6, 7)
    ctx.closePath()
    ctx.stroke()
    ctx.fill()
    ctx.restore()
  }

  function drawTurnRing(ctx, time, isArmed) {
    ctx.strokeStyle = isArmed ? '#ffe45c' : 'rgba(255,255,255,.95)'
    ctx.lineWidth = isArmed ? 8 : 5
    ctx.beginPath()
    ctx.arc(0, 0, 41 + Math.sin(time * 5) * 2, 0, 7)
    ctx.stroke()
  }

  function drawMagnetField(ctx, time) {
    ctx.lineWidth = 4
    for (let i = 0; i < 3; i++) {
      const phase = 1 - ((time * 1.5 + i / 3) % 1)
      ctx.strokeStyle = `rgba(255,150,220,${1 - phase})`
      ctx.beginPath()
      ctx.arc(0, 0, 40 + phase * 90, 0, 7)
      ctx.stroke()
    }
  }

  function drawIce(ctx) {
    ctx.fillStyle = 'rgba(190,240,255,.65)'
    ctx.strokeStyle = '#fff'
    ctx.lineWidth = 4
    ctx.beginPath()
    ctx.roundRect(-36, -36, 72, 72, 12)
    ctx.moveTo(-24, -8)
    ctx.lineTo(-8, -24)
    ctx.moveTo(-24, 8)
    ctx.lineTo(8, -24)
    ctx.fill()
    ctx.stroke()
  }

  Object.assign(Game, { createRenderer })
})()
