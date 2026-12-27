import assert from 'node:assert/strict'
import test from 'node:test'
import '../js/heroes.js'
import '../js/engine.js'
import '../js/match.js'

const { getHeroArea, canShoot, canUsePower, cancelPower, continueAfterGoal, createMatch, getHero, shoot, stepMatch, usePower } = globalThis.Game

const runShot = (match) => {
  const events = []
  while (match.phase === 'moving') events.push(...stepMatch(match))
  return events
}
const passTurn = (match) => {
  const hero = match.world.heroes.find((h) => canShoot(match, h))
  shoot(match, hero, 0, hero.team === 0 ? 1 : -1, 0.02)
  runShot(match)
}
const aimBallAt = (match, team, x = 320) => {
  Object.assign(match.world.ball, { x, y: team === 0 ? 800 : 200, vx: 0, vy: team === 0 ? 1200 : -1200 })
  match.phase = 'moving'
}

test('random matches always end each turn and keep all bodies in their areas', () => {
  let seed = 7
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  for (let game = 0; game < 25; game++) {
    const match = createMatch()
    for (let turn = 0; turn < 40 && match.winner === null; turn++) {
      const usable = match.world.heroes.filter((h) => canUsePower(match, h))
      if (usable.length && random() > 0.4) usePower(match, usable[Math.floor(random() * usable.length)])
      const shooters = match.world.heroes.filter((h) => canShoot(match, h))
      assert.ok(shooters.length > 0)
      shoot(match, shooters[Math.floor(random() * shooters.length)], random() - 0.5, random() - 0.5, 0.3 + random() * 0.7)
      const events = runShot(match)
      assert.ok(match.shotSteps < 240 * 12, 'the shot must stop before the time limit')
      for (const hero of match.world.heroes) {
        const area = getHeroArea(hero)
        assert.ok(hero.x >= area.left - 0.01 && hero.x <= area.right + 0.01 && hero.y >= area.top - 0.01 && hero.y <= area.bottom + 0.01, hero.id)
      }
      const goal = events.find((e) => e.type === 'goal')
      if (goal) continueAfterGoal(match, goal.team)
    }
  }
})

test('a goal gives a point, the other team starts, and three goals win', () => {
  const match = createMatch()
  for (let i = 1; i <= 3; i++) {
    getHero(match, 'kaktus').x = 160
    aimBallAt(match, 1)
    runShot(match)
    assert.deepEqual(match.score, [i, 0])
    if (i < 3) {
      continueAfterGoal(match, 0)
      assert.equal(match.turn, 1)
    }
  }
  assert.equal(match.winner, 0)
})

test('the light wall stops one ball and disappears after the turn of the rival', () => {
  const match = createMatch()
  match.energy[0] = 3
  assert.ok(usePower(match, getHero(match, 'majak')))
  passTurn(match)
  assert.equal(match.world.shields.length, 1)
  getHero(match, 'majak').x = 160
  aimBallAt(match, 0)
  assert.ok(runShot(match).some((e) => e.type === 'shield'))
  assert.deepEqual(match.score, [0, 0])

  const unused = createMatch()
  unused.energy[0] = 3
  usePower(unused, getHero(unused, 'majak'))
  passTurn(unused)
  passTurn(unused)
  assert.equal(unused.world.shields.length, 0)
})

test('the big keeper becomes small again after the turn of the rival', () => {
  const match = createMatch()
  passTurn(match)
  match.energy[1] = 3
  const keeper = getHero(match, 'kaktus')
  const small = keeper.r
  usePower(match, keeper)
  passTurn(match)
  assert.ok(keeper.r > small)
  passTurn(match)
  assert.equal(keeper.r, small)
})

test('a frozen hero misses exactly one turn', () => {
  const match = createMatch()
  passTurn(match)
  match.energy[1] = 2
  usePower(match, getHero(match, 'kryha'))
  const frozen = match.world.heroes.find((h) => h.isFrozen)
  passTurn(match)
  assert.equal(match.turn, 0)
  assert.equal(canShoot(match, frozen), false)
  passTurn(match)
  passTurn(match)
  assert.equal(canShoot(match, frozen), true)
})

test('a jump goes over heroes but not over the ball', () => {
  const match = createMatch()
  match.energy[0] = 2
  const jumper = getHero(match, 'pruzina')
  const rival = getHero(match, 'kryha')
  Object.assign(jumper, { x: 100, y: 700 })
  Object.assign(rival, { x: 100, y: 600 })
  Object.assign(match.world.ball, { x: 100, y: 450 })
  usePower(match, jumper)
  shoot(match, jumper, 0, -1, 0.8)
  runShot(match)
  assert.equal(rival.y, 600)
  assert.notEqual(match.world.ball.y, 450)
})

test('one power for each turn, only its hero can shoot, and a cancel gives the energy back', () => {
  const match = createMatch()
  match.energy[0] = 5
  const magnet = getHero(match, 'magneta')
  const jumper = getHero(match, 'pruzina')
  usePower(match, magnet)
  assert.equal(match.energy[0], 3)
  assert.equal(usePower(match, jumper), false)
  assert.equal(canShoot(match, jumper), false)
  cancelPower(match)
  assert.equal(match.energy[0], 5)
  assert.equal(canShoot(match, jumper), true)
})

test('the magnet pulls a ball that is at rest', () => {
  const match = createMatch()
  const magnet = getHero(match, 'magneta')
  Object.assign(magnet, { x: 560, y: 750 })
  Object.assign(match.world.ball, { x: 430, y: 600 })
  usePower(match, magnet)
  shoot(match, magnet, 0, -1, 0.5)
  runShot(match)
  assert.ok(match.world.ball.x > 460, `ball.x is ${match.world.ball.x}`)
})

test('a keeper power never pushes a ball near the line into its own goal', () => {
  for (const [team, keeperId, ballY] of [[0, 'majak', 990], [1, 'kaktus', -5]]) {
    const match = createMatch()
    if (team === 1) passTurn(match)
    match.energy[team] = 3
    match.world.ball.y = ballY
    getHero(match, keeperId).y = team === 0 ? 900 : 48
    usePower(match, getHero(match, keeperId))
    passTurn(match)
    assert.deepEqual(match.score, [0, 0], keeperId)
    assert.ok(match.world.ball.y > 0 && match.world.ball.y < 1000, `${keeperId}: ${match.world.ball.y}`)
    assert.equal(match.world.shields.length, team === 0 ? 1 : 0)
  }
})
