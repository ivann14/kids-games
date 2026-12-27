// Short sounds from Web Audio. No sound files are necessary.
globalThis.Game ??= {}
;(() => {
  'use strict'

  let context = null
  let isMuted = false

  function setMuted(muted) {
    isMuted = muted
  }

  /** iOS permits sound only after a tap, thus call this function from a tap. */
  function unlockSound() {
    context ??= new (window.AudioContext || window.webkitAudioContext)()
    if (context.state !== 'running') context.resume().catch(() => {})
  }

  function playSound(name, volume = 1) {
    if (!context || isMuted) return
    for (const [frequency, endFrequency, delay, duration, type] of SOUNDS[name]) {
      const start = context.currentTime + delay
      const oscillator = context.createOscillator()
      const gain = context.createGain()
      oscillator.type = type
      oscillator.frequency.setValueAtTime(frequency, start)
      oscillator.frequency.exponentialRampToValueAtTime(endFrequency, start + duration)
      gain.gain.setValueAtTime(0.18 * volume, start)
      gain.gain.exponentialRampToValueAtTime(0.001, start + duration)
      oscillator.connect(gain).connect(context.destination)
      oscillator.start(start)
      oscillator.stop(start + duration)
    }
  }

  const SOUNDS = {
    hit: [[260, 90, 0, 0.12, 'triangle']],
    wall: [[140, 70, 0, 0.1, 'sine']],
    shoot: [[180, 520, 0, 0.14, 'sine']],
    power: [[330, 660, 0, 0.12, 'square'], [500, 1000, 0.1, 0.2, 'square']],
    shield: [[900, 1500, 0, 0.3, 'triangle']],
    goal: [[392, 392, 0, 0.18, 'square'], [523, 523, 0.16, 0.18, 'square'], [659, 659, 0.32, 0.18, 'square'], [784, 784, 0.48, 0.5, 'square']],
  }

  Object.assign(Game, { setMuted, unlockSound, playSound })
})()
