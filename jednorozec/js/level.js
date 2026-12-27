'use strict'

// The level is data only. Change the numbers here to change the level.
// `x` is the distance from the start. `height` is the distance above the ground.

const GROUND_Y = 450

const LEVEL = {
  width: 13000,
  startX: 220,
  castleX: 12600,

  // Streams in the ground.
  gaps: [
    { x: 1950, width: 130 },
    { x: 4150, width: 140 },
    { x: 6380, width: 150 },
    { x: 7900, width: 150 },
    { x: 9050, width: 420 },
    { x: 11550, width: 150 },
  ],

  // `x` is the center of the obstacle.
  obstacles: [
    { type: 'log', x: 1000 },
    { type: 'rock', x: 1500 },
    { type: 'mushroom', x: 2400 },
    { type: 'fence', x: 3400 },
    { type: 'log', x: 3750 },
    { type: 'rock', x: 4600 },
    { type: 'rock', x: 5300 },
    { type: 'mushroom', x: 6020 },
    { type: 'fence', x: 6780 },
    { type: 'log', x: 7150 },
    { type: 'rock', x: 7500 },
    { type: 'mushroom', x: 8330 },
    { type: 'fence', x: 8700 },
    { type: 'log', x: 9800 },
    { type: 'rock', x: 10480 },
    { type: 'mushroom', x: 11290 },
    { type: 'fence', x: 11980 },
  ],

  // The player can jump through a platform from below.
  platforms: [
    { x: 2800, height: 120, width: 200 },
    { x: 4930, height: 120, width: 190 },
    { x: 5200, height: 230, width: 200 },
    { x: 5500, height: 120, width: 160 },
    { x: 9180, height: 20, width: 160 },
    { x: 10120, height: 120, width: 180 },
    { x: 10390, height: 225, width: 160 },
    { x: 10670, height: 225, width: 210 },
  ],

  pets: [
    { type: 'cat', x: 5320, height: 230 },
    { type: 'dog', x: 10800, height: 225 },
  ],

  // Rows of carrots on the ground, between the obstacles.
  carrotRows: [
    { x: 520, count: 4 },
    { x: 1690, count: 3 },
    { x: 2560, count: 3 },
    { x: 3530, count: 3 },
    { x: 4380, count: 3 },
    { x: 5740, count: 3 },
    { x: 6560, count: 3 },
    { x: 7290, count: 3 },
    { x: 8110, count: 3 },
    { x: 8850, count: 3 },
    { x: 9560, count: 3 },
    { x: 11410, count: 2 },
    { x: 12180, count: 4 },
  ],
}

// The collision area of each obstacle. The sizes must agree with the pictures in `drawObstacle`.
const OBSTACLE_SIZES = {
  log: { width: 70, height: 38 },
  rock: { width: 70, height: 50 },
  mushroom: { width: 46, height: 46 },
  fence: { width: 48, height: 54 },
}

/** Makes the list of all carrots: rows, arcs above jumps and rows on platforms. */
function createCarrots() {
  const at = (x, height) => ({ x, y: GROUND_Y - height, taken: false })
  const rows = LEVEL.carrotRows.flatMap(({ x, count }) =>
    Array.from({ length: count }, (_, i) => at(x + i * 50, 45)))
  const arcs = LEVEL.obstacles.flatMap(({ x }) => [at(x - 55, 130), at(x, 155), at(x + 55, 130)])
  const streams = LEVEL.gaps.filter((gap) => !hasPlatform(gap)).flatMap((gap) => {
    const center = gap.x + gap.width / 2
    return [at(center - 50, 150), at(center, 170), at(center + 50, 150)]
  })
  const platforms = LEVEL.platforms.flatMap(({ x, height, width }) =>
    [0.25, 0.5, 0.75].map((part) => at(x + width * part, height + 45)))
  // A carrot must not cover a pet, and an arc must not stay in a platform.
  const isFree = (carrot) =>
    !LEVEL.pets.some((pet) => Math.abs(pet.x - carrot.x) < 45 && Math.abs(GROUND_Y - pet.height - carrot.y) < 70) &&
    !LEVEL.platforms.some((platform) => carrot.x > platform.x - 15 && carrot.x < platform.x + platform.width + 15 &&
      Math.abs(GROUND_Y - platform.height - carrot.y) < 38)
  return [...rows, ...arcs, ...streams, ...platforms].filter(isFree)
}

/** Tells if `x` is over a stream. A negative margin makes the stream smaller. */
function isOverGap(x, margin) {
  return LEVEL.gaps.some((gap) => x > gap.x - margin && x < gap.x + gap.width + margin)
}

/** Tells if `x` is near the center of an obstacle. */
function isNearObstacle(x, distance) {
  return LEVEL.obstacles.some((obstacle) => Math.abs(obstacle.x - x) < distance)
}

function hasPlatform(gap) {
  return LEVEL.platforms.some((platform) => platform.x < gap.x + gap.width && platform.x + platform.width > gap.x)
}
