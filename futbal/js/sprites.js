// The drawings of the heroes and the ball. Each drawing has its center at 0,0 and a radius of 34.
globalThis.Game ??= {}
;(() => {
  'use strict'

  const { getCustomIcon } = Game

  const INK = '#24123a'

  // Safari before version 16 does not have `roundRect`.
  CanvasRenderingContext2D.prototype.roundRect ??= function (x, y, width, height, radius) {
    this.moveTo(x + radius, y)
    this.arcTo(x + width, y, x + width, y + height, radius)
    this.arcTo(x + width, y + height, x, y + height, radius)
    this.arcTo(x, y + height, x, y, radius)
    this.arcTo(x, y, x + width, y, radius)
    this.closePath()
  }

  function drawBall(ctx, spin) {
    ctx.save()
    ctx.rotate(spin)
    shape(ctx, '#fff', () => ctx.arc(0, 0, 18, 0, 7))
    ctx.fillStyle = INK
    star(ctx, 0, 0, 8, 3.6)
    for (let i = 0; i < 5; i++) {
      const angle = (i * Math.PI * 2) / 5 - Math.PI / 2
      ctx.beginPath()
      ctx.arc(Math.cos(angle) * 14, Math.sin(angle) * 14, 2.4, 0, 7)
      ctx.fill()
    }
    ctx.restore()
  }

  function drawHero(ctx, heroId, teamColor, time = 0) {
    shape(ctx, teamColor, () => ctx.arc(0, 0, 32, 0, 7), 4)
    const icon = getCustomIcon(heroId)
    if (icon) {
      // The ring in the team color stays visible, thus the players know the teams.
      ctx.save()
      ctx.beginPath()
      ctx.arc(0, 0, 27, 0, 7)
      ctx.clip()
      ctx.drawImage(icon, -27, -27, 54, 54)
      ctx.restore()
      return
    }
    ctx.fillStyle = 'rgba(255,255,255,.2)'
    ctx.beginPath()
    ctx.arc(0, 0, 26, 0, 7)
    ctx.fill()
    SPRITES[heroId](ctx, time)
  }

  const SPRITES = {
    majak(ctx, time) {
      // The light beams turn slowly.
      ctx.fillStyle = `rgba(255,240,150,${0.55 + Math.sin(time * 3) * 0.2})`
      polygon(ctx, [[0, -20], [-32, -32], [-32, -10]])
      polygon(ctx, [[0, -20], [32, -32], [32, -10]])
      shape(ctx, '#fff', () => path(ctx, [[-11, -12], [11, -12], [17, 26], [-17, 26]]))
      ctx.fillStyle = '#e8364f'
      polygon(ctx, [[-13.5, 5], [13.5, 5], [14.8, 14], [-14.8, 14]])
      shape(ctx, '#ffe45c', () => ctx.rect(-9, -28, 18, 16))
      shape(ctx, '#e8364f', () => path(ctx, [[-13, -28], [13, -28], [0, -40]]))
      eyes(ctx, 0, -3, 5)
      smile(ctx, 0, 19, 5)
    },
    pruzina(ctx, time) {
      const stretch = Math.sin(time * 4) * 1.5
      ctx.lineWidth = 5
      ctx.lineCap = 'round'
      for (const [color, width] of [[INK, 8], ['#ffd23f', 4]]) {
        ctx.strokeStyle = color
        ctx.lineWidth = width
        ctx.beginPath()
        ctx.moveTo(-13, 27)
        for (let i = 0; i < 4; i++) ctx.lineTo(i % 2 ? -13 : 13, 21 - i * (6 + stretch * 0.3))
        ctx.stroke()
      }
      shape(ctx, '#2ec4b6', () => ctx.arc(0, -11 - stretch, 18, 0, 7))
      shape(ctx, '#fff', () => ctx.roundRect(-15, -19 - stretch, 30, 13, 6))
      eyes(ctx, 0, -12.5 - stretch, 6)
      smile(ctx, 0, -2 - stretch, 5)
    },
    magneta(ctx, time) {
      const magnet = () => {
        ctx.moveTo(-24, -28)
        ctx.lineTo(-24, 2)
        ctx.arc(0, 2, 24, Math.PI, 0, true)
        ctx.lineTo(24, -28)
        ctx.lineTo(10, -28)
        ctx.lineTo(10, 0)
        ctx.arc(0, 0, 10, 0, Math.PI)
        ctx.lineTo(-10, -28)
        ctx.closePath()
      }
      shape(ctx, '#c2187a', magnet)
      shape(ctx, '#e9edf5', () => ctx.rect(-24, -29, 14, 11))
      shape(ctx, '#e9edf5', () => ctx.rect(10, -29, 14, 11))
      ctx.strokeStyle = `rgba(255,255,255,${0.6 + Math.sin(time * 8) * 0.4})`
      ctx.lineWidth = 2.5
      ctx.beginPath()
      ctx.moveTo(-7, -23)
      ctx.lineTo(-2, -27)
      ctx.lineTo(2, -20)
      ctx.lineTo(7, -24)
      ctx.stroke()
      eyes(ctx, 0, 12, 8)
      smile(ctx, 0, 18, 4)
    },
    kaktus(ctx) {
      const green = '#3fb950'
      shape(ctx, green, () => ctx.roundRect(-29, -8, 11, 20, 5.5))
      shape(ctx, green, () => ctx.roundRect(18, -14, 11, 20, 5.5))
      ctx.fillStyle = green
      ctx.fillRect(-22, 4, 44, 6)
      shape(ctx, green, () => ctx.roundRect(-14, -26, 28, 53, 14))
      ctx.strokeStyle = '#d8ffcf'
      ctx.lineWidth = 1.8
      ctx.beginPath()
      for (const [x, y] of [[-8, 14], [0, 20], [8, 14], [-7, -19], [7, -19]]) {
        ctx.moveTo(x, y - 2)
        ctx.lineTo(x, y + 3)
      }
      ctx.stroke()
      ctx.fillStyle = '#ff7ac6'
      star(ctx, 0, -29, 10, 5)
      eyes(ctx, 0, -7, 6)
      smile(ctx, 0, 3, 5)
    },
    vichrica(ctx, time) {
      const bands = [[27, -22], [23, -11], [18, 0], [12, 11], [6, 21]]
      bands.forEach(([width, y], i) => {
        const sway = Math.sin(time * 6 + i) * 2
        shape(ctx, i % 2 ? '#8fd3ff' : '#d9f1ff', () => ctx.ellipse(sway, y, width, 8, 0, 0, 7))
      })
      eyes(ctx, 0, -12, 8)
      smile(ctx, 0, 0, 5)
    },
    kryha(ctx) {
      shape(ctx, '#aeeaff', () => path(ctx, [[-20, -18], [-6, -29], [17, -24], [23, -4], [19, 23], [-17, 25], [-24, 6]]))
      ctx.fillStyle = '#fff'
      polygon(ctx, [[-16, -16], [-5, -25], [4, -23], [-14, -4]])
      shape(ctx, '#ff9f1c', () => ctx.roundRect(-24, 9, 47, 9, 4))
      shape(ctx, '#ff9f1c', () => ctx.roundRect(9, 13, 9, 17, 3))
      eyes(ctx, 1, -6, 7)
      smile(ctx, 1, 2, 4)
    },
  }

  function shape(ctx, fill, build, lineWidth = 3) {
    ctx.beginPath()
    build()
    ctx.fillStyle = fill
    ctx.fill()
    ctx.strokeStyle = INK
    ctx.lineWidth = lineWidth
    ctx.lineJoin = 'round'
    ctx.stroke()
  }

  function path(ctx, points) {
    points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)))
    ctx.closePath()
  }

  function polygon(ctx, points) {
    ctx.beginPath()
    path(ctx, points)
    ctx.fill()
  }

  function star(ctx, x, y, outer, inner) {
    const points = Array.from({ length: 10 }, (_, i) => {
      const angle = (i * Math.PI) / 5 - Math.PI / 2
      const radius = i % 2 ? inner : outer
      return [x + Math.cos(angle) * radius, y + Math.sin(angle) * radius]
    })
    polygon(ctx, points)
  }

  function eyes(ctx, x, y, gap) {
    for (const side of [-1, 1]) {
      ctx.fillStyle = INK
      ctx.beginPath()
      ctx.ellipse(x + side * gap, y, 3, 4, 0, 0, 7)
      ctx.fill()
      ctx.fillStyle = '#fff'
      ctx.beginPath()
      ctx.arc(x + side * gap + 1, y - 1.5, 1.2, 0, 7)
      ctx.fill()
    }
  }

  function smile(ctx, x, y, radius) {
    ctx.strokeStyle = INK
    ctx.lineWidth = 2.2
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.arc(x, y - 1, radius, 0.3, Math.PI - 0.3)
    ctx.stroke()
  }

  Object.assign(Game, { drawBall, drawHero })
})()
