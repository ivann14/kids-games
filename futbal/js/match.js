// The rules of the match: turns, energy, superpowers and score. This file has no DOM code.
globalThis.Game ??= {}
;(() => {
  'use strict'

  const { MAX_SHOT_SPEED, PITCH, TEAMS, getHeroArea, isWorldStopped, stepPhysics } = Game

  const GOALS_TO_WIN = 3
  const MAX_ENERGY = 5
  const HERO_RADIUS = 34
  const BIG_KEEPER_RADIUS = 58
  const GUST_RANGE = 190
  const GUST_SPEED = 620
  // If a shot does not stop in this time, the match stops it.
  const MAX_SHOT_STEPS = 240 * 12

  function createMatch() {
    const match = { score: [0, 0], energy: [1, 1], turn: 0, phase: 'aim', isPowerUsed: false, armedHeroId: null, winner: null, shotSteps: 0, world: null }
    placeBodies(match)
    startTurn(match, 0)
    return match
  }

  function getHero(match, heroId) {
    return match.world.heroes.find((hero) => hero.id === heroId)
  }

  function canShoot(match, hero) {
    if (match.phase !== 'aim' || hero.team !== match.turn || hero.isFrozen) return false
    // A power that works on the shot belongs to one hero, thus that hero must shoot.
    return match.armedHeroId === null || match.armedHeroId === hero.id
  }

  function canUsePower(match, hero) {
    if (match.phase !== 'aim' || hero.team !== match.turn || hero.isFrozen) return false
    return !match.isPowerUsed && match.energy[hero.team] >= hero.cost
  }

  /** Uses the superpower of the hero. Returns `false` when the rules do not permit it. */
  function usePower(match, hero) {
    if (!canUsePower(match, hero)) return false
    match.energy[hero.team] -= hero.cost
    match.isPowerUsed = true
    if (!hero.instant) match.armedHeroId = hero.id
    if (hero.id === 'majak') {
      buildShield(match.world, hero)
    } else if (hero.id === 'kaktus') {
      growKeeper(match.world, hero)
    } else if (hero.id === 'kryha') {
      findNearestRival(match, hero).isFrozen = true
    }
    return true
  }

  /** Cancels an armed power before the shot and gives the energy back. */
  function cancelPower(match) {
    if (match.phase !== 'aim' || match.armedHeroId === null) return
    match.energy[match.turn] += getHero(match, match.armedHeroId).cost
    match.armedHeroId = null
    match.isPowerUsed = false
  }

  /** Shoots the hero. `dx`, `dy` is the direction and `power` is from 0 to 1. */
  function shoot(match, hero, dx, dy, power) {
    const length = Math.hypot(dx, dy)
    if (!canShoot(match, hero) || length === 0 || power <= 0) return false
    const speed = Math.min(power, 1) * MAX_SHOT_SPEED
    hero.vx = (dx / length) * speed
    hero.vy = (dy / length) * speed
    if (match.armedHeroId === hero.id) {
      if (hero.id === 'pruzina') hero.jumping = true
      if (hero.id === 'magneta') hero.magnetic = true
      if (hero.id === 'vichrica') blowAway(match, hero)
    }
    match.phase = 'moving'
    match.shotSteps = 0
    return true
  }

  /** Moves the match one step. Returns the physics events and `turn` when the turn changes. */
  function stepMatch(match) {
    if (match.phase !== 'moving') return []
    const events = stepPhysics(match.world)
    const goal = events.find((event) => event.type === 'goal')
    if (goal) {
      match.score[goal.team]++
      match.phase = 'goal'
      if (match.score[goal.team] >= GOALS_TO_WIN) match.winner = goal.team
      return events
    }
    match.shotSteps++
    if (isWorldStopped(match.world) || match.shotSteps > MAX_SHOT_STEPS) {
      endTurn(match)
      events.push({ type: 'turn' })
    }
    return events
  }

  /** Continues after a goal. The team that got the goal against it starts and gets one more energy. */
  function continueAfterGoal(match, scoringTeam) {
    if (match.phase !== 'goal' || match.winner !== null) return
    const next = 1 - scoringTeam
    placeBodies(match)
    addEnergy(match, next)
    startTurn(match, next)
  }

  function endTurn(match) {
    const { world, turn } = match
    for (const body of [world.ball, ...world.heroes]) body.vx = body.vy = 0
    for (const hero of world.heroes) {
      hero.jumping = hero.magnetic = false
      // The turn of a frozen hero is over, thus the ice melts.
      if (hero.team === turn) hero.isFrozen = false
      // A defensive power stays for one turn of the rival.
      if (hero.team !== turn) hero.r = HERO_RADIUS
    }
    world.shields = world.shields.filter((shield) => shield.team === turn)
    startTurn(match, 1 - turn)
  }

  function startTurn(match, team) {
    match.turn = team
    match.phase = 'aim'
    match.isPowerUsed = false
    match.armedHeroId = null
    addEnergy(match, team)
  }

  function addEnergy(match, team) {
    match.energy[team] = Math.min(MAX_ENERGY, match.energy[team] + 1)
  }

  function placeBodies(match) {
    const { width, height } = PITCH
    const spots = [{ x: width / 2, y: height - 70 }, { x: 190, y: height - 300 }, { x: 450, y: height - 300 }]
    match.world = {
      ball: { x: width / 2, y: height / 2, vx: 0, vy: 0, r: 19, mass: 0.55, drag: 0.75, friction: 70 },
      heroes: TEAMS.flatMap((team, teamIndex) =>
        team.heroes.map((hero, i) => ({
          ...hero,
          team: teamIndex,
          x: teamIndex === 0 ? spots[i].x : width - spots[i].x,
          y: teamIndex === 0 ? spots[i].y : height - spots[i].y,
          vx: 0,
          vy: 0,
          r: HERO_RADIUS,
          mass: 2,
          drag: 1.5,
          friction: 150,
          jumping: false,
          magnetic: false,
          isFrozen: false,
        })),
      ),
      shields: [],
    }
  }

  // The two keeper powers put the ball on the pitch side. If not, they can push it into their own goal.
  function buildShield({ ball, shields }, hero) {
    const shield = { team: hero.team, left: 250, right: 390, y: hero.team === 0 ? PITCH.height - 14 : 14 }
    shields.push(shield)
    const pitchSide = hero.team === 0 ? -1 : 1
    const gap = ball.r + 8
    const isAcross = ball.x > shield.left - gap && ball.x < shield.right + gap
    if (isAcross && (ball.y - shield.y) * pitchSide < gap) ball.y = shield.y + pitchSide * gap
  }

  function growKeeper({ ball }, hero) {
    hero.r = BIG_KEEPER_RADIUS
    const area = getHeroArea(hero)
    hero.x = Math.max(area.left, Math.min(area.right, hero.x))
    hero.y = Math.max(area.top, Math.min(area.bottom, hero.y))
    const gap = ball.r + hero.r + 1
    const dx = ball.x - hero.x
    if (Math.hypot(dx, ball.y - hero.y) >= gap) return
    ball.y = hero.y + (hero.team === 0 ? -1 : 1) * Math.sqrt(gap ** 2 - dx ** 2)
  }

  function findNearestRival(match, hero) {
    const distance = (rival) => Math.hypot(rival.x - hero.x, rival.y - hero.y)
    return match.world.heroes.filter((rival) => rival.team !== hero.team).sort((a, b) => distance(a) - distance(b))[0]
  }

  function blowAway(match, hero) {
    const { ball, heroes } = match.world
    for (const body of [ball, ...heroes.filter((rival) => rival.team !== hero.team)]) {
      const dx = body.x - hero.x
      const dy = body.y - hero.y
      const distance = Math.hypot(dx, dy)
      if (distance > GUST_RANGE || distance === 0) continue
      body.vx += (dx / distance) * GUST_SPEED
      body.vy += (dy / distance) * GUST_SPEED
    }
  }

  Object.assign(Game, { GOALS_TO_WIN, MAX_ENERGY, createMatch, getHero, canShoot, canUsePower, usePower, cancelPower, shoot, stepMatch, continueAfterGoal })
})()
