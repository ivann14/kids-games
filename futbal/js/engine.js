// The physics of the pitch. This file has no DOM code, thus the tests can run it in Node.js.
// The pitch is always portrait: team 0 defends the bottom goal and team 1 defends the top goal.
globalThis.Game ??= {}
;(() => {
  'use strict'

  const PITCH = { width: 640, height: 1000, goalLeft: 210, goalRight: 430, boxLeft: 125, boxRight: 515, boxDepth: 165 }
  const STEP_SECONDS = 1 / 240
  const MAX_SHOT_SPEED = 1500

  const POST_RADIUS = 7
  const STOP_SPEED = 7
  const WALL_BOUNCE = 0.78
  const BODY_BOUNCE = 0.86
  const MAGNET_RANGE = 230
  const MAGNET_ACCELERATION = 1500

  /** Moves all bodies one step. Returns the events of the step: `hit`, `wall`, `shield` and `goal`. */
  function stepPhysics(world) {
    const events = []
    const bodies = [world.ball, ...world.heroes]
    const isBallPulled = pullBallToMagnet(world)
    for (const body of bodies) {
      body.x += body.vx * STEP_SECONDS
      body.y += body.vy * STEP_SECONDS
      // The pull of one step is smaller than the stop speed, thus a pulled ball has no stop speed.
      applyFriction(body, isBallPulled && body === world.ball ? 0 : STOP_SPEED)
    }
    for (let i = 0; i < bodies.length; i++) {
      for (let j = i + 1; j < bodies.length; j++) {
        if (!isJumpedOver(bodies[i], bodies[j])) collideBodies(bodies[i], bodies[j], events)
      }
    }
    collideWithShields(world, events)
    for (const hero of world.heroes) keepHeroInArea(hero, events)
    keepBallInPitch(world.ball, events)
    // A hero that ends its jump on a different hero moves apart from it in the next steps.
    for (const hero of world.heroes) if (hero.jumping && isStopped(hero)) hero.jumping = false

    const { ball } = world
    if (ball.y < -ball.r) events.push({ type: 'goal', team: 0 })
    else if (ball.y > PITCH.height + ball.r) events.push({ type: 'goal', team: 1 })
    return events
  }

  function isWorldStopped(world) {
    return [world.ball, ...world.heroes].every(isStopped) && !hasOverlap(world.heroes)
  }

  /** The area in which the center of a hero can move. */
  function getHeroArea(hero) {
    const { width, height, boxLeft, boxRight, boxDepth } = PITCH
    if (hero.role !== 'keeper') return { left: hero.r, right: width - hero.r, top: hero.r, bottom: height - hero.r }
    const top = hero.team === 0 ? height - boxDepth : 0
    return { left: boxLeft + hero.r, right: boxRight - hero.r, top: top + hero.r, bottom: top + boxDepth - hero.r }
  }

  function isStopped(body) {
    return body.vx === 0 && body.vy === 0
  }

  function isJumpedOver(a, b) {
    return Boolean(a.role && b.role && (a.jumping || b.jumping))
  }

  function hasOverlap(heroes) {
    return heroes.some((a, i) => heroes.slice(i + 1).some((b) => Math.hypot(a.x - b.x, a.y - b.y) < a.r + b.r - 1))
  }

  function applyFriction(body, stopSpeed) {
    const speed = Math.hypot(body.vx, body.vy)
    if (speed === 0) return
    const next = speed * (1 - body.drag * STEP_SECONDS) - body.friction * STEP_SECONDS
    const scale = next <= stopSpeed ? 0 : next / speed
    body.vx *= scale
    body.vy *= scale
  }

  function pullBallToMagnet({ ball, heroes }) {
    const magnet = heroes.find((hero) => hero.magnetic)
    if (!magnet || isStopped(magnet)) return false
    const dx = magnet.x - ball.x
    const dy = magnet.y - ball.y
    const distance = Math.hypot(dx, dy)
    if (distance > MAGNET_RANGE || distance <= magnet.r + ball.r + 2) return false
    ball.vx += (dx / distance) * MAGNET_ACCELERATION * STEP_SECONDS
    ball.vy += (dy / distance) * MAGNET_ACCELERATION * STEP_SECONDS
    return true
  }

  function collideBodies(a, b, events) {
    let dx = b.x - a.x
    let dy = b.y - a.y
    let distance = Math.hypot(dx, dy)
    const overlap = a.r + b.r - distance
    if (overlap <= 0) return
    if (distance === 0) [dx, dy, distance] = [0, 1, 1]
    const nx = dx / distance
    const ny = dy / distance
    const totalMass = a.mass + b.mass
    a.x -= nx * overlap * (b.mass / totalMass)
    a.y -= ny * overlap * (b.mass / totalMass)
    b.x += nx * overlap * (a.mass / totalMass)
    b.y += ny * overlap * (a.mass / totalMass)
    const approach = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny
    if (approach <= 0) return
    const impulse = ((1 + BODY_BOUNCE) * approach) / (1 / a.mass + 1 / b.mass)
    a.vx -= (impulse / a.mass) * nx
    a.vy -= (impulse / a.mass) * ny
    b.vx += (impulse / b.mass) * nx
    b.vy += (impulse / b.mass) * ny
    events.push({ type: 'hit', x: a.x + nx * a.r, y: a.y + ny * a.r, power: approach })
  }

  // Moves the body out of a fixed point (a post or the nearest point of a shield) and bounces it.
  function bounceFromPoint(body, x, y, radius) {
    const dx = body.x - x
    const dy = body.y - y
    const distance = Math.hypot(dx, dy)
    if (distance >= body.r + radius || distance === 0) return false
    const nx = dx / distance
    const ny = dy / distance
    body.x = x + nx * (body.r + radius)
    body.y = y + ny * (body.r + radius)
    const approach = body.vx * nx + body.vy * ny
    if (approach >= 0) return false
    body.vx -= (1 + WALL_BOUNCE) * approach * nx
    body.vy -= (1 + WALL_BOUNCE) * approach * ny
    return true
  }

  function collideWithShields(world, events) {
    const { ball } = world
    world.shields = world.shields.filter((shield) => {
      const nearestX = Math.max(shield.left, Math.min(shield.right, ball.x))
      if (!bounceFromPoint(ball, nearestX, shield.y, 6)) return true
      events.push({ type: 'shield', x: ball.x, y: shield.y, power: 900 })
      return false
    })
  }

  function keepHeroInArea(hero, events) {
    const area = getHeroArea(hero)
    bounceFromSide(hero, 'x', area.left, area.right, events)
    bounceFromSide(hero, 'y', area.top, area.bottom, events)
  }

  function keepBallInPitch(ball, events) {
    const { width, height, goalLeft, goalRight } = PITCH
    const isInGoalMouth = ball.x > goalLeft && ball.x < goalRight
    if (isInGoalMouth || ball.y < 0 || ball.y > height) {
      for (const x of [goalLeft, goalRight]) {
        for (const y of [0, height]) {
          if (bounceFromPoint(ball, x, y, POST_RADIUS)) events.push({ type: 'wall', x, y, power: 500 })
        }
      }
      // Behind the goal line, the side nets hold the ball.
      if (ball.y < 0 || ball.y > height) bounceFromSide(ball, 'x', goalLeft + ball.r, goalRight - ball.r, events)
      return
    }
    bounceFromSide(ball, 'x', ball.r, width - ball.r, events)
    bounceFromSide(ball, 'y', ball.r, height - ball.r, events)
  }

  function bounceFromSide(body, axis, min, max, events) {
    const speedKey = axis === 'x' ? 'vx' : 'vy'
    const limit = body[axis] < min ? min : body[axis] > max ? max : null
    if (limit === null) return
    body[axis] = limit
    const isMovingOut = limit === min ? body[speedKey] < 0 : body[speedKey] > 0
    if (!isMovingOut) return
    events.push({ type: 'wall', x: body.x, y: body.y, power: Math.abs(body[speedKey]) })
    body[speedKey] *= -WALL_BOUNCE
  }

  Object.assign(Game, { PITCH, STEP_SECONDS, MAX_SHOT_SPEED, stepPhysics, isWorldStopped, getHeroArea })
})()
